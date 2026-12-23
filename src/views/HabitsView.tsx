import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import type { Habit, HabitIconMode, HabitPositionId } from '../types/softhour';
import { POSITIONS } from '../types/softhour';
import { HABIT_BGS, HABIT_ICONS, habitBgCss } from '../data/habitAssets';
import { useSoftHour } from '../store/useSoftHour';
import { HabitCard, HabitIconSvg } from '../components/HabitCard';
import { HabitCalendarSection } from '../components/HabitCalendarSection';
import { AnimatedModal, calmSpring, snappySpring } from '../components/MotionPrimitives';
import { HeaderActions, HeaderPrimaryButton, HeaderSubtitle } from '../components/HeaderSlot';

export const HabitsView: React.FC = () => {
  const { state, addHabit, checkInHabit, toggleHabitDate, deleteHabit, requestConfirm, toast } =
    useSoftHour();

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [iconMode, setIconMode] = useState<HabitIconMode>('icon');
  const [selectedIcon, setSelectedIcon] = useState('droplet');
  const [emojiDraft, setEmojiDraft] = useState('🏃');
  const [iconPos, setIconPos] = useState<HabitPositionId>('center');
  const [selectedBg, setSelectedBg] = useState(HABIT_BGS[0].id);

  const posMeta = POSITIONS.find((p) => p.id === iconPos) || POSITIONS[4];

  const previewHabit: Habit = {
    id: 'preview',
    name: name.trim() || 'Morning stretch',
    iconType: iconMode,
    icon: selectedIcon,
    emoji: emojiDraft || '✨',
    iconPos,
    streak: 7,
    banked: 1,
    lastDone: null,
    svg: selectedBg,
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      toast('Give your habit a name', 'warn');
      return;
    }
    if (iconMode === 'emoji' && !emojiDraft.trim()) {
      toast('Pick an emoji', 'warn');
      return;
    }
    addHabit({
      name: cleanName,
      iconType: iconMode,
      icon: iconMode === 'icon' ? selectedIcon : undefined,
      emoji: iconMode === 'emoji' ? emojiDraft.trim() : undefined,
      iconPos,
      svg: selectedBg,
    });
    setName('');
    setModalOpen(false);
  };

  return (
    <div className="flex flex-col gap-5">
      <HeaderSubtitle text={`${state.habits.length} active`} />
      <HeaderActions>
        <HeaderPrimaryButton
          label="New habit"
          icon={<Plus className="h-4 w-4" />}
          onClick={() => setModalOpen(true)}
        />
      </HeaderActions>

      {/* Habits grid */}
      <section className="soft-card p-5">
        <div className="flex items-center justify-between mb-3.5">
          <h2 className="section-label">Your habits</h2>
          <span className="font-mono-num text-xs" style={{ color: 'var(--muted)' }}>
            Every 7 days earns a banked day off
          </span>
        </div>
        {state.habits.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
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
          <p className="text-sm py-3" style={{ color: 'var(--muted)' }}>
            No habits yet. Click New habit to create your first one.
          </p>
        )}
      </section>

      {/* Weekly, Monthly, Quarterly & 7-Week History tracker */}
      <HabitCalendarSection
        habits={state.habits}
        onToggleDate={toggleHabitDate}
        onDeleteHabit={(h) =>
          requestConfirm({
            title: 'Delete habit?',
            message: `Remove "${h.name}" and its streak history?`,
            confirmLabel: 'Delete',
            destructive: true,
            onConfirm: () => deleteHabit(h.id),
          })
        }
      />

      {/* Dedicated centered habit creator modal */}
      <AnimatedModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New habit"
        subtitle="Customize icon, alignment, and background with a live preview."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_200px] gap-5 items-start">
            <div className="flex flex-col gap-4 min-w-0">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Habit name"
                className="soft-input w-full"
                autoFocus
              />

              <div>
                <div className="text-xs font-medium mb-2" style={{ color: 'var(--muted)' }}>
                  Icon type
                </div>
                <div
                  className="inline-flex gap-1 p-1 rounded-xl"
                  style={{ background: 'var(--surface-2)' }}
                >
                  {(['icon', 'emoji'] as HabitIconMode[]).map((mode) => {
                    const active = iconMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setIconMode(mode)}
                        className="relative px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                        style={{ color: active ? '#fff' : 'var(--text)' }}
                      >
                        {active && (
                          <motion.span
                            layoutId="habit-modal-mode-pill"
                            className="absolute inset-0 rounded-lg"
                            style={{ background: 'var(--accent)' }}
                            transition={calmSpring}
                          />
                        )}
                        <span className="relative z-10">
                          {mode === 'icon' ? 'SVG Icon' : 'Emoji'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <AnimatePresence mode="wait">
                {iconMode === 'emoji' ? (
                  <motion.div
                    key="emoji-input"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                    className="flex items-center gap-3"
                  >
                    <input
                      value={emojiDraft}
                      onChange={(e) => setEmojiDraft(e.target.value)}
                      maxLength={4}
                      placeholder="🏃"
                      className="soft-input w-24 text-center text-2xl !py-2"
                      aria-label="Habit emoji"
                    />
                    <span className="text-xs" style={{ color: 'var(--muted)' }}>
                      Type or paste any emoji
                    </span>
                  </motion.div>
                ) : (
                  <motion.div
                    key="icon-grid"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                    className="grid grid-cols-6 sm:grid-cols-8 gap-2 max-h-[168px] overflow-y-auto p-1"
                  >
                    {HABIT_ICONS.map((ic) => {
                      const selected = selectedIcon === ic.id;
                      return (
                        <motion.button
                          key={ic.id}
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          onClick={() => setSelectedIcon(ic.id)}
                          title={ic.name}
                          aria-label={ic.name}
                          className="aspect-square rounded-xl border-2 p-2 grid place-items-center cursor-pointer transition-colors"
                          style={{
                            background: selected ? 'var(--accent-soft)' : 'var(--surface-2)',
                            borderColor: selected ? 'var(--accent)' : 'transparent',
                            color: selected ? 'var(--accent)' : 'var(--text)',
                          }}
                        >
                          <HabitIconSvg iconId={ic.id} className="w-full h-full" strokeWidth={2} />
                        </motion.button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-4 items-start">
                <div>
                  <div className="text-xs font-medium mb-2" style={{ color: 'var(--muted)' }}>
                    Icon alignment
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 w-[138px]">
                    {POSITIONS.map((p) => {
                      const active = iconPos === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setIconPos(p.id)}
                          title={p.label}
                          aria-label={p.label}
                          className="aspect-square rounded-lg border-2 p-1 cursor-pointer transition-colors"
                          style={{
                            borderColor: active ? 'var(--accent)' : 'var(--border)',
                            background: active ? 'var(--accent-soft)' : 'transparent',
                          }}
                        >
                          <span
                            className="relative block h-full w-full rounded overflow-hidden"
                            style={{ background: 'linear-gradient(135deg, #4facfe, #01589e)' }}
                          >
                            <span
                              className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow"
                              style={{ left: p.x, top: p.y }}
                            />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1.5 text-[11px]" style={{ color: 'var(--muted)' }}>
                    {posMeta.label}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-medium mb-2" style={{ color: 'var(--muted)' }}>
                    Background
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {HABIT_BGS.map((bg) => {
                      const selected = selectedBg === bg.id;
                      return (
                        <motion.button
                          key={bg.id}
                          type="button"
                          whileHover={{ scale: 1.08 }}
                          whileTap={{ scale: 0.94 }}
                          transition={snappySpring}
                          onClick={() => setSelectedBg(bg.id)}
                          title={bg.name}
                          aria-label={bg.name}
                          className="aspect-square rounded-lg bg-cover bg-center border-2 cursor-pointer"
                          style={{
                            backgroundImage: habitBgCss(bg.svg),
                            borderColor: selected ? 'var(--accent)' : 'transparent',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center gap-2">
              <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                Live preview
              </span>
              <HabitCard habit={previewHabit} preview />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
            <button type="button" onClick={() => setModalOpen(false)} className="soft-btn-ghost">
              Cancel
            </button>
            <button type="submit" className="soft-btn-primary">
              Create habit
            </button>
          </div>
        </form>
      </AnimatedModal>
    </div>
  );
};
