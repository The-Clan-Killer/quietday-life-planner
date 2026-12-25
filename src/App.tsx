import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { Lock, Menu, Search, Timer } from 'lucide-react';
import type { TabId } from './types/softhour';
import { NAV_TABS, THEMES } from './types/softhour';
import {
  getSearchShortcutSpec,
  getViewShortcutKey,
  isEditableEventTarget,
} from './utils/helpers';
import { SoftHourProvider, useSoftHour } from './store/useSoftHour';
import { Sidebar } from './components/Sidebar';
import { LockScreen } from './components/LockScreen';
import { HeaderProfileMenu } from './components/HeaderProfileMenu';
import {
  ConfirmModal,
  FloatingXpBursts,
  PageTransition,
  ToastViewport,
} from './components/MotionPrimitives';
import { FinanceEntryModal } from './components/FinanceEntryModal';
import { FocusTimerModal, formatFocusMMSS } from './components/FocusTimerModal';
import { QuickSearchModal } from './components/QuickSearchModal';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { WeeklyReviewModal } from './components/WeeklyReviewModal';
import { CompanionReminderOverlay } from './components/CompanionReminderOverlay';
import { HeaderSlotProvider, useHeaderSlot } from './components/HeaderSlot';
import { OfflineIndicator } from './components/PWAControls';
import { TodayView } from './views/TodayView';
import { HabitsView } from './views/HabitsView';
import { TasksView } from './views/TasksView';
import { CalendarView } from './views/CalendarView';
import { FinanceView } from './views/FinanceView';
import { JournalView } from './views/JournalView';
import { WellnessView } from './views/WellnessView';
import { BooksView } from './views/BooksView';
import { VisionView } from './views/VisionView';
import { ProfileView } from './views/ProfileView';
import { SettingsView } from './views/SettingsView';

