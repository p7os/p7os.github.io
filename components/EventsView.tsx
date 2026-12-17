import React, { useState, useEffect, useCallback, useRef } from 'react';
import { CalendarEvent } from '../types.ts';
import { initDB, getEvents, addEvent, updateEvent, deleteEvent, restoreEvent } from '../services/db.ts';
import { PlusIcon, TrashIcon, EditIcon } from './icons.tsx';
import { useToast } from './Toast.tsx';
import { NavigationTarget } from '../App.tsx';
import { LinkifiedText } from './Shared.tsx';
import { Modal } from './Modal.tsx';

// Helper function to format a Date object to 'YYYY-MM-DD' in local time, avoiding timezone issues.
const formatDateToYYYYMMDD = (date: Date): string => {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
};

interface EventsViewProps {
  navigationTarget: NavigationTarget;
  onNavigationComplete: () => void;
  reminderVersion?: number;
  onEventsChanged?: () => void;
}

export const EventsView: React.FC<EventsViewProps> = ({
  navigationTarget,
  onNavigationComplete,
  reminderVersion = 0,
  onEventsChanged,
}) => {
    const [dbReady, setDbReady] = useState(false);
    const [currentDate, setCurrentDate] = useState(new Date());
    const [events, setEvents] = useState<CalendarEvent[]>([]);
    const [selectedDate, setSelectedDate] = useState<string>(formatDateToYYYYMMDD(new Date()));
    const [eventTitle, setEventTitle] = useState('');
    const [eventTime, setEventTime] = useState('12:00');
    const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
    const [isEventModalOpen, setIsEventModalOpen] = useState(false);
    const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
    const { addToast } = useToast();
    const eventTitleInputRef = useRef<HTMLTextAreaElement>(null);

    const loadEvents = useCallback(async () => {
        if (!dbReady) return;
        const allEvents = await getEvents();
        setEvents(allEvents);
    }, [dbReady]);

    useEffect(() => {
        initDB().then(() => setDbReady(true));
    }, []);
    
    useEffect(() => {
        if(dbReady) {
            loadEvents();
        }
    }, [dbReady, loadEvents]);

    useEffect(() => {
        if (dbReady && navigationTarget?.type === 'event') {
            const { date } = navigationTarget;
            const [year, month, day] = date.split('-').map(Number);
            setCurrentDate(new Date(year, month - 1, day));
            setSelectedDate(date);
            onNavigationComplete();
        }
    }, [dbReady, navigationTarget, onNavigationComplete]);
    
    useEffect(() => {
        if (dbReady && reminderVersion > 0) {
            loadEvents();
        }
    }, [dbReady, reminderVersion, loadEvents]);

    useEffect(() => {
        if (isEventModalOpen && !editingEvent) {
            // Timeout allows the modal transition to complete before focusing
            setTimeout(() => {
                eventTitleInputRef.current?.focus();
            }, 100);
        }
    }, [isEventModalOpen, editingEvent]);

    const handleDayClick = (date: Date) => {
        const dateStr = formatDateToYYYYMMDD(date);
        setSelectedDate(dateStr);
        // Check if there are events for the clicked day
        const eventsForDay = events.filter(e => e.date === dateStr);
        if (eventsForDay.length === 0) {
            openAddEventModal(); // If no events, open the "add event" modal directly
        }
    };

    const openAddEventModal = () => {
        setEditingEvent(null);
        setEventTitle('');
        setEventTime('12:00');
        setIsEventModalOpen(true);
    };

    const openEditEventModal = (event: CalendarEvent) => {
        setEditingEvent(event);
        setEventTitle(event.title);
        setEventTime(event.time);
        setIsEventModalOpen(true);
    };

    const handlePrevNextMonthDayClick = (date: Date) => {
        setCurrentDate(new Date(date.getFullYear(), date.getMonth(), 1));
        setSelectedDate(formatDateToYYYYMMDD(date));
    };

    const handleSaveEvent = async () => {
        if (!eventTitle || !selectedDate) return;
        const safeTime = eventTime || '12:00';
        requestNotificationPermission();
    
        if (editingEvent) {
            const updatedEvent: CalendarEvent = {
                ...editingEvent,
                date: selectedDate,
                time: safeTime,
                title: eventTitle,
                lastModified: Date.now()
            };
            await updateEvent(updatedEvent);
            setEvents(prev => prev.map(e => e.id === updatedEvent.id ? updatedEvent : e));
            addToast('Event updated', 'success');
        } else {
            const newEventForDb: Omit<CalendarEvent, 'id' | 'lastModified'> = {
                date: selectedDate,
                time: safeTime,
                title: eventTitle,
                notified: false
            };
            const newId = await addEvent(newEventForDb);
            const newEventForState: CalendarEvent = { ...newEventForDb, id: newId, lastModified: Date.now() };
            setEvents(prev => [...prev, newEventForState]);
            addToast('Event added', 'success');
        }
        
        setIsEventModalOpen(false);
        onEventsChanged?.();
    };

    const requestDeleteEvent = () => {
        if (!editingEvent?.id) return;
        setIsDeleteConfirmOpen(true);
    };

    const confirmDeleteEvent = async () => {
        if (!editingEvent?.id) return;
        const deletedEvent = editingEvent;
        await deleteEvent(deletedEvent.id);
        setEvents(prev => prev.filter(e => e.id !== deletedEvent.id));
        setIsDeleteConfirmOpen(false);
        setIsEventModalOpen(false);
        onEventsChanged?.();
        addToast(
            'Event deleted',
            'info',
            {
                label: 'Undo',
                onClick: async () => {
                    await restoreEvent(deletedEvent);
                    setEvents(prev => prev.some(e => e.id === deletedEvent.id) ? prev : [...prev, deletedEvent]);
                    onEventsChanged?.();
                    addToast('Event restored', 'success');
                }
            },
            8000
        );
    };
    
    const requestNotificationPermission = () => {
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
            try {
                const res = Notification.requestPermission();
                if (res && typeof res.catch === 'function') {
                    res.catch(() => {});
                }
            } catch {
                // Ignore Notification permission errors on unsupported browsers
            }
        }
    };

    const goToToday = () => {
        const today = new Date();
        setCurrentDate(today);
        setSelectedDate(formatDateToYYYYMMDD(today));
    };

    const renderCalendar = () => {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        const firstDayOfMonth = new Date(year, month, 1);
        const firstDayOfWeek = firstDayOfMonth.getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const daysInPrevMonth = new Date(year, month, 0).getDate();
        const days = [];

        const today = new Date();
        const todayYear = today.getFullYear();
        const todayMonth = today.getMonth();
        const todayDate = today.getDate();

        for (let i = firstDayOfWeek; i > 0; i--) {
            const day = daysInPrevMonth - i + 1;
            const date = new Date(year, month - 1, day);
            days.push(
                <div key={`prev-${day}`} onClick={() => handlePrevNextMonthDayClick(date)} className="w-full aspect-square flex flex-col items-center justify-center rounded-full cursor-pointer text-[var(--text-color-light)] opacity-50 hover:bg-[var(--card-bg-hover)] transition-colors duration-200">
                    <span className="text-sm sm:text-lg font-medium">{day}</span>
                </div>
            );
        }

        for (let day = 1; day <= daysInMonth; day++) {
            const date = new Date(year, month, day);
            const dateStr = formatDateToYYYYMMDD(date);
            const dayEvents = events.filter(e => e.date === dateStr);
            const isToday = year === todayYear && month === todayMonth && day === todayDate;
            const isSelected = dateStr === selectedDate;
            
            const dayClasses = `w-full aspect-square flex flex-col items-center justify-center rounded-full cursor-pointer transition-colors duration-200 relative
                ${isSelected ? 'bg-brand-blue text-white font-bold' : isToday ? 'border-2 border-brand-blue' : ''}
                ${!isSelected && dayEvents.length > 0 ? 'bg-brand-blue/10 hover:bg-brand-blue/20' : ''}
                ${!isSelected && dayEvents.length === 0 ? 'hover:bg-[var(--card-bg-hover)]' : ''}`;

            days.push(
                <div key={day} onClick={() => handleDayClick(date)} className={dayClasses}>
                    <span className="text-sm sm:text-lg font-medium">{day}</span>
                     {dayEvents.length > 0 && 
                        <div className="absolute bottom-1 w-full flex justify-center items-center gap-1">
                            {dayEvents.slice(0, 3).map((_, i) => <div key={i} className={`w-1.5 h-1.5 ${isSelected ? 'bg-white/70' : 'bg-[var(--header-text-color)] opacity-50'} rounded-full`}></div>)}
                        </div>
                     }
                </div>
            );
        }

        const totalDaysRendered = days.length;
        const remainingDays = 42 - totalDaysRendered;
        for (let i = 1; i <= remainingDays; i++) {
            const day = i;
            const date = new Date(year, month + 1, day);
            days.push(
                <div key={`next-${day}`} onClick={() => handlePrevNextMonthDayClick(date)} className="w-full aspect-square flex flex-col items-center justify-center rounded-full cursor-pointer text-[var(--text-color-light)] opacity-50 hover:bg-[var(--card-bg-hover)] transition-colors duration-200">
                    <span className="text-sm sm:text-lg font-medium">{day}</span>
                </div>
            );
        }
        return days;
    };

    const changeMonth = (delta: number) => {
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + delta, 1));
    };

    const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    
    const [year, month, day] = selectedDate.split('-').map(Number);
    const selectedDateObj = new Date(year, month - 1, day);
    
    const weekday = selectedDateObj.toLocaleDateString('en-US', { weekday: 'long' });
    const fullDate = selectedDateObj.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
    const eventsForSelectedDay = events.filter(e => e.date === selectedDate).sort((a, b) => a.time.localeCompare(b.time));

    return (
        <div className="flex flex-col md:flex-row gap-4 md:gap-6 animate-fade-in-up">
            {/* Left Column: Event List */}
            <div className="w-full md:w-2/5 lg:w-1/3 flex flex-col">
                <div className="flex flex-col flex-grow bg-[var(--bg-color)] border border-[var(--border-color)] rounded-lg p-3 sm:p-4">
                    <h3 className="text-xl font-bold text-[var(--header-text-color)] mb-0.5 sm:mb-1">
                        {weekday}
                    </h3>
                    <p className="text-[var(--text-color-light)] mb-2 sm:mb-3">{fullDate}</p>

                    <button onClick={openAddEventModal} className="w-full mb-2 sm:mb-4 bg-brand-blue text-white font-bold py-2 px-4 rounded-lg flex items-center justify-center gap-2 hover:bg-brand-blue/80 transition-colors">
                        <PlusIcon /> Add Event
                    </button>
                    
                    <div className="flex-grow space-y-2 overflow-y-auto pr-2">
                         {eventsForSelectedDay.length > 0 ? (
                            eventsForSelectedDay.map(event => (
                                <div key={event.id} onClick={() => openEditEventModal(event)} className="group p-2 bg-[var(--card-bg-hover)] rounded-md flex justify-between items-start gap-2 cursor-pointer hover:bg-brand-blue/10">
                                    <div className="flex-grow">
                                        <p className="font-bold text-brand-blue">{event.time}</p>
                                        <LinkifiedText text={event.title} />
                                    </div>
                                    <div className="flex-shrink-0 flex items-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                                        <button onClick={(e) => { e.stopPropagation(); openEditEventModal(event); }} className="p-1 text-[var(--text-color-light)] hover:text-brand-blue" aria-label="Edit event"><EditIcon className="w-5 h-5"/></button>
                                    </div>
                                </div>
                            ))
                        ) : (
                             <p className="text-center text-[var(--text-color-light)] py-2 md:pt-8">No events for this day.</p>
                        )}
                    </div>
                </div>
            </div>
            
            {/* Right Column: Calendar */}
            <div className="w-full md:w-3/5 lg:w-2/3">
                <div className="flex justify-between items-center mb-2 sm:mb-4">
                    <button onClick={() => changeMonth(-1)} className="bg-[var(--button-bg)] hover:bg-[var(--button-hover-bg)] p-2 rounded-lg text-[var(--button-text)]">&lt;</button>
                    <h2 className="text-xl font-bold text-[var(--header-text-color)] text-center">{currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
                    <div className="flex items-center gap-2">
                        <button onClick={goToToday} className="bg-[var(--button-bg)] hover:bg-[var(--button-hover-bg)] text-[var(--button-text)] font-semibold py-2 px-3 rounded-lg text-sm">Today</button>
                        <button onClick={() => changeMonth(1)} className="bg-[var(--button-bg)] hover:bg-[var(--button-hover-bg)] p-2 rounded-lg text-[var(--button-text)]">&gt;</button>
                    </div>
                </div>
                <div className="grid grid-cols-7 text-center text-xs sm:text-base font-semibold text-[var(--text-color-light)] mb-1 sm:mb-2">
                    {daysOfWeek.map(day => <div key={day} className="py-1 sm:py-2">{day}</div>)}
                </div>
                <div className="grid grid-cols-7 gap-1 sm:gap-2">
                    {renderCalendar()}
                </div>
            </div>

            <Modal isOpen={isEventModalOpen} onClose={() => setIsEventModalOpen(false)} title={editingEvent ? 'Edit Event' : 'Add New Event'}>
                <div className="space-y-4">
                     <div>
                        <label className="block text-sm font-medium text-[var(--text-color-light)]">Time</label>
                        <input type="time" value={eventTime} onChange={(e) => setEventTime(e.target.value)} className="mt-1 block w-full bg-[var(--input-bg)] border border-[var(--border-color)] rounded-md shadow-sm focus:ring-brand-blue focus:border-brand-blue text-[var(--text-color)] p-2" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-[var(--text-color-light)]">Event Note</label>
                        <textarea ref={eventTitleInputRef} value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} rows={4} className="mt-1 block w-full bg-[var(--input-bg)] border border-[var(--border-color)] rounded-md shadow-sm focus:ring-brand-blue focus:border-brand-blue text-[var(--text-color)] p-2" />
                    </div>
                    <div className="flex justify-between items-center pt-4 border-t border-[var(--border-color)]">
                        <div>
                        {editingEvent && (
                             <button onClick={requestDeleteEvent} className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg flex items-center gap-2">
                                <TrashIcon /> Delete
                            </button>
                        )}
                        </div>
                        <div className="flex gap-2">
                            <button onClick={() => setIsEventModalOpen(false)} className="bg-[var(--button-secondary-bg)] hover:bg-[var(--button-secondary-hover-bg)] text-[var(--button-secondary-text)] font-bold py-2 px-4 rounded-lg">
                                Cancel
                            </button>
                             <button onClick={handleSaveEvent} className="bg-brand-blue hover:bg-brand-blue/80 text-white font-bold py-2 px-4 rounded-lg">
                                {editingEvent ? 'Save Changes' : 'Add Event'}
                            </button>
                        </div>
                    </div>
                </div>
            </Modal>

            <Modal isOpen={isDeleteConfirmOpen} onClose={() => setIsDeleteConfirmOpen(false)} title="Delete Event?" size="sm">
                <div className="space-y-4">
                    <p className="text-[var(--text-color)]">
                        Are you sure you want to delete this event?
                    </p>
                    <div className="flex justify-end gap-2 pt-4 border-t border-[var(--border-color)]">
                        <button onClick={() => setIsDeleteConfirmOpen(false)} className="bg-[var(--button-secondary-bg)] hover:bg-[var(--button-secondary-hover-bg)] text-[var(--button-secondary-text)] font-bold py-2 px-4 rounded-lg">
                            Cancel
                        </button>
                        <button onClick={confirmDeleteEvent} className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg">
                            Delete
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};