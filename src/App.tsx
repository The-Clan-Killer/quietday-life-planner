import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { Lock, Menu, Search } from 'lucide-react';
import type { TabId } from './types/softhour';
import { NAV_TABS } from './types/softhour';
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
import { QuickSearchModal } from './components/QuickSearchModal';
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
  const { state, isLocked, lockApp } = useSoftHour();
  const { setActionsEl, setSwitcherEl, titleOverride, subtitle } = useHeaderSlot();
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (!isLocked) {
          e.preventDefault();
          setSearchOpen((prev) => !prev);
        }
        return;
      }
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLocked]);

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
              className="sticky top-0 z-20 flex items-center justify-between gap-3 min-h-[60px] px-4 sm:px-6 border-b backdrop-blur-md"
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

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setSearchOpen(true)}
                  aria-label="Quick search"
                  title="Quick search (⌘K / Ctrl+K)"
                  className="inline-flex items-center justify-center gap-1.5 h-9 w-9 sm:w-auto sm:px-2.5 rounded-xl border text-xs font-medium cursor-pointer shrink-0 whitespace-nowrap transition-colors"
                  style={{
                    borderColor: 'var(--border)',
                    background: 'var(--card)',
                    color: 'var(--muted)',
                  }}
                >
                  <Search className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline font-mono text-[11px] opacity-80">⌘K</span>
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
          <QuickSearchModal
            open={searchOpen}
            onClose={() => setSearchOpen(false)}
            onNavigate={setActiveTab}
          />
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
