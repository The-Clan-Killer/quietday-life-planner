import React, { Suspense } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  Check,
  Clock,
  Droplet,
  ExternalLink,
  Moon,
  X,
} from 'lucide-react';
import type { TabId } from '../types/softhour';
import { COMPANION_3D_LIST } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import { SleepCompanionArt } from './SleepCompanionArt';

const Companion3DCanvas = React.lazy(() =>
  import('./Companion3DCanvas').then((m) => ({ default: m.Companion3DCanvas }))
);

interface CompanionReminderOverlayProps {
  onNavigate: (tab: TabId) => void;
}

const REACTION_LABEL: Record<string, string> = {
  idle: 'Ready',
  thirsty: 'Thirsty',
  happy: 'Hydrated',
  celebrate: 'Goal reached',
  sleepy: 'Sleepy',
  disappointed: 'Waiting',
  alert: 'Coming up',
};

const STAGE_BG: Record<string, string> = {
  thirsty: 'linear-gradient(180deg, rgba(56,189,248,0.14) 0%, rgba(148,163,184,0.08) 100%)',
  happy: 'linear-gradient(180deg, rgba(56,189,248,0.2) 0%, rgba(34,197,94,0.1) 100%)',
  celebrate: 'linear-gradient(180deg, rgba(245,158,11,0.22) 0%, rgba(34,197,94,0.16) 100%)',
  sleepy: 'linear-gradient(180deg, rgba(49,46,129,0.28) 0%, rgba(99,102,241,0.1) 100%)',
  disappointed: 'linear-gradient(180deg, rgba(100,116,139,0.18) 0%, rgba(100,116,139,0.06) 100%)',
  alert: 'linear-gradient(180deg, rgba(245,158,11,0.16) 0%, rgba(79,70,229,0.08) 100%)',
  idle: 'linear-gradient(180deg, rgba(79,70,229,0.1) 0%, rgba(148,163,184,0.05) 100%)',
};

