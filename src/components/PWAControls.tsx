import React, { useEffect, useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { AnimatedModal } from './MotionPrimitives';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="soft-btn-primary inline-flex items-center gap-2 !text-xs"
      >
        <Download className="h-3.5 w-3.5" />
        <span>Install app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="soft-btn-ghost border inline-flex items-center gap-2 !text-xs"
          style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          <Download className="h-3.5 w-3.5" />
          <span>Install on iOS</span>
        </button>

        <AnimatedModal
          open={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          title="Install QuietDay"
          subtitle="Add QuietDay to your Home Screen for offline use."
          maxWidthClass="max-w-sm"
        >
          <div className="flex flex-col gap-3 text-sm leading-relaxed" style={{ color: 'var(--text)' }}>
            <p>
              1. Tap the <strong>Share</strong> button in your Safari toolbar.
            </p>
            <p>
              2. Scroll down and choose <strong>Add to Home Screen</strong>.
            </p>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="soft-btn-primary !text-xs"
              >
                Done
              </button>
            </div>
          </div>
        </AnimatedModal>
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-[115] inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium shadow-lg backdrop-blur-md"
      style={{
        background: 'color-mix(in srgb, var(--card) 94%, var(--text) 6%)',
        borderColor: 'var(--border)',
        color: 'var(--text)',
      }}
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
      <span>Offline mode — changes are saved locally</span>
    </div>
  );
};
