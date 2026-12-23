import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Minus, Plus } from 'lucide-react';

interface AnimatedWaterGlassProps {
  count: number;
  goal?: number;
  onAdd?: () => void;
  isDark?: boolean;
  size?: 'lg' | 'md' | 'sm';
  label?: string;
}

const SIZE_CLASSES: Record<'lg' | 'md' | 'sm', string> = {
  lg: 'h-[96px] w-[80px]',
  md: 'h-[74px] w-[62px]',
  sm: 'h-[58px] w-[48px]',
};

const INNER_TOP_Y = 20;
const INNER_BOTTOM_Y = 104;
const LIQUID_RANGE = INNER_BOTTOM_Y - INNER_TOP_Y;

// Seamless repeating sinusoidal wave paths (period = 120px) extending well below the glass base
const BACK_WAVE_PATH =
  'M -120 0 Q -90 -5.5 -60 0 T 0 0 T 60 0 T 120 0 T 180 0 T 240 0 V 130 H -120 Z';
const FRONT_WAVE_PATH =
  'M -120 2 Q -90 7.5 -60 2 T 0 2 T 60 2 T 120 2 T 180 2 T 240 2 V 130 H -120 Z';

const SPLASH_BUBBLES = [
  { cx: 34, r: 2.3, delay: 0.04, dur: 0.85, drift: -4, depth: 34 },
  { cx: 46, r: 3.1, delay: 0.1, dur: 1.0, drift: 3, depth: 46 },
  { cx: 56, r: 2.0, delay: 0.0, dur: 0.78, drift: 5, depth: 28 },
  { cx: 41, r: 1.8, delay: 0.18, dur: 0.92, drift: -2, depth: 52 },
  { cx: 61, r: 2.5, delay: 0.14, dur: 1.05, drift: -3, depth: 40 },
];

const CELEBRATION_SPARKS = [
  { x: 24, y: 12, dx: -14, dy: -22, r: 3.0, delay: 0.0 },
  { x: 38, y: 8, dx: -5, dy: -28, r: 2.4, delay: 0.08 },
  { x: 52, y: 7, dx: 6, dy: -30, r: 3.2, delay: 0.04 },
  { x: 68, y: 11, dx: 16, dy: -24, r: 2.6, delay: 0.12 },
  { x: 46, y: 13, dx: 0, dy: -19, r: 2.0, delay: 0.18 },
  { x: 74, y: 16, dx: 18, dy: -14, r: 2.2, delay: 0.16 },
];

