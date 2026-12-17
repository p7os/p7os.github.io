import React, { createContext, useContext, useState, useCallback, ReactNode, useEffect } from 'react';
import { CheckIcon, XIcon, InfoIcon } from './icons.tsx';

type ToastType = 'success' | 'error' | 'info';

interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastMessage {
  id: number;
  message: string;
  type: ToastType;
  action?: ToastAction;
  durationMs?: number;
}

interface ToastContextType {
  addToast: (message: string, type?: ToastType, action?: ToastAction, durationMs?: number) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

let toastCounter = 0;

export const ToastProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((message: string, type: ToastType = 'info', action?: ToastAction, durationMs?: number) => {
    toastCounter += 1;
    const id = Date.now() * 1000 + (toastCounter % 1000);
    setToasts(prevToasts => [...prevToasts, { id, message, type, action, durationMs }]);
  }, []);

  const removeToast = (id: number) => {
    setToasts(prevToasts => prevToasts.filter(toast => toast.id !== id));
  };

  return (
    <ToastContext.Provider value={{ addToast }}>
      {children}
      <div className="fixed bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-[100] space-y-2 sm:w-full max-w-sm">
        {toasts.map(toast => (
          <Toast key={toast.id} toast={toast} onDismiss={() => removeToast(toast.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

const Toast: React.FC<{ toast: ToastMessage; onDismiss: () => void }> = ({ toast, onDismiss }) => {
  useEffect(() => {
    if (toast.action && toast.durationMs === undefined) return; // Keep persistent action toasts unless durationMs is set
    const delay = toast.durationMs ?? 5000;
    const timer = setTimeout(() => {
      onDismiss();
    }, delay);
    return () => clearTimeout(timer);
  }, [onDismiss, toast.action, toast.durationMs]);

  const typeClasses = {
    success: 'bg-brand-blue border-brand-blue/80 text-white',
    error: 'bg-red-600 border-red-500 text-white',
    info: 'bg-[#21262d] border-[#30363d] text-white',
  };

  const Icon = {
    success: <CheckIcon />,
    error: <XIcon />,
    info: <InfoIcon />,
  };

  return (
    <div className={`flex items-center gap-4 p-4 rounded-lg shadow-lg border-b-4 animate-fade-in-up ${typeClasses[toast.type]}`}>
      <div className="flex-shrink-0">{Icon[toast.type]}</div>
      <div className="flex-grow">
        <p className="font-semibold">{toast.message}</p>
        {toast.action && (
          <button
            onClick={() => {
              toast.action?.onClick();
              onDismiss();
            }}
            className="mt-1 font-bold underline hover:no-underline"
          >
            {toast.action.label}
          </button>
        )}
      </div>
      <button onClick={onDismiss} className="ml-auto p-1 rounded-full hover:bg-white/20 flex-shrink-0 self-start">
        <XIcon />
      </button>
    </div>
  );
};