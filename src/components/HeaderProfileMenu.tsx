import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Keyboard, Lock, Settings, User } from 'lucide-react';
import type { TabId } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import { isSafeImageUrl, levelFromXP } from '../utils/helpers';
import { AnimatedProgressBar, calmSpring } from './MotionPrimitives';

interface HeaderProfileMenuProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenShortcuts: () => void;
}

export const HeaderProfileMenu: React.FC<HeaderProfileMenuProps> = ({
  activeTab,
  onSelectTab,
  onOpenShortcuts,
}) => {
  const { state, lockApp } = useSoftHour();
  const [open, setOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const profileName = (state.profile?.name || '').trim();
  const profileAvatar = (state.profile?.avatar || '').trim();
  const lv = levelFromXP(state.xp);
  const xpPct = state.xp % 100;
  const appLockEnabled = Boolean(state.appLock?.enabled);

  useEffect(() => {
    setAvatarFailed(false);
  }, [profileAvatar]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const showAvatar =
    Boolean(profileAvatar) && isSafeImageUrl(profileAvatar) && !avatarFailed;
  const initials = profileName
    ? profileName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || '')
        .join('')
    : '';

  const renderAvatar = (sizeClass: string, textClass: string, iconClass: string) => (
    <span
      className={`${sizeClass} shrink-0 rounded-full overflow-hidden grid place-items-center font-display font-bold`}
      style={{
        background: 'var(--surface-2)',
        color: 'var(--text)',
      }}
    >
      {showAvatar ? (
        <img
          src={profileAvatar}
          alt={profileName || 'Profile'}
          referrerPolicy="no-referrer"
          onError={() => setAvatarFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : initials ? (
        <span className={textClass}>{initials}</span>
      ) : (
        <User className={iconClass} style={{ color: 'var(--muted)' }} />
      )}
    </span>
  );

  const navigate = (tab: TabId) => {
    setOpen(false);
    onSelectTab(tab);
  };

  return (
    <div ref={wrapRef} className="relative shrink-0 select-none">
      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={profileName ? `${profileName} menu` : 'Profile menu'}
        title={profileName ? `${profileName} · Lv ${lv}` : `Profile · Lv ${lv}`}
        className="grid h-9 w-9 place-items-center rounded-full border-2 cursor-pointer transition-colors overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        style={{
          borderColor: open || activeTab === 'profile' ? 'var(--accent)' : 'var(--border)',
          background: 'var(--card)',
        }}
      >
        {renderAvatar('h-full w-full', 'text-xs', 'h-4 w-4')}
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label="Account menu"
            initial={{ opacity: 0, y: 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ ...calmSpring, duration: 0.18 }}
            className="soft-card absolute right-0 top-[calc(100%+8px)] z-50 w-60 p-3 shadow-xl flex flex-col gap-2.5 select-none"
            style={{ background: 'var(--card)' }}
          >
            {/* Account & XP summary */}
            <div className="flex flex-col gap-2 px-1 pt-0.5 pb-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="rounded-full border overflow-hidden shrink-0"
                  style={{ borderColor: 'var(--border)' }}
                >
                  {renderAvatar('h-10 w-10', 'text-sm', 'h-4.5 w-4.5')}
                </div>
                <div className="min-w-0 flex-1">
                  <div
                    className="font-display text-sm font-bold truncate leading-tight"
                    style={{ color: 'var(--text)' }}
                  >
                    {profileName || 'Profile'}
                  </div>
                  <div
                    className="font-mono-num text-[11px] truncate mt-0.5"
                    style={{ color: 'var(--muted)' }}
                  >
                    Lv {lv} · {state.xp} XP
                  </div>
                </div>
              </div>
              <AnimatedProgressBar percent={xpPct} height={5} />
            </div>

            <div className="h-px w-full" style={{ background: 'var(--border)' }} />

            {/* Menu actions */}
            <div className="flex flex-col gap-0.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => navigate('profile')}
                className="flex items-center gap-2.5 w-full rounded-lg px-2.5 py-2 text-sm font-medium text-left cursor-pointer transition-colors hover:bg-[var(--surface-2)]"
                style={{
                  color: activeTab === 'profile' ? 'var(--accent)' : 'var(--text)',
                }}
              >
                <User className="h-4 w-4 shrink-0" />
                <span>Profile</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => navigate('settings')}
                className="flex items-center gap-2.5 w-full rounded-lg px-2.5 py-2 text-sm font-medium text-left cursor-pointer transition-colors hover:bg-[var(--surface-2)]"
                style={{
                  color: activeTab === 'settings' ? 'var(--accent)' : 'var(--text)',
                }}
              >
                <Settings className="h-4 w-4 shrink-0" />
                <span>Settings</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onOpenShortcuts();
                }}
                className="flex items-center gap-2.5 w-full rounded-lg px-2.5 py-2 text-sm font-medium text-left cursor-pointer transition-colors hover:bg-[var(--surface-2)]"
                style={{ color: 'var(--text)' }}
              >
                <Keyboard className="h-4 w-4 shrink-0" />
                <span>Keyboard shortcuts</span>
                <kbd
                  className="ml-auto inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded border font-mono text-[10px] font-semibold"
                  style={{
                    background: 'var(--surface-2)',
                    borderColor: 'var(--border)',
                    color: 'var(--muted)',
                  }}
                >
                  ?
                </kbd>
              </button>

              {appLockEnabled && (
                <>
                  <div className="h-px w-full my-1" style={{ background: 'var(--border)' }} />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      lockApp();
                    }}
                    className="flex items-center gap-2.5 w-full rounded-lg px-2.5 py-2 text-sm font-medium text-left cursor-pointer transition-colors hover:bg-[var(--surface-2)]"
                    style={{ color: 'var(--text)' }}
                  >
                    <Lock className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                    <span>Lock QuietDay</span>
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
