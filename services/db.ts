import { EntityId, Notebook, Note, CalendarEvent } from '../types.ts';

const DB_NAME = 'DigitalPlannerDB';
const DB_VERSION = 1;
const NOTEBOOKS_STORE = 'notebooks';
const NOTES_STORE = 'notes';
const EVENTS_STORE = 'events';

let db: IDBDatabase | null = null;
let initPromise: Promise<boolean> | null = null;

export const generateId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 11)}`;
};

const requestPersistentStorage = () => {
  if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function') {
    navigator.storage.persist().catch(() => {});
  }
};

export const initDB = (): Promise<boolean> => {
  if (db) {
    return Promise.resolve(true);
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = new Promise((resolve, reject) => {
    // Unhappy Path Check: IndexedDB missing (Private Mode in strict browsers)
    if (!window.indexedDB) {
        console.error("IndexedDB not available");
        initPromise = null;
        return reject(new Error("Your browser is blocking data storage. This often happens in Private Browsing / Incognito mode. Please switch to standard mode to use this app."));
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => {
      console.error('Error opening DB', event);
      initPromise = null;
      // Unhappy Path Check: DB Open Failed (Private Mode or Storage Quota)
      reject(new Error("Unable to open the local database. Please disable Private Browsing or Incognito mode."));
    };

    request.onsuccess = (event) => {
      db = (event.target as IDBOpenDBRequest).result;
      requestPersistentStorage();
      resolve(true);
    };

    request.onupgradeneeded = (event) => {
      const upgradedDb = (event.target as IDBOpenDBRequest).result;
      if (!upgradedDb.objectStoreNames.contains(NOTEBOOKS_STORE)) {
        upgradedDb.createObjectStore(NOTEBOOKS_STORE, { keyPath: 'id', autoIncrement: true });
      }
      if (!upgradedDb.objectStoreNames.contains(NOTES_STORE)) {
        const notesStore = upgradedDb.createObjectStore(NOTES_STORE, { keyPath: 'id', autoIncrement: true });
        notesStore.createIndex('notebookId', 'notebookId', { unique: false });
      }
      if (!upgradedDb.objectStoreNames.contains(EVENTS_STORE)) {
        const eventsStore = upgradedDb.createObjectStore(EVENTS_STORE, { keyPath: 'id', autoIncrement: true });
        eventsStore.createIndex('date', 'date', { unique: false });
      }
    };
  });

  return initPromise;
};

const getDB = async (): Promise<IDBDatabase> => {
  if (!db) {
    await initDB();
  }
  if (!db) {
    throw new Error('Database not initialized');
  }
  return db;
};

// --- Notebook Functions ---
export const addNotebook = async (notebook: Omit<Notebook, 'id' | 'lastModified'>): Promise<EntityId> => {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([NOTEBOOKS_STORE], 'readwrite');
    const store = transaction.objectStore(NOTEBOOKS_STORE);
    const id = generateId();
    const request = store.add({ ...notebook, id, lastModified: Date.now() });
    request.onsuccess = () => resolve(id);
    request.onerror = () => reject(request.error);
  });
};

export const getNotebooks = async (): Promise<Notebook[]> => {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([NOTEBOOKS_STORE], 'readonly');
    const store = transaction.objectStore(NOTEBOOKS_STORE);
    const request = store.getAll();
    request.onsuccess = () => resolve((request.result as Notebook[]).filter(nb => !nb.deleted));
    request.onerror = () => reject(request.error);
  });
};

export const updateNotebook = async (notebook: Notebook): Promise<EntityId> => {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([NOTEBOOKS_STORE], 'readwrite');
    const store = transaction.objectStore(NOTEBOOKS_STORE);
    const request = store.put({ ...notebook, lastModified: Date.now() });
    request.onsuccess = () => resolve(request.result as EntityId);
    request.onerror = () => reject(request.error);
  });
};

export const deleteNotebook = async (notebookId: EntityId): Promise<void> => {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([NOTEBOOKS_STORE, NOTES_STORE], 'readwrite');
    const notebooksStore = transaction.objectStore(NOTEBOOKS_STORE);
    const notesStore = transaction.objectStore(NOTES_STORE);
    const now = Date.now();

    // 1. Mark the notebook as deleted (tombstone for delta sync)
    const getNotebookRequest = notebooksStore.get(notebookId);
    getNotebookRequest.onsuccess = () => {
      const existing = getNotebookRequest.result as Notebook | undefined;
      if (existing) {
        notebooksStore.put({ ...existing, deleted: true, lastModified: now });
      }
    };
    getNotebookRequest.onerror = () => reject(getNotebookRequest.error);

    // 2. Mark all notes in that notebook as deleted and strip media payloads
    const notesIndex = notesStore.index('notebookId');
    const notesRequest = notesIndex.openCursor(IDBKeyRange.only(notebookId));
    notesRequest.onsuccess = () => {
      const cursor = notesRequest.result;
      if (cursor) {
        const existingNote = cursor.value as Note;
        cursor.update({
          ...existingNote,
          title: '',
          content: [],
          deleted: true,
          lastModified: now,
        });
        cursor.continue();
      }
    };
    notesRequest.onerror = () => reject(notesRequest.error);

    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
};

export const restoreNotebook = async (notebook: Notebook, notes: Note[]): Promise<void> => {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([NOTEBOOKS_STORE, NOTES_STORE], 'readwrite');
    const notebooksStore = transaction.objectStore(NOTEBOOKS_STORE);
    const notesStore = transaction.objectStore(NOTES_STORE);
    const now = Date.now();

    notebooksStore.put({ ...notebook, deleted: false, lastModified: now });
    notes.forEach(note => notesStore.put({ ...note, deleted: false, lastModified: now }));

    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
};


// --- Note Functions ---
export const getNotes = async (notebookId: EntityId): Promise<Note[]> => {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([NOTES_STORE], 'readonly');
    const store = transaction.objectStore(NOTES_STORE);
    const index = store.index('notebookId');
    const request = index.getAll(notebookId);
    request.onsuccess = () => resolve((request.result as Note[]).filter(n => !n.deleted).sort((a, b) => a.order - b.order));
    request.onerror = () => reject(request.error);
  });
};

export const getAllNotes = async (): Promise<Note[]> => {
    const database = await getDB();
    return new Promise((resolve, reject) => {
        const transaction = database.transaction([NOTEBOOKS_STORE, NOTES_STORE], 'readonly');
        const notebooksStore = transaction.objectStore(NOTEBOOKS_STORE);
        const notesStore = transaction.objectStore(NOTES_STORE);

        const nbRequest = notebooksStore.getAll();
        const notesRequest = notesStore.getAll();

        transaction.onerror = () => reject(transaction.error);
        transaction.oncomplete = () => {
            const notebooks = (nbRequest.result as Notebook[]) || [];
            const notes = (notesRequest.result as Note[]) || [];
            const deletedNotebookIds = new Set(notebooks.filter(nb => nb.deleted).map(nb => nb.id));
            resolve(notes.filter(n => !n.deleted && !deletedNotebookIds.has(n.notebookId)));
        };
    });
};

export const saveNote = async (note: Note): Promise<EntityId> => {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([NOTES_STORE], 'readwrite');
    const store = transaction.objectStore(NOTES_STORE);
    const isNew = note.id === 0 || note.id === '';
    const assignedId = isNew ? generateId() : note.id;
    const noteToSave = { ...note, id: assignedId, lastModified: Date.now() };

    const request = isNew ? store.add(noteToSave) : store.put(noteToSave);

    request.onsuccess = () => resolve(assignedId);
    request.onerror = () => reject(request.error);
  });
};

export const deleteNote = async (noteId: EntityId): Promise<void> => {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([NOTES_STORE], 'readwrite');
    const store = transaction.objectStore(NOTES_STORE);
    const getReq = store.get(noteId);
    getReq.onsuccess = () => {
      const existing = getReq.result as Note | undefined;
      if (existing) {
        const putReq = store.put({
          ...existing,
          title: '',
          content: [],
          deleted: true,
          lastModified: Date.now(),
        });
        putReq.onsuccess = () => resolve();
        putReq.onerror = () => reject(putReq.error);
      } else {
        resolve();
      }
    };
    getReq.onerror = () => reject(getReq.error);
  });
};

export const restoreNote = async (note: Note): Promise<void> => {
  const database = await getDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([NOTES_STORE], 'readwrite');
    const store = transaction.objectStore(NOTES_STORE);
    const request = store.put({ ...note, deleted: false, lastModified: Date.now() });
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

// --- Calendar Event Functions ---
export const addEvent = async (event: Omit<CalendarEvent, 'id' | 'lastModified'>): Promise<EntityId> => {
    const database = await getDB();
    return new Promise((resolve, reject) => {
        const transaction = database.transaction([EVENTS_STORE], 'readwrite');
        const store = transaction.objectStore(EVENTS_STORE);
        const id = generateId();
        const request = store.add({ ...event, id, lastModified: Date.now() });
        request.onsuccess = () => resolve(id);
        request.onerror = () => reject(request.error);
    });
};

export const getEvents = async (): Promise<CalendarEvent[]> => {
    const database = await getDB();
    return new Promise((resolve, reject) => {
        const transaction = database.transaction([EVENTS_STORE], 'readonly');
        const store = transaction.objectStore(EVENTS_STORE);
        const request = store.getAll();
        request.onsuccess = () => resolve((request.result as CalendarEvent[]).filter(e => !e.deleted));
        request.onerror = () => reject(request.error);
    });
};

export const updateEvent = async (event: CalendarEvent): Promise<EntityId> => {
    const database = await getDB();
    return new Promise((resolve, reject) => {
        const transaction = database.transaction([EVENTS_STORE], 'readwrite');
        const store = transaction.objectStore(EVENTS_STORE);
        const request = store.put({ ...event, lastModified: Date.now() });
        request.onsuccess = () => resolve(request.result as EntityId);
        request.onerror = () => reject(request.error);
    });
};

export const deleteEvent = async (eventId: EntityId): Promise<void> => {
    const database = await getDB();
    return new Promise((resolve, reject) => {
        const transaction = database.transaction([EVENTS_STORE], 'readwrite');
        const store = transaction.objectStore(EVENTS_STORE);
        const getReq = store.get(eventId);
        getReq.onsuccess = () => {
            const existing = getReq.result as CalendarEvent | undefined;
            if (existing) {
                const putReq = store.put({
                    ...existing,
                    title: '',
                    deleted: true,
                    lastModified: Date.now(),
                });
                putReq.onsuccess = () => resolve();
                putReq.onerror = () => reject(putReq.error);
            } else {
                resolve();
            }
        };
        getReq.onerror = () => reject(getReq.error);
    });
};

export const restoreEvent = async (event: CalendarEvent): Promise<void> => {
    const database = await getDB();
    return new Promise((resolve, reject) => {
        const transaction = database.transaction([EVENTS_STORE], 'readwrite');
        const store = transaction.objectStore(EVENTS_STORE);
        const request = store.put({ ...event, deleted: false, lastModified: Date.now() });
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
};


// --- Data Sync & Backup Functions ---

interface SyncData {
    notebooks: Notebook[];
    notes: Note[];
    events: CalendarEvent[];
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const isValidEntityId = (value: unknown): value is EntityId =>
    (typeof value === 'number' && Number.isFinite(value) && value >= 0) ||
    (typeof value === 'string' && value.trim().length > 0);

const isValidTimestamp = (value: unknown): value is number =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0;

const isValidNoteBlock = (block: unknown): boolean => {
    if (!isPlainObject(block)) return false;
    return (
        typeof block.id === 'string' &&
        (block.type === 'text' || block.type === 'image' || block.type === 'audio' || block.type === 'video') &&
        typeof block.content === 'string'
    );
};

const isValidNotebook = (item: unknown): item is Notebook => {
    if (!isPlainObject(item)) return false;
    return (
        isValidEntityId(item.id) &&
        typeof item.name === 'string' &&
        isValidTimestamp(item.lastModified) &&
        (item.deleted === undefined || typeof item.deleted === 'boolean')
    );
};

const isValidNote = (item: unknown): item is Note => {
    if (!isPlainObject(item)) return false;
    return (
        isValidEntityId(item.id) &&
        isValidEntityId(item.notebookId) &&
        typeof item.title === 'string' &&
        Array.isArray(item.content) &&
        item.content.every(isValidNoteBlock) &&
        isValidTimestamp(item.timestamp) &&
        typeof item.order === 'number' &&
        Number.isFinite(item.order) &&
        isValidTimestamp(item.lastModified) &&
        (item.deleted === undefined || typeof item.deleted === 'boolean')
    );
};

const isValidCalendarEvent = (item: unknown): item is CalendarEvent => {
    if (!isPlainObject(item)) return false;
    return (
        isValidEntityId(item.id) &&
        typeof item.date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
        typeof item.time === 'string' &&
        (item.time === '' || /^\d{1,2}:\d{2}$/.test(item.time)) &&
        typeof item.title === 'string' &&
        typeof item.notified === 'boolean' &&
        isValidTimestamp(item.lastModified) &&
        (item.deleted === undefined || typeof item.deleted === 'boolean')
    );
};

export const validateSyncData = (data: unknown): SyncData => {
    if (!isPlainObject(data)) {
        throw new Error('Backup file must contain a JSON object');
    }
    if (!Array.isArray(data.notebooks) || !Array.isArray(data.notes) || !Array.isArray(data.events)) {
        throw new Error('Missing notebooks, notes, or events lists');
    }

    const badNotebookIndex = data.notebooks.findIndex(item => !isValidNotebook(item));
    if (badNotebookIndex !== -1) {
        throw new Error(`Invalid notebook entry at position ${badNotebookIndex + 1}`);
    }

    const badNoteIndex = data.notes.findIndex(item => !isValidNote(item));
    if (badNoteIndex !== -1) {
        throw new Error(`Invalid note entry at position ${badNoteIndex + 1}`);
    }

    const badEventIndex = data.events.findIndex(item => !isValidCalendarEvent(item));
    if (badEventIndex !== -1) {
        throw new Error(`Invalid event entry at position ${badEventIndex + 1}`);
    }

    return {
        notebooks: data.notebooks,
        notes: data.notes,
        events: data.events,
    };
};

const getAllDataForExport = async (): Promise<SyncData> => {
    const database = await getDB();
    const transaction = database.transaction([NOTEBOOKS_STORE, NOTES_STORE, EVENTS_STORE], 'readonly');
    const notebooksStore = transaction.objectStore(NOTEBOOKS_STORE);
    const notesStore = transaction.objectStore(NOTES_STORE);
    const eventsStore = transaction.objectStore(EVENTS_STORE);

    const notebooks = await new Promise<Notebook[]>((resolve, reject) => {
        const req = notebooksStore.getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
    const notes = await new Promise<Note[]>((resolve, reject) => {
        const req = notesStore.getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
    const events = await new Promise<CalendarEvent[]>((resolve, reject) => {
        const req = eventsStore.getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
    
    return { notebooks, notes, events };
}

export const exportFullBackup = async (): Promise<string> => {
    const allData = await getAllDataForExport();
    const deletedNotebookIds = new Set(
        allData.notebooks.filter(nb => nb.deleted).map(nb => nb.id)
    );

    const backup: SyncData = {
        notebooks: allData.notebooks.filter(nb => !nb.deleted),
        notes: allData.notes.filter(n => !n.deleted && !deletedNotebookIds.has(n.notebookId)),
        events: allData.events.filter(e => !e.deleted),
    };
    return JSON.stringify(backup, null, 2);
};

export const exportChanges = async (since: number): Promise<string> => {
    const allData = await getAllDataForExport();
    // Delta sync always includes tombstones (even when since === 0 on a first delta export)
    // so deletions propagate reliably to other devices regardless of sync order.
    const filterFn = <T extends { lastModified: number }>(item: T) =>
        since <= 0 ? true : item.lastModified > since;

    const changes: SyncData = {
        notebooks: allData.notebooks.filter(filterFn),
        notes: allData.notes.filter(filterFn),
        events: allData.events.filter(filterFn)
    };
    return JSON.stringify(changes, null, 2);
};

export const importAndMergeChanges = async (rawData: SyncData): Promise<void> => {
    const data = validateSyncData(rawData);
    const database = await getDB();
    return new Promise((resolve, reject) => {
        const transaction = database.transaction([NOTEBOOKS_STORE, NOTES_STORE, EVENTS_STORE], 'readwrite');
        transaction.onerror = () => reject(transaction.error);
        transaction.oncomplete = () => resolve();

        const processItems = <T extends {id: EntityId; lastModified: number; deleted?: boolean}>(
            store: IDBObjectStore, 
            items: T[]
        ) => {
            items.forEach(item => {
                const getReq = store.get(item.id);
                getReq.onsuccess = () => {
                    const existingItem = getReq.result as T | undefined;
                    // Retain unknown tombstones too (!existingItem -> put(item)) so an older
                    // original record arriving later cannot resurrect an already-deleted entry.
                    if (!existingItem || item.lastModified > existingItem.lastModified) {
                        store.put(item);
                    }
                };
            });
        };
        
        processItems(transaction.objectStore(NOTEBOOKS_STORE), data.notebooks);
        processItems(transaction.objectStore(NOTES_STORE), data.notes);
        processItems(transaction.objectStore(EVENTS_STORE), data.events);
    });
};

export const importFullBackup = async (rawData: SyncData): Promise<void> => {
    const data = validateSyncData(rawData);
    const database = await getDB();
    return new Promise((resolve, reject) => {
        const transaction = database.transaction([NOTEBOOKS_STORE, NOTES_STORE, EVENTS_STORE], 'readwrite');
        transaction.onerror = () => reject(transaction.error);
        transaction.oncomplete = () => resolve();

        const notebooksStore = transaction.objectStore(NOTEBOOKS_STORE);
        const notesStore = transaction.objectStore(NOTES_STORE);
        const eventsStore = transaction.objectStore(EVENTS_STORE);

        notebooksStore.clear();
        notesStore.clear();
        eventsStore.clear();

        data.notebooks.filter(item => !item.deleted).forEach(item => notebooksStore.put(item));
        data.notes.filter(item => !item.deleted).forEach(item => notesStore.put(item));
        data.events.filter(item => !item.deleted).forEach(item => eventsStore.put(item));
    });
};