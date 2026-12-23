import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Calendar,
  Check,
  Flame,
  Heart,
  Leaf,
  Link2,
  Minus,
  MoreHorizontal,
  Pencil,
  PiggyBank,
  Plus,
  Rocket,
  RotateCcw,
  Sun,
  Trash2,
} from 'lucide-react';
import type {
  VisionGoal,
  VisionGoalAutoSource,
  VisionGoalCategory,
  VisionGoalItem,
  VisionGoalMode,
} from '../types/softhour';
import { VISION_GOAL_CATEGORIES } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import { todayKey, uid } from '../utils/helpers';
import {
  getVisionGlow,
  isDarkTheme,
  resolveGoalProgress,
  type ResolvedGoal,
} from '../utils/visionProgress';
import { AnimatedModal, calmSpring, softEase } from './MotionPrimitives';

function categoryDef(id: VisionGoalCategory) {
  return VISION_GOAL_CATEGORIES.find((c) => c.id === id) || VISION_GOAL_CATEGORIES[0];
}

function CategoryIcon({ category, className }: { category: VisionGoalCategory; className?: string }) {
  switch (category) {
    case 'mind':
      return <Leaf className={className} />;
    case 'growth':
      return <BookOpen className={className} />;
    case 'work':
      return <Rocket className={className} />;
    case 'money':
      return <PiggyBank className={className} />;
    case 'health':
      return <Heart className={className} />;
    default:
      return <Sun className={className} />;
  }
}

function formatTargetDate(raw?: string): string {
  if (!raw) return '';
  if (/^\d{4}-\d{2}$/.test(raw)) {
    const [y, m] = raw.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }
  return raw;
}

const ProgressRing: React.FC<{ pct: number; color: string; hasGlow?: boolean }> = ({
  pct,
  color,
  hasGlow,
}) => {
  const size = 58;
  const stroke = 5.5;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - Math.max(0, Math.min(100, pct)) / 100);

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        className="-rotate-90 block overflow-visible"
        style={
          hasGlow
            ? { filter: `drop-shadow(0 0 6px color-mix(in srgb, ${color} 42%, transparent))` }
            : undefined
        }
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="color-mix(in srgb, var(--border) 85%, transparent)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={false}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.45, ease: softEase }}
        />
      </svg>
      <span
        className="absolute inset-0 grid place-items-center font-mono-num text-[11px] font-bold"
        style={{ color: pct >= 100 ? color : 'var(--text)' }}
      >
        {pct}%
      </span>
    </div>
  );
};

interface VisionGoalCardProps {
  goal: VisionGoal;
  resolved: ResolvedGoal;
  isDark: boolean;
  onEdit: (goal: VisionGoal) => void;
  onToggleAchieved: (goal: VisionGoal) => void;
  onDelete: (goal: VisionGoal) => void;
  onAdjustValue: (id: string, delta: number) => void;
  onToggleItem: (goalId: string, itemId: string) => void;
  onAddItem: (goalId: string, text: string) => void;
  onCheckInStreak: (goalId: string) => void;
}

