import React from 'react';
import { XIcon } from './icons.tsx';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'fullscreen';
}

export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children, size = 'md' }) => {
  if (!isOpen) return null;

  const sizeClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-2xl',
    fullscreen: 'max-w-7xl w-[95vw] h-[90vh] flex flex-col'
  };

  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex justify-center items-center p-2 sm:p-4" onClick={onClose}>
      <div className={`bg-[var(--card-bg-color)] border border-[var(--border-color)] rounded-lg shadow-xl w-full max-h-[90dvh] flex flex-col ${sizeClasses[size]}`} onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center p-4 border-b border-[var(--border-color)] flex-shrink-0">
          <h2 className="text-xl font-semibold text-[var(--header-text-color)]">{title}</h2>
          <button onClick={onClose} className="text-[var(--text-color-light)] hover:text-brand-blue transition-colors">
            <XIcon />
          </button>
        </div>
        <div className="p-2 sm:p-6 flex-grow overflow-auto">
          {children}
        </div>
      </div>
    </div>
  );
};