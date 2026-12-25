import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Calendar,
  CheckSquare,
  ChevronLeft,
  Flame,
  NotebookPen,
  Settings,
  Sun,
  Target,
  Wallet,
  Wind,
  X,
} from 'lucide-react';
import type { TabId } from '../types/softhour';
import { NAV_TABS } from '../types/softhour';
import { getViewShortcutKey } from '../utils/helpers';
import { useSoftHour } from '../store/useSoftHour';
import { calmSpring } from './MotionPrimitives';

const TAB_ICONS: Record<TabId, React.ComponentType<{ className?: string }>> = {
  today: Sun,
  habits: Flame,
  tasks: CheckSquare,
  calendar: Calendar,
  finance: Wallet,
  journal: NotebookPen,
  wellness: Wind,
  books: BookOpen,
  vision: Target,
  profile: Sun,
  settings: Settings,
};

interface SidebarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const BrandSunMark: React.FC = () => (
  <svg
    className="h-5.5 w-5.5 shrink-0"
    style={{ color: 'var(--accent)' }}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="4.5" fill="currentColor" stroke="none" />
    <line x1="12" y1="2" x2="12" y2="4.5" />
    <line x1="12" y1="19.5" x2="12" y2="22" />
    <line x1="2" y1="12" x2="4.5" y2="12" />
    <line x1="19.5" y1="12" x2="22" y2="12" />
    <line x1="4.9" y1="4.9" x2="6.7" y2="6.7" />
    <line x1="17.3" y1="17.3" x2="19.1" y2="19.1" />
    <line x1="4.9" y1="19.1" x2="6.7" y2="17.3" />
    <line x1="17.3" y1="6.7" x2="19.1" y2="4.9" />
  </svg>
);

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
}) => {
  const { state, toggleCollapsed } = useSoftHour();
  const collapsed = state.collapsed;

  const renderNavItems = (isMobile = false) => (
    <nav className="flex-1 overflow-y-auto px-2.5 py-3 flex flex-col gap-1" aria-label="Primary">
      {NAV_TABS.map((item, idx) => {
        const Icon = TAB_ICONS[item.id];
        const isActive = activeTab === item.id;
        const showLabel = isMobile || !collapsed;
        const shortcutKey = getViewShortcutKey(idx);
        return (
          <button
            key={item.id}
            type="button"
            title={`${item.label} (${shortcutKey})`}
            aria-keyshortcuts={shortcutKey}
            onClick={() => {
              onSelectTab(item.id);
              if (isMobile) onCloseMobile();
            }}
            className={`relative flex items-center rounded-xl text-sm font-medium cursor-pointer transition-colors whitespace-nowrap ${
              showLabel ? 'gap-3 px-3 py-2.5 justify-start' : 'justify-center p-2.5'
            }`}
            style={{
              color: isActive ? '#ffffff' : 'var(--text)',
            }}
          >
            {isActive && (
              <motion.span
                layoutId={isMobile ? 'mobile-nav-pill' : 'desktop-nav-pill'}
                className="absolute inset-0 rounded-xl"
                style={{ background: 'var(--accent)' }}
                transition={calmSpring}
              />
            )}
            {!isActive && (
              <span
                className="absolute inset-0 rounded-xl opacity-0 hover:opacity-100 transition-opacity"
                style={{ background: 'var(--accent-soft)' }}
              />
            )}
            <Icon className="relative z-10 h-4.5 w-4.5 shrink-0" />
            {showLabel && <span className="relative z-10 truncate">{item.label}</span>}
          </button>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <motion.aside
        className="hidden md:flex flex-col shrink-0 h-screen sticky top-0 border-r z-30 select-none"
        style={{
          background: 'var(--card)',
          borderColor: 'var(--border)',
        }}
        animate={{ width: collapsed ? 72 : 244 }}
        transition={calmSpring}
      >
        <div
          className={`app-drag-region flex items-center min-h-[60px] border-b ${
            collapsed ? 'justify-center px-2 gap-1' : 'justify-between px-4 gap-2'
          }`}
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2 min-w-0 overflow-hidden">
            <BrandSunMark />
            <AnimatePresence initial={false}>
              {!collapsed && (
                <motion.span
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 'auto' }}
                  exit={{ opacity: 0, width: 0 }}
                  transition={{ duration: 0.18 }}
                  className="font-display text-lg font-extrabold tracking-tight whitespace-nowrap overflow-hidden"
                  style={{ color: 'var(--text)' }}
                >
                  Quiet<span style={{ color: 'var(--accent)' }}>Day</span>
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          <button
            type="button"
            onClick={toggleCollapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="grid h-7 w-7 place-items-center rounded-lg border transition-colors cursor-pointer shrink-0"
            style={{
              borderColor: 'var(--border)',
              color: 'var(--muted)',
              background: 'transparent',
            }}
          >
            <motion.span
              animate={{ rotate: collapsed ? 180 : 0 }}
              transition={calmSpring}
              className="flex items-center justify-center"
            >
              <ChevronLeft className="h-4 w-4" />
            </motion.span>
          </button>
        </div>

        {renderNavItems(false)}
      </motion.aside>

      {/* Mobile slide-over drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <motion.div
              className="absolute inset-0 bg-black/45 backdrop-blur-xs"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={onCloseMobile}
            />
            <motion.aside
              className="absolute left-0 top-0 bottom-0 flex w-[min(280px,82vw)] flex-col border-r shadow-2xl"
              style={{
                background: 'var(--card)',
                borderColor: 'var(--border)',
              }}
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={calmSpring}
            >
              <div
                className="app-drag-region flex items-center justify-between min-h-[60px] px-4 border-b"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-2">
                  <BrandSunMark />
                  <span
                    className="font-display text-lg font-extrabold tracking-tight"
                    style={{ color: 'var(--text)' }}
                  >
                    Quiet<span style={{ color: 'var(--accent)' }}>Day</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Close navigation menu"
                  className="grid h-8 w-8 place-items-center rounded-lg cursor-pointer"
                  style={{ color: 'var(--muted)' }}
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>
              {renderNavItems(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
