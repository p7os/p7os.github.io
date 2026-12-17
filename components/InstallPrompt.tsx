import React, { useState, useEffect } from 'react';
import { DownloadIcon, XIcon } from './icons.tsx';

// BeforeInstallPromptEvent is not in standard TS libs, so let's define it.
interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export const InstallPrompt: React.FC = () => {
  const [installPromptEvent, setInstallPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isDismissed, setIsDismissed] = useState(sessionStorage.getItem('install_prompt_dismissed') === 'true');

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      // Check if already installed or dismissed this session
      if (window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone || isDismissed) {
          return;
      }
      setInstallPromptEvent(e as BeforeInstallPromptEvent);
      setIsVisible(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, [isDismissed]);

  const handleInstallClick = () => {
    if (!installPromptEvent) return;
    installPromptEvent.prompt();
    installPromptEvent.userChoice.then((choiceResult) => {
      if (choiceResult.outcome === 'accepted') {
        console.log('User accepted the install prompt');
      } else {
        console.log('User dismissed the install prompt');
      }
      setInstallPromptEvent(null);
      setIsVisible(false);
    });
  };

  const handleDismiss = () => {
    setIsVisible(false);
    setIsDismissed(true);
    sessionStorage.setItem('install_prompt_dismissed', 'true');
  };
  
  // Detect iOS and iPadOS (modern iPads report MacIntel with touch points)
  const isIos = (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) && !(window as any).MSStream;

  // Show only if not installed, not dismissed, and is either iOS or the prompt event is ready
  const shouldShow = !isDismissed && 
                     !window.matchMedia('(display-mode: standalone)').matches &&
                     !(window.navigator as any).standalone &&
                     (installPromptEvent || isIos);

  useEffect(() => {
    if (shouldShow && isIos && !installPromptEvent) {
        setIsVisible(true);
    }
  }, [shouldShow, isIos, installPromptEvent]);

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-4 bg-[var(--card-bg-color)] border-t border-[var(--border-color)] shadow-lg animate-fade-in-up">
      <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
        <div className="flex-grow">
          <p className="font-semibold">Get the best experience. Install the app!</p>
          {isIos && !installPromptEvent && <p className="text-sm text-[var(--text-color-light)]">Tap 'Share' then 'Add to Home Screen'.</p>}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {installPromptEvent && (
            <button
              onClick={handleInstallClick}
              className="bg-brand-blue hover:bg-brand-blue/80 text-white font-bold py-2 px-4 rounded-lg flex items-center gap-2"
            >
              <DownloadIcon /> Install
            </button>
          )}
          <button onClick={handleDismiss} className="p-2 rounded-full text-[var(--text-color-light)] hover:bg-[var(--button-hover-bg)]">
            <XIcon />
          </button>
        </div>
      </div>
    </div>
  );
};