import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Flame,
  Moon,
  NotebookPen,
  Send,
  Timer,
  Wallet,
} from 'lucide-react';
import type { Habit } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import { dateKey, entryYourExpense, fmtCurrency, todayKey } from '../utils/helpers';
import { AnimatedModal } from './MotionPrimitives';

const MOOD_SYMBOLS = ['—', '😞', '🙁', '😐', '🙂', '😄'];

export const WeeklyReviewModal: React.FC = () => {
  const { state, isWeeklyReviewOpen, closeWeeklyReview, addJournal } = useSoftHour();
  const [reflection, setReflection] = useState('');

  const today = todayKey();

  const summary = useMemo(() => {
    const now = Date.now();
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now - (6 - i) * 864e5);
      const key = dateKey(d);
      return {
        key,
        label: d.toLocaleDateString(undefined, { weekday: 'short' }),
        shortDate: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        isToday: key === today,
      };
    });

    const daySet = new Set(days.map((d) => d.key));

    const totalFocusMin = days.reduce((sum, d) => sum + (state.focusLog?.[d.key] || 0), 0);
    const completedTasks7d = state.tasks.filter(
      (t) => t.done && t.completedAt && daySet.has(t.completedAt)
    ).length;
    const openTasks = state.tasks.filter((t) => !t.done).length;

    let habitCheckIns7d = 0;
    const dayBreakdown = days.map((d) => {
      const habitsDone = state.habits.filter(
        (h) => h.history?.includes(d.key) || h.lastDone === d.key
      ).length;
      habitCheckIns7d += habitsDone;
      const focusMin = state.focusLog?.[d.key] || 0;
      const mood = state.mood?.[d.key] || 0;
      const sleep = state.sleep?.[d.key] || 0;
      const water = state.water?.[d.key] || 0;
      const pages = state.readingLog?.[d.key] || 0;
      return {
        ...d,
        habitsDone,
        focusMin,
        mood,
        sleep,
        water,
        pages,
      };
    });

    const topStreakHabit = state.habits.reduce<Habit | null>(
      (best, h) => (!best || h.streak > best.streak ? h : best),
      null
    );

    const moodValues = dayBreakdown.map((d) => d.mood).filter((v) => v > 0);
    const avgMood = moodValues.length
      ? moodValues.reduce((s, v) => s + v, 0) / moodValues.length
      : null;

    const sleepValues = dayBreakdown.map((d) => d.sleep).filter((v) => v > 0);
    const avgSleep = sleepValues.length
      ? sleepValues.reduce((s, v) => s + v, 0) / sleepValues.length
      : null;

    const waterGoalDays = dayBreakdown.filter((d) => d.water >= 8).length;
    const readingPages7d = dayBreakdown.reduce((s, d) => s + d.pages, 0);

    const journalCount7d = state.journal.filter((j) =>
      daySet.has((j.date || '').slice(0, 10))
    ).length;

    const expense7d = state.finances
      .filter((f) => f.type === 'expense' && daySet.has((f.date || '').slice(0, 10)))
      .reduce((s, f) => s + entryYourExpense(f), 0);

    return {
      rangeLabel: `${days[0].shortDate} – ${days[6].shortDate}`,
      totalFocusMin,
      completedTasks7d,
      openTasks,
      habitCheckIns7d,
      habitPossible7d: state.habits.length * 7,
      topStreakHabit,
      avgMood,
      avgSleep,
      waterGoalDays,
      readingPages7d,
      journalCount7d,
      expense7d,
      dayBreakdown,
    };
  }, [
    state.finances,
    state.focusLog,
    state.habits,
    state.journal,
    state.mood,
    state.readingLog,
    state.sleep,
    state.tasks,
    state.water,
    today,
  ]);

  const handleSaveReflection = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = reflection.trim();
    if (!clean) return;
    const hasTag = /#weekly[-_]?review\b/i.test(clean);
    addJournal(hasTag ? clean : `${clean} #weekly-review`, 10);
    setReflection('');
  };

  return (
    <AnimatedModal
      open={isWeeklyReviewOpen}
      onClose={closeWeeklyReview}
      title="Weekly review"
      subtitle={`7-day digest · ${summary.rangeLabel}`}
      maxWidthClass="max-w-2xl"
    >
      <div className="flex flex-col gap-5">
        {/* Primary 4-column summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div
            className="rounded-xl border p-3 flex flex-col gap-1"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--muted)' }}>
              <span>Focus time</span>
              <Timer className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            </div>
            <div className="font-mono-num text-xl font-extrabold" style={{ color: 'var(--text)' }}>
              {summary.totalFocusMin}m
            </div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
              Deep work logged
            </div>
          </div>

          <div
            className="rounded-xl border p-3 flex flex-col gap-1"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--muted)' }}>
              <span>Tasks done</span>
              <CheckCircle2 className="h-3.5 w-3.5" style={{ color: 'var(--good)' }} />
            </div>
            <div className="font-mono-num text-xl font-extrabold" style={{ color: 'var(--text)' }}>
              {summary.completedTasks7d}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
              {summary.openTasks} open remaining
            </div>
          </div>

          <div
            className="rounded-xl border p-3 flex flex-col gap-1"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--muted)' }}>
              <span>Habits</span>
              <Flame className="h-3.5 w-3.5" style={{ color: 'var(--warn)' }} />
            </div>
            <div className="font-mono-num text-xl font-extrabold" style={{ color: 'var(--text)' }}>
              {summary.habitCheckIns7d}
              <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                /{summary.habitPossible7d || 0}
              </span>
            </div>
            <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
              {summary.topStreakHabit && summary.topStreakHabit.streak > 0
                ? `Top: ${summary.topStreakHabit.name} (${summary.topStreakHabit.streak}d)`
                : 'Check-ins logged'}
            </div>
          </div>

          <div
            className="rounded-xl border p-3 flex flex-col gap-1"
            style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--muted)' }}>
              <span>7d Spend</span>
              <Wallet className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            </div>
            <div className="font-mono-num text-xl font-extrabold truncate" style={{ color: 'var(--text)' }}>
              {fmtCurrency(summary.expense7d, state.currency)}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
              Your expense share
            </div>
          </div>
        </div>

        {/* Wellness, reading & journal row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div
            className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="min-w-0">
              <div className="text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                Avg mood
              </div>
              <div className="font-mono-num text-sm font-bold" style={{ color: 'var(--text)' }}>
                {summary.avgMood !== null ? `${summary.avgMood.toFixed(1)} / 5` : 'No logs'}
              </div>
            </div>
            <span className="text-lg leading-none" aria-hidden="true">
              {summary.avgMood !== null ? MOOD_SYMBOLS[Math.round(summary.avgMood)] || '—' : '—'}
            </span>
          </div>

          <div
            className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="min-w-0">
              <div className="text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                Avg sleep
              </div>
              <div className="font-mono-num text-sm font-bold" style={{ color: 'var(--text)' }}>
                {summary.avgSleep !== null ? `${summary.avgSleep.toFixed(1)}h` : 'No logs'}
              </div>
            </div>
            <Moon className="h-4 w-4 shrink-0" style={{ color: 'var(--muted)' }} />
          </div>

          <div
            className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="min-w-0">
              <div className="text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                Reading & water
              </div>
              <div className="font-mono-num text-sm font-bold" style={{ color: 'var(--text)' }}>
                {summary.readingPages7d}p · {summary.waterGoalDays}/7d
              </div>
            </div>
            <BookOpen className="h-4 w-4 shrink-0" style={{ color: 'var(--muted)' }} />
          </div>

          <div
            className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="min-w-0">
              <div className="text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                Journal entries
              </div>
              <div className="font-mono-num text-sm font-bold" style={{ color: 'var(--text)' }}>
                {summary.journalCount7d} written
              </div>
            </div>
            <NotebookPen className="h-4 w-4 shrink-0" style={{ color: 'var(--muted)' }} />
          </div>
        </div>

        {/* 7-day rhythm strip */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold tracking-tight" style={{ color: 'var(--muted)' }}>
              7-day rhythm
            </h3>
            <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
              Mood · Habits · Focus
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
            {summary.dayBreakdown.map((d) => (
              <div
                key={d.key}
                className="rounded-xl border p-2.5 flex flex-col items-center text-center gap-1"
                style={{
                  background: d.isToday ? 'var(--accent-soft)' : 'var(--surface-2)',
                  borderColor: d.isToday ? 'var(--accent)' : 'var(--border)',
                }}
              >
                <span
                  className="text-[11px] font-bold"
                  style={{ color: d.isToday ? 'var(--accent)' : 'var(--text)' }}
                >
                  {d.label}
                </span>
                <span className="text-base leading-none my-0.5" title={`Mood ${d.mood || 'unlogged'}`}>
                  {MOOD_SYMBOLS[d.mood] || '—'}
                </span>
                <span className="font-mono-num text-[11px]" style={{ color: 'var(--text)' }}>
                  {d.habitsDone}/{state.habits.length}
                </span>
                <span className="font-mono-num text-[10px]" style={{ color: 'var(--muted)' }}>
                  {d.focusMin > 0 ? `${d.focusMin}m` : '—'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Inline weekly reflection */}
        <form onSubmit={handleSaveReflection} className="flex flex-col gap-2.5">
          <label
            htmlFor="weekly-review-reflection"
            className="text-xs font-bold tracking-tight"
            style={{ color: 'var(--text)' }}
          >
            Weekly reflection
          </label>
          <textarea
            id="weekly-review-reflection"
            rows={3}
            value={reflection}
            onChange={(e) => setReflection(e.target.value)}
            placeholder="What moved you forward this week? What deserves focus next week?"
            className="soft-input w-full resize-none text-sm"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
              Saved to Journal with #weekly-review (+10 XP)
            </span>
            <button
              type="submit"
              disabled={!reflection.trim()}
              className="soft-btn-primary inline-flex items-center gap-1.5 text-xs disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Save reflection</span>
            </button>
          </div>
        </form>
      </div>
    </AnimatedModal>
  );
};
