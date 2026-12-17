
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { EntityId, Notebook, Note, NoteBlock } from '../types.ts';
import { initDB, getNotebooks, addNotebook, getNotes, saveNote, deleteNote, restoreNote, updateNotebook, deleteNotebook, restoreNotebook } from './../services/db.ts';
import { PlusIcon, DownloadIcon, EditIcon, CheckIcon, XIcon, TrashIcon, ShareIcon } from './icons.tsx';
import { NoteEditor } from './NoteEditor.tsx';
import { Modal } from './Modal.tsx';
import { useToast } from './Toast.tsx';
import { NavigationTarget } from '../App.tsx';
import { LinkifiedText } from './Shared.tsx';

interface NotesViewProps {
  navigationTarget: NavigationTarget;
  onNavigationComplete: () => void;
}

const handleDownload = (dataUrl: string, filename: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
};

const dataUrlToFile = (dataUrl: string, baseName: string): File | null => {
    try {
        const commaIndex = dataUrl.indexOf(',');
        if (commaIndex === -1) return null;
        const header = dataUrl.slice(0, commaIndex);
        const base64 = dataUrl.slice(commaIndex + 1);
        const mimeMatch = header.match(/data:([^;]+)/);
        const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
        const rawExt = mime.split('/')[1] || 'bin';
        const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return new File([bytes], `${baseName}.${ext}`, { type: mime });
    } catch {
        return null;
    }
};

const copyTextFallback = async (text: string): Promise<boolean> => {
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // Fallback below
    }
    try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        return ok;
    } catch {
        return false;
    }
};

const renderNoteBlockPreview = (block: NoteBlock, note: Note) => {
    switch (block.type) {
        case 'text': {
            const previewContent = (block.content || '').split('\n').slice(0, 3).join('\n');
            if (!previewContent) return null;
            return (
                <LinkifiedText text={previewContent} className="text-sm text-[var(--text-color-light)]" />
            );
        }
        case 'image': {
            const slashIndex = block.content.indexOf('/');
            const semiIndex = block.content.indexOf(';');
            const extension = slashIndex !== -1 && semiIndex > slashIndex
                ? block.content.substring(slashIndex + 1, semiIndex)
                : 'png';
            const filename = `image-${note.id}-${block.id}.${extension}`;
            return (
                <div className="relative group max-w-full inline-block">
                    <img src={block.content} alt="note image" className="max-w-full rounded-md my-2 h-auto" style={{maxHeight: '400px'}} />
                     <button 
                        onClick={() => handleDownload(block.content, filename)} 
                        className="absolute top-2 right-2 bg-black/60 text-white p-2 rounded-full opacity-90 md:opacity-0 md:group-hover:opacity-100 transition-opacity focus:opacity-100"
                        aria-label="Download"
                     >
                        <DownloadIcon />
                     </button>
                </div>
            );
        }
        case 'audio':
            return <audio controls src={block.content} className="w-full my-2" />;
        case 'video':
            return <video controls src={block.content} className="max-w-full rounded-md my-2" style={{maxHeight: '400px'}} />;
        default:
            return null;
    }
};


