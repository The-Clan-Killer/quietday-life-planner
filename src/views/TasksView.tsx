import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  Maximize2,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Task, TaskQuadrant } from '../types/softhour';
import { TASK_QUADRANTS } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import { inferTaskQuadrant, todayKey } from '../utils/helpers';
import { AnimatedModal, calmSpring } from '../components/MotionPrimitives';
import {
  HeaderActions,
  HeaderGhostButton,
  HeaderPrimaryButton,
  HeaderTitle,
} from '../components/HeaderSlot';

export const TasksView: React.FC = () => {
  const {
    state,
    addTask,
    toggleTask,
    setTaskQuadrant,
    postponeTask,
    deleteTask,
    focusTimer,
    startFocusSession,
    openFocusModal,
    navigationTarget,
    clearNavigationTarget,
    requestConfirm,
    toast,
  } = useSoftHour();

  const [expandedQuadrant, setExpandedQuadrant] = useState<TaskQuadrant | null>(null);
  const [showCompletedInMatrix, setShowCompletedInMatrix] = useState(false);
  const [highlightedTaskId, setHighlightedTaskId] = useState<string | null>(null);

  // Per-quadrant inline quick-add drafts for the 2x2 screen
  const [inlineDrafts, setInlineDrafts] = useState<Record<TaskQuadrant, string>>({
    do_first: '',
    schedule: '',
    delegate: '',
    later: '',
  });

  // Full-screen inline add draft (supports optional deadline)
  const [fullAddText, setFullAddText] = useState('');
  const [fullAddDate, setFullAddDate] = useState('');
  const [fullAddTime, setFullAddTime] = useState('');

  // Modal create state
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [text, setText] = useState('');
  const [quadrant, setQuadrant] = useState<TaskQuadrant>('do_first');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [deadlineTime, setDeadlineTime] = useState('');

  // Postpone modal state
  const [postponeTarget, setPostponeTarget] = useState<Task | null>(null);
  const [ppDate, setPpDate] = useState('');
  const [ppTime, setPpTime] = useState('');

  // Escape exits full-screen quadrant view when no modal is open
  useEffect(() => {
    if (!expandedQuadrant || newModalOpen || postponeTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpandedQuadrant(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expandedQuadrant, newModalOpen, postponeTarget]);

  // Consume Quick Search task navigation target
  useEffect(() => {
    if (!navigationTarget || navigationTarget.tab !== 'tasks' || navigationTarget.kind !== 'task') {
      return;
    }
    const targetId = navigationTarget.itemId;
    clearNavigationTarget(navigationTarget.id);
    if (!targetId) return;
    const found = state.tasks.find((t) => t.id === targetId);
    if (!found) return;
    setExpandedQuadrant(inferTaskQuadrant(found));
    setHighlightedTaskId(found.id);
    const timer = window.setTimeout(() => setHighlightedTaskId(null), 2600);
    return () => window.clearTimeout(timer);
  }, [clearNavigationTarget, navigationTarget, state.tasks]);

  const tasksByQuadrant: Record<TaskQuadrant, { open: Task[]; done: Task[] }> = {
    do_first: { open: [], done: [] },
    schedule: { open: [], done: [] },
    delegate: { open: [], done: [] },
    later: { open: [], done: [] },
  };

  for (const t of state.tasks) {
    const q = inferTaskQuadrant(t);
    if (t.done) tasksByQuadrant[q].done.push(t);
    else tasksByQuadrant[q].open.push(t);
  }

  const openTotal = state.tasks.filter((t) => !t.done).length;
  const completedTotal = state.tasks.length - openTotal;

  const openNewModal = (defaultQuad: TaskQuadrant = 'do_first') => {
    setQuadrant(defaultQuad);
    setNewModalOpen(true);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) {
      toast('Enter a task name', 'warn');
      return;
    }
    addTask(text, {
      quadrant,
      deadlineDate: deadlineDate || undefined,
      deadlineTime: deadlineTime || undefined,
    });
    setText('');
    setDeadlineDate('');
    setDeadlineTime('');
    setNewModalOpen(false);
    toast('Task created', 'good');
  };

  const handleInlineAdd = (q: TaskQuadrant, e: React.FormEvent) => {
    e.preventDefault();
    const clean = inlineDrafts[q].trim();
    if (!clean) return;
    addTask(clean, { quadrant: q });
    setInlineDrafts((prev) => ({ ...prev, [q]: '' }));
    toast('Task added', 'good');
  };

  const handleFullAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expandedQuadrant) return;
    const clean = fullAddText.trim();
    if (!clean) {
      toast('Enter a task name', 'warn');
      return;
    }
    addTask(clean, {
      quadrant: expandedQuadrant,
      deadlineDate: fullAddDate || undefined,
      deadlineTime: fullAddTime || undefined,
    });
    setFullAddText('');
    setFullAddDate('');
    setFullAddTime('');
    toast('Task added', 'good');
  };

  const openPostpone = (t: Task) => {
    setPostponeTarget(t);
    setPpDate(t.deadlineDate || todayKey());
    setPpTime(t.deadlineTime || '09:00');
  };

  const handlePostpone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!postponeTarget) return;
    if (!ppDate) {
      toast('Choose a new date', 'warn');
      return;
    }
    postponeTask(postponeTarget.id, ppDate, ppTime);
    setPostponeTarget(null);
  };

  const confirmDelete = (t: Task) => {
    requestConfirm({
      title: 'Delete task?',
      message: `Remove "${t.text}" from your tasks?`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => deleteTask(t.id),
    });
  };

  const activeQuadDef = expandedQuadrant
    ? TASK_QUADRANTS.find((q) => q.id === expandedQuadrant) || TASK_QUADRANTS[0]
    : null;

  const renderCheckButton = (t: Task, compact = false) => (
    <motion.button
      type="button"
      onClick={() => toggleTask(t.id)}
      whileTap={{ scale: 0.88 }}
      aria-label={t.done ? `Mark "${t.text}" incomplete` : `Complete "${t.text}"`}
      className={`grid shrink-0 place-items-center rounded-lg border-2 cursor-pointer transition-colors ${
        compact ? 'h-5.5 w-5.5' : 'h-6.5 w-6.5'
      }`}
      style={{
        background: t.done ? 'var(--good)' : 'var(--card)',
        borderColor: t.done ? 'var(--good)' : 'var(--border)',
      }}
    >
      <svg
        viewBox="0 0 24 24"
        className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'}
        fill="none"
        stroke="#fff"
        strokeWidth="3.2"
      >
        <motion.path
          d="M5 12.5l4.5 4.5L19 7.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: t.done ? 1 : 0, opacity: t.done ? 1 : 0 }}
          transition={{ duration: 0.22 }}
        />
      </svg>
    </motion.button>
  );

  return (
    <div className="flex flex-col gap-4">
      {activeQuadDef && expandedQuadrant ? (
        <>
          <HeaderTitle text={activeQuadDef.label} />
          <HeaderActions>
            <HeaderGhostButton
              label="Back"
              icon={<ArrowLeft className="h-4 w-4" />}
              onClick={() => setExpandedQuadrant(null)}
              title="Back to 4-quadrant matrix (Esc)"
            />
            <HeaderPrimaryButton
              label="New task"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => openNewModal(expandedQuadrant)}
            />
          </HeaderActions>
        </>
      ) : (
        <HeaderActions>
          {completedTotal > 0 && (
            <HeaderGhostButton
              label={showCompletedInMatrix ? 'Hide done' : `Show done (${completedTotal})`}
              icon={<CheckCircle2 className="h-4 w-4" />}
              onClick={() => setShowCompletedInMatrix((v) => !v)}
              title="Toggle completed tasks in matrix"
            />
          )}
          <HeaderPrimaryButton
            label="New task"
            icon={<Plus className="h-4 w-4" />}
            onClick={() => openNewModal('do_first')}
          />
        </HeaderActions>
      )}

      <AnimatePresence mode="wait">
        {!expandedQuadrant ? (
          <motion.div
            key="eisenhower-matrix"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={calmSpring}
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            {TASK_QUADRANTS.map((quad) => {
              const bucket = tasksByQuadrant[quad.id];
              const visibleTasks = showCompletedInMatrix
                ? [...bucket.open, ...bucket.done]
                : bucket.open;

              return (
                <section
                  key={quad.id}
                  className="soft-card p-4 flex flex-col gap-3 min-h-[270px] md:h-[calc((100vh-176px)/2)] md:min-h-[260px] md:max-h-[380px]"
                  style={{
                    borderTopWidth: '3px',
                    borderTopColor: quad.accentVar,
                  }}
                >
                  {/* Quadrant Header */}
                  <div className="flex items-start justify-between gap-2 shrink-0 select-none">
                    <button
                      type="button"
                      onClick={() => setExpandedQuadrant(quad.id)}
                      className="text-left min-w-0 flex-1 group cursor-pointer rounded-lg -m-1 p-1 transition-colors hover:bg-[var(--surface-2)]"
                      title={`Open ${quad.label} full screen`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="font-mono-num text-[11px] font-bold tracking-tight"
                          style={{ color: quad.accentVar }}
                        >
                          {quad.shortTag}
                        </span>
                        <h2
                          className="font-display text-sm font-bold truncate group-hover:underline"
                          style={{ color: 'var(--text)' }}
                        >
                          {quad.label}
                        </h2>
                        <span
                          className="font-mono-num text-xs ml-auto pr-1"
                          style={{ color: 'var(--muted)' }}
                        >
                          {bucket.open.length}
                        </span>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openNewModal(quad.id)}
                        title={`Add task with details to ${quad.label}`}
                        aria-label={`New detailed task in ${quad.label}`}
                        className="soft-btn-ghost !p-1.5"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedQuadrant(quad.id)}
                        aria-label={`Open ${quad.label} full screen`}
                        title={`Open ${quad.label} full screen`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors hover:bg-[var(--surface-2)]"
                        style={{
                          borderColor: 'var(--border)',
                          color: 'var(--text)',
                          background: 'var(--card)',
                        }}
                      >
                        <Maximize2 className="h-3 w-3" style={{ color: quad.accentVar }} />
                        <span>Open</span>
                      </button>
                    </div>
                  </div>

                  {/* In-Box Quick Add */}
                  <form
                    onSubmit={(e) => handleInlineAdd(quad.id, e)}
                    className="flex items-center gap-1.5 shrink-0"
                  >
                    <input
                      value={inlineDrafts[quad.id]}
                      onChange={(e) =>
                        setInlineDrafts((prev) => ({ ...prev, [quad.id]: e.target.value }))
                      }
                      placeholder={`Add to ${quad.label}...`}
                      aria-label={`Quick add task to ${quad.label}`}
                      className="soft-input flex-1 min-w-0 !py-1.5 !px-2.5 !text-xs"
                    />
                    <button
                      type="submit"
                      aria-label={`Add task to ${quad.label}`}
                      className="h-8 w-8 shrink-0 grid place-items-center rounded-xl text-white cursor-pointer transition-[filter] hover:brightness-110 active:scale-95"
                      style={{ background: quad.accentVar }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </form>

                  {/* Compact Scrollable Task Rows */}
                  <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 flex flex-col">
                    {visibleTasks.length > 0 ? (
                      <AnimatePresence mode="popLayout">
                        {visibleTasks.map((t) => (
                          <motion.div
                            key={t.id}
                            layout
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, x: -8 }}
                            transition={calmSpring}
                            className="group flex items-center gap-2 py-2 border-b last:border-b-0"
                            style={{ borderColor: 'var(--border)' }}
                          >
                            {renderCheckButton(t, true)}

                            <div className="flex-1 min-w-0">
                              <div
                                title={t.text}
                                className="text-xs sm:text-[13px] font-medium truncate"
                                style={{
                                  color: t.done ? 'var(--muted)' : 'var(--text)',
                                  textDecoration: t.done ? 'line-through' : 'none',
                                  opacity: t.done ? 0.65 : 1,
                                }}
                              >
                                {t.text}
                              </div>
                              {(t.deadlineDate || t.deadlineTime) && (
                                <div
                                  className="flex items-center gap-1 text-[11px] font-mono-num mt-0.5 truncate"
                                  style={{ color: 'var(--muted)' }}
                                >
                                  <Clock className="h-2.5 w-2.5 shrink-0" />
                                  <span>
                                    {t.deadlineDate || ''}
                                    {t.deadlineDate && t.deadlineTime ? ' ' : ''}
                                    {t.deadlineTime || ''}
                                  </span>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                              {!t.done && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (focusTimer.active && focusTimer.activeTaskId === t.id) {
                                      openFocusModal();
                                    } else {
                                      startFocusSession({ taskId: t.id, minutes: 25, mode: 'focus' });
                                    }
                                  }}
                                  title="Start focus sprint"
                                  aria-label={`Focus on "${t.text}"`}
                                  className="soft-btn-ghost !p-1"
                                  style={{
                                    color:
                                      focusTimer.active && focusTimer.activeTaskId === t.id
                                        ? 'var(--accent)'
                                        : 'var(--muted)',
                                  }}
                                >
                                  <Play className="h-3.5 w-3.5 fill-current" />
                                </button>
                              )}
                              {!t.done && (
                                <button
                                  type="button"
                                  onClick={() => openPostpone(t)}
                                  title="Postpone deadline"
                                  aria-label={`Postpone "${t.text}"`}
                                  className="soft-btn-ghost !p-1"
                                  style={{ color: 'var(--accent)' }}
                                >
                                  <CalendarClock className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => confirmDelete(t)}
                                title="Delete task"
                                aria-label={`Delete "${t.text}"`}
                                className="soft-btn-ghost soft-btn-danger !p-1"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    ) : (
                      <div className="flex-1 flex items-center justify-center text-center py-4">
                        <p className="text-xs" style={{ color: 'var(--muted)' }}>
                          No tasks
                        </p>
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </motion.div>
        ) : (
          activeQuadDef && (
            <motion.section
              key={`fullscreen-${expandedQuadrant}`}
              initial={{ opacity: 0, scale: 0.985, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.985, y: 8 }}
              transition={calmSpring}
              className="soft-card p-5 sm:p-6 flex flex-col gap-5 min-h-[calc(100vh-132px)]"
              style={{
                borderTopWidth: '3px',
                borderTopColor: activeQuadDef.accentVar,
              }}
            >
              {/* Full-Screen Toolbar with Back Button & Quadrant Switcher */}
              <div
                className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setExpandedQuadrant(null)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors hover:bg-[var(--surface-2)]"
                    style={{
                      borderColor: 'var(--border)',
                      background: 'var(--surface-2)',
                      color: 'var(--text)',
                    }}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back</span>
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="font-mono-num text-xs font-bold"
                        style={{ color: activeQuadDef.accentVar }}
                      >
                        {activeQuadDef.shortTag}
                      </span>
                      <h2
                        className="font-display text-lg font-bold truncate"
                        style={{ color: 'var(--text)' }}
                      >
                        {activeQuadDef.label}
                      </h2>
                    </div>
                    <p className="text-xs font-mono-num truncate" style={{ color: 'var(--muted)' }}>
                      {tasksByQuadrant[expandedQuadrant].open.length} open · {tasksByQuadrant[expandedQuadrant].done.length} done
                    </p>
                  </div>
                </div>

                {/* Jump directly between quadrants in full screen */}
                <div
                  role="tablist"
                  aria-label="Switch quadrant"
                  className="inline-flex items-center gap-1 p-1 rounded-xl border overflow-x-auto max-w-full"
                  style={{
                    background: 'var(--surface-2)',
                    borderColor: 'var(--border)',
                  }}
                >
                  {TASK_QUADRANTS.map((q) => {
                    const active = q.id === expandedQuadrant;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setExpandedQuadrant(q.id)}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                        style={
                          active
                            ? {
                                background: 'var(--card)',
                                color: 'var(--text)',
                                boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
                              }
                            : { color: 'var(--muted)' }
                        }
                      >
                        {q.label}{' '}
                        <span className="font-mono-num opacity-75">
                          {tasksByQuadrant[q.id].open.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Full-Screen Inline Task Creator */}
              <form
                onSubmit={handleFullAdd}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
              >
                <input
                  value={fullAddText}
                  onChange={(e) => setFullAddText(e.target.value)}
                  placeholder={`Add a task to ${activeQuadDef.label}...`}
                  aria-label={`Add task to ${activeQuadDef.label}`}
                  className="soft-input flex-1 min-w-0"
                  autoFocus
                />
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="date"
                    value={fullAddDate}
                    onChange={(e) => setFullAddDate(e.target.value)}
                    aria-label="Optional deadline date"
                    className="soft-input font-mono-num text-xs !py-2.5"
                  />
                  <input
                    type="time"
                    value={fullAddTime}
                    onChange={(e) => setFullAddTime(e.target.value)}
                    aria-label="Optional deadline time"
                    className="soft-input font-mono-num text-xs !py-2.5"
                  />
                  <button
                    type="submit"
                    className="soft-btn-primary inline-flex items-center gap-1.5"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add</span>
                  </button>
                </div>
              </form>

              {/* Active Tasks in Full Screen */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="section-label">Open tasks</h3>
                  <span className="font-mono-num text-xs" style={{ color: 'var(--muted)' }}>
                    {tasksByQuadrant[expandedQuadrant].open.length}
                  </span>
                </div>

                {tasksByQuadrant[expandedQuadrant].open.length > 0 ? (
                  <AnimatePresence mode="popLayout">
                    {tasksByQuadrant[expandedQuadrant].open.map((t) => (
                      <motion.div
                        key={t.id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -12 }}
                        transition={calmSpring}
                        className="flex flex-wrap sm:flex-nowrap items-center gap-3 py-3 border-b last:border-b-0 rounded-lg px-2 -mx-2 transition-colors"
                        style={{
                          borderColor: 'var(--border)',
                          background:
                            highlightedTaskId === t.id ? 'var(--accent-soft)' : 'transparent',
                        }}
                      >
                        {renderCheckButton(t)}

                        <div className="flex-1 min-w-[180px]">
                          <div
                            className="text-sm font-medium break-words"
                            style={{ color: 'var(--text)' }}
                          >
                            {t.text}
                          </div>
                          {(t.deadlineDate || t.deadlineTime || (t.postponedCount || 0) > 0) && (
                            <div
                              className="flex items-center flex-wrap gap-2 text-xs font-mono-num mt-0.5"
                              style={{ color: 'var(--muted)' }}
                            >
                              {(t.deadlineDate || t.deadlineTime) && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {t.deadlineDate || ''}
                                  {t.deadlineDate && t.deadlineTime ? ' ' : ''}
                                  {t.deadlineTime || ''}
                                </span>
                              )}
                              {(t.postponedCount || 0) > 0 && (
                                <span>· postponed {t.postponedCount}×</span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.9 }}
                            onClick={() => {
                              if (focusTimer.active && focusTimer.activeTaskId === t.id) {
                                openFocusModal();
                              } else {
                                startFocusSession({ taskId: t.id, minutes: 25, mode: 'focus' });
                              }
                            }}
                            title="Start 25m focus sprint"
                            aria-label={`Focus on "${t.text}"`}
                            className="soft-btn-ghost !p-1.5"
                            style={{
                              color:
                                focusTimer.active && focusTimer.activeTaskId === t.id
                                  ? 'var(--accent)'
                                  : 'var(--muted)',
                            }}
                          >
                            <Play className="h-4 w-4 fill-current" />
                          </motion.button>

                          <select
                            value={inferTaskQuadrant(t)}
                            onChange={(e) =>
                              setTaskQuadrant(t.id, e.target.value as TaskQuadrant)
                            }
                            aria-label={`Move "${t.text}" to quadrant`}
                            title="Move to another quadrant"
                            className="soft-input !py-1.5 !px-2.5 !text-xs cursor-pointer"
                          >
                            {TASK_QUADRANTS.map((qOpt) => (
                              <option key={qOpt.id} value={qOpt.id}>
                                {qOpt.label}
                              </option>
                            ))}
                          </select>

                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.9 }}
                            onClick={() => openPostpone(t)}
                            title="Postpone task deadline"
                            aria-label={`Postpone "${t.text}"`}
                            className="soft-btn-ghost !p-1.5"
                            style={{ color: 'var(--accent)' }}
                          >
                            <CalendarClock className="h-4 w-4" />
                          </motion.button>

                          <button
                            type="button"
                            onClick={() => confirmDelete(t)}
                            title="Delete task"
                            aria-label={`Delete "${t.text}"`}
                            className="soft-btn-ghost soft-btn-danger !p-1.5"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                ) : (
                  <p className="text-sm py-4" style={{ color: 'var(--muted)' }}>
                    No tasks
                  </p>
                )}
              </div>

              {/* Completed Tasks in This Quadrant */}
              {tasksByQuadrant[expandedQuadrant].done.length > 0 && (
                <div
                  className="pt-4 border-t flex flex-col gap-1"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="section-label">Completed</h3>
                    <span className="font-mono-num text-xs" style={{ color: 'var(--muted)' }}>
                      {tasksByQuadrant[expandedQuadrant].done.length}
                    </span>
                  </div>
                  <AnimatePresence mode="popLayout">
                    {tasksByQuadrant[expandedQuadrant].done.map((t) => (
                      <motion.div
                        key={t.id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -12 }}
                        transition={calmSpring}
                        className="flex items-center gap-3 py-2.5 border-b last:border-b-0"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        {renderCheckButton(t)}
                        <div className="flex-1 min-w-0">
                          <div
                            className="text-sm font-medium line-through break-words"
                            style={{ color: 'var(--muted)', opacity: 0.72 }}
                          >
                            {t.text}
                          </div>
                          {(t.deadlineDate || t.deadlineTime) && (
                            <div
                              className="flex items-center gap-1 text-xs font-mono-num mt-0.5"
                              style={{ color: 'var(--muted)', opacity: 0.7 }}
                            >
                              <Clock className="h-3 w-3" />
                              {t.deadlineDate || ''}
                              {t.deadlineDate && t.deadlineTime ? ' ' : ''}
                              {t.deadlineTime || ''}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => confirmDelete(t)}
                          title="Delete task"
                          aria-label={`Delete "${t.text}"`}
                          className="soft-btn-ghost soft-btn-danger !p-1.5 shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </motion.section>
          )
        )}
      </AnimatePresence>

      {/* New Task Modal */}
      <AnimatedModal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        title="New task"
      >
        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
              Task name
            </label>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="What needs doing?"
              className="soft-input w-full"
              autoFocus
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
              Quadrant
            </label>
            <div className="grid grid-cols-2 gap-2">
              {TASK_QUADRANTS.map((qOpt) => {
                const active = quadrant === qOpt.id;
                return (
                  <button
                    key={qOpt.id}
                    type="button"
                    onClick={() => setQuadrant(qOpt.id)}
                    className="text-left px-3 py-2 rounded-xl border cursor-pointer transition-colors"
                    style={{
                      background: active ? 'var(--accent-soft)' : 'var(--surface-2)',
                      borderColor: active ? qOpt.accentVar : 'transparent',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-xs font-semibold"
                        style={{ color: 'var(--text)' }}
                      >
                        {qOpt.label}
                      </span>
                      <span
                        className="font-mono-num text-[10px] font-bold"
                        style={{ color: qOpt.accentVar }}
                      >
                        {qOpt.shortTag}
                      </span>
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                      {qOpt.cue}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                Deadline date (optional)
              </label>
              <input
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                className="soft-input w-full font-mono-num"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                Deadline time (optional)
              </label>
              <input
                type="time"
                value={deadlineTime}
                onChange={(e) => setDeadlineTime(e.target.value)}
                className="soft-input w-full font-mono-num"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={() => setNewModalOpen(false)} className="soft-btn-ghost">
              Cancel
            </button>
            <button type="submit" className="soft-btn-primary">
              Create task
            </button>
          </div>
        </form>
      </AnimatedModal>

      {/* Postpone Task Modal */}
      <AnimatedModal
        open={Boolean(postponeTarget)}
        onClose={() => setPostponeTarget(null)}
        title="Postpone task"
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handlePostpone} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
              New deadline date
            </label>
            <input
              type="date"
              value={ppDate}
              onChange={(e) => setPpDate(e.target.value)}
              className="soft-input w-full font-mono-num"
              autoFocus
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
              New deadline time
            </label>
            <input
              type="time"
              value={ppTime}
              onChange={(e) => setPpTime(e.target.value)}
              className="soft-input w-full font-mono-num"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setPostponeTarget(null)}
              className="soft-btn-ghost"
            >
              Cancel
            </button>
            <button type="submit" className="soft-btn-primary">
              Save new deadline
            </button>
          </div>
        </form>
      </AnimatedModal>
    </div>
  );
};