const AppShell: React.FC = () => {
  const {
    state,
    isLocked,
    lockApp,
    focusTimer,
    openFocusModal,
    navigationTarget,
    clearNavigationTarget,
    toast,
  } = useSoftHour();
  const { setActionsEl, setSwitcherEl, titleOverride, subtitle } = useHeaderSlot();
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const searchShortcut = useMemo(() => getSearchShortcutSpec(), []);
  const notifiedDownloadVerRef = React.useRef<string | null>(null);
  const notifiedReadyVerRef = React.useRef<string | null>(null);

  useEffect(() => {
    const desktop = typeof window !== 'undefined' ? window.quietdayDesktop : undefined;
    if (!desktop?.isDesktop) return;
    document.documentElement.dataset.desktop = 'true';
    const themeMeta = THEMES.find((t) => t.id === state.theme) || THEMES[0];
    void desktop.setTitleBarTheme({
      color: '#00000000',
      symbolColor: themeMeta.text,
    });
  }, [state.theme]);

  useEffect(() => {
    const api = typeof window !== 'undefined' ? window.quietdayUpdater : undefined;
    if (!api) return;
    const handleUpdaterState = (next: {
      status: string;
      availableVersion: string | null;
    }) => {
      if (
        next.status === 'downloading' &&
        next.availableVersion &&
        notifiedDownloadVerRef.current !== next.availableVersion
      ) {
        notifiedDownloadVerRef.current = next.availableVersion;
        toast(`Downloading QuietDay v${next.availableVersion} in the background…`, 'good');
      } else if (
        next.status === 'downloaded' &&
        next.availableVersion &&
        notifiedReadyVerRef.current !== next.availableVersion
      ) {
        notifiedReadyVerRef.current = next.availableVersion;
        toast(`QuietDay v${next.availableVersion} is ready to install`, 'good', {
          label: 'Restart',
          onAction: () => {
            void api.restartAndUpdate();
          },
          durationMs: 10000,
        });
      }
    };
    void api.getState().then(handleUpdaterState);
    return api.onStatus(handleUpdaterState);
  }, [toast]);

  useEffect(() => {
    if (!navigationTarget) return;
    setActiveTab(navigationTarget.tab);
    setMobileOpen(false);
    if (navigationTarget.kind === 'wellness' || navigationTarget.kind === 'settings') {
      clearNavigationTarget(navigationTarget.id);
    }
  }, [clearNavigationTarget, navigationTarget]);

  useEffect(() => {
    const viewByKey = new Map<string, TabId>(
      NAV_TABS.map((t, idx) => [getViewShortcutKey(idx), t.id])
    );

    const onShortcutKeyDown = (e: KeyboardEvent) => {
      if (isLocked) return;
      if (searchShortcut.matches(e)) {
        e.preventDefault();
        e.stopPropagation();
        setShortcutsOpen(false);
        setSearchOpen((prev) => !prev);
        return;
      }

      if (e.repeat || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableEventTarget(e.target)) return;

      if (e.key === '?') {
        if (shortcutsOpen) {
          e.preventDefault();
          setShortcutsOpen(false);
          return;
        }
        if (searchOpen || document.querySelector('[role="dialog"][aria-modal="true"]')) {
          return;
        }
        e.preventDefault();
        setShortcutsOpen(true);
        return;
      }

      if (
        e.shiftKey ||
        shortcutsOpen ||
        searchOpen ||
        document.querySelector('[role="dialog"][aria-modal="true"]')
      ) {
        return;
      }

      const targetTab = viewByKey.get(e.key);
      if (targetTab) {
        e.preventDefault();
        setActiveTab(targetTab);
        setMobileOpen(false);
      }
    };

    const onEscapeKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        setMobileOpen(false);
        setSearchOpen(false);
        setShortcutsOpen(false);
      }
    };

    window.addEventListener('keydown', onShortcutKeyDown, { capture: true });
    window.addEventListener('keydown', onEscapeKeyDown);
    return () => {
      window.removeEventListener('keydown', onShortcutKeyDown, { capture: true });
      window.removeEventListener('keydown', onEscapeKeyDown);
    };
  }, [isLocked, searchOpen, searchShortcut, shortcutsOpen]);

  const currentTitle =
    titleOverride ||
    (activeTab === 'profile'
      ? 'Profile'
      : NAV_TABS.find((t) => t.id === activeTab)?.label || 'Today');

  const renderView = () => {
    switch (activeTab) {
      case 'today':
        return <TodayView onNavigate={setActiveTab} />;
      case 'habits':
        return <HabitsView />;
      case 'tasks':
        return <TasksView />;
      case 'calendar':
        return <CalendarView />;
      case 'finance':
        return <FinanceView />;
      case 'journal':
        return <JournalView />;
      case 'wellness':
        return <WellnessView />;
      case 'books':
        return <BooksView />;
      case 'vision':
        return <VisionView />;
      case 'profile':
        return <ProfileView />;
      case 'settings':
        return <SettingsView onOpenProfile={() => setActiveTab('profile')} />;
      default:
        return <TodayView onNavigate={setActiveTab} />;
    }
  };

  return (
    <div className="flex min-h-screen w-full" style={{ background: 'var(--bg)' }}>
      {!isLocked && (
        <>
          <Sidebar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            mobileOpen={mobileOpen}
            onCloseMobile={() => setMobileOpen(false)}
          />

          <div className="flex-1 min-w-0 flex flex-col min-h-screen">
            <header
              className="app-drag-region desktop-titlebar-safe-right sticky top-0 z-20 flex items-center justify-between gap-3 min-h-[60px] px-4 sm:px-6 border-b backdrop-blur-md select-none"
              style={{
                background: 'var(--header-bg)',
                borderColor: 'var(--border)',
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Open menu"
                  className="grid md:hidden h-9 w-9 place-items-center rounded-xl border cursor-pointer shrink-0"
                  style={{
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                    background: 'var(--card)',
                  }}
                >
                  <Menu className="h-4.5 w-4.5" />
                </button>
                <h1
                  className="font-display text-base font-bold tracking-tight truncate whitespace-nowrap"
                  style={{ color: 'var(--text)' }}
                >
                  {currentTitle}
                </h1>
                {subtitle && (
                  <span
                    className="hidden md:inline font-mono-num text-xs truncate whitespace-nowrap"
                    style={{ color: 'var(--muted)' }}
                  >
                    · {subtitle}
                  </span>
                )}
              </div>

              <div
                ref={setSwitcherEl}
                className="hidden lg:flex items-center justify-center shrink-0 empty:hidden"
              />

              <div className="flex items-center gap-2 shrink-0 justify-end">
                <div ref={setActionsEl} className="peer flex items-center gap-2 empty:hidden" />

                <span
                  aria-hidden="true"
                  className="h-5 w-px shrink-0 peer-empty:hidden"
                  style={{ background: 'var(--border)' }}
                />

                {focusTimer.active && (
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={openFocusModal}
                    aria-label={`Focus timer ${formatFocusMMSS(focusTimer.remainingSec)}`}
                    title="Open active focus timer"
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-xl border text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap transition-colors"
                    style={{
                      borderColor: focusTimer.running ? 'var(--accent)' : 'var(--border)',
                      background: focusTimer.running ? 'var(--accent-soft)' : 'var(--card)',
                      color: focusTimer.running ? 'var(--accent)' : 'var(--text)',
                    }}
                  >
                    <Timer className="h-3.5 w-3.5 shrink-0" />
                    <span className="font-mono-num">{formatFocusMMSS(focusTimer.remainingSec)}</span>
                  </motion.button>
                )}

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setSearchOpen(true)}
                  aria-label={`Quick search (${searchShortcut.label})`}
                  aria-keyshortcuts={searchShortcut.ariaKeyShortcuts}
                  title={`Quick search (${searchShortcut.label})`}
                  className="inline-flex items-center justify-center gap-1.5 h-9 w-9 sm:min-w-9 sm:w-auto sm:px-2.5 rounded-xl border text-xs font-medium cursor-pointer shrink-0 whitespace-nowrap transition-colors"
                  style={{
                    borderColor: 'var(--border)',
                    background: 'var(--card)',
                    color: 'var(--muted)',
                  }}
                >
                  <Search className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline font-mono text-[11px] opacity-80">
                    {searchShortcut.label}
                  </span>
                </motion.button>

                {state.appLock?.enabled && (
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={lockApp}
                    aria-label="Lock QuietDay"
                    title="Lock QuietDay"
                    className="inline-flex items-center justify-center gap-1.5 h-9 w-9 sm:w-auto sm:px-3 rounded-xl border text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap transition-colors"
                    style={{
                      borderColor: 'var(--border)',
                      background: 'var(--card)',
                      color: 'var(--text)',
                    }}
                  >
                    <Lock className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                    <span className="hidden sm:inline">Lock</span>
                  </motion.button>
                )}

                <HeaderProfileMenu
                  activeTab={activeTab}
                  onSelectTab={setActiveTab}
                  onOpenShortcuts={() => setShortcutsOpen(true)}
                />
              </div>
            </header>

            <main className="w-full max-w-[1100px] mx-auto px-4 sm:px-6 py-4 sm:py-5 flex-1">
              <AnimatePresence mode="wait">
                <PageTransition viewKey={activeTab}>{renderView()}</PageTransition>
              </AnimatePresence>
            </main>
          </div>

          <FloatingXpBursts />
          <FinanceEntryModal />
          <FocusTimerModal />
          <WeeklyReviewModal />
          <QuickSearchModal
            open={searchOpen}
            onClose={() => setSearchOpen(false)}
            onNavigate={setActiveTab}
            onOpenShortcuts={() => setShortcutsOpen(true)}
          />
          <KeyboardShortcutsModal
            open={shortcutsOpen}
            onClose={() => setShortcutsOpen(false)}
          />
          <CompanionReminderOverlay onNavigate={setActiveTab} />
        </>
      )}

      <LockScreen />
      <OfflineIndicator />
      <ToastViewport />
      <ConfirmModal />
    </div>
  );
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <SoftHourProvider>
        <HeaderSlotProvider>
          <AppShell />
        </HeaderSlotProvider>
      </SoftHourProvider>
    </MotionConfig>
  );
}
