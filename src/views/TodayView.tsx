import React, { Suspense, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CalendarRange,
  Compass,
  Loader2,
  NotebookPen,
  Play,
  Trash2,
  Wallet,
} from 'lucide-react';
import type { CalendarEvent, TabId } from '../types/softhour';
import { TASK_QUADRANTS } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import {
  entriesForMonth,
  inferTaskQuadrant,
  monthKeyOf,
  sortUrgentOpenTasks,
  todayKey,
} from '../utils/helpers';
import { expandCalendarEvents, formatTime12, getCalendarLabel } from '../utils/calendar';
import { SkyHero } from '../components/SkyHero';
import { HabitCard } from '../components/HabitCard';
import { AnimatedWaterTracker } from '../components/AnimatedWaterGlass';
import {
  MOOD_DEFS,
  MoodAtmosphere,
  MoodCheckInModal,
  type MoodDef,
} from '../components/MoodExperience';
import {
  MiniConstellationGraph,
  MiniFinanceWheel,
  MiniLibraryRack,
  MiniVisionGraph,
} from '../components/TodayMiniVisuals';
import { CalendarEventModal, type EventModalSeed } from '../components/CalendarEventModal';
import { SleepTrackerCard } from '../components/SleepTrackerCard';
import { calmSpring, snappySpring } from '../components/MotionPrimitives';
import { HeaderActions, HeaderGhostButton, HeaderPrimaryButton } from '../components/HeaderSlot';

const BookReaderOverlay = React.lazy(() =>
  import('../components/BookReaderOverlay').then((m) => ({
    default: m.BookReaderOverlay,
  }))
);

export const TaskRowItem: React.FC<{
  id: string;
  text: string;
  done: boolean;
  metaLabel?: string;
  isOverdue?: boolean;
  isFocusing?: boolean;
  onFocus?: (id: string) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}> = ({ id, text, done, metaLabel, isOverdue, isFocusing, onFocus, onToggle, onDelete }) => (
  <motion.div
    layout
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, x: -12 }}
    transition={calmSpring}
    className="flex items-center gap-3 py-2.5 border-b last:border-b-0"
    style={{ borderColor: 'var(--border)' }}
  >
    <motion.button
      type="button"
      onClick={() => onToggle(id)}
      whileTap={{ scale: 0.88 }}
      aria-label={done ? `Mark "${text}" incomplete` : `Complete "${text}"`}
      className="grid h-6.5 w-6.5 shrink-0 place-items-center rounded-lg border-2 cursor-pointer transition-colors"
      style={{
        background: done ? 'var(--good)' : 'transparent',
        borderColor: done ? 'var(--good)' : 'var(--border)',
      }}
    >
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="#fff" strokeWidth="3.2">
        <motion.path
          d="M5 12.5l4.5 4.5L19 7.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
          transition={{ duration: 0.22 }}
        />
      </svg>
    </motion.button>
    <div className="flex-1 min-w-0">
      <div
        className="text-sm transition-all duration-200 truncate"
        style={{
          color: done ? 'var(--muted)' : 'var(--text)',
          textDecoration: done ? 'line-through' : 'none',
          opacity: done ? 0.65 : 1,
        }}
      >
        {text}
      </div>
      {metaLabel && !done && (
        <div
          className="text-[11px] font-mono-num truncate mt-0.5"
          style={{ color: isOverdue ? 'var(--bad)' : 'var(--muted)' }}
        >
          {metaLabel}
        </div>
      )}
    </div>
    {!done && onFocus && (
      <button
        type="button"
        onClick={() => onFocus(id)}
        title={isFocusing ? 'Active focus session' : `Start focus sprint for "${text}"`}
        aria-label={`Focus on "${text}"`}
        className="soft-btn-ghost !p-1.5"
        style={{ color: isFocusing ? 'var(--accent)' : 'var(--muted)' }}
      >
        <Play className="h-3.5 w-3.5 fill-current" />
      </button>
    )}
    <button
      type="button"
      onClick={() => onDelete(id)}
      aria-label={`Delete "${text}"`}
      className="soft-btn-ghost soft-btn-danger !p-1.5"
    >
      <Trash2 className="h-3.5 w-3.5" />
    </button>
  </motion.div>
);

export const TodayView: React.FC<{ onNavigate?: (tab: TabId) => void }> = ({ onNavigate }) => {
  const {
    state,
    quickAdd,
    checkInHabit,
    deleteHabit,
    requestConfirm,
    setWaterDelta,
    setMood,
    setSleep,
    setSleepCompanion,
    toggleTask,
    deleteTask,
    addTask,
    addEvent,
    updateEvent,
    excludeEventDate,
    toggleEventOccurrenceDone,
    deleteEvent,
    updateBookRead,
    addJournal,
    openFinanceModal,
    openWeeklyReview,
    focusTimer,
    startFocusSession,
    openFocusModal,
    toast,
  } = useSoftHour();

  const today = todayKey();
  const currentMonth = monthKeyOf(today);
  const [quickText, setQuickText] = useState('');
  const [reflectionDraft, setReflectionDraft] = useState('');
  const [moodBurstKey, setMoodBurstKey] = useState(0);
  const [moodModalOpen, setMoodModalOpen] = useState(false);
  const [openBookId, setOpenBookId] = useState<string | null>(null);
  const [eventModalSeed, setEventModalSeed] = useState<EventModalSeed | null>(null);
  const activeBook = openBookId
    ? state.books.find((b) => b.id === openBookId) || null
    : null;
  const liveEventModalSeed: EventModalSeed | null = (() => {
    if (!eventModalSeed) return null;
    if (!eventModalSeed.event) return eventModalSeed;
    const fresh = state.events.find((e) => e.id === eventModalSeed.event?.id);
    return fresh ? { ...eventModalSeed, event: fresh } : null;
  })();

  useEffect(() => {
    if (moodBurstKey === 0) return;
    const t = window.setTimeout(() => setMoodBurstKey(0), 3150);
    return () => window.clearTimeout(t);
  }, [moodBurstKey]);

  const todayOccurrences = expandCalendarEvents(state.events, today, today);
  const upNextItems = [
    ...todayOccurrences.map((occ) => ({
      kind: 'event' as const,
      id: occ.occurrenceKey,
      eventId: occ.eventId,
      date: occ.date,
      source: occ.source,
      done: occ.isCompleted,
      title: occ.source.text,
      time: occ.source.time || '',
      labelColor: getCalendarLabel(occ.source.label).color,
    })),
    ...state.tasks
      .filter((t) => !t.done && t.deadlineDate === today)
      .map((t) => ({
        kind: 'task' as const,
        id: t.id,
        eventId: '',
        date: today,
        source: null as CalendarEvent | null,
        done: false,
        title: t.text,
        time: t.deadlineTime || '',
        labelColor: '',
      })),
  ].sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));

  const allOpenTasks = sortUrgentOpenTasks(state.tasks, today);
  const openTasks = allOpenTasks.slice(0, 3);
  const extraTasksCount = Math.max(0, allOpenTasks.length - openTasks.length);

  const waterCount = state.water[today] || 0;
  const moodVal = state.mood[today] || 0;
  const todayPages = state.readingLog?.[today] || 0;
  const monthFinanceEntries = entriesForMonth(state.finances, currentMonth);

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickAdd(quickText)) setQuickText('');
  };

  const handleReflectionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = reflectionDraft.trim();
    if (!clean) return;
    addJournal(clean);
    setReflectionDraft('');
  };

  const handleSelectMood = (value: number, openPopup: boolean) => {
    setMood(value);
    setMoodBurstKey((k) => k + 1);
    if (openPopup) setMoodModalOpen(true);
  };

  const handleSaveMoodNote = (note: string, moodDef: MoodDef) => {
    const lower = note.toLowerCase();
    const tags: string[] = [];
    if (!/\B#mood\b/.test(lower)) tags.push('#mood');
    if (!new RegExp(`\\B#${moodDef.tag}\\b`).test(lower)) tags.push(`#${moodDef.tag}`);
    addJournal(tags.length ? `${note} ${tags.join(' ')}` : note);
  };

  const isDarkTheme = state.theme === 'dark' || state.theme === 'midnight';

  return (
    <>
      <MoodAtmosphere
        moodValue={moodVal}
        burstKey={moodBurstKey}
        isDark={isDarkTheme}
      />
      <div className="relative z-[1] flex flex-col gap-5">
      <HeaderActions>
        <HeaderGhostButton
          label="Weekly review"
          icon={<CalendarRange className="h-3.5 w-3.5" />}
          onClick={openWeeklyReview}
          title="Open 7-day Weekly Review"
        />
        <HeaderPrimaryButton
          label="Finance"
          icon={<Wallet className="h-3.5 w-3.5" />}
          onClick={openFinanceModal}
          title="Log finance entry"
        />
      </HeaderActions>

      {/* Only the Hero keeps a dedicated full-width layout */}
      <SkyHero onOpenProfile={() => onNavigate?.('profile')} />

      {/* Daily check-ins: Habits paired alongside Water, Mood, and Sleep */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Today's habits */}
        <section className="soft-card p-5 lg:col-span-2 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="section-label">Habits</h2>
            <span className="text-xs font-mono-num" style={{ color: 'var(--muted)' }}>
              {state.habits.filter((h) => h.lastDone === today).length} / {state.habits.length}
            </span>
          </div>
          {state.habits.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 flex-1 content-start">
              <AnimatePresence mode="popLayout">
                {state.habits.map((h, i) => (
                  <HabitCard
                    key={h.id}
                    habit={h}
                    index={i}
                    onCheck={checkInHabit}
                    onDelete={(id) =>
                      requestConfirm({
                        title: 'Delete habit?',
                        message: `Remove "${h.name}" and its streak history?`,
                        confirmLabel: 'Delete',
                        destructive: true,
                        onConfirm: () => deleteHabit(id),
                      })
                    }
                  />
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <p className="text-sm py-2" style={{ color: 'var(--muted)' }}>
              No habits
            </p>
          )}
        </section>

        {/* Body & mind check-ins: Water, Mood, and Sleep */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-col gap-5">
          {/* Water */}
          <section className="soft-card p-5 flex flex-col justify-center gap-3 lg:flex-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="section-label">Water</h2>
              <span
                className="text-xs font-mono-num"
                style={{ color: waterCount >= 8 ? '#0284c7' : 'var(--muted)' }}
              >
                {waterCount >= 8 ? 'Goal met' : `${waterCount} / 8`}
              </span>
            </div>
            <AnimatedWaterTracker
              count={waterCount}
              goal={8}
              onDelta={setWaterDelta}
              isDark={isDarkTheme}
            />
          </section>

          {/* Mood */}
          <section className="soft-card p-5 flex flex-col justify-center gap-3 lg:flex-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="section-label">Mood</h2>
              {moodVal > 0 && (
                <button
                  type="button"
                  onClick={() => setMoodModalOpen(true)}
                  className="text-xs font-medium cursor-pointer hover:underline"
                  style={{ color: MOOD_DEFS.find((m) => m.value === moodVal)?.accent || 'var(--muted)' }}
                >
                  {MOOD_DEFS.find((m) => m.value === moodVal)?.label}
                </button>
              )}
            </div>
            <div className="flex items-center justify-between sm:justify-start gap-1.5 flex-wrap">
              {MOOD_DEFS.map((m) => {
                const active = moodVal === m.value;
                return (
                  <motion.button
                    key={m.value}
                    type="button"
                    whileHover={{ y: -2, scale: 1.05 }}
                    whileTap={{ scale: 0.92 }}
                    transition={snappySpring}
                    onClick={() => handleSelectMood(m.value, true)}
                    title={m.label}
                    aria-label={`Mood: ${m.label}`}
                    className="grid h-10 w-10 place-items-center rounded-xl text-xl border cursor-pointer"
                    style={{
                      background: active ? 'var(--accent-soft)' : 'var(--surface-2)',
                      borderColor: active ? m.accent : 'transparent',
                    }}
                  >
                    {m.emoji}
                  </motion.button>
                );
              })}
            </div>
          </section>

          {/* Sleep */}
          <section className="soft-card p-4 sm:col-span-2 lg:col-span-1 flex flex-col justify-center gap-2.5 lg:flex-1">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <h2 className="section-label">Sleep</h2>
            </div>
            <SleepTrackerCard
              compact
              hours={state.sleep[today] ?? 7}
              companion={state.sleepCompanion || 'moon'}
              onCommitHours={setSleep}
              onChangeCompanion={setSleepCompanion}
            />
          </section>
        </div>
      </div>

      {/* Google Keep-style responsive masonry flow for Quick add, Tasks, Up next, and section previews */}
      <div className="columns-1 md:columns-2 xl:columns-3 gap-5 [column-fill:balance]">
        {/* Quick Add note card */}
        <form
          onSubmit={handleQuickAdd}
          className="soft-card p-4 mb-5 break-inside-avoid flex flex-col gap-2.5"
        >
          <span className="section-label">Quick add</span>
          <input
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            placeholder="“Dentist Tue 2pm” or “$14.50 lunch”"
            className="soft-input w-full"
            aria-label="Quick add task, event, expense, or habit"
          />
          <div className="flex justify-end">
            <button type="submit" className="soft-btn-primary !px-3.5 !py-1.5 !text-xs">
              Add
            </button>
          </div>
        </form>

        {/* Open tasks — strictly capped at 3 */}
        <section className="soft-card p-5 mb-5 break-inside-avoid">
          <div className="flex items-center justify-between mb-2">
            <h2 className="section-label">Tasks</h2>
            <span className="font-mono-num text-xs" style={{ color: 'var(--muted)' }}>
              {openTasks.length} / {allOpenTasks.length}
            </span>
          </div>
          {openTasks.length > 0 ? (
            <AnimatePresence mode="popLayout">
              {openTasks.map((t) => {
                const quad = TASK_QUADRANTS.find((q) => q.id === inferTaskQuadrant(t));
                const isOverdue = Boolean(t.deadlineDate && t.deadlineDate < today);
                const dueLabel =
                  t.deadlineDate === today
                    ? `Today${t.deadlineTime ? ` · ${formatTime12(t.deadlineTime)}` : ''}`
                    : t.deadlineDate
                    ? `${isOverdue ? 'Overdue · ' : ''}${t.deadlineDate}${
                        t.deadlineTime ? ` · ${formatTime12(t.deadlineTime)}` : ''
                      }`
                    : quad?.label || '';
                const isFocusing = focusTimer.active && focusTimer.activeTaskId === t.id;
                return (
                  <TaskRowItem
                    key={t.id}
                    id={t.id}
                    text={t.text}
                    done={t.done}
                    metaLabel={dueLabel}
                    isOverdue={isOverdue}
                    isFocusing={isFocusing}
                    onFocus={(taskId) => {
                      if (isFocusing) openFocusModal();
                      else startFocusSession({ taskId, minutes: 25, mode: 'focus' });
                    }}
                    onToggle={toggleTask}
                    onDelete={(id) =>
                      requestConfirm({
                        title: 'Delete task?',
                        message: `Remove "${t.text}" from your tasks?`,
                        confirmLabel: 'Delete',
                        destructive: true,
                        onConfirm: () => deleteTask(id),
                      })
                    }
                  />
                );
              })}
            </AnimatePresence>
          ) : (
            <p className="text-sm py-3" style={{ color: 'var(--muted)' }}>
              No tasks
            </p>
          )}
          {onNavigate && (extraTasksCount > 0 || allOpenTasks.length > 0) && (
            <div className="mt-2 pt-2.5 border-t flex items-center justify-end text-xs" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="inline-flex items-center gap-1 font-semibold cursor-pointer hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                Open Tasks
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </section>

        {/* Up next (Events + Task deadlines) */}
        <section className="soft-card p-5 mb-5 break-inside-avoid flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="section-label">Up next</h2>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                Calendar
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {upNextItems.length > 0 ? (
            <div className="flex flex-col">
              {upNextItems.map((item) => {
                if (item.kind === 'event' && item.source) {
                  const isDoneEvent = item.done;
                  return (
                    <button
                      key={`${item.kind}-${item.id}`}
                      type="button"
                      onClick={() =>
                        setEventModalSeed({
                          mode: 'view',
                          event: item.source!,
                          occurrenceDate: item.date,
                        })
                      }
                      className={`w-full text-left flex items-center justify-between gap-3 py-2.5 border-b last:border-b-0 cursor-pointer transition-[background-color,opacity] hover:bg-[var(--surface-2)] ${
                        isDoneEvent
                          ? 'px-2 -mx-2 rounded-lg border-b-transparent'
                          : 'px-2 -mx-2 rounded-lg'
                      }`}
                      style={{
                        borderColor: isDoneEvent ? 'transparent' : 'var(--border)',
                        background: isDoneEvent ? 'var(--surface-2)' : undefined,
                        opacity: isDoneEvent ? 0.72 : 1,
                      }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{
                            background: isDoneEvent
                              ? 'var(--muted)'
                              : item.labelColor || 'var(--accent)',
                          }}
                        />
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-medium truncate ${
                              isDoneEvent ? 'line-through' : ''
                            }`}
                            style={{ color: isDoneEvent ? 'var(--muted)' : 'var(--text)' }}
                          >
                            {item.title}
                          </div>
                          <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                            {isDoneEvent ? 'Completed · Event' : 'Event'}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`font-mono-num text-xs shrink-0 ${
                          isDoneEvent ? 'line-through' : ''
                        }`}
                        style={{ color: 'var(--muted)' }}
                      >
                        {item.time ? formatTime12(item.time) : 'All day'}
                      </span>
                    </button>
                  );
                }

                return (
                  <div
                    key={`${item.kind}-${item.id}`}
                    className="flex items-center justify-between gap-3 py-2.5 border-b last:border-b-0"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleTask(item.id)}
                        aria-label={`Complete "${item.title}"`}
                        className="h-4.5 w-4.5 shrink-0 rounded-md border-2 cursor-pointer transition-colors hover:border-[var(--accent)]"
                        style={{ borderColor: 'var(--border)' }}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate" style={{ color: 'var(--text)' }}>
                          {item.title}
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                          Task due
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-num text-xs shrink-0" style={{ color: 'var(--muted)' }}>
                      {item.time ? formatTime12(item.time) : 'All day'}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-2.5 py-3 text-sm" style={{ color: 'var(--muted)' }}>
              <CalendarClock className="h-4.5 w-4.5 opacity-60 shrink-0" />
              <span>No events</span>
            </div>
          )}
        </section>

        {/* Library — one-rack wooden shelf */}
        <section className="soft-card p-5 mb-5 break-inside-avoid flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <h2 className="section-label">Library</h2>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('books')}
                className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer whitespace-nowrap hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                Open
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <MiniLibraryRack
            books={state.books}
            todayPages={todayPages}
            onUpdateRead={updateBookRead}
            onOpenBooks={() => onNavigate?.('books')}
            onOpenBook={(book) => setOpenBookId(book.id)}
          />
        </section>

        {/* Journal — mini Constellation of Thought + quick reflection */}
        <section className="soft-card p-5 mb-5 break-inside-avoid flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <NotebookPen className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <h2 className="section-label">Journal</h2>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('journal')}
                className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer whitespace-nowrap hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                Open
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <MiniConstellationGraph
            entries={state.journal}
            onOpenJournal={() => onNavigate?.('journal')}
          />
          <form onSubmit={handleReflectionSubmit} className="flex items-center gap-2">
            <input
              value={reflectionDraft}
              onChange={(e) => setReflectionDraft(e.target.value)}
              placeholder="Quick reflection (#tag)..."
              className="soft-input flex-1 min-w-0 !py-1.5 !text-xs"
              aria-label="Quick journal reflection"
            />
            <button type="submit" className="soft-btn-primary !px-3 !py-1.5 !text-xs shrink-0">
              Save
            </button>
          </form>
        </section>

        {/* Finance — compact radial wheel with hover/tap category tooltip legend */}
        <section className="soft-card p-5 mb-5 break-inside-avoid flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Wallet className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <h2 className="section-label">Finance</h2>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={openFinanceModal}
                className="text-xs font-semibold cursor-pointer hover:underline"
                style={{ color: 'var(--text)' }}
              >
                + Log
              </button>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('finance')}
                  className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer whitespace-nowrap hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  Open
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
          <MiniFinanceWheel
            monthEntries={monthFinanceEntries}
            categories={state.categories}
            currency={state.currency}
          />
        </section>

        {/* Vision — small connected radial graph */}
        <section className="soft-card p-5 mb-5 break-inside-avoid flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Compass className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <h2 className="section-label">Vision</h2>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('vision')}
                className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer whitespace-nowrap hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                Open
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <MiniVisionGraph
            vision={state.vision}
            center={state.visionCenter}
            onOpenVision={() => onNavigate?.('vision')}
          />
        </section>
      </div>

      <MoodCheckInModal
        open={moodModalOpen}
        moodValue={moodVal || 3}
        onClose={() => setMoodModalOpen(false)}
        onSelectMood={(value) => handleSelectMood(value, false)}
        onSaveNote={handleSaveMoodNote}
      />

      {activeBook && (
        <Suspense
          fallback={
            <div
              className="fixed inset-0 z-[125] flex flex-col items-center justify-center gap-3 text-white/85"
              style={{ background: 'rgba(8, 10, 18, 0.84)' }}
            >
              <Loader2 className="h-6 w-6 animate-spin" />
              <span className="text-xs font-medium">Opening reader…</span>
            </div>
          }
        >
          <BookReaderOverlay
            book={activeBook}
            onClose={() => setOpenBookId(null)}
          />
        </Suspense>
      )}

      <CalendarEventModal
        seed={liveEventModalSeed}
        onClose={() => setEventModalSeed(null)}
        onSave={(data, editId) => {
          if (editId) {
            updateEvent(editId, data);
            toast('Event updated', 'good');
          } else {
            addEvent(data);
          }
        }}
        onSaveTask={(title, opts) => addTask(title, opts)}
        onDuplicate={(data) => addEvent(data)}
        onToggleComplete={toggleEventOccurrenceDone}
        onDeleteSeries={(id) => {
          deleteEvent(id);
          toast('Event deleted');
        }}
        onExcludeOccurrence={(id, d) => excludeEventDate(id, d)}
      />
      </div>
    </>
  );
};