export const NotesView: React.FC<NotesViewProps> = ({ navigationTarget, onNavigationComplete }) => {
    const [dbReady, setDbReady] = useState(false);
    const [notebooks, setNotebooks] = useState<Notebook[]>([]);
    const [activeNotebookId, setActiveNotebookId] = useState<EntityId | null>(null);
    const [notes, setNotes] = useState<Note[]>([]);
    const [editingNote, setEditingNote] = useState<Note | null>(null);
    const [isCreatingNotebook, setIsCreatingNotebook] = useState(false);
    const [newNotebookName, setNewNotebookName] = useState('');
    const { addToast } = useToast();
    const newNotebookInputRef = useRef<HTMLInputElement>(null);
    const activeNotebookIdRef = useRef<EntityId | null>(activeNotebookId);
    activeNotebookIdRef.current = activeNotebookId;

    const [isNotebookModalOpen, setIsNotebookModalOpen] = useState(false);
    const [editingNotebook, setEditingNotebook] = useState<Notebook | null>(null);
    const [notebookNameToEdit, setNotebookNameToEdit] = useState('');
    const [notePendingDelete, setNotePendingDelete] = useState<Note | null>(null);
    const [isDeleteNotebookConfirmOpen, setIsDeleteNotebookConfirmOpen] = useState(false);

    const loadNotebooks = useCallback(async () => {
        if (!dbReady) return;
        const nbs = await getNotebooks();
        setNotebooks(nbs);
        if (!activeNotebookId && nbs.length > 0) {
            setActiveNotebookId(nbs[0].id);
        } else if (activeNotebookId && !nbs.some(nb => nb.id === activeNotebookId)) {
            setActiveNotebookId(nbs.length > 0 ? nbs[0].id : null);
        }
    }, [dbReady, activeNotebookId]);

    useEffect(() => {
        initDB().then(() => setDbReady(true));
    }, []);

    useEffect(() => {
        loadNotebooks();
    }, [loadNotebooks]);

    useEffect(() => {
        const loadNotes = async () => {
            if (activeNotebookId) {
                const notesFromDb = await getNotes(activeNotebookId);
                setNotes(notesFromDb);
            } else {
                setNotes([]);
            }
        };
        loadNotes();
    }, [activeNotebookId]);
    
    useEffect(() => {
        if (isCreatingNotebook && newNotebookInputRef.current) {
            newNotebookInputRef.current.focus();
        }
    }, [isCreatingNotebook]);

    useEffect(() => {
        if (navigationTarget?.type === 'note') {
            const { notebookId, noteId } = navigationTarget;
            setActiveNotebookId(notebookId);
            const noteToEdit = notes.find(n => n.id === noteId);
            if (noteToEdit) {
                setEditingNote(noteToEdit);
            }
            else if (notebookId) {
                getNotes(notebookId).then(notesFromDb => {
                    setNotes(notesFromDb);
                    const note = notesFromDb.find(n => n.id === noteId);
                    if(note) setEditingNote(note);
                });
            }
            onNavigationComplete();
        }
    }, [navigationTarget, onNavigationComplete, notes]);

    const handleCreateNotebook = async () => {
        if (newNotebookName.trim() === '') return;
        const newNotebook = { name: newNotebookName.trim() };
        const newId = await addNotebook(newNotebook);
        setNewNotebookName('');
        setIsCreatingNotebook(false);
        await loadNotebooks();
        setActiveNotebookId(newId);
        addToast("Notebook created", "success");
    };
    
    // Fix: Corrected variable name from prevToasts to prevNotes in the setNotes callback.
    const handleSaveNote = async (note: Note) => {
        const noteId = await saveNote(note);
        const savedNote = { ...note, id: noteId };
        
        setNotes(prevNotes => {
            const existing = prevNotes.find(n => n.id === savedNote.id);
            if(existing) {
                return prevNotes.map(n => n.id === savedNote.id ? savedNote : n);
            }
            return [...prevNotes, savedNote];
        });
        
        setEditingNote(null);
        addToast("Note saved", "success");
    };

    const requestDeleteNote = (noteId: EntityId) => {
        const noteToDelete = notes.find(n => n.id === noteId);
        if (!noteToDelete) return;
        setNotePendingDelete(noteToDelete);
    };

    const confirmDeleteNote = async () => {
        const noteToDelete = notePendingDelete;
        if (!noteToDelete) return;
        setNotePendingDelete(null);
        await deleteNote(noteToDelete.id);
        setNotes(prevNotes => prevNotes.filter(n => n.id !== noteToDelete.id));
        addToast(
            "Note deleted",
            "info",
            {
                label: "Undo",
                onClick: async () => {
                    await restoreNote(noteToDelete);
                    if (activeNotebookIdRef.current === noteToDelete.notebookId) {
                        setNotes(prevNotes => {
                            if (prevNotes.some(n => n.id === noteToDelete.id)) return prevNotes;
                            return [...prevNotes, noteToDelete].sort((a, b) => a.order - b.order);
                        });
                    }
                    addToast("Note restored", "success");
                }
            },
            8000
        );
    };

    const handleShareNote = async (note: Note) => {
        const noteTitle = note.title?.trim() || 'Untitled Note';
        const textBlocks = note.content
            .filter(b => b.type === 'text' && b.content.trim())
            .map(b => b.content.trim());
        const shareText = textBlocks.join('\n\n');
        const fullCopyText = shareText ? `${noteTitle}\n\n${shareText}` : noteTitle;

        const mediaFiles = note.content
            .filter(b => b.type !== 'text' && b.content)
            .map((b, index) => dataUrlToFile(b.content, `${b.type}-${note.id}-${index + 1}`))
            .filter((f): f is File => f !== null);

        const isMobileOrTablet =
            typeof navigator !== 'undefined' &&
            (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
                (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

        if (isMobileOrTablet && typeof navigator.share === 'function') {
            if (mediaFiles.length > 0 && typeof navigator.canShare === 'function' && navigator.canShare({ files: mediaFiles })) {
                try {
                    await navigator.share({
                        title: noteTitle,
                        ...(shareText ? { text: shareText } : {}),
                        files: mediaFiles,
                    });
                    return;
                } catch (err: any) {
                    if (err?.name === 'AbortError') return;
                }
            }

            try {
                await navigator.share({
                    title: noteTitle,
                    text: shareText || noteTitle,
                });
                return;
            } catch (err: any) {
                if (err?.name === 'AbortError') return;
            }
        }

        const copied = await copyTextFallback(fullCopyText);
        if (copied) {
            addToast(
                mediaFiles.length > 0
                    ? "Note text copied to clipboard (download media separately)"
                    : "Note copied to clipboard",
                "success"
            );
        } else {
            addToast("Could not copy note to clipboard", "error");
        }
    };
    
    const handleNewNote = () => {
        if (!activeNotebookId) return;
        const newNote: Note = {
            id: '',
            notebookId: activeNotebookId,
            title: '',
            content: [{id: `block-${Date.now()}`, type: 'text', content: ''}],
            timestamp: Date.now(),
            order: (notes.length > 0 ? Math.max(...notes.map(n => n.order)) : 0) + 1,
            lastModified: Date.now(),
        };
        setEditingNote(newNote);
    };

    const handleOpenNotebookModal = (notebook: Notebook) => {
        setEditingNotebook(notebook);
        setNotebookNameToEdit(notebook.name);
        setIsNotebookModalOpen(true);
    };

    const handleUpdateNotebook = async () => {
        if (!editingNotebook || notebookNameToEdit.trim() === '') return;

        const updatedNotebookData = { ...editingNotebook, name: notebookNameToEdit.trim() };
        await updateNotebook(updatedNotebookData);
        addToast('Notebook updated', 'success');
        setEditingNotebook(null);
        setIsNotebookModalOpen(false);
        await loadNotebooks();
    };

    const requestDeleteNotebook = () => {
        if (!editingNotebook) return;
        setIsDeleteNotebookConfirmOpen(true);
    };

    const confirmDeleteNotebook = async () => {
        if (!editingNotebook) return;
        const deletedNotebook = editingNotebook;
        const deletedNotes = await getNotes(deletedNotebook.id);
        await deleteNotebook(deletedNotebook.id);
        setIsDeleteNotebookConfirmOpen(false);
        setEditingNotebook(null);
        setIsNotebookModalOpen(false);
        if (activeNotebookId === deletedNotebook.id) {
            setActiveNotebookId(null);
        }
        await loadNotebooks();
        addToast(
            `Notebook "${deletedNotebook.name}" deleted`,
            "info",
            {
                label: "Undo",
                onClick: async () => {
                    await restoreNotebook(deletedNotebook, deletedNotes);
                    await loadNotebooks();
                    setActiveNotebookId(deletedNotebook.id);
                    setNotes(deletedNotes);
                    addToast("Notebook restored", "success");
                }
            },
            8000
        );
    };


    if (editingNote) {
        return <NoteEditor note={editingNote} onSave={handleSaveNote} onCancel={() => setEditingNote(null)} />;
    }

    return (
        <div className="flex flex-col md:flex-row h-full gap-6 animate-fade-in-up">
            <div className="w-full md:w-1/4 lg:w-1/5 border-b pb-4 md:border-b-0 md:pb-0 md:border-r border-[var(--border-color)] md:pr-4 flex flex-col">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-bold text-[var(--header-text-color)]">Notebooks</h2>
                    <button onClick={() => setIsCreatingNotebook(true)} className="p-2 text-[var(--text-color-light)] hover:text-brand-blue"><PlusIcon /></button>
                </div>
                 {isCreatingNotebook && (
                    <div className="mb-4 p-2 bg-[var(--card-bg-hover)] rounded-md">
                        <input
                            ref={newNotebookInputRef}
                            type="text"
                            value={newNotebookName}
                            onChange={(e) => setNewNotebookName(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleCreateNotebook()}
                            placeholder="New notebook name..."
                            className="w-full bg-transparent focus:outline-none text-[var(--text-color)]"
                        />
                        <div className="flex justify-end gap-2 mt-2">
                            <button onClick={() => setIsCreatingNotebook(false)} className="p-1"><XIcon /></button>
                            <button onClick={handleCreateNotebook} className="p-1 text-brand-blue"><CheckIcon /></button>
                        </div>
                    </div>
                )}
                <div className="flex-grow overflow-y-auto">
                    {notebooks.map(nb => (
                         <div
                            key={nb.id}
                            onClick={() => setActiveNotebookId(nb.id)}
                            className={`group flex justify-between items-center p-2 my-1 rounded-md cursor-pointer transition-colors ${activeNotebookId === nb.id ? 'bg-brand-blue text-white' : 'hover:bg-[var(--card-bg-hover)]'}`}
                        >
                            <span className="font-semibold truncate flex-grow">{nb.name}</span>
                            <button 
                                onClick={(e) => { e.stopPropagation(); handleOpenNotebookModal(nb); }} 
                                className={`p-1 rounded-full ${activeNotebookId === nb.id ? 'text-white' : 'text-[var(--text-color-light)] opacity-70 md:opacity-0 md:group-hover:opacity-100'} hover:bg-black/20`}
                                aria-label="Edit notebook"
                            >
                                <EditIcon className="w-4 h-4" />
                            </button>
                        </div>
                    ))}
                </div>
            </div>

            <div className="w-full md:w-3/4 lg:w-4/5 flex flex-col">
                {activeNotebookId ? (
                    <>
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold text-[var(--header-text-color)]">
                                {notebooks.find(nb => nb.id === activeNotebookId)?.name || 'Notes'}
                            </h2>
                            <button onClick={handleNewNote} className="bg-brand-blue text-white font-bold py-2 px-4 rounded-lg flex items-center gap-2">
                                <PlusIcon /> New Note
                            </button>
                        </div>
                         <div className="flex-grow space-y-4 overflow-y-auto pr-2">
                            {notes.map(note => (
                                <div key={note.id} className="p-4 bg-[var(--bg-color)] border border-[var(--border-color)] rounded-lg">
                                    <div className="flex justify-between items-start">
                                        <h3 className="text-lg font-bold text-[var(--header-text-color)] mb-2 flex-grow">{note.title || "Untitled Note"}</h3>
                                        <div className="flex-shrink-0 flex items-center gap-2">
                                            <button onClick={() => handleShareNote(note)} className="p-2 text-[var(--text-color-light)] hover:text-brand-blue" aria-label="Share note"><ShareIcon className="w-5 h-5"/></button>
                                            <button onClick={() => setEditingNote(note)} className="p-2 text-[var(--text-color-light)] hover:text-brand-blue" aria-label="Edit note"><EditIcon className="w-5 h-5"/></button>
                                            <button onClick={() => requestDeleteNote(note.id)} className="p-2 text-[var(--text-color-light)] hover:text-red-500" aria-label="Delete note"><TrashIcon className="w-5 h-5"/></button>
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        {note.content.map(block => renderNoteBlockPreview(block, note))}
                                    </div>
                                </div>
                            ))}
                            {notes.length === 0 && (
                                <div className="text-center py-10">
                                    <p className="text-[var(--text-color-light)]">No notes in this notebook yet.</p>
                                    <button onClick={handleNewNote} className="mt-4 text-brand-blue font-semibold hover:underline">Create your first note</button>
                                </div>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="flex-grow flex items-center justify-center text-center">
                        <div>
                            <p className="text-xl text-[var(--text-color-light)]">Select or create a notebook to begin.</p>
                        </div>
                    </div>
                )}
            </div>

            <Modal isOpen={isNotebookModalOpen} onClose={() => setIsNotebookModalOpen(false)} title="Edit Notebook">
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-[var(--text-color-light)]">Notebook Name</label>
                        <input 
                            type="text" 
                            value={notebookNameToEdit}
                            onChange={(e) => setNotebookNameToEdit(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleUpdateNotebook()}
                            className="mt-1 block w-full bg-[var(--input-bg)] border border-[var(--border-color)] rounded-md shadow-sm focus:ring-brand-blue focus:border-brand-blue text-[var(--text-color)] p-2"
                        />
                    </div>
                    <div className="flex justify-between items-center pt-4 border-t border-[var(--border-color)]">
                        <button onClick={requestDeleteNotebook} className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg flex items-center gap-2">
                            <TrashIcon /> Delete
                        </button>
                        <div className="flex gap-2">
                            <button onClick={() => setIsNotebookModalOpen(false)} className="bg-[var(--button-secondary-bg)] hover:bg-[var(--button-secondary-hover-bg)] text-[var(--button-secondary-text)] font-bold py-2 px-4 rounded-lg">
                                Cancel
                            </button>
                             <button onClick={handleUpdateNotebook} className="bg-brand-blue hover:bg-brand-blue/80 text-white font-bold py-2 px-4 rounded-lg">
                                Save Changes
                            </button>
                        </div>
                    </div>
                </div>
            </Modal>

            <Modal isOpen={!!notePendingDelete} onClose={() => setNotePendingDelete(null)} title="Delete Note?" size="sm">
                <div className="space-y-4">
                    <p className="text-[var(--text-color)]">
                        Are you sure you want to delete {notePendingDelete?.title ? `"${notePendingDelete.title}"` : 'this note'}?
                    </p>
                    <div className="flex justify-end gap-2 pt-4 border-t border-[var(--border-color)]">
                        <button onClick={() => setNotePendingDelete(null)} className="bg-[var(--button-secondary-bg)] hover:bg-[var(--button-secondary-hover-bg)] text-[var(--button-secondary-text)] font-bold py-2 px-4 rounded-lg">
                            Cancel
                        </button>
                        <button onClick={confirmDeleteNote} className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg">
                            Delete
                        </button>
                    </div>
                </div>
            </Modal>

            <Modal isOpen={isDeleteNotebookConfirmOpen} onClose={() => setIsDeleteNotebookConfirmOpen(false)} title="Delete Notebook?" size="sm">
                <div className="space-y-4">
                    <p className="text-[var(--text-color)]">
                        Are you sure you want to delete the notebook "{editingNotebook?.name}" and all notes inside it?
                    </p>
                    <div className="flex justify-end gap-2 pt-4 border-t border-[var(--border-color)]">
                        <button onClick={() => setIsDeleteNotebookConfirmOpen(false)} className="bg-[var(--button-secondary-bg)] hover:bg-[var(--button-secondary-hover-bg)] text-[var(--button-secondary-text)] font-bold py-2 px-4 rounded-lg">
                            Cancel
                        </button>
                        <button onClick={confirmDeleteNotebook} className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg">
                            Delete
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};
