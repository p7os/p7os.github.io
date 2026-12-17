import React from 'react';
import { Note, CalendarEvent } from '../types.ts';
import { XIcon, NotebookIcon, CalendarIcon } from './icons.tsx';
import { NavigationTarget } from '../App.tsx';
import { LinkifiedText } from './Shared.tsx';

interface SearchProps {
    query: string;
    results: {
        notes: Note[];
        events: CalendarEvent[];
    };
    isLoading: boolean;
    onClose: () => void;
    onNavigate: (target: NonNullable<NavigationTarget>) => void;
}

export const Search: React.FC<SearchProps> = ({ query, results, isLoading, onClose, onNavigate }) => {
    const hasResults = results.notes.length > 0 || results.events.length > 0;

    return (
        <div className="fixed inset-0 bg-black/70 z-40" onClick={onClose}>
            <div 
                className="absolute top-36 sm:top-28 left-1/2 -translate-x-1/2 w-[calc(100%-1rem)] max-w-2xl bg-[var(--card-bg-color)] border border-[var(--border-color)] rounded-lg shadow-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="p-4 border-b border-[var(--border-color)]">
                    <h2 className="font-semibold text-lg text-[var(--header-text-color)]">Search Results for "{query}"</h2>
                </div>
                <div className="max-h-[60vh] overflow-y-auto">
                    {isLoading ? (
                        <p className="p-6 text-center text-[var(--text-color-light)]">Searching...</p>
                    ) : query.length < 2 ? (
                         <p className="p-6 text-center text-[var(--text-color-light)]">Please enter at least 2 characters</p>
                    ) : !hasResults ? (
                        <p className="p-6 text-center text-[var(--text-color-light)]">No results found</p>
                    ) : (
                        <div>
                            {results.notes.length > 0 && (
                                <div className="p-4">
                                    <h3 className="font-bold text-[var(--text-color-light)] uppercase text-sm mb-2 flex items-center gap-2"><NotebookIcon /> Notes</h3>
                                    <ul className="space-y-2">
                                        {results.notes.map(note => (
                                            <li key={`note-${note.id}`} onClick={() => onNavigate({ type: 'note', noteId: note.id, notebookId: note.notebookId })} className="p-3 bg-[var(--card-bg-hover)] hover:bg-brand-blue/10 border border-transparent hover:border-brand-blue/30 rounded-md cursor-pointer">
                                                <p className="font-semibold text-[var(--text-color)]">{note.title}</p>
                                                <p className="text-sm text-[var(--text-color-light)] truncate">{note.content.find(b => b.type === 'text')?.content || 'Media content'}</p>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                            {results.events.length > 0 && (
                                <div className="p-4">
                                    <h3 className="font-bold text-[var(--text-color-light)] uppercase text-sm mb-2 flex items-center gap-2"><CalendarIcon /> Events</h3>
                                     <ul className="space-y-2">
                                        {results.events.map(event => (
                                            <li key={`event-${event.id}`} onClick={() => onNavigate({ type: 'event', date: event.date })} className="p-3 bg-[var(--card-bg-hover)] hover:bg-brand-blue/10 border border-transparent hover:border-brand-blue/30 rounded-md cursor-pointer">
                                                <LinkifiedText text={event.title} className="font-semibold" />
                                                <p className="text-sm text-[var(--text-color-light)]">{new Date(`${event.date}T${event.time || '00:00'}`).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</p>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};