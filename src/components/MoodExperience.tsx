import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AnimatedModal, snappySpring } from './MotionPrimitives';

export interface MoodDef {
  value: number;
  emoji: string;
  label: string;
  tag: string;
  accent: string;
  message: string;
  promptPlaceholder: string;
  atmosphere: 'rain' | 'mist' | 'breeze' | 'sun' | 'sparkle';
  lightTint: string;
  darkTint: string;
  halo: string;
}

export const MOOD_DEFS: MoodDef[] = [
  {
    value: 1,
    emoji: '😞',
    label: 'Low',
    tag: 'low',
    accent: '#6366f1',
    message: "It's okay to move slowly today. Be gentle with yourself.",
    promptPlaceholder: 'What feels heavy right now? (Optional)',
    atmosphere: 'rain',
    lightTint:
      'radial-gradient(ellipse 90% 60% at 50% 0%, rgba(99, 102, 241, 0.14), rgba(148, 163, 184, 0.08) 55%, transparent 85%)',
    darkTint:
      'radial-gradient(ellipse 90% 60% at 50% 0%, rgba(99, 102, 241, 0.22), rgba(71, 85, 105, 0.12) 55%, transparent 85%)',
    halo: 'radial-gradient(circle, rgba(99, 102, 241, 0.34), rgba(99, 102, 241, 0.06) 65%, transparent 80%)',
  },
  {
    value: 2,
    emoji: '🙁',
    label: 'Off',
    tag: 'off',
    accent: '#64748b',
    message: 'Heavy moments pass. One small breath or step is plenty.',
    promptPlaceholder: 'Anything throwing off your rhythm today? (Optional)',
    atmosphere: 'mist',
    lightTint:
      'radial-gradient(ellipse 90% 60% at 50% 10%, rgba(129, 140, 248, 0.12), rgba(148, 163, 184, 0.09) 55%, transparent 85%)',
    darkTint:
      'radial-gradient(ellipse 90% 60% at 50% 10%, rgba(129, 140, 248, 0.18), rgba(100, 116, 139, 0.14) 55%, transparent 85%)',
    halo: 'radial-gradient(circle, rgba(129, 140, 248, 0.30), rgba(148, 163, 184, 0.08) 65%, transparent 80%)',
  },
  {
    value: 3,
    emoji: '😐',
    label: 'Okay',
    tag: 'okay',
    accent: '#0d9488',
    message: 'Steady ground is a good place to be today.',
    promptPlaceholder: 'What would make today feel a notch brighter? (Optional)',
    atmosphere: 'breeze',
    lightTint:
      'radial-gradient(ellipse 90% 60% at 50% 0%, rgba(20, 184, 166, 0.12), rgba(153, 246, 228, 0.08) 55%, transparent 85%)',
    darkTint:
      'radial-gradient(ellipse 90% 60% at 50% 0%, rgba(20, 184, 166, 0.18), rgba(15, 118, 110, 0.10) 55%, transparent 85%)',
    halo: 'radial-gradient(circle, rgba(20, 184, 166, 0.30), rgba(45, 212, 191, 0.06) 65%, transparent 80%)',
  },
  {
    value: 4,
    emoji: '🙂',
    label: 'Good',
    tag: 'good',
    accent: '#d97706',
    message: 'Let this steady warmth carry you through the day.',
    promptPlaceholder: 'What is going well today? (Optional)',
    atmosphere: 'sun',
    lightTint:
      'radial-gradient(ellipse 95% 65% at 70% 0%, rgba(251, 191, 36, 0.16), rgba(253, 230, 138, 0.09) 55%, transparent 85%)',
    darkTint:
      'radial-gradient(ellipse 95% 65% at 70% 0%, rgba(245, 158, 11, 0.20), rgba(180, 83, 9, 0.09) 55%, transparent 85%)',
    halo: 'radial-gradient(circle, rgba(251, 191, 36, 0.36), rgba(251, 191, 36, 0.08) 65%, transparent 80%)',
  },
  {
    value: 5,
    emoji: '😄',
    label: 'Great',
    tag: 'great',
    accent: '#e11d48',
    message: 'Take a second to soak this in—you earned a bright moment.',
    promptPlaceholder: 'Capture what sparked this great mood! (Optional)',
    atmosphere: 'sparkle',
    lightTint:
      'radial-gradient(ellipse 95% 65% at 50% 0%, rgba(251, 146, 60, 0.16), rgba(244, 114, 182, 0.10) 48%, transparent 85%)',
    darkTint:
      'radial-gradient(ellipse 95% 65% at 50% 0%, rgba(251, 146, 60, 0.20), rgba(244, 114, 182, 0.12) 48%, transparent 85%)',
    halo: 'radial-gradient(circle, rgba(251, 146, 60, 0.38), rgba(244, 114, 182, 0.12) 60%, transparent 80%)',
  },
];

