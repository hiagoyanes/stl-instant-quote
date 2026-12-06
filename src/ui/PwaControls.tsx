import { useEffect, useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import type { Messages } from '../i18n/messages';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Tracks browser online/offline state cleanly for offline-first PWA UX.
 */
export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const standaloneMedia = window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone =
    'standalone' in window.navigator &&
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return standaloneMedia || iosStandalone;
}

function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return isIos && isSafari;
}

interface PwaInstallButtonProps {
  messages: Messages;
}

export function PwaInstallButton({ messages }: PwaInstallButtonProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState<boolean>(() => isRunningStandalone());
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [showIosOption] = useState<boolean>(() => !isRunningStandalone() && isIosSafari());

  useEffect(() => {
    if (installed) return;

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [installed]);

  if (installed || (!deferredPrompt && !showIosOption)) {
    return null;
  }

  const handleClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    if (showIosOption) {
      setIosGuideOpen(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className="inline-flex h-[44px] lg:h-[36px] items-center gap-1.5 rounded-[6px] border border-[#FED7AA] bg-[#FFF7ED] px-2.5 lg:px-3 text-xs font-semibold text-[#C2410C] transition-colors hover:bg-[#FFEDD5] whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">{messages.header.installApp}</span>
      </button>

      {iosGuideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4"
        >
          <div className="w-full max-w-sm rounded-[8px] border border-[#E2E8F0] bg-white p-5 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Share className="h-4 w-4 text-[#C2410C]" aria-hidden="true" />
                <h2 id="ios-install-title" className="text-sm font-bold text-[#0F172A]">
                  {messages.header.iosInstallTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIosGuideOpen(false)}
                aria-label={messages.header.iosInstallClose}
                className="rounded p-1 text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-3 space-y-2 text-xs leading-relaxed text-[#475569]">
              <p>{messages.header.iosInstallStep1}</p>
              <p>{messages.header.iosInstallStep2}</p>
            </div>
            <button
              type="button"
              onClick={() => setIosGuideOpen(false)}
              className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-[6px] bg-[#C2410C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9A3412] cursor-pointer"
            >
              {messages.header.iosInstallClose}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

interface OfflineIndicatorProps {
  isOffline: boolean;
  messages: Messages;
}

export function OfflineIndicator({ isOffline, messages }: OfflineIndicatorProps) {
  if (!isOffline) return null;

  return (
    <span
      role="status"
      aria-live="polite"
      className="inline-flex h-[32px] lg:h-[30px] items-center gap-1.5 rounded-[6px] border border-[#CBD5E1] bg-[#F1F5F9] px-2.5 text-[11px] font-semibold text-[#475569] whitespace-nowrap shrink-0"
    >
      <WifiOff className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
      <span>{messages.header.offlineBadge}</span>
    </span>
  );
}
