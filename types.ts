export type EntityId = number | string;

export type NoteBlockType = 'text' | 'image' | 'audio' | 'video';

export interface NoteBlock {
  id: string;
  type: NoteBlockType;
  content: string; // for text, it's the text itself. for media, it's a data URL.
}

export interface Note {
  id: EntityId;
  notebookId: EntityId;
  title: string;
  content: NoteBlock[];
  timestamp: number;
  order: number;
  lastModified: number;
  deleted?: boolean;
}

export interface Notebook {
  id: EntityId;
  name: string;
  lastModified: number;
  deleted?: boolean;
}

export interface CalendarEvent {
    id: EntityId;
    date: string; // YYYY-MM-DD
    time: string; // HH:mm
    title: string;
    notified: boolean;
    lastModified: number;
    deleted?: boolean;
}