// Deterministic particle tables so animations never jitter across re-renders
const RAIN_DROPS = Array.from({ length: 26 }, (_, i) => ({
  left: ((i * 37 + 7) % 98) + 1,
  delay: (i % 9) * 0.16,
  dur: 1.05 + (i % 4) * 0.18,
  height: 28 + (i % 3) * 14,
  opacity: 0.28 + (i % 3) * 0.12,
}));

const MIST_BANDS = [
  { top: '16%', width: '58%', startX: '-25%', endX: '28%', delay: 0.0, dur: 2.9, height: 120 },
  { top: '42%', width: '66%', startX: '26%', endX: '-22%', delay: 0.25, dur: 2.75, height: 145 },
  { top: '68%', width: '62%', startX: '-18%', endX: '24%', delay: 0.15, dur: 2.85, height: 130 },
];

const BREEZE_MOTES = Array.from({ length: 16 }, (_, i) => ({
  top: 10 + ((i * 41) % 80),
  delay: (i % 6) * 0.2,
  dur: 2.1 + (i % 4) * 0.22,
  size: 5 + (i % 3) * 3,
  driftY: (i % 2 === 0 ? -1 : 1) * (18 + (i % 3) * 10),
}));

const SUN_MOTES = Array.from({ length: 18 }, (_, i) => ({
  left: 8 + ((i * 53) % 84),
  bottom: 6 + ((i * 29) % 44),
  size: 6 + (i % 4) * 3,
  delay: (i % 7) * 0.18,
  dur: 2.1 + (i % 4) * 0.2,
  driftX: (i % 2 === 0 ? 1 : -1) * (10 + (i % 3) * 8),
}));

const SPARKLE_BURST = Array.from({ length: 22 }, (_, i) => ({
  left: 6 + ((i * 43) % 88),
  top: 12 + ((i * 31) % 72),
  size: 7 + (i % 3) * 4,
  delay: (i % 8) * 0.14,
  dur: 1.7 + (i % 4) * 0.25,
  color: i % 3 === 0 ? '#fbbf24' : i % 3 === 1 ? '#fb7185' : '#fdba74',
}));

