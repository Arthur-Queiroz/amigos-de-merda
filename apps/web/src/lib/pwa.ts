import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    listeners.forEach((fn) => fn());
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    listeners.forEach((fn) => fn());
  });
}

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

function isIosSafari(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return isIos && isSafari;
}

export function usePwaInstall() {
  const [, setTick] = useState(0);
  const [standalone, setStandalone] = useState(isRunningStandalone);
  const [showIosHelp, setShowIosHelp] = useState(false);

  useEffect(() => {
    const notify = () => {
      setStandalone(isRunningStandalone());
      setTick((t) => t + 1);
    };
    listeners.add(notify);
    const mq = window.matchMedia('(display-mode: standalone)');
    mq.addEventListener?.('change', notify);
    return () => {
      listeners.delete(notify);
      mq.removeEventListener?.('change', notify);
    };
  }, []);

  const canPromptNatively = !standalone && deferredPrompt !== null;
  const canShowIosGuide = !standalone && !canPromptNatively && isIosSafari();
  const canInstall = canPromptNatively || canShowIosGuide;

  const triggerInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        deferredPrompt = null;
        listeners.forEach((fn) => fn());
      }
      return;
    }
    if (canShowIosGuide) {
      setShowIosHelp(true);
    }
  };

  return {
    canInstall,
    isStandalone: standalone,
    showIosHelp,
    setShowIosHelp,
    triggerInstall,
  };
}
