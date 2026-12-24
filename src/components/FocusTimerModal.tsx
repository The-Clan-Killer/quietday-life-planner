import React, { useMemo } from 'react';
import { Check, Coffee, Pause, Play, Square, Timer } from 'lucide-react';
import { useSoftHour } from '../store/useSoftHour';
import { pad, sortUrgentOpenTasks, todayKey } from '../utils/helpers';
import { AnimatedModal } from './MotionPrimitives';

const FOCUS_PRESETS: { minutes: number; mode: 'focus' | 'break'; label: string }[] = [
  { minutes: 15, mode: 'focus', label: '15m' },
  { minutes: 25, mode: 'focus', label: '25m' },
  { minutes: 45, mode: 'focus', label: '45m' },
  { minutes: 5, mode: 'break', label: '5m Break' },
];

export function formatFocusMMSS(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${pad(m)}:${pad(s)}`;
}

export const FocusTimerModal: React.FC = () => {
  const {
    state,
    focusTimer,
    startFocusSession,
    toggleFocusPause,
    setFocusPreset,
    linkFocusTask,
    completeFocusEarly,
    stopFocusSession,
    closeFocusModal,
    dismissFocusComplete,
    toggleTask,
  } = useSoftHour();

  const today = todayKey();
  const todayMinutes = state.focusLog?.[today] || 0;

  const openTasks = useMemo(
    () => sortUrgentOpenTasks(state.tasks, today),
    [state.tasks, today]
  );

  const activeTask = useMemo(
    () =>
      focusTimer.activeTaskId
        ? state.tasks.find((t) => t.id === focusTimer.activeTaskId) || null
        : null,
    [focusTimer.activeTaskId, state.tasks]
  );

  const totalSec = Math.max(1, focusTimer.durationMin * 60);
  const progress = Math.max(0, Math.min(1, 1 - focusTimer.remainingSec / totalSec));
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);
  const elapsedSec = Math.max(0, totalSec - focusTimer.remainingSec);

  const promptTask = focusTimer.completedPrompt?.taskId
    ? state.tasks.find((t) => t.id === focusTimer.completedPrompt?.taskId) || null
    : null;

  return (
    <AnimatedModal
      open={focusTimer.modalOpen}
      onClose={closeFocusModal}
      title={focusTimer.mode === 'break' ? 'Rest & recharge' : 'Focus session'}
      subtitle={
        todayMinutes > 0
          ? `Logged today · ${todayMinutes} min`
          : 'Stay focused across views with one quiet timer.'
      }
      maxWidthClass="max-w-md"
    >
      <div className="flex flex-col items-center gap-5">
        {/* Preset switcher */}
        <div
          className="w-full grid grid-cols-4 gap-1 p-1 rounded-xl"
          style={{ background: 'var(--surface-2)' }}
          role="tablist"
          aria-label="Timer presets"
        >
          {FOCUS_PRESETS.map((p) => {
            const active =
              focusTimer.mode === p.mode && focusTimer.durationMin === p.minutes;
            return (
              <button
                key={p.label}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFocusPreset(p.minutes, p.mode)}
                className="py-1.5 px-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  background: active ? 'var(--card)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--muted)',
                  boxShadow: active ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Circular countdown */}
        <div className="relative grid h-40 w-40 place-items-center select-none">
          <svg className="h-40 w-40 -rotate-90" viewBox="0 0 140 140" aria-hidden="true">
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="var(--surface-2)"
              strokeWidth="8"
            />
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke={focusTimer.mode === 'break' ? 'var(--good)' : 'var(--accent)'}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              style={{ transition: 'stroke-dashoffset 0.35s ease' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span
              className="font-mono-num text-3xl font-extrabold tracking-tight"
              style={{ color: 'var(--text)' }}
            >
              {formatFocusMMSS(focusTimer.remainingSec)}
            </span>
            <span className="text-[11px] font-medium mt-0.5" style={{ color: 'var(--muted)' }}>
              {focusTimer.completedPrompt
                ? 'Complete'
                : focusTimer.running
                ? focusTimer.mode === 'break'
                  ? 'Break running'
                  : 'Focusing'
                : 'Paused'}
            </span>
          </div>
        </div>

        {/* Task attachment */}
        <div className="w-full">
          <label
            htmlFor="focus-task-select"
            className="block text-xs font-semibold mb-1.5"
            style={{ color: 'var(--muted)' }}
          >
            Linked task
          </label>
          <select
            id="focus-task-select"
            value={activeTask && !activeTask.done ? activeTask.id : ''}
            onChange={(e) => linkFocusTask(e.target.value || null)}
            className="soft-input w-full cursor-pointer text-xs"
          >
            <option value="">Unlinked deep focus</option>
            {openTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.text}
              </option>
            ))}
          </select>
        </div>

        {/* Completion action prompt OR active controls */}
        {focusTimer.completedPrompt ? (
          <div
            className="w-full rounded-xl border p-4 flex flex-col gap-3"
            style={{
              background: 'var(--surface-2)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
              {focusTimer.completedPrompt.mode === 'focus'
                ? `Logged ${focusTimer.completedPrompt.minutes} minute${
                    focusTimer.completedPrompt.minutes === 1 ? '' : 's'
                  } of focus.`
                : 'Break finished. Ready for the next sprint?'}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {focusTimer.completedPrompt.mode === 'focus' &&
                promptTask &&
                !promptTask.done && (
                  <button
                    type="button"
                    onClick={() => {
                      toggleTask(promptTask.id);
                      dismissFocusComplete();
                    }}
                    className="soft-btn-primary inline-flex items-center gap-1.5 text-xs"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Mark task done</span>
                  </button>
                )}
              {focusTimer.completedPrompt.mode === 'focus' ? (
                <button
                  type="button"
                  onClick={() =>
                    startFocusSession({
                      minutes: 5,
                      mode: 'break',
                      taskId: focusTimer.completedPrompt?.taskId || null,
                    })
                  }
                  className="soft-btn-ghost border inline-flex items-center gap-1.5 text-xs font-semibold"
                  style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  <Coffee className="h-3.5 w-3.5" />
                  <span>Take 5m break</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    startFocusSession({
                      minutes: 25,
                      mode: 'focus',
                      taskId: focusTimer.completedPrompt?.taskId || null,
                    })
                  }
                  className="soft-btn-primary inline-flex items-center gap-1.5 text-xs"
                >
                  <Timer className="h-3.5 w-3.5" />
                  <span>Start 25m focus</span>
                </button>
              )}
              <button
                type="button"
                onClick={dismissFocusComplete}
                className="soft-btn-ghost text-xs ml-auto"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (focusTimer.running || elapsedSec > 0) {
                  toggleFocusPause();
                } else {
                  startFocusSession({
                    minutes: focusTimer.durationMin,
                    mode: focusTimer.mode,
                    taskId: focusTimer.activeTaskId,
                    openModal: true,
                  });
                }
              }}
              className="soft-btn-primary inline-flex items-center gap-1.5 px-5"
            >
              {focusTimer.running ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{elapsedSec > 0 ? 'Resume' : 'Start'}</span>
                </>
              )}
            </button>

            {elapsedSec >= 5 && focusTimer.mode === 'focus' && (
              <button
                type="button"
                onClick={completeFocusEarly}
                className="soft-btn-ghost border inline-flex items-center gap-1.5 text-xs font-semibold"
                style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                <Check className="h-3.5 w-3.5" style={{ color: 'var(--good)' }} />
                <span>Finish & log</span>
              </button>
            )}

            <button
              type="button"
              onClick={stopFocusSession}
              aria-label="Reset focus timer"
              title="Reset and close"
              className="soft-btn-ghost border inline-flex items-center gap-1.5 text-xs"
              style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
            >
              <Square className="h-3.5 w-3.5" />
              <span>Stop</span>
            </button>
          </div>
        )}
      </div>
    </AnimatedModal>
  );
};