export const CompanionReminderOverlay: React.FC<CompanionReminderOverlayProps> = ({
  onNavigate,
}) => {
  const {
    state,
    activeReminders,
    drinkFromReminder,
    snoozeReminder,
    dismissReminder,
    toggleTask,
    setNavigationTarget,
  } = useSoftHour();

  const current = activeReminders[0] || null;
  const companionId = state.reminders?.companion3D || 'cat';
  const companionMeta =
    COMPANION_3D_LIST.find((c) => c.id === companionId) || COMPANION_3D_LIST[0];

  const handleOpenTarget = () => {
    if (!current) return;
    if (current.kind === 'sleep' || current.kind === 'wake') {
      onNavigate('wellness');
      dismissReminder(current.id);
      return;
    }
    if (current.kind === 'event' && current.targetId) {
      setNavigationTarget({
        tab: 'calendar',
        kind: 'event',
        itemId: current.targetId,
        date: current.date,
      });
      onNavigate('calendar');
      dismissReminder(current.id);
      return;
    }
    if (current.kind === 'task' && current.targetId) {
      setNavigationTarget({
        tab: 'tasks',
        kind: 'task',
        itemId: current.targetId,
      });
      onNavigate('tasks');
      dismissReminder(current.id);
    }
  };

  const handleCompleteTask = () => {
    if (!current?.targetId) return;
    toggleTask(current.targetId);
    dismissReminder(current.id);
  };

  return (
    <AnimatePresence>
      {current && (
        <motion.aside
          key={current.id}
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.96 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          role="region"
          aria-live="polite"
          aria-label="Reminder notification"
          className="fixed bottom-4 right-4 z-40 w-[min(336px,calc(100vw-2rem))] rounded-2xl border shadow-xl overflow-hidden"
          style={{
            background: 'var(--card)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          {/* Compact header row + 3D character showcase */}
          <div className="flex items-stretch gap-3 p-3">
            <div
              className="relative h-24 w-24 shrink-0 rounded-xl overflow-hidden border"
              style={{
                background: STAGE_BG[current.reaction] || STAGE_BG.idle,
                borderColor: 'var(--border)',
              }}
            >
              <Suspense
                fallback={
                  <div className="w-full h-full grid place-items-center">
                    <SleepCompanionArt
                      companion={companionId}
                      hours={
                        current.reaction === 'sleepy' || current.reaction === 'disappointed'
                          ? 3
                          : current.reaction === 'thirsty'
                          ? 5.5
                          : 8.5
                      }
                      size={66}
                    />
                  </div>
                }
              >
                <Companion3DCanvas
                  companion={companionId}
                  reaction={current.reaction}
                  sizeLabel={`${companionMeta.name} ${REACTION_LABEL[current.reaction] || ''}`}
                />
              </Suspense>
            </div>

            <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-medium truncate"
                    style={{ color: 'var(--muted)' }}
                  >
                    {companionMeta.name}
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    {REACTION_LABEL[current.reaction] || 'Reminder'}
                    {activeReminders.length > 1 && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono-num">+{activeReminders.length - 1}</span>
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      dismissReminder(current.id, {
                        showDisappointed: current.kind === 'water' && !current.dismissing,
                      })
                    }
                    aria-label="Dismiss reminder"
                    className="grid h-6 w-6 place-items-center rounded-lg cursor-pointer shrink-0 transition-colors hover:opacity-80"
                    style={{ color: 'var(--muted)', background: 'var(--surface-2)' }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <h3 className="text-sm font-bold leading-snug mt-1 line-clamp-2">
                  {current.title}
                </h3>
                <p
                  className="font-mono-num text-xs mt-0.5 truncate"
                  style={{ color: 'var(--muted)' }}
                >
                  {current.subtitle}
                </p>
              </div>
            </div>
          </div>

          {/* Action bar */}
          {!current.dismissing && (
            <div
              className="flex items-center gap-2 px-3 py-2.5 border-t"
              style={{ borderColor: 'var(--border)', background: 'var(--surface-2)' }}
            >
              {current.kind === 'water' && (
                <>
                  <button
                    type="button"
                    onClick={() => drinkFromReminder(current.id)}
                    className="soft-btn-primary inline-flex items-center justify-center gap-1.5 text-xs px-3 py-1.5 whitespace-nowrap shrink-0"
                  >
                    <Droplet className="h-3.5 w-3.5" />
                    <span>+1 Drink</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => snoozeReminder(current.id, 15)}
                    className="soft-btn-ghost border inline-flex items-center justify-center gap-1 text-xs px-2.5 py-1.5 whitespace-nowrap shrink-0"
                    style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--card)' }}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    <span>Snooze 15m</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => dismissReminder(current.id, { showDisappointed: true })}
                    className="soft-btn-ghost text-xs ml-auto px-2 py-1.5 whitespace-nowrap shrink-0"
                    style={{ color: 'var(--muted)' }}
                  >
                    Not now
                  </button>
                </>
              )}

              {(current.kind === 'sleep' || current.kind === 'wake') && (
                <>
                  <button
                    type="button"
                    onClick={handleOpenTarget}
                    className="soft-btn-primary inline-flex items-center justify-center gap-1.5 text-xs px-3 py-1.5 whitespace-nowrap shrink-0"
                  >
                    <Moon className="h-3.5 w-3.5" />
                    <span>Log sleep</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => snoozeReminder(current.id, 15)}
                    className="soft-btn-ghost border inline-flex items-center justify-center gap-1 text-xs px-2.5 py-1.5 whitespace-nowrap shrink-0"
                    style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--card)' }}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    <span>Snooze 15m</span>
                  </button>
                </>
              )}

              {current.kind === 'task' && (
                <>
                  <button
                    type="button"
                    onClick={handleCompleteTask}
                    className="soft-btn-primary inline-flex items-center justify-center gap-1.5 text-xs px-3 py-1.5 whitespace-nowrap shrink-0"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Mark done</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenTarget}
                    className="soft-btn-ghost border inline-flex items-center justify-center gap-1 text-xs px-2.5 py-1.5 whitespace-nowrap shrink-0"
                    style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--card)' }}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => snoozeReminder(current.id, 10)}
                    className="soft-btn-ghost text-xs ml-auto px-2 py-1.5 whitespace-nowrap shrink-0"
                    style={{ color: 'var(--muted)' }}
                  >
                    10m
                  </button>
                </>
              )}

              {current.kind === 'event' && (
                <>
                  <button
                    type="button"
                    onClick={handleOpenTarget}
                    className="soft-btn-primary inline-flex items-center justify-center gap-1.5 text-xs px-3 py-1.5 whitespace-nowrap shrink-0"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    <span>Open</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => snoozeReminder(current.id, 10)}
                    className="soft-btn-ghost border inline-flex items-center justify-center gap-1 text-xs px-2.5 py-1.5 whitespace-nowrap shrink-0"
                    style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--card)' }}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    <span>Snooze 10m</span>
                  </button>
                </>
              )}
            </div>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