export const AnimatedWaterGlass: React.FC<AnimatedWaterGlassProps> = ({
  count,
  goal = 8,
  onAdd,
  isDark = false,
  size = 'lg',
  label,
}) => {
  const uid = useId().replace(/:/g, '');
  const clipId = `water-clip-${uid}`;
  const frontGradId = `water-front-${uid}`;
  const backGradId = `water-back-${uid}`;
  const glassTintId = `water-glass-${uid}`;
  const reducedMotion = useReducedMotion();

  const [splashKey, setSplashKey] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const prevCountRef = useRef(count);

  useEffect(() => {
    const prev = prevCountRef.current;
    prevCountRef.current = count;
    if (count > prev) {
      setSplashKey((k) => k + 1);
      if (prev < goal && count >= goal) {
        setCelebrateKey((k) => k + 1);
      }
    }
  }, [count, goal]);

  useEffect(() => {
    if (splashKey === 0) return;
    const t = window.setTimeout(() => setSplashKey(0), 1300);
    return () => window.clearTimeout(t);
  }, [splashKey]);

  useEffect(() => {
    if (celebrateKey === 0) return;
    const t = window.setTimeout(() => setCelebrateKey(0), 1900);
    return () => window.clearTimeout(t);
  }, [celebrateKey]);

  const fillRatio = Math.max(0, Math.min(1, count / goal));
  const goalReached = count >= goal;
  const surfaceY =
    count <= 0 ? INNER_BOTTOM_Y + 8 : INNER_BOTTOM_Y - fillRatio * LIQUID_RANGE;

  const glassStroke = isDark ? 'rgba(203, 213, 225, 0.36)' : 'rgba(15, 23, 42, 0.22)';
  const rimStroke = goalReached
    ? isDark
      ? 'rgba(56, 189, 248, 0.78)'
      : 'rgba(2, 132, 199, 0.56)'
    : isDark
    ? 'rgba(226, 232, 240, 0.45)'
    : 'rgba(15, 23, 42, 0.26)';
  const tickColor = isDark ? 'rgba(226, 232, 240, 0.35)' : 'rgba(15, 23, 42, 0.22)';

  const glassVisual = (
    <>
      {/* Serene halo glow when glass is full */}
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0.5 rounded-2xl"
        animate={{
          opacity: celebrateKey > 0 ? [0.15, 0.9, 0.35] : goalReached ? 0.32 : 0,
          scale: celebrateKey > 0 && !reducedMotion ? [0.92, 1.12, 1] : 1,
        }}
        transition={{ duration: celebrateKey > 0 ? 1.1 : 0.4, ease: 'easeOut' }}
        style={{
          background:
            'radial-gradient(circle at 50% 62%, rgba(56, 189, 248, 0.48), rgba(14, 165, 233, 0.14) 55%, transparent 78%)',
        }}
      />

      <svg
        viewBox="0 0 96 116"
        className={`relative block ${SIZE_CLASSES[size]} overflow-visible`}
        aria-hidden="true"
      >
        <defs>
          <clipPath id={clipId}>
            <path d="M18.5 18 H77.5 L71 97 Q70.5 103 65 103 H31 Q25.5 103 25 97 Z" />
          </clipPath>

          <linearGradient id={frontGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.96" />
            <stop offset="52%" stopColor="#0ea5e9" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#0369a1" stopOpacity="0.98" />
          </linearGradient>

          <linearGradient id={backGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0.58" />
          </linearGradient>

          <linearGradient id={glassTintId} x1="0" y1="0" x2="1" y2="0">
            <stop
              offset="0%"
              stopColor={isDark ? '#e2e8f0' : '#ffffff'}
              stopOpacity={isDark ? '0.12' : '0.68'}
            />
            <stop
              offset="40%"
              stopColor={isDark ? '#94a3b8' : '#e0f2fe'}
              stopOpacity={isDark ? '0.04' : '0.22'}
            />
            <stop
              offset="100%"
              stopColor={isDark ? '#e2e8f0' : '#f8fafc'}
              stopOpacity={isDark ? '0.1' : '0.45'}
            />
          </linearGradient>
        </defs>

        {/* Glass interior background tint */}
        <path
          d="M14 14 H82 L75 100 Q74 108 66 108 H30 Q22 108 21 100 Z"
          fill={`url(#${glassTintId})`}
        />

        {/* Animated liquid clipped inside the glass wall */}
        <g clipPath={`url(#${clipId})`}>
          <motion.g
            initial={false}
            animate={{ y: surfaceY }}
            transition={
              reducedMotion
                ? { duration: 0.15 }
                : { type: 'spring', stiffness: 95, damping: 16, mass: 0.9 }
            }
          >
            {/* Rear wave drifting left */}
            <motion.path
              d={BACK_WAVE_PATH}
              fill={`url(#${backGradId})`}
              initial={false}
              animate={
                reducedMotion
                  ? { x: -30, y: 0 }
                  : {
                      x: [0, -120],
                      y: splashKey > 0 ? [-2.5, 1.5, 0] : 0,
                    }
              }
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : {
                      x: { duration: goalReached ? 6.6 : 5.4, repeat: Infinity, ease: 'linear' },
                      y: { duration: 0.55, ease: 'easeOut' },
                    }
              }
            />

            {/* Front wave drifting right */}
            <motion.path
              d={FRONT_WAVE_PATH}
              fill={`url(#${frontGradId})`}
              initial={false}
              animate={
                reducedMotion
                  ? { x: -60, y: 0 }
                  : {
                      x: [-120, 0],
                      y: splashKey > 0 ? [2.2, -2.0, 0] : 0,
                    }
              }
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : {
                      x: { duration: goalReached ? 4.8 : 3.9, repeat: Infinity, ease: 'linear' },
                      y: { duration: 0.62, ease: 'easeOut' },
                    }
              }
            />

            {/* Subtle top crest sheen */}
            <motion.ellipse
              cx="48"
              cy="1.5"
              rx="28"
              ry="2.2"
              fill="#bae6fd"
              initial={false}
              animate={{
                opacity: count > 0 ? (splashKey > 0 ? [0.4, 0.95, 0.45] : 0.45) : 0,
                rx: splashKey > 0 && !reducedMotion ? [14, 30, 26] : 28,
              }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
            />

            {/* Ambient gentle bubbles when glass has water */}
            {count > 0 && !reducedMotion && (
              <>
                <motion.circle
                  cx={32}
                  r={1.4}
                  fill="rgba(255,255,255,0.5)"
                  animate={{ cy: [66, 4], opacity: [0, 0.7, 0] }}
                  transition={{ duration: 3.6, repeat: Infinity, ease: 'easeOut', delay: 0.2 }}
                />
                <motion.circle
                  cx={58}
                  r={1.1}
                  fill="rgba(255,255,255,0.45)"
                  animate={{ cy: [58, 4], opacity: [0, 0.65, 0] }}
                  transition={{ duration: 4.2, repeat: Infinity, ease: 'easeOut', delay: 1.4 }}
                />
              </>
            )}

            {/* Splash bubbles rising when a glass is logged */}
            <AnimatePresence>
              {splashKey > 0 &&
                !reducedMotion &&
                SPLASH_BUBBLES.map((b, i) => (
                  <motion.circle
                    key={`b-${splashKey}-${i}`}
                    cx={b.cx}
                    r={b.r}
                    fill="rgba(255, 255, 255, 0.72)"
                    initial={{ cy: b.depth, x: 0, opacity: 0, scale: 0.5 }}
                    animate={{
                      cy: 3,
                      x: b.drift,
                      opacity: [0, 0.9, 0.75, 0],
                      scale: [0.55, 1.05, 1.2],
                    }}
                    exit={{ opacity: 0 }}
                    transition={{
                      duration: b.dur,
                      delay: b.delay,
                      ease: 'easeOut',
                    }}
                  />
                ))}
            </AnimatePresence>
          </motion.g>
        </g>

        {/* Falling droplet impulse above the rim on +1 */}
        <AnimatePresence>
          {splashKey > 0 && !reducedMotion && (
            <motion.path
              key={`drop-${splashKey}`}
              d="M48 -2 C48 -2 52 3.5 52 6 A4 4 0 0 1 44 6 C44 3.5 48 -2 48 -2 Z"
              fill="#38bdf8"
              initial={{ y: -8, opacity: 0, scale: 0.7 }}
              animate={{
                y: Math.max(8, surfaceY - 4),
                opacity: [0, 1, 1, 0],
                scale: [0.75, 1, 0.9, 0.3],
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.36, ease: [0.4, 0, 1, 1] }}
            />
          )}
        </AnimatePresence>

        {/* Goal celebration sparkles rising above the rim when completing this glass */}
        <AnimatePresence>
          {celebrateKey > 0 &&
            !reducedMotion &&
            CELEBRATION_SPARKS.map((s, i) => (
              <motion.g
                key={`sp-${celebrateKey}-${i}`}
                initial={{ x: s.x, y: s.y, opacity: 0, scale: 0.3 }}
                animate={{
                  x: s.x + s.dx,
                  y: s.y + s.dy,
                  opacity: [0, 1, 0.9, 0],
                  scale: [0.4, 1.15, 0.8],
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.05, delay: s.delay, ease: 'easeOut' }}
              >
                <circle r={s.r} fill={i % 2 === 0 ? '#38bdf8' : '#7dd3fc'} />
                <circle r={s.r * 0.45} fill="#ffffff" />
              </motion.g>
            ))}
        </AnimatePresence>

        {/* Graduation marks for quarters of the glass */}
        {[0.25, 0.5, 0.75, 1].map((frac) => {
          const y = INNER_BOTTOM_Y - frac * LIQUID_RANGE;
          return (
            <line
              key={frac}
              x1="62"
              y1={y}
              x2="68.5"
              y2={y}
              stroke={tickColor}
              strokeWidth="1.25"
              strokeLinecap="round"
            />
          );
        })}

        {/* Vertical specular reflection on the left glass wall */}
        <path
          d="M22.5 24 L27.5 92"
          stroke={isDark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.72)'}
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Thick glass bottom highlight */}
        <path
          d="M26 104 H70"
          stroke={isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.68)'}
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Sculpted outer glass walls */}
        <path
          d="M14 14 H82 L75 100 Q74 108 66 108 H30 Q22 108 21 100 Z"
          fill="none"
          stroke={glassStroke}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />

        {/* Subtle 3D top rim */}
        <ellipse
          cx="48"
          cy="14"
          rx="34"
          ry="4.2"
          fill={isDark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.38)'}
          stroke={rimStroke}
          strokeWidth="1.9"
        />
      </svg>
    </>
  );

  if (!onAdd) {
    return (
      <div
        className="relative shrink-0 rounded-2xl p-0.5 select-none"
        aria-hidden="true"
        title={label || 'Completed glass'}
      >
        {glassVisual}
      </div>
    );
  }

  return (
    <motion.button
      type="button"
      onClick={onAdd}
      whileHover={reducedMotion ? undefined : { y: -1.5, scale: 1.03 }}
      whileTap={reducedMotion ? undefined : { scale: 0.95 }}
      animate={
        splashKey > 0 && !reducedMotion
          ? {
              scale: [1, 1.06, 0.985, 1],
              rotate: [0, -2.2, 1.3, 0],
            }
          : { scale: 1, rotate: 0 }
      }
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      aria-label={label || `Add one glass of water (${count} of ${goal})`}
      title="Tap glass to add +1"
      className="relative shrink-0 rounded-2xl p-0.5 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
    >
      {glassVisual}
    </motion.button>
  );
};

