import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  MoreHorizontal,
  Trash2,
} from 'lucide-react';
import type { Habit } from '../types/softhour';
import { dateKey, todayKey } from '../utils/helpers';
import { calmSpring, softEase } from './MotionPrimitives';

type CalendarMode = 'weekly' | 'monthly' | 'quarterly';

const DOW_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DOW_TINY = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getHabitHistorySet(h: Habit): Set<string> {
  const arr = Array.isArray(h.history) ? h.history : h.lastDone ? [h.lastDone] : [];
  return new Set(arr);
}

/** Return Monday (12:00 local) for the week containing `d`. */
function startOfMondayWeek(d: Date): Date {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0);
  const dow = out.getDay(); // 0=Sun..6=Sat
  const diff = dow === 0 ? -6 : 1 - dow;
  out.setDate(out.getDate() + diff);
  return out;
}

function addDaysLocal(d: Date, days: number): Date {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0);
  out.setDate(out.getDate() + days);
  return out;
}

function parseDateKeyLocal(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

function formatWeekRange(mon: Date): string {
  const sun = addDaysLocal(mon, 6);
  const sameMonth = mon.getMonth() === sun.getMonth() && mon.getFullYear() === sun.getFullYear();
  const sameYear = mon.getFullYear() === sun.getFullYear();
  if (sameMonth) {
    return `${mon.getDate()}–${sun.getDate()} ${MONTH_SHORT[sun.getMonth()]} ${sun.getFullYear()}`;
  }
  if (sameYear) {
    return `${mon.getDate()} ${MONTH_SHORT[mon.getMonth()]}–${sun.getDate()} ${MONTH_SHORT[sun.getMonth()]} ${sun.getFullYear()}`;
  }
  return `${mon.getDate()} ${MONTH_SHORT[mon.getMonth()]} ${mon.getFullYear()}–${sun.getDate()} ${MONTH_SHORT[sun.getMonth()]} ${sun.getFullYear()}`;
}

function formatMonthTitle(d: Date): string {
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

function formatQuarterTitle(year: number, qIdx: number): string {
  const mStart = qIdx * 3;
  return `${MONTH_SHORT[mStart]}–${MONTH_SHORT[mStart + 2]} ${year}`;
}

function formatWeekRowLabel(mon: Date): string {
  const dd = String(mon.getDate()).padStart(2, '0');
  return `${dd} ${MONTH_SHORT[mon.getMonth()].toUpperCase()}`;
}

function formatSelectedDateLabel(key: string): string {
  return parseDateKeyLocal(key).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function buildMonthCells(year: number, month: number): (Date | null)[] {
  const first = new Date(year, month, 1, 12, 0, 0, 0);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const dow = first.getDay();
  const leadBlanks = dow === 0 ? 6 : dow - 1;
  const cells: (Date | null)[] = [];
  for (let i = 0; i < leadBlanks; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(new Date(year, month, day, 12, 0, 0, 0));
  }
  return cells;
}

const HabitCardMenu: React.FC<{
  habit: Habit;
  isDoneToday: boolean;
  onOpenHistory: () => void;
  onToggleToday: () => void;
  onDelete: () => void;
}> = ({ habit, isDoneToday, onOpenHistory, onToggleToday, onDelete }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`More options for ${habit.name}`}
        className="grid h-8 w-8 place-items-center rounded-lg cursor-pointer transition-colors hover:bg-[var(--surface-2)]"
        style={{ color: 'var(--muted)' }}
      >
        <MoreHorizontal className="h-4.5 w-4.5" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={{ duration: 0.14, ease: softEase }}
            className="absolute right-0 top-9 z-30 min-w-[172px] rounded-xl border p-1.5 shadow-lg"
            style={{
              background: 'var(--card)',
              borderColor: 'var(--border)',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenHistory();
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors hover:bg-[var(--surface-2)]"
              style={{ color: 'var(--text)' }}
            >
              View 7-week history
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onToggleToday();
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors hover:bg-[var(--surface-2)]"
              style={{ color: 'var(--text)' }}
            >
              {isDoneToday ? 'Uncheck today' : 'Mark today done'}
            </button>
            <div className="my-1 h-px" style={{ background: 'var(--border)' }} />
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onDelete();
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors hover:bg-[var(--surface-2)]"
              style={{ color: 'var(--bad)' }}
            >
              Delete habit
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const WeeklySparkline: React.FC<{ days: boolean[] }> = ({ days }) => {
  const width = 58;
  const height = 22;
  const padX = 2;
  const baseY = 18;
  const topY = 4;
  const stepX = days.length > 1 ? (width - padX * 2) / (days.length - 1) : 0;

  const points = days
    .map((hit, idx) => {
      const x = padX + idx * stepX;
      const y = hit ? topY : baseY;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
        opacity={days.some(Boolean) ? 0.95 : 0.35}
      />
    </svg>
  );
};

const HabitHistoryDetail: React.FC<{
  habit: Habit | null;
  onClose: () => void;
  onToggleDate: (habitId: string, key: string) => void;
  onDelete: (habit: Habit) => void;
}> = ({ habit, onClose, onToggleDate, onDelete }) => {
  const today = todayKey();
  const [selectedKey, setSelectedKey] = useState(today);

  useEffect(() => {
    if (habit) setSelectedKey(todayKey());
  }, [habit?.id]);

  useEffect(() => {
    if (!habit) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [habit, onClose]);

  const weeks = useMemo(() => {
    const curMon = startOfMondayWeek(parseDateKeyLocal(today));
    const rows: { label: string; monKey: string; days: Date[] }[] = [];
    for (let w = 6; w >= 0; w--) {
      const mon = addDaysLocal(curMon, -w * 7);
      const days = Array.from({ length: 7 }).map((_, i) => addDaysLocal(mon, i));
      rows.push({
        label: formatWeekRowLabel(mon),
        monKey: dateKey(mon),
        days,
      });
    }
    return rows;
  }, [today]);

  return (
    <AnimatePresence>
      {habit && (() => {
        const hist = getHabitHistorySet(habit);
        const totalCompleted = hist.size;
        const selectedDone = hist.has(selectedKey);
        const selectedIsFuture = selectedKey > today;

        return (
          <motion.div
            key="habit-history-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 z-[110] flex items-center justify-center p-4 sm:p-6 bg-black/50 backdrop-blur-sm overflow-y-auto"
          >
            <motion.div
              key={habit.id}
              initial={{ opacity: 0, y: 18, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.97 }}
              transition={calmSpring}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={`${habit.name} 7-week history`}
              className="w-full max-w-md rounded-2xl border p-5 sm:p-6 shadow-2xl flex flex-col gap-5 my-auto"
              style={{
                background: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              {/* Top navigation row */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back to habits"
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 -ml-2 text-sm font-medium cursor-pointer transition-colors hover:bg-[var(--surface-2)]"
                  style={{ color: 'var(--text)' }}
                >
                  <ChevronLeft className="h-4.5 w-4.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDelete(habit);
                  }}
                  aria-label={`Delete ${habit.name}`}
                  className="grid h-9 w-9 place-items-center rounded-lg cursor-pointer transition-colors hover:bg-[var(--surface-2)]"
                  style={{ color: 'var(--muted)' }}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {/* Heading + quiet metadata */}
              <div className="flex flex-col gap-1.5 -mt-1">
                <h2
                  className="font-display text-2xl sm:text-3xl font-bold tracking-tight break-words"
                  style={{ color: 'var(--text)' }}
                >
                  {habit.name}
                </h2>
                <p className="text-xs font-mono-num" style={{ color: 'var(--muted)' }}>
                  Daily · {totalCompleted} completed · {habit.streak}d streak · {habit.banked} banked
                </p>
              </div>

              {/* Goal Progress summary card */}
              <section
                className="rounded-2xl border p-4 sm:p-5 flex flex-col gap-1.5"
                style={{
                  background: 'var(--card)',
                  borderColor: 'var(--border)',
                }}
              >
                <span className="section-label">Goal progress</span>
                <div
                  className="font-mono-num text-4xl font-semibold tracking-tight leading-none mt-1"
                  style={{ color: 'var(--text)' }}
                >
                  {totalCompleted}
                </div>
                <p className="text-xs leading-relaxed mt-1" style={{ color: 'var(--muted)' }}>
                  Every 7 consecutive days earns a banked day off ({habit.banked} / 3 available).
                </p>
              </section>

              {/* 7-Week History interactive grid */}
              <section
                className="rounded-2xl border p-4 sm:p-5 flex flex-col gap-3.5"
                style={{
                  background: 'var(--card)',
                  borderColor: 'var(--border)',
                }}
              >
                <span className="section-label">7-week history</span>

                <div className="grid grid-cols-[54px_repeat(7,minmax(0,1fr))] gap-1.5 items-center">
                  <span />
                  {DOW_TINY.map((lbl, idx) => (
                    <span
                      key={idx}
                      className="text-center text-[11px] font-medium"
                      style={{ color: 'var(--muted)' }}
                    >
                      {lbl}
                    </span>
                  ))}

                  {weeks.map((week) => (
                    <React.Fragment key={week.monKey}>
                      <span
                        className="font-mono-num text-[10px] tracking-wide whitespace-nowrap"
                        style={{ color: 'var(--muted)' }}
                      >
                        {week.label}
                      </span>
                      {week.days.map((dayObj) => {
                        const key = dateKey(dayObj);
                        const isDone = hist.has(key);
                        const isToday = key === today;
                        const isFuture = key > today;
                        const isSelected = key === selectedKey;

                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setSelectedKey(key)}
                            aria-label={`${formatSelectedDateLabel(key)}${isDone ? ', completed' : isFuture ? ', future date' : ', not completed'}`}
                            aria-pressed={isSelected}
                            className="aspect-square rounded-lg grid place-items-center font-mono-num text-[11px] font-semibold cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                            style={{
                              background: isDone ? 'var(--accent)' : 'var(--surface-2)',
                              color: isDone ? '#ffffff' : isFuture ? 'var(--muted)' : 'var(--text)',
                              opacity: isFuture ? 0.45 : isDone ? 1 : 0.85,
                              border: isSelected
                                ? '2px solid var(--text)'
                                : isToday && !isDone
                                ? '1.5px solid var(--accent)'
                                : '1px solid var(--border)',
                            }}
                          >
                            {dayObj.getDate()}
                          </button>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </div>

                {/* Selected date bar */}
                <div
                  className="pt-3 mt-1 border-t flex flex-col gap-2.5"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="flex flex-col gap-0.5">
                    <span
                      className="font-mono-num text-[11px] font-semibold tracking-wide"
                      style={{ color: 'var(--accent)' }}
                    >
                      Selected: {formatSelectedDateLabel(selectedKey)}
                    </span>
                    <span className="text-xs" style={{ color: 'var(--muted)' }}>
                      {selectedIsFuture
                        ? 'Upcoming date — check-in unlocks when this day arrives.'
                        : selectedDone
                        ? 'Completed on this date'
                        : 'Not logged on this date'}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={selectedIsFuture}
                    onClick={() => onToggleDate(habit.id, selectedKey)}
                    className="w-full inline-flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer hover:bg-[var(--surface-2)]"
                    style={{
                      background: 'var(--card)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  >
                    <span
                      className="grid h-6 w-6 place-items-center rounded-full shrink-0"
                      style={{
                        background: selectedDone ? 'var(--surface-2)' : 'var(--accent)',
                        color: selectedDone ? 'var(--text)' : '#ffffff',
                        border: selectedDone ? '1px solid var(--border)' : 'none',
                      }}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                    <span className="truncate">
                      {selectedDone ? 'Remove check-in for this date' : 'Log check-in for this date'}
                    </span>
                  </button>
                </div>
              </section>
            </motion.div>
          </motion.div>
        );
      })()}
    </AnimatePresence>
  );
};

interface HabitCalendarSectionProps {
  habits: Habit[];
  onToggleDate: (habitId: string, dateStr: string) => void;
  onDeleteHabit: (habit: Habit) => void;
}

export const HabitCalendarSection: React.FC<HabitCalendarSectionProps> = ({
  habits,
  onToggleDate,
  onDeleteHabit,
}) => {
  const today = todayKey();
  const todayDate = useMemo(() => parseDateKeyLocal(today), [today]);

  const [mode, setMode] = useState<CalendarMode>('monthly');
  const [weekAnchor, setWeekAnchor] = useState<Date>(() => startOfMondayWeek(todayDate));
  const [monthAnchor, setMonthAnchor] = useState<{ year: number; month: number }>(() => ({
    year: todayDate.getFullYear(),
    month: todayDate.getMonth(),
  }));
  const [quarterAnchor, setQuarterAnchor] = useState<{ year: number; q: number }>(() => ({
    year: todayDate.getFullYear(),
    q: Math.floor(todayDate.getMonth() / 3),
  }));
  const [historyHabitId, setHistoryHabitId] = useState<string | null>(null);

  const activeHistoryHabit = historyHabitId
    ? habits.find((h) => h.id === historyHabitId) || null
    : null;

  const weekDays = useMemo(
    () => Array.from({ length: 7 }).map((_, idx) => addDaysLocal(weekAnchor, idx)),
    [weekAnchor]
  );

  const monthCells = useMemo(
    () => buildMonthCells(monthAnchor.year, monthAnchor.month),
    [monthAnchor.year, monthAnchor.month]
  );

  const quarterMonths = useMemo(() => {
    const startM = quarterAnchor.q * 3;
    return [0, 1, 2].map((offset) => {
      const m = startM + offset;
      const daysInMonth = new Date(quarterAnchor.year, m + 1, 0).getDate();
      const prefix = `${quarterAnchor.year}-${String(m + 1).padStart(2, '0')}-`;
      const isFutureMonth =
        quarterAnchor.year > todayDate.getFullYear() ||
        (quarterAnchor.year === todayDate.getFullYear() && m > todayDate.getMonth());
      const isCurrentMonth =
        quarterAnchor.year === todayDate.getFullYear() && m === todayDate.getMonth();
      const eligibleDays = isFutureMonth
        ? 0
        : isCurrentMonth
        ? todayDate.getDate()
        : daysInMonth;
      return {
        key: `${quarterAnchor.year}-${m}`,
        label: MONTH_SHORT[m],
        prefix,
        daysInMonth,
        eligibleDays,
        isFutureMonth,
      };
    });
  }, [quarterAnchor.year, quarterAnchor.q, todayDate]);

  const stepRange = (delta: -1 | 1) => {
    if (mode === 'weekly') {
      setWeekAnchor((prev) => addDaysLocal(prev, delta * 7));
    } else if (mode === 'monthly') {
      setMonthAnchor((prev) => {
        const next = new Date(prev.year, prev.month + delta, 1, 12, 0, 0, 0);
        return { year: next.getFullYear(), month: next.getMonth() };
      });
    } else {
      setQuarterAnchor((prev) => {
        const total = prev.year * 4 + prev.q + delta;
        return { year: Math.floor(total / 4), q: ((total % 4) + 4) % 4 };
      });
    }
  };

  const rangeLabel =
    mode === 'weekly'
      ? formatWeekRange(weekAnchor)
      : mode === 'monthly'
      ? formatMonthTitle(new Date(monthAnchor.year, monthAnchor.month, 1))
      : formatQuarterTitle(quarterAnchor.year, quarterAnchor.q);

  if (habits.length === 0) return null;

  return (
    <section className="flex flex-col gap-4">
      {/* Mode tabs matching screenshot underline rhythm */}
      <div
        role="tablist"
        aria-label="Habit tracking view"
        className="flex items-center gap-6 border-b px-1"
        style={{ borderColor: 'var(--border)' }}
      >
        {([
          { id: 'weekly', label: 'Weekly' },
          { id: 'monthly', label: 'Monthly' },
          { id: 'quarterly', label: 'Quarterly' },
        ] as const).map((t) => {
          const active = mode === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMode(t.id)}
              className="relative pb-2.5 text-xs sm:text-sm font-semibold tracking-wide cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-t"
              style={{ color: active ? 'var(--text)' : 'var(--muted)' }}
            >
              {t.label}
              {active && (
                <motion.span
                  layoutId="habit-calendar-underline"
                  transition={calmSpring}
                  className="absolute left-0 right-0 -bottom-px h-[2.5px] rounded-full"
                  style={{ background: 'var(--accent)' }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Rounded range stepper bar */}
      <div
        className="flex items-center justify-between rounded-2xl border px-2 py-2"
        style={{
          background: 'var(--card)',
          borderColor: 'var(--border)',
        }}
      >
        <button
          type="button"
          onClick={() => stepRange(-1)}
          aria-label={`Previous ${mode === 'weekly' ? 'week' : mode === 'monthly' ? 'month' : 'quarter'}`}
          className="grid h-9 w-9 place-items-center rounded-xl cursor-pointer transition-colors hover:bg-[var(--surface-2)]"
          style={{ color: 'var(--text)' }}
        >
          <ChevronLeft className="h-4.5 w-4.5" />
        </button>

        <span
          className="font-display text-sm sm:text-base font-semibold tracking-tight tabular-nums select-none"
          style={{ color: 'var(--text)' }}
        >
          {rangeLabel}
        </span>

        <button
          type="button"
          onClick={() => stepRange(1)}
          aria-label={`Next ${mode === 'weekly' ? 'week' : mode === 'monthly' ? 'month' : 'quarter'}`}
          className="grid h-9 w-9 place-items-center rounded-xl cursor-pointer transition-colors hover:bg-[var(--surface-2)]"
          style={{ color: 'var(--text)' }}
        >
          <ChevronRight className="h-4.5 w-4.5" />
        </button>
      </div>

      {/* Active view cards */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${mode}-${rangeLabel}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: softEase }}
          className={
            mode === 'weekly'
              ? 'grid grid-cols-1 lg:grid-cols-2 gap-4'
              : 'grid grid-cols-1 lg:grid-cols-2 gap-4'
          }
        >
          {habits.map((h) => {
            const hist = getHabitHistorySet(h);
            const isDoneToday = hist.has(today);

            if (mode === 'weekly') {
              const weekHits = weekDays.map((d) => hist.has(dateKey(d)));
              return (
                <article
                  key={h.id}
                  className="soft-card p-4 sm:p-5 flex flex-col gap-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3
                        className="font-display text-base sm:text-lg font-semibold tracking-tight truncate"
                        style={{ color: 'var(--text)' }}
                      >
                        {h.name}
                      </h3>
                      <p className="text-xs font-mono-num" style={{ color: 'var(--muted)' }}>
                        Daily · {h.streak}d streak
                      </p>
                    </div>
                    <HabitCardMenu
                      habit={h}
                      isDoneToday={isDoneToday}
                      onOpenHistory={() => setHistoryHabitId(h.id)}
                      onToggleToday={() => onToggleDate(h.id, today)}
                      onDelete={() => onDeleteHabit(h)}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="grid grid-cols-7 gap-2 flex-1 min-w-0">
                      {weekDays.map((d, idx) => {
                        const key = dateKey(d);
                        const done = weekHits[idx];
                        const isToday = key === today;
                        const isFuture = key > today;

                        return (
                          <div key={key} className="flex flex-col items-center gap-1.5">
                            <span
                              className="text-[11px] font-medium"
                              style={{ color: isToday ? 'var(--text)' : 'var(--muted)' }}
                            >
                              {DOW_TINY[idx]}
                            </span>
                            <motion.button
                              type="button"
                              disabled={isFuture}
                              whileTap={isFuture ? undefined : { scale: 0.88 }}
                              onClick={() => onToggleDate(h.id, key)}
                              aria-label={`${h.name} · ${formatSelectedDateLabel(key)}`}
                              aria-pressed={done}
                              className="grid h-8 w-8 sm:h-9 sm:w-9 place-items-center rounded-full transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                              style={{
                                background: done ? 'var(--accent)' : 'var(--surface-2)',
                                border:
                                  !done && isToday
                                    ? '2px solid var(--accent)'
                                    : done
                                    ? '2px solid var(--accent)'
                                    : '1px solid var(--border)',
                                color: done ? '#ffffff' : 'transparent',
                              }}
                            >
                              {done && <Check className="h-4 w-4" strokeWidth={3} />}
                            </motion.button>
                          </div>
                        );
                      })}
                    </div>

                    <WeeklySparkline days={weekHits} />
                  </div>
                </article>
              );
            }

            if (mode === 'monthly') {
              return (
                <article
                  key={h.id}
                  className="soft-card p-4 sm:p-5 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3
                        className="font-display text-base sm:text-lg font-semibold tracking-tight truncate"
                        style={{ color: 'var(--text)' }}
                      >
                        {h.name}
                      </h3>
                      <p className="text-xs font-mono-num" style={{ color: 'var(--muted)' }}>
                        Daily · {h.streak}d streak
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setHistoryHabitId(h.id)}
                        aria-label={`Expand ${h.name} 7-week history`}
                        title="Open 7-week history"
                        className="grid h-8 w-8 place-items-center rounded-lg cursor-pointer transition-colors hover:bg-[var(--surface-2)]"
                        style={{ color: 'var(--muted)' }}
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </button>
                      <HabitCardMenu
                        habit={h}
                        isDoneToday={isDoneToday}
                        onOpenHistory={() => setHistoryHabitId(h.id)}
                        onToggleToday={() => onToggleDate(h.id, today)}
                        onDelete={() => onDeleteHabit(h)}
                      />
                    </div>
                  </div>

                  {/* Weekday headers */}
                  <div className="grid grid-cols-7 gap-1.5">
                    {DOW_SHORT.map((lbl) => (
                      <span
                        key={lbl}
                        className="text-center text-[11px] font-medium"
                        style={{ color: 'var(--muted)' }}
                      >
                        {lbl}
                      </span>
                    ))}
                  </div>

                  {/* Day grid */}
                  <div className="grid grid-cols-7 gap-1.5">
                    {monthCells.map((dayObj, idx) => {
                      if (!dayObj) {
                        return (
                          <div
                            key={`empty-${idx}`}
                            className="h-8 rounded-lg border opacity-45"
                            style={{
                              background: 'var(--surface-2)',
                              borderColor: 'var(--border)',
                            }}
                          />
                        );
                      }
                      const key = dateKey(dayObj);
                      const done = hist.has(key);
                      const isToday = key === today;
                      const isFuture = key > today;

                      return (
                        <motion.button
                          key={key}
                          type="button"
                          disabled={isFuture}
                          whileTap={isFuture ? undefined : { scale: 0.92 }}
                          onClick={() => onToggleDate(h.id, key)}
                          aria-label={`${h.name} · ${formatSelectedDateLabel(key)}`}
                          aria-pressed={done}
                          className="h-8 rounded-lg border flex items-center justify-center gap-0.5 font-mono-num text-[11px] font-semibold cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          style={{
                            background: done ? 'var(--accent)' : 'var(--surface-2)',
                            borderColor: done
                              ? 'var(--accent)'
                              : isToday
                              ? 'var(--accent)'
                              : 'var(--border)',
                            color: done ? '#ffffff' : isToday ? 'var(--text)' : 'var(--muted)',
                          }}
                        >
                          <span>{dayObj.getDate()}</span>
                          {done && <Check className="h-3 w-3 shrink-0" strokeWidth={3} />}
                        </motion.button>
                      );
                    })}
                  </div>
                </article>
              );
            }

            // Quarterly mode
            return (
              <article
                key={h.id}
                className="soft-card p-4 sm:p-5 flex flex-col gap-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3
                      className="font-display text-base sm:text-lg font-semibold tracking-tight truncate"
                      style={{ color: 'var(--text)' }}
                    >
                      {h.name}
                    </h3>
                    <p className="text-xs font-mono-num" style={{ color: 'var(--muted)' }}>
                      Daily · {h.streak}d streak
                    </p>
                  </div>
                  <HabitCardMenu
                    habit={h}
                    isDoneToday={isDoneToday}
                    onOpenHistory={() => setHistoryHabitId(h.id)}
                    onToggleToday={() => onToggleDate(h.id, today)}
                    onDelete={() => onDeleteHabit(h)}
                  />
                </div>

                <div className="flex flex-col gap-3">
                  {quarterMonths.map((qm) => {
                    let count = 0;
                    hist.forEach((dKey) => {
                      if (dKey.startsWith(qm.prefix)) count += 1;
                    });
                    const pct =
                      qm.eligibleDays > 0
                        ? Math.min(100, Math.round((count / qm.eligibleDays) * 100))
                        : 0;

                    return (
                      <div
                        key={qm.key}
                        className="grid grid-cols-[36px_1fr_auto] items-center gap-3"
                      >
                        <span
                          className="text-xs font-medium"
                          style={{ color: 'var(--text)' }}
                        >
                          {qm.label}
                        </span>

                        <div
                          className="h-2 rounded-full overflow-hidden"
                          style={{ background: 'var(--surface-2)' }}
                        >
                          <motion.div
                            className="h-full rounded-full"
                            style={{
                              background: 'var(--accent)',
                              transformOrigin: '0% 50%',
                            }}
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: pct / 100 }}
                            transition={{ duration: 0.45, ease: softEase }}
                          />
                        </div>

                        <span
                          className="font-mono-num text-xs text-right min-w-[82px]"
                          style={{ color: 'var(--muted)' }}
                        >
                          {qm.isFutureMonth
                            ? 'Upcoming'
                            : `${count} / ${qm.eligibleDays} ${qm.eligibleDays === 1 ? 'day' : 'days'}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </motion.div>
      </AnimatePresence>

      <HabitHistoryDetail
        habit={activeHistoryHabit}
        onClose={() => setHistoryHabitId(null)}
        onToggleDate={onToggleDate}
        onDelete={onDeleteHabit}
      />
    </section>
  );
};