const VisionGoalCard: React.FC<VisionGoalCardProps> = ({
  goal,
  resolved,
  isDark,
  onEdit,
  onToggleAchieved,
  onDelete,
  onAdjustValue,
  onToggleItem,
  onAddItem,
  onCheckInStreak,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [newItemText, setNewItemText] = useState('');
  const cat = categoryDef(goal.category);
  const glow = getVisionGlow(resolved.pct, resolved.isAchieved, { isDark });
  const barColor =
    glow.tier === 'achieved' || glow.tier === 'building' ? glow.accentColor : cat.accent;
  const ringColor = glow.tier === 'idle' ? 'color-mix(in srgb, var(--muted) 55%, var(--border))' : glow.accentColor;
  const cardBackground =
    glow.tier === 'achieved'
      ? `linear-gradient(155deg, ${glow.surfaceWash} 0%, color-mix(in srgb, ${cat.accent} 6%, var(--card)) 52%, var(--card) 100%)`
      : glow.tier === 'building'
      ? `linear-gradient(155deg, ${glow.surfaceWash} 0%, color-mix(in srgb, ${cat.accent} 8%, var(--card)) 55%, var(--card) 100%)`
      : `linear-gradient(155deg, color-mix(in srgb, ${cat.accent} 10%, var(--card)) 0%, var(--card) 58%)`;
  const today = todayKey();
  const checkedToday = goal.lastCheckIn === today;
  const stepAmt = Math.max(0.5, Number(goal.step) || 1);
  const items = goal.items || [];
  const nextStepIdx = items.findIndex((i) => !i.done);

  const handleAddInlineItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemText.trim()) return;
    onAddItem(goal.id, newItemText);
    setNewItemText('');
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={calmSpring}
      className="relative rounded-[22px] p-5 border flex flex-col gap-4 transition-[box-shadow,border-color,background] duration-300"
      style={{
        borderColor: glow.borderColor,
        background: cardBackground,
        boxShadow: glow.cardShadow,
      }}
    >
      {/* Top header row: icon tile + metadata + title/quote + ring + menu */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <div
            className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl transition-colors duration-300"
            style={{
              background:
                glow.tier === 'achieved'
                  ? 'color-mix(in srgb, #f5b942 20%, var(--card))'
                  : `color-mix(in srgb, ${cat.accent} 16%, var(--card))`,
              color: glow.tier === 'achieved' ? glow.accentColor : cat.accent,
            }}
          >
            <CategoryIcon category={goal.category} className="h-5 w-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span className="font-semibold" style={{ color: cat.accent }}>
                {cat.label}
              </span>
              {goal.targetDate && (
                <span className="inline-flex items-center gap-1 font-mono-num" style={{ color: 'var(--muted)' }}>
                  <Calendar className="h-3 w-3 shrink-0" />
                  by {formatTargetDate(goal.targetDate)}
                </span>
              )}
              {resolved.isAchieved && (
                <span className="font-semibold" style={{ color: glow.accentColor }}>
                  · Achieved
                </span>
              )}
            </div>

            <h3
              className="font-display text-lg font-bold tracking-tight leading-snug mt-0.5"
              style={{ color: 'var(--text)' }}
            >
              {goal.title}
            </h3>

            {goal.quote && (
              <p className="text-xs italic mt-0.5 leading-relaxed" style={{ color: 'var(--muted)' }}>
                “{goal.quote}”
              </p>
            )}
          </div>
        </div>

        <div className="flex items-start gap-1.5 shrink-0">
          <ProgressRing pct={resolved.pct} color={ringColor} hasGlow={glow.hasGlow} />

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((p) => !p)}
              aria-label={`Options for ${goal.title}`}
              className="grid h-7 w-7 place-items-center rounded-lg cursor-pointer transition-colors hover:bg-[var(--surface-2)]"
              style={{ color: 'var(--muted)' }}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            <AnimatePresence>
              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setMenuOpen(false)}
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.94, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.94, y: -4 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 top-8 z-30 min-w-[148px] rounded-xl border p-1 shadow-lg flex flex-col"
                    style={{
                      background: 'var(--card)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onEdit(goal);
                      }}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-left cursor-pointer hover:bg-[var(--surface-2)]"
                      style={{ color: 'var(--text)' }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit goal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onToggleAchieved(goal);
                      }}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-left cursor-pointer hover:bg-[var(--surface-2)]"
                      style={{ color: 'var(--text)' }}
                    >
                      {goal.achieved ? (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reopen
                        </>
                      ) : (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Mark achieved
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onDelete(goal);
                      }}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-left cursor-pointer hover:bg-red-500/10"
                      style={{ color: 'var(--bad, #dc2626)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Mode-specific tracking body */}
      {goal.mode === 'numeric' && (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-mono-num" style={{ color: 'var(--muted)' }}>
              <span className="font-display text-xl font-bold" style={{ color: 'var(--text)' }}>
                {resolved.currentVal.toLocaleString()}
                {goal.unit ? ` ${goal.unit}` : ''}
              </span>{' '}
              of {resolved.targetVal.toLocaleString()}
              {goal.unit ? ` ${goal.unit}` : ''}
            </div>

            {!resolved.isAuto && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onAdjustValue(goal.id, -stepAmt)}
                  disabled={resolved.currentVal <= 0}
                  aria-label={`Decrease ${goal.title}`}
                  className="grid h-8 w-8 place-items-center rounded-full border cursor-pointer transition-colors hover:bg-[var(--surface-2)] disabled:opacity-40"
                  style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustValue(goal.id, stepAmt)}
                  aria-label={`Increase ${goal.title}`}
                  className="grid h-8 w-8 place-items-center rounded-full cursor-pointer transition-[filter] hover:brightness-95"
                  style={{
                    background: `color-mix(in srgb, ${cat.accent} 18%, var(--card))`,
                    color: cat.accent,
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="h-2 rounded-full overflow-hidden" style={{ background: 'color-mix(in srgb, var(--border) 65%, transparent)' }}>
            <motion.div
              className="h-full rounded-full"
              style={{
                background: barColor,
                boxShadow: glow.hasGlow
                  ? `0 0 8px color-mix(in srgb, ${barColor} 45%, transparent)`
                  : undefined,
              }}
              initial={false}
              animate={{ width: `${resolved.pct}%` }}
              transition={{ duration: 0.4, ease: softEase }}
            />
          </div>

          {resolved.isAuto && resolved.autoLabel && (
            <div className="inline-flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--muted)' }}>
              <Link2 className="h-3 w-3 shrink-0" />
              <span>{resolved.autoLabel}</span>
            </div>
          )}
        </div>
      )}

      {goal.mode === 'streak' && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-1.5 font-mono-num" style={{ color: 'var(--muted)' }}>
              <Flame className="h-4 w-4 self-center shrink-0" style={{ color: cat.accent }} />
              <span className="font-display text-xl font-bold" style={{ color: 'var(--text)' }}>
                {resolved.currentVal} days
              </span>
              <span className="text-xs">of {resolved.targetVal}-day streak</span>
            </div>
            {!resolved.isAuto && (
              <button
                type="button"
                onClick={() => onCheckInStreak(goal.id)}
                disabled={checkedToday}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-[filter] disabled:opacity-60 whitespace-nowrap"
                style={{
                  background: checkedToday ? 'var(--surface-2)' : cat.accent,
                  color: checkedToday ? 'var(--muted)' : '#ffffff',
                }}
              >
                {checkedToday ? 'Checked in' : 'Check in'}
              </button>
            )}
          </div>

          {/* Visual milestone dot bar (up to 30 slots) */}
          <div className="flex items-center gap-1 flex-wrap">
            {Array.from({ length: Math.min(30, resolved.targetVal) }).map((_, idx) => {
              const filled = idx < Math.min(30, Math.round((resolved.currentVal / resolved.targetVal) * Math.min(30, resolved.targetVal)));
              return (
                <span
                  key={idx}
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full transition-colors"
                  style={{
                    background: filled
                      ? barColor
                      : 'color-mix(in srgb, var(--border) 90%, transparent)',
                    boxShadow:
                      filled && glow.tier === 'achieved'
                        ? '0 0 6px rgba(245, 185, 66, 0.55)'
                        : undefined,
                  }}
                />
              );
            })}
          </div>

          {resolved.isAuto && resolved.autoLabel && (
            <div className="inline-flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--muted)' }}>
              <Link2 className="h-3 w-3 shrink-0" />
              <span>{resolved.autoLabel}</span>
            </div>
          )}
        </div>
      )}

      {(goal.mode === 'checklist' || goal.mode === 'steps') && (
        <div className="flex flex-col gap-2">
          {goal.mode === 'steps' && items.length > 0 && (
            <div className="text-[11px] font-mono-num" style={{ color: 'var(--muted)' }}>
              {nextStepIdx >= 0
                ? `Next: Step ${nextStepIdx + 1} of ${items.length}`
                : `All ${items.length} steps complete`}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            {items.map((it, idx) => {
              const isNextStep = goal.mode === 'steps' && idx === nextStepIdx;
              return (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => onToggleItem(goal.id, it.id)}
                  className="flex items-center gap-2.5 text-left py-1 rounded-lg cursor-pointer transition-colors hover:bg-[var(--surface-2)]/60 px-1 -mx-1"
                >
                  <span
                    aria-hidden="true"
                    className="grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition-colors text-[10px] font-mono-num font-bold"
                    style={{
                      background: it.done ? cat.accent : 'transparent',
                      borderColor: it.done || isNextStep ? cat.accent : 'var(--border)',
                      color: it.done ? '#ffffff' : isNextStep ? cat.accent : 'var(--muted)',
                    }}
                  >
                    {it.done ? (
                      <Check className="h-3 w-3" strokeWidth={3} />
                    ) : goal.mode === 'steps' ? (
                      idx + 1
                    ) : null}
                  </span>
                  <span
                    className="text-sm flex-1 min-w-0 leading-snug"
                    style={{
                      color: it.done ? 'var(--muted)' : 'var(--text)',
                      textDecoration: it.done ? 'line-through' : 'none',
                      fontWeight: isNextStep ? 600 : 400,
                      opacity: it.done ? 0.72 : 1,
                    }}
                  >
                    {it.text}
                  </span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleAddInlineItem} className="flex items-center gap-2 pt-1">
            <input
              value={newItemText}
              onChange={(e) => setNewItemText(e.target.value)}
              placeholder={goal.mode === 'steps' ? '+ Add step...' : '+ Add item...'}
              className="soft-input flex-1 min-w-0 !py-1.5 !text-xs"
            />
            {newItemText.trim() && (
              <button type="submit" className="soft-btn-ghost !text-xs !px-2.5 !py-1.5 shrink-0">
                Add
              </button>
            )}
          </form>
        </div>
      )}
    </motion.article>
  );
};

interface VisionGoalsSectionProps {
  createOpen: boolean;
  onCloseCreate: () => void;
}

export const VisionGoalsSection: React.FC<VisionGoalsSectionProps> = ({
  createOpen,
  onCloseCreate,
}) => {
  const {
    state,
    addVisionGoal,
    updateVisionGoal,
    deleteVisionGoal,
    adjustVisionGoalValue,
    toggleVisionGoalItem,
    addVisionGoalItem,
    checkInVisionGoalStreak,
    requestConfirm,
  } = useSoftHour();

  const [editingGoal, setEditingGoal] = useState<VisionGoal | null>(null);
  const [title, setTitle] = useState('');
  const [quote, setQuote] = useState('');
  const [category, setCategory] = useState<VisionGoalCategory>('mind');
  const [targetDate, setTargetDate] = useState('');
  const [mode, setMode] = useState<VisionGoalMode>('numeric');
  const [current, setCurrent] = useState('0');
  const [target, setTarget] = useState('10');
  const [unit, setUnit] = useState('sessions');
  const [step, setStep] = useState('1');
  const [targetStreak, setTargetStreak] = useState('30');
  const [autoSource, setAutoSource] = useState<VisionGoalAutoSource>('none');
  const [linkedHabitId, setLinkedHabitId] = useState('');
  const [itemsDraft, setItemsDraft] = useState<VisionGoalItem[]>([]);
  const [itemInput, setItemInput] = useState('');
  const [formError, setFormError] = useState('');

  const modalOpen = createOpen || Boolean(editingGoal);

  const resetForm = () => {
    setTitle('');
    setQuote('');
    setCategory('mind');
    setTargetDate('');
    setMode('numeric');
    setCurrent('0');
    setTarget('10');
    setUnit('sessions');
    setStep('1');
    setTargetStreak('30');
    setAutoSource('none');
    setLinkedHabitId(state.habits[0]?.id || '');
    setItemsDraft([]);
    setItemInput('');
    setFormError('');
  };

  const openEdit = (g: VisionGoal) => {
    setEditingGoal(g);
    setTitle(g.title);
    setQuote(g.quote || '');
    setCategory(g.category);
    setTargetDate(g.targetDate || '');
    setMode(g.mode);
    setCurrent(String(g.current ?? 0));
    setTarget(String(g.target ?? 10));
    setUnit(g.unit || '');
    setStep(String(g.step ?? 1));
    setTargetStreak(String(g.targetStreak ?? 30));
    setAutoSource(g.autoSource || 'none');
    setLinkedHabitId(g.linkedHabitId || state.habits[0]?.id || '');
    setItemsDraft((g.items || []).map((it) => ({ ...it })));
    setItemInput('');
    setFormError('');
  };

  const closeModal = () => {
    setEditingGoal(null);
    onCloseCreate();
    resetForm();
  };

  const handleAddDraftItem = () => {
    const clean = itemInput.trim();
    if (!clean) return;
    setItemsDraft((prev) => [...prev, { id: uid(), text: clean, done: false }]);
    setItemInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError('Give your goal a short title.');
      return;
    }

    const base: Omit<VisionGoal, 'id'> = {
      title: cleanTitle,
      quote: quote.trim(),
      category,
      targetDate: targetDate.trim() || undefined,
      mode,
      achieved: editingGoal?.achieved || false,
    };

    if (mode === 'numeric') {
      const tgt = Number(target);
      if (!Number.isFinite(tgt) || tgt <= 0) {
        setFormError('Target must be greater than 0.');
        return;
      }
      base.current = Math.max(0, Number(current) || 0);
      base.target = tgt;
      base.unit = unit.trim();
      base.step = Math.max(0.5, Number(step) || 1);
      base.autoSource = autoSource === 'habit_streak' ? 'none' : autoSource;
    } else if (mode === 'streak') {
      const tgtStreak = Math.max(1, Math.round(Number(targetStreak) || 30));
      base.streak = editingGoal?.streak || 0;
      base.targetStreak = tgtStreak;
      base.lastCheckIn = editingGoal?.lastCheckIn || null;
      base.autoSource = autoSource === 'habit_streak' && linkedHabitId ? 'habit_streak' : 'none';
      base.linkedHabitId = base.autoSource === 'habit_streak' ? linkedHabitId : undefined;
    } else {
      const finalItems = itemInput.trim()
        ? [...itemsDraft, { id: uid(), text: itemInput.trim(), done: false }]
        : itemsDraft;
      base.items = finalItems;
    }

    if (editingGoal) {
      updateVisionGoal(editingGoal.id, base);
    } else {
      addVisionGoal(base);
    }
    closeModal();
  };

  const resolvedList = useMemo(
    () =>
      (state.visionGoals || []).map((g) => ({
        goal: g,
        resolved: resolveGoalProgress(g, state),
      })),
    [state]
  );

  const activeCount = resolvedList.filter((x) => !x.resolved.isAchieved).length;
  const achievedCount = resolvedList.filter((x) => x.resolved.isAchieved).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="text-xs font-mono-num" style={{ color: 'var(--muted)' }}>
        {activeCount} active, {achievedCount} achieved
      </div>

      {resolvedList.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <AnimatePresence mode="popLayout">
            {resolvedList.map(({ goal, resolved }) => (
              <VisionGoalCard
                key={goal.id}
                goal={goal}
                resolved={resolved}
                isDark={isDarkTheme(state.theme)}
                onEdit={openEdit}
                onToggleAchieved={(g) =>
                  updateVisionGoal(g.id, { achieved: !g.achieved })
                }
                onDelete={(g) =>
                  requestConfirm({
                    title: 'Delete goal?',
                    message: `Remove "${g.title}" and its tracking progress?`,
                    confirmLabel: 'Delete',
                    destructive: true,
                    onConfirm: () => deleteVisionGoal(g.id),
                  })
                }
                onAdjustValue={adjustVisionGoalValue}
                onToggleItem={toggleVisionGoalItem}
                onAddItem={addVisionGoalItem}
                onCheckInStreak={checkInVisionGoalStreak}
              />
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <section className="soft-card p-10 text-center flex flex-col items-center gap-3">
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            No tracked goals yet. Create a checklist, streak, numeric target, or step-by-step milestone.
          </p>
        </section>
      )}

      {/* Create / Edit Goal Modal */}
      <AnimatedModal
        open={modalOpen}
        onClose={closeModal}
        title={editingGoal ? 'Edit goal' : 'New goal'}
        subtitle="Track progress by numeric target, checklist, streak, or steps."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
              Goal title
            </label>
            <input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="e.g. Meditate 100 times"
              className="soft-input w-full"
              autoFocus
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
              Short motivation (optional)
            </label>
            <input
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
              placeholder="e.g. A quieter head, one breath at a time."
              className="soft-input w-full"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as VisionGoalCategory)}
                className="soft-input w-full"
              >
                {VISION_GOAL_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                Target month (optional)
              </label>
              <input
                type="month"
                value={targetDate.slice(0, 7)}
                onChange={(e) => setTargetDate(e.target.value)}
                className="soft-input w-full font-mono-num"
              />
            </div>
          </div>

          {/* Tracking mode picker */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
              Tracking style
            </span>
            <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl" style={{ background: 'var(--surface-2)' }}>
              {(['numeric', 'checklist', 'streak', 'steps'] as VisionGoalMode[]).map((m) => {
                const active = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setMode(m);
                      if (m === 'streak') setAutoSource('none');
                      if (m === 'numeric' && autoSource === 'habit_streak') setAutoSource('none');
                    }}
                    className="py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-colors"
                    style={
                      active
                        ? { background: 'var(--card)', color: 'var(--text)', boxShadow: '0 1px 2px rgba(0,0,0,0.06)' }
                        : { color: 'var(--muted)' }
                    }
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </div>

          {mode === 'numeric' && (
            <>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                  Auto-sync source
                </label>
                <select
                  value={autoSource === 'habit_streak' ? 'none' : autoSource}
                  onChange={(e) => setAutoSource(e.target.value as VisionGoalAutoSource)}
                  className="soft-input w-full"
                >
                  <option value="none">Manual counter</option>
                  <option value="meditation">Meditation sessions (automatic)</option>
                  <option value="books_finished">Finished books (automatic)</option>
                  <option value="journal_entries">Journal entries (automatic)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {autoSource === 'none' && (
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                      Current
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={current}
                      onChange={(e) => setCurrent(e.target.value)}
                      className="soft-input w-full font-mono-num"
                    />
                  </div>
                )}
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                    Target
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    className="soft-input w-full font-mono-num"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                    Unit
                  </label>
                  <input
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="sessions"
                    className="soft-input w-full"
                  />
                </div>
                {autoSource === 'none' && (
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                      Step
                    </label>
                    <input
                      type="number"
                      min="0.5"
                      step="0.5"
                      value={step}
                      onChange={(e) => setStep(e.target.value)}
                      className="soft-input w-full font-mono-num"
                    />
                  </div>
                )}
              </div>
            </>
          )}

          {mode === 'streak' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                  Target streak (days)
                </label>
                <input
                  type="number"
                  min="1"
                  value={targetStreak}
                  onChange={(e) => setTargetStreak(e.target.value)}
                  className="soft-input w-full font-mono-num"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                  Sync from habit (optional)
                </label>
                <select
                  value={autoSource === 'habit_streak' ? linkedHabitId : ''}
                  onChange={(e) => {
                    if (e.target.value) {
                      setAutoSource('habit_streak');
                      setLinkedHabitId(e.target.value);
                    } else {
                      setAutoSource('none');
                    }
                  }}
                  className="soft-input w-full"
                >
                  <option value="">Manual check-in</option>
                  {state.habits.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.streak}d)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {(mode === 'checklist' || mode === 'steps') && (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                {mode === 'steps' ? 'Ordered steps' : 'Checklist items'}
              </span>
              {itemsDraft.length > 0 && (
                <div className="flex flex-col gap-1 max-h-36 overflow-y-auto">
                  {itemsDraft.map((it, idx) => (
                    <div
                      key={it.id}
                      className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs"
                      style={{ background: 'var(--surface-2)', color: 'var(--text)' }}
                    >
                      <span className="truncate">
                        {mode === 'steps' ? `${idx + 1}. ` : ''}
                        {it.text}
                      </span>
                      <button
                        type="button"
                        onClick={() => setItemsDraft((p) => p.filter((x) => x.id !== it.id))}
                        className="cursor-pointer opacity-60 hover:opacity-100"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  value={itemInput}
                  onChange={(e) => setItemInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddDraftItem();
                    }
                  }}
                  placeholder={mode === 'steps' ? 'Add milestone step...' : 'Add checklist item...'}
                  className="soft-input flex-1 min-w-0 !text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddDraftItem}
                  className="soft-btn-ghost !text-xs !px-3 !py-2 shrink-0"
                >
                  Add
                </button>
              </div>
            </div>
          )}

          {formError && (
            <div className="text-xs font-medium" style={{ color: 'var(--bad, #dc2626)' }}>
              {formError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={closeModal} className="soft-btn-ghost">
              Cancel
            </button>
            <button type="submit" className="soft-btn-primary">
              {editingGoal ? 'Save changes' : 'Create goal'}
            </button>
          </div>
        </form>
      </AnimatedModal>
    </div>
  );
};