interface AnimatedWaterTrackerProps {
  count: number;
  goal?: number;
  onDelta: (delta: number) => void;
  isDark?: boolean;
}

export const AnimatedWaterTracker: React.FC<AnimatedWaterTrackerProps> = ({
  count,
  goal = 8,
  onDelta,
  isDark = false,
}) => {
  const reducedMotion = useReducedMotion();
  const completedGlasses = Math.floor(count / goal);
  const activeFill = count % goal;
  const totalVisible = completedGlasses + 1;

  const glassSize: 'lg' | 'md' | 'sm' =
    totalVisible === 1 ? 'lg' : totalVisible === 2 ? 'md' : 'sm';
  const stackVertically = totalVisible >= 3;

  const glasses = Array.from({ length: totalVisible }, (_, idx) => {
    const isCompleted = idx < completedGlasses;
    return {
      key: `glass-${idx}`,
      fillCount: isCompleted ? goal : activeFill,
      isActive: !isCompleted,
      number: idx + 1,
    };
  });

  const statusText =
    completedGlasses === 0
      ? 'Tap glass to add'
      : completedGlasses === 1
      ? '1 glass full · Tap next to add'
      : `${completedGlasses} glasses full · Tap next to add`;

  return (
    <div
      className={
        stackVertically
          ? 'flex flex-col gap-3'
          : 'flex items-center gap-3.5'
      }
    >
      {/* Completed glasses stay on the left, new active glass fills right beside them */}
      <div
        className={`flex items-end flex-wrap ${
          stackVertically ? 'justify-center gap-2' : 'gap-1.5'
        }`}
        aria-label={`${completedGlasses} full ${completedGlasses === 1 ? 'glass' : 'glasses'}, filling glass ${totalVisible} (${activeFill} of ${goal})`}
      >
        <AnimatePresence initial={false}>
          {glasses.map((g) => (
            <motion.div
              key={g.key}
              layout={!reducedMotion}
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.72, x: -10 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.65, x: -8 }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            >
              <AnimatedWaterGlass
                count={g.fillCount}
                goal={goal}
                size={glassSize}
                isDark={isDark}
                onAdd={g.isActive ? () => onDelta(1) : undefined}
                label={
                  g.isActive
                    ? `Add water to glass ${g.number} (${g.fillCount} of ${goal})`
                    : `Glass ${g.number} full (${goal} of ${goal})`
                }
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Counter and +/- controls */}
      <div
        className={
          stackVertically
            ? 'flex items-center justify-between gap-3 pt-2 border-t'
            : 'flex-1 min-w-0 flex flex-col items-center gap-2'
        }
        style={stackVertically ? { borderColor: 'var(--border)' } : undefined}
      >
        <div
          className={
            stackVertically
              ? 'flex flex-col'
              : 'flex flex-col items-center gap-2'
          }
        >
          <div className="font-display text-2xl font-extrabold tabular-nums leading-none">
            <span>{count}</span>
            <span className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
              {' '}
              / {goal}
            </span>
          </div>
          {!stackVertically && (
            <div className="flex items-center gap-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => onDelta(-1)}
                disabled={count <= 0}
                aria-label="Remove one glass of water"
                className="grid h-8.5 w-8.5 place-items-center rounded-xl border cursor-pointer disabled:opacity-40 disabled:cursor-default"
                style={{
                  borderColor: 'var(--border)',
                  background: 'var(--surface-2)',
                  color: 'var(--text)',
                }}
              >
                <Minus className="h-4 w-4" />
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => onDelta(1)}
                aria-label="Add one glass of water"
                className="grid h-8.5 w-8.5 place-items-center rounded-xl text-white cursor-pointer"
                style={{ background: count >= goal ? '#0284c7' : 'var(--accent)' }}
              >
                <Plus className="h-4 w-4" />
              </motion.button>
            </div>
          )}
          <span
            className={`text-[11px] leading-snug ${stackVertically ? 'mt-1' : 'text-center'}`}
            style={{ color: 'var(--muted)' }}
          >
            {statusText}
          </span>
        </div>

        {stackVertically && (
          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => onDelta(-1)}
              disabled={count <= 0}
              aria-label="Remove one glass of water"
              className="grid h-8.5 w-8.5 place-items-center rounded-xl border cursor-pointer disabled:opacity-40 disabled:cursor-default"
              style={{
                borderColor: 'var(--border)',
                background: 'var(--surface-2)',
                color: 'var(--text)',
              }}
            >
              <Minus className="h-4 w-4" />
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => onDelta(1)}
              aria-label="Add one glass of water"
              className="grid h-8.5 w-8.5 place-items-center rounded-xl text-white cursor-pointer"
              style={{ background: count >= goal ? '#0284c7' : 'var(--accent)' }}
            >
              <Plus className="h-4 w-4" />
            </motion.button>
          </div>
        )}
      </div>
    </div>
  );
};
