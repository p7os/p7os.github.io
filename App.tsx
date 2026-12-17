import React, { useState, useEffect, useCallback, useRef } from 'react';
import { NotesView } from './components/NotesView.tsx';
import { EventsView } from './components/EventsView.tsx';
import { AboutView } from './components/AboutView.tsx';
import { DataSyncView } from './components/DataSyncView.tsx';
import { Search } from './components/Search.tsx';
import { InstallPrompt } from './components/InstallPrompt.tsx';
import { MenuIcon, CalendarIcon, InfoIcon, SyncIcon, SearchIcon, SunIcon, MoonIcon, XIcon } from './components/icons.tsx';
import { EntityId, Note, CalendarEvent } from './types.ts';
import { initDB, getAllNotes, getEvents, updateEvent } from './services/db.ts';
import { useToast } from './components/Toast.tsx';

type View = 'notes' | 'events' | 'sync' | 'about';
type Theme = 'light' | 'dark';

export type NavigationTarget = {
  type: 'note';
  noteId: EntityId;
  notebookId: EntityId;
} | {
  type: 'event';
  date: string;
} | null;


const useDebounce = (value: string, delay: number) => {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);
  return debouncedValue;
};


const App: React.FC = () => {
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<View>('events');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchResults, setSearchResults] = useState<{ notes: Note[], events: CalendarEvent[] }>({ notes: [], events: [] });
  const [isLoadingSearch, setIsLoadingSearch] = useState(false);
  const [navigationTarget, setNavigationTarget] = useState<NavigationTarget>(null);
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('theme') as Theme) || 'dark');
  const [eventsVersion, setEventsVersion] = useState(0);
  const [reminderVersion, setReminderVersion] = useState(0);
  const isCheckingRemindersRef = useRef(false);
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const { addToast } = useToast();

  useEffect(() => {
    window.scrollTo(0, 0);
    // Unhappy Path Handling: Catch initialization errors (like Private Mode blocks)
    initDB()
      .then(ready => {
        if (ready) setDbReady(true);
      })
      .catch(error => {
        console.error("Critical DB Init Error:", error);
        setDbError(error.message || "Failed to initialize local storage.");
      });
  }, []);

  const runReminderCheck = useCallback(async () => {
    if (!dbReady || isCheckingRemindersRef.current) return;
    isCheckingRemindersRef.current = true;
    try {
      const allEvents = await getEvents();
      const now = new Date();
      let anyTriggered = false;

      for (const event of allEvents) {
        if (!event.notified && event.date && event.time) {
          const eventDateTime = new Date(`${event.date}T${event.time}`);
          if (Number.isNaN(eventDateTime.getTime())) continue;
          const oneHourBefore = new Date(eventDateTime.getTime() - 60 * 60 * 1000);
          if (now >= oneHourBefore && now < eventDateTime) {
            if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
              try {
                new Notification('Event Reminder', {
                  body: `Your event "${event.title}" is in 1 hour.`,
                });
              } catch {
                addToast(`Reminder: "${event.title}" in 1 hour`, 'info');
              }
            } else {
              addToast(`Reminder: "${event.title}" at ${event.time}`, 'info');
            }
            await updateEvent({ ...event, notified: true });
            anyTriggered = true;
          }
        }
      }

      if (anyTriggered) {
        setReminderVersion(v => v + 1);
      }
    } catch (error) {
      console.error('Error checking event reminders:', error);
    } finally {
      isCheckingRemindersRef.current = false;
    }
  }, [dbReady, addToast]);

  useEffect(() => {
    if (!dbReady) return;

    runReminderCheck();
    const intervalId = setInterval(runReminderCheck, 60 * 1000);
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        runReminderCheck();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [dbReady, eventsVersion, runReminderCheck]);

  useEffect(() => {
    const handleControllerChange = () => {
      addToast(
        "A new version is available!",
        "info",
        {
          label: "Refresh",
          onClick: () => window.location.reload()
        }
      );
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
    }

    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      }
    };
  }, [addToast]);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove(theme === 'dark' ? 'light' : 'dark');
    root.classList.add(theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prevTheme => prevTheme === 'light' ? 'dark' : 'light');
  };

  const performSearch = useCallback(async (query: string) => {
      if (!dbReady) return;

      if (query.length < 2) {
        setSearchResults({ notes: [], events: [] });
        setIsLoadingSearch(false);
        return;
      }
      setIsLoadingSearch(true);
      const lowerCaseQuery = query.toLowerCase();
      
      const allNotes = await getAllNotes();
      const matchingNotes = allNotes.filter(note => 
        note.title.toLowerCase().includes(lowerCaseQuery) || 
        note.content.some(block => block.type === 'text' && block.content.toLowerCase().includes(lowerCaseQuery))
      );

      const allEvents = await getEvents();
      const matchingEvents = allEvents.filter(event => 
          event.title.toLowerCase().includes(lowerCaseQuery)
      );

      setSearchResults({ notes: matchingNotes, events: matchingEvents });
      setIsLoadingSearch(false);
  }, [dbReady]);

  useEffect(() => {
    if(debouncedSearchQuery) {
      performSearch(debouncedSearchQuery);
    } else {
      setSearchResults({ notes: [], events: [] });
    }
  }, [debouncedSearchQuery, performSearch]);

  const handleNavigate = (target: NonNullable<NavigationTarget>) => {
    setNavigationTarget(target);
    setIsSearchOpen(false);
    setSearchQuery('');
  };

  useEffect(() => {
    if (navigationTarget) {
      if (navigationTarget.type === 'note') {
        setActiveView('notes');
      } else if (navigationTarget.type === 'event') {
        setActiveView('events');
      }
    }
  }, [navigationTarget]);


  const NavButton = ({ view, label, icon }: { view: View; label: string; icon: React.ReactNode }) => (
    <button
      onClick={() => setActiveView(view)}
      className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-2 sm:px-3 py-2 rounded-lg transition-colors duration-200 text-sm flex-grow sm:flex-grow-0 ${
        activeView === view
          ? 'bg-brand-blue text-white'
          : 'bg-transparent text-[var(--text-color-light)] hover:bg-[var(--button-hover-bg)]'
      }`}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );

  // Render Error View if DB blocked
  if (dbError) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md bg-[var(--card-bg-color)] border border-red-500 rounded-xl p-8 shadow-2xl">
           <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
              <XIcon className="w-8 h-8 text-red-600" />
           </div>
           <h1 className="text-2xl font-bold text-[var(--header-text-color)] mb-2">Storage Access Blocked</h1>
           <p className="text-[var(--text-color)] mb-6">{dbError}</p>
           <button 
             onClick={() => window.location.reload()} 
             className="bg-brand-blue text-white font-bold py-2 px-6 rounded-lg hover:bg-brand-blue/80 transition-colors"
           >
             Try Again
           </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh w-full flex flex-col items-center p-2 sm:p-4 lg:p-6 font-sans">
      <InstallPrompt />
      <div className="w-full max-w-6xl flex flex-col flex-grow">
        <nav className="flex justify-center items-center w-full gap-2 sm:gap-4 mb-3 sm:mb-6">
          <div className="flex flex-wrap sm:flex-nowrap justify-between sm:justify-center items-center w-full max-w-2xl bg-[var(--card-bg-color)] border border-[var(--border-color)] rounded-xl p-1.5 sm:p-1 gap-1 sm:gap-2 shadow-lg">
            <NavButton view="events" label="Events" icon={<CalendarIcon />} />
            <NavButton view="notes" label="Notes" icon={<MenuIcon />} />
            <NavButton view="sync" label="Sync" icon={<SyncIcon />} />
            <NavButton view="about" label="About" icon={<InfoIcon />} />
             <div className="relative w-full sm:w-auto sm:flex-grow order-last sm:order-none mt-1 sm:mt-0 sm:mx-2">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--text-color-light)]" />
                <input
                    type="text"
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onFocus={() => setIsSearchOpen(true)}
                    className="w-full bg-[var(--input-bg)] text-[var(--text-color)] border border-[var(--border-color)] rounded-md py-1.5 sm:py-2 pl-10 pr-4 focus:ring-2 focus:ring-brand-blue focus:outline-none placeholder:text-[var(--text-color-light)]"
                />
            </div>
             <button onClick={toggleTheme} className="p-2 rounded-full text-[var(--text-color-light)] hover:bg-[var(--button-hover-bg)] transition-colors flex-shrink-0">
                {theme === 'light' ? <MoonIcon /> : <SunIcon />}
            </button>
          </div>
        </nav>
        
        {isSearchOpen && (
            <Search 
                query={searchQuery}
                results={searchResults}
                isLoading={isLoadingSearch}
                onClose={() => {
                  setIsSearchOpen(false)
                  setSearchQuery('')
                }}
                onNavigate={handleNavigate}
            />
        )}


        <main className="bg-[var(--card-bg-color)] border border-[var(--border-color)] p-3 sm:p-6 rounded-2xl shadow-lg flex-grow">
          {activeView === 'notes' && <NotesView navigationTarget={navigationTarget} onNavigationComplete={() => setNavigationTarget(null)} />}
          {activeView === 'events' && (
            <EventsView
              navigationTarget={navigationTarget}
              onNavigationComplete={() => setNavigationTarget(null)}
              reminderVersion={reminderVersion}
              onEventsChanged={() => setEventsVersion(v => v + 1)}
            />
          )}
          {activeView === 'sync' && <DataSyncView />}
          {activeView === 'about' && <AboutView />}
        </main>

        <footer className="text-center mt-3 sm:mt-6 text-[var(--text-color-light)] text-lg">
            <a href="https://ict.pages.dev/" target="_blank" rel="noopener noreferrer" className="text-[var(--brand-link-color)] hover:underline font-bold">
                ict.pages.dev
            </a>
        </footer>
      </div>
    </div>
  );
};

export default App;