export const MoodAtmosphere: React.FC<{
  moodValue: number;
  burstKey: number;
  isDark: boolean;
}> = ({ moodValue, burstKey, isDark }) => {
  const reducedMotion = useReducedMotion();
  const mood = MOOD_DEFS.find((m) => m.value === moodValue) || null;

  if (!mood) return null;

  const tintGradient = isDark ? mood.darkTint : mood.lightTint;

  return (
    <>
      {/* Persistent whisper-subtle resting tint behind Today's cards */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.75, ease: 'easeOut' }}
        style={{ background: tintGradient }}
      />

      {/* Active 3-second atmospheric motion across the Today viewport */}
      <AnimatePresence>
        {burstKey > 0 && !reducedMotion && (
          <motion.div
            key={`atm-${mood.value}-${burstKey}`}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[105] overflow-hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 1, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 3, times: [0, 0.12, 0.74, 1], ease: 'easeInOut' }}
          >
            {/* Subtle full-screen ambient pulse wash */}
            <motion.div
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.65, 0.3, 0] }}
              transition={{ duration: 3, ease: 'easeInOut' }}
              style={{ background: tintGradient }}
            />

            {/* 1. Low — Gentle falling rain */}
            {mood.atmosphere === 'rain' &&
              RAIN_DROPS.map((d, idx) => (
                <motion.span
                  key={idx}
                  className="absolute rounded-full"
                  style={{
                    left: `${d.left}%`,
                    top: '-48px',
                    width: '1.5px',
                    height: `${d.height}px`,
                    background: isDark
                      ? 'linear-gradient(to bottom, transparent, rgba(165, 180, 252, 0.65))'
                      : 'linear-gradient(to bottom, transparent, rgba(99, 102, 241, 0.42))',
                    transform: 'rotate(10deg)',
                  }}
                  initial={{ y: '-8vh', x: 0, opacity: 0 }}
                  animate={{ y: '108vh', x: -34, opacity: [0, d.opacity, d.opacity, 0] }}
                  transition={{
                    duration: d.dur,
                    delay: d.delay,
                    repeat: 1,
                    ease: 'linear',
                  }}
                />
              ))}

            {/* 2. Off — Soft drifting mist bands */}
            {mood.atmosphere === 'mist' &&
              MIST_BANDS.map((band, idx) => (
                <motion.div
                  key={idx}
                  className="absolute rounded-full blur-3xl"
                  style={{
                    top: band.top,
                    left: '16%',
                    width: band.width,
                    height: `${band.height}px`,
                    background: isDark
                      ? 'rgba(148, 163, 184, 0.16)'
                      : 'rgba(129, 140, 248, 0.14)',
                  }}
                  initial={{ x: band.startX, opacity: 0 }}
                  animate={{ x: band.endX, opacity: [0, 0.9, 0.65, 0] }}
                  transition={{ duration: band.dur, delay: band.delay, ease: 'easeInOut' }}
                />
              ))}

            {/* 3. Okay — Calm floating breeze motes */}
            {mood.atmosphere === 'breeze' &&
              BREEZE_MOTES.map((m, idx) => (
                <motion.span
                  key={idx}
                  className="absolute rounded-full"
                  style={{
                    top: `${m.top}%`,
                    left: '-24px',
                    width: `${m.size * 2.2}px`,
                    height: `${m.size * 0.85}px`,
                    background: isDark
                      ? 'rgba(94, 234, 212, 0.36)'
                      : 'rgba(13, 148, 136, 0.28)',
                  }}
                  initial={{ x: '-4vw', y: 0, opacity: 0, rotate: -12 }}
                  animate={{
                    x: '108vw',
                    y: [0, m.driftY, 0],
                    opacity: [0, 0.85, 0.65, 0],
                    rotate: [0, 14, -8],
                  }}
                  transition={{ duration: m.dur, delay: m.delay, ease: 'easeInOut' }}
                />
              ))}

            {/* 4. Good — Warm radial sunbeam bloom + rising golden motes */}
            {mood.atmosphere === 'sun' && (
              <>
                <motion.div
                  className="absolute -top-24 -right-24 h-[520px] w-[520px] rounded-full blur-3xl"
                  style={{
                    background: isDark
                      ? 'radial-gradient(circle, rgba(251, 191, 36, 0.28), transparent 70%)'
                      : 'radial-gradient(circle, rgba(251, 191, 36, 0.34), transparent 70%)',
                  }}
                  initial={{ scale: 0.72, opacity: 0 }}
                  animate={{ scale: [0.72, 1.18, 1.05], opacity: [0, 0.9, 0] }}
                  transition={{ duration: 2.9, ease: 'easeOut' }}
                />
                {SUN_MOTES.map((m, idx) => (
                  <motion.span
                    key={idx}
                    className="absolute rounded-full"
                    style={{
                      left: `${m.left}%`,
                      bottom: `${m.bottom}%`,
                      width: `${m.size}px`,
                      height: `${m.size}px`,
                      background: isDark
                        ? 'rgba(253, 224, 71, 0.55)'
                        : 'rgba(245, 158, 11, 0.42)',
                    }}
                    initial={{ y: 12, x: 0, opacity: 0, scale: 0.6 }}
                    animate={{
                      y: -150,
                      x: m.driftX,
                      opacity: [0, 0.9, 0.7, 0],
                      scale: [0.6, 1.15, 0.85],
                    }}
                    transition={{ duration: m.dur, delay: m.delay, ease: 'easeOut' }}
                  />
                ))}
              </>
            )}

            {/* 5. Great — Buoyant golden sparkles & expanding soft halo */}
            {mood.atmosphere === 'sparkle' && (
              <>
                <motion.div
                  className="absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 h-[380px] w-[380px] rounded-full border"
                  style={{
                    borderColor: isDark
                      ? 'rgba(253, 186, 116, 0.32)'
                      : 'rgba(249, 115, 22, 0.28)',
                  }}
                  initial={{ scale: 0.3, opacity: 0 }}
                  animate={{ scale: [0.3, 2.2], opacity: [0.7, 0] }}
                  transition={{ duration: 2.1, ease: 'easeOut' }}
                />
                {SPARKLE_BURST.map((s, idx) => (
                  <motion.svg
                    key={idx}
                    viewBox="0 0 24 24"
                    className="absolute"
                    style={{
                      left: `${s.left}%`,
                      top: `${s.top}%`,
                      width: `${s.size * 1.9}px`,
                      height: `${s.size * 1.9}px`,
                    }}
                    initial={{ scale: 0, opacity: 0, y: 18, rotate: -20 }}
                    animate={{
                      scale: [0, 1.15, 0.85, 0],
                      opacity: [0, 1, 0.85, 0],
                      y: -64,
                      rotate: 28,
                    }}
                    transition={{ duration: s.dur, delay: s.delay, ease: 'easeOut' }}
                  >
                    <path
                      d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"
                      fill={s.color}
                    />
                  </motion.svg>
                ))}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export const MoodCheckInModal: React.FC<{
  open: boolean;
  moodValue: number;
  onClose: () => void;
  onSelectMood: (value: number) => void;
  onSaveNote: (note: string, mood: MoodDef) => void;
}> = ({ open, moodValue, onClose, onSelectMood, onSaveNote }) => {
  const [note, setNote] = useState('');
  const mood = MOOD_DEFS.find((m) => m.value === moodValue) || MOOD_DEFS[2];

  useEffect(() => {
    if (!open) setNote('');
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = note.trim();
    if (!clean) {
      onClose();
      return;
    }
    onSaveNote(clean, mood);
    setNote('');
    onClose();
  };

  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      title="Mood check-in"
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {/* Animated emoji emblem with soft mood-colored halo */}
        <div className="flex flex-col items-center text-center gap-2.5 pt-1">
          <div className="relative grid h-24 w-24 place-items-center">
            <motion.span
              aria-hidden="true"
              className="absolute inset-0 rounded-full"
              animate={{ scale: [0.92, 1.08, 0.92], opacity: [0.7, 1, 0.7] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
              style={{ background: mood.halo }}
            />
            <motion.span
              key={mood.value}
              initial={{ scale: 0.65, opacity: 0, rotate: -10 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={snappySpring}
              className="relative text-5xl leading-none select-none"
              role="img"
              aria-label={mood.label}
            >
              {mood.emoji}
            </motion.span>
          </div>
          <div>
            <h3
              className="font-display text-2xl font-extrabold tracking-tight"
              style={{ color: mood.accent }}
            >
              Feeling {mood.label}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed max-w-xs mx-auto" style={{ color: 'var(--muted)' }}>
              {mood.message}
            </p>
          </div>
        </div>

        {/* Quick mood switcher inside the pop-up */}
        <div className="flex items-center justify-center gap-2">
          {MOOD_DEFS.map((m) => {
            const active = m.value === mood.value;
            return (
              <motion.button
                key={m.value}
                type="button"
                whileHover={{ y: -2, scale: 1.06 }}
                whileTap={{ scale: 0.92 }}
                transition={snappySpring}
                onClick={() => onSelectMood(m.value)}
                title={m.label}
                aria-label={`Switch mood to ${m.label}`}
                className="grid h-10 w-10 place-items-center rounded-xl text-xl border cursor-pointer transition-colors"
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

        {/* Optional quick reflection note saved to Journal */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="mood-checkin-note"
            className="text-xs font-medium"
            style={{ color: 'var(--muted)' }}
          >
            Add a note to Journal · optional
          </label>
          <textarea
            id="mood-checkin-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={mood.promptPlaceholder}
            rows={3}
            className="soft-input w-full resize-none text-sm leading-relaxed"
          />
          <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
            Saved notes are tagged #mood and #{mood.tag} for your Journal archive.
          </span>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="soft-btn-ghost">
            Done
          </button>
          <button
            type="submit"
            disabled={!note.trim()}
            className="soft-btn-primary disabled:opacity-45 disabled:cursor-default"
          >
            Save to Journal
          </button>
        </div>
      </form>
    </AnimatedModal>
  );
};
