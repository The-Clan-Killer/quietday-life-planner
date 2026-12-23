import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import type { SleepCompanionId } from '../types/softhour';
import { SLEEP_COMPANIONS } from '../types/softhour';
import { AnimatedModal, calmSpring } from './MotionPrimitives';
import { getSleepEnergy, SleepCompanionArt } from './SleepCompanionArt';

const MAX_HOURS = 12;

const STARS: { x: number; y: number; r: number; o: number }[] = [
  { x: 11, y: 14, r: 1.1, o: 0.75 },
  { x: 18, y: 27, r: 0.9, o: 0.55 },
  { x: 24, y: 10, r: 1.2, o: 0.85 },
  { x: 31, y: 19, r: 0.8, o: 0.45 },
  { x: 39, y: 9, r: 1.0, o: 0.7 },
  { x: 47, y: 16, r: 0.75, o: 0.5 },
  { x: 56, y: 11, r: 1.1, o: 0.8 },
  { x: 64, y: 22, r: 0.85, o: 0.55 },
  { x: 72, y: 13, r: 1.2, o: 0.9 },
  { x: 80, y: 25, r: 0.9, o: 0.6 },
  { x: 88, y: 15, r: 1.1, o: 0.78 },
  { x: 13, y: 44, r: 0.85, o: 0.45 },
  { x: 85, y: 42, r: 0.95, o: 0.62 },
  { x: 9, y: 69, r: 0.9, o: 0.48 },
  { x: 91, y: 66, r: 1.05, o: 0.66 },
  { x: 22, y: 83, r: 0.8, o: 0.4 },
  { x: 78, y: 80, r: 1.0, o: 0.55 },
  { x: 41, y: 89, r: 0.75, o: 0.35 },
  { x: 63, y: 87, r: 0.9, o: 0.45 },
  { x: 74, y: 54, r: 0.7, o: 0.4 },
  { x: 28, y: 52, r: 0.75, o: 0.38 },
  { x: 93, y: 29, r: 0.8, o: 0.55 },
  { x: 7, y: 31, r: 0.85, o: 0.52 },
];

function formatSleepReadout(hours: number): { hrs: number; mins: number } {
  const rounded = Math.round(Math.max(0, Math.min(MAX_HOURS, hours)) * 2) / 2;
  const hrs = Math.floor(rounded);
  const mins = rounded % 1 >= 0.5 ? 30 : 0;
  return { hrs, mins };
}

function pointOnArc(cx: number, cy: number, r: number, ratio: number): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(1, ratio));
  // 0 -> left (PI rad), 0.5 -> top (PI/2 rad), 1 -> right (0 rad)
  const angle = Math.PI * (1 - clamped);
  return {
    x: cx + r * Math.cos(angle),
    y: cy - r * Math.sin(angle),
  };
}

export const SleepCompanionPicker: React.FC<{
  value: SleepCompanionId;
  hours: number;
  onChange: (next: SleepCompanionId) => void;
}> = ({ value, hours, onChange }) => {
  const groups: { id: 'classic' | 'animals' | 'characters'; label: string }[] = [
    { id: 'classic', label: 'Classic' },
    { id: 'animals', label: 'Animals' },
    { id: 'characters', label: 'Characters' },
  ];

  return (
    <div className="flex flex-col gap-3.5">
      {groups.map((g) => {
        const items = SLEEP_COMPANIONS.filter((c) => c.group === g.id);
        return (
          <div key={g.id} className="flex flex-col gap-2">
            <span className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
              {g.label}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {items.map((item) => {
                const active = value === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChange(item.id)}
                    aria-pressed={active}
                    className="flex flex-col items-center gap-1 rounded-xl border p-2.5 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    style={{
                      background: active
                        ? 'linear-gradient(180deg, #162348 0%, #3a305b 100%)'
                        : 'var(--surface-2)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                      color: active ? '#f8fafc' : 'var(--text)',
                    }}
                  >
                    <SleepCompanionArt companion={item.id} hours={hours} size={46} />
                    <span className="text-xs font-semibold whitespace-nowrap">{item.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

interface SleepTrackerCardProps {
  hours: number;
  companion: SleepCompanionId;
  onCommitHours: (hours: number) => void;
  onChangeCompanion: (companion: SleepCompanionId) => void;
  compact?: boolean;
}

export const SleepTrackerCard: React.FC<SleepTrackerCardProps> = ({
  hours,
  companion,
  onCommitHours,
  onChangeCompanion,
  compact = false,
}) => {
  const gradId = useId();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);
  const [draftHours, setDraftHours] = useState<number>(() =>
    Math.max(0, Math.min(MAX_HOURS, Number.isFinite(hours) ? hours : 0))
  );
  const [isDragging, setIsDragging] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (!draggingRef.current) {
      setDraftHours(Math.max(0, Math.min(MAX_HOURS, Number.isFinite(hours) ? hours : 0)));
    }
  }, [hours]);

  // SVG geometry
  const vbW = 280;
  const vbH = 166;
  const cx = 140;
  const cy = 140;
  const radius = 104;

  const hoursFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return draftHours;
      const rect = svg.getBoundingClientRect();
      const px = ((clientX - rect.left) / rect.width) * vbW;
      const py = ((clientY - rect.top) / rect.height) * vbH;
      const dx = px - cx;
      const dy = cy - py; // positive upward
      let angle = Math.atan2(dy, dx); // -PI..PI
      if (angle < 0) {
        angle = dx < 0 ? Math.PI : 0;
      }
      const ratio = Math.max(0, Math.min(1, (Math.PI - angle) / Math.PI));
      const snapped = Math.round(ratio * MAX_HOURS * 2) / 2;
      return Math.max(0, Math.min(MAX_HOURS, snapped));
    },
    [draftHours]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    setIsDragging(true);
    setDraftHours(hoursFromPointer(e.clientX, e.clientY));
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    setDraftHours(hoursFromPointer(e.clientX, e.clientY));
  };

  const finishDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    const finalHours = hoursFromPointer(e.clientX, e.clientY);
    draggingRef.current = false;
    setIsDragging(false);
    setDraftHours(finalHours);
    if (finalHours !== Math.max(0, Math.min(MAX_HOURS, hours || 0))) {
      onCommitHours(finalHours);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    let next: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = Math.min(MAX_HOURS, draftHours + 0.5);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = Math.max(0, draftHours - 0.5);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = MAX_HOURS;
    if (next !== null) {
      e.preventDefault();
      setDraftHours(next);
      onCommitHours(next);
    }
  };

  const ratio = draftHours / MAX_HOURS;
  const start = pointOnArc(cx, cy, radius, 0);
  const end = pointOnArc(cx, cy, radius, 1);
  const knob = pointOnArc(cx, cy, radius, ratio);
  const trackPath = `M ${start.x} ${start.y} A ${radius} ${radius} 0 0 1 ${end.x} ${end.y}`;
  const progressPath =
    ratio <= 0
      ? ''
      : `M ${start.x} ${start.y} A ${radius} ${radius} 0 0 1 ${knob.x.toFixed(2)} ${knob.y.toFixed(2)}`;

  const { hrs, mins } = formatSleepReadout(draftHours);
  const energy = getSleepEnergy(draftHours);
  const companionDef = SLEEP_COMPANIONS.find((c) => c.id === companion) || SLEEP_COMPANIONS[0];
  const isMoon = companion === 'moon';

  const twilightCanvas = (
    <div
      className={`relative overflow-hidden rounded-2xl select-none touch-none ${
        compact ? 'px-3 pt-4 pb-3' : 'px-5 pt-7 pb-6'
      }`}
      style={{
        background: 'linear-gradient(180deg, #0d1734 0%, #1e2854 56%, #4b3d69 100%)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)',
      }}
    >
      {/* Twinkling starfield */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        {STARS.map((s, idx) => (
          <circle
            key={idx}
            cx={s.x}
            cy={s.y}
            r={s.r * 0.45}
            fill="#ffffff"
            opacity={energy.tier === 'charged' ? Math.min(1, s.o + 0.16) : s.o}
          />
        ))}
      </svg>

      {/* Subtle companion trigger on compact card */}
      {compact && (
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          aria-label="Choose sleep companion"
          title={`Companion: ${companionDef.name}`}
          className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-medium text-white/90 hover:bg-white/20 transition-colors cursor-pointer backdrop-blur-sm"
        >
          <Sparkles className="h-3 w-3 text-[#f5cda0]" />
          <span>{companionDef.name}</span>
        </button>
      )}

      {/* Draggable arc + center companion/readout */}
      <div className="relative mx-auto w-full max-w-[300px]">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          className="w-full h-auto cursor-grab active:cursor-grabbing touch-none overflow-visible focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5cda0] rounded-xl"
          role="slider"
          tabIndex={0}
          aria-label="Hours of sleep"
          aria-valuemin={0}
          aria-valuemax={MAX_HOURS}
          aria-valuenow={draftHours}
          aria-valuetext={`${hrs} hours${mins ? ` ${mins} minutes` : ''}, ${energy.message}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onKeyDown={handleKeyDown}
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#8f7fe8" />
              <stop offset="55%" stopColor="#e6a9c6" />
              <stop offset="100%" stopColor="#f5cda0" />
            </linearGradient>
          </defs>

          {/* Background track */}
          <path
            d={trackPath}
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth={compact ? 8 : 9}
            strokeLinecap="round"
          />

          {/* Progress arc */}
          {progressPath && (
            <path
              d={progressPath}
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth={compact ? 8 : 9}
              strokeLinecap="round"
            />
          )}

          {/* Subtle end ticks */}
          <text x={start.x} y={start.y + 18} textAnchor="middle" fill="rgba(255,255,255,0.45)" fontSize="9" fontFamily="monospace">
            0h
          </text>
          <text x={end.x} y={end.y + 18} textAnchor="middle" fill="rgba(255,255,255,0.45)" fontSize="9" fontFamily="monospace">
            12h
          </text>

          {/* Glowing moon knob */}
          <g transform={`translate(${knob.x}, ${knob.y})`}>
            <circle
              r={isDragging ? 24 : 20}
              fill={energy.tier === 'charged' ? '#f5cda0' : '#c7d2fe'}
              opacity={isDragging ? 0.28 : 0.18}
            />
            <circle r={isDragging ? 14 : 12.5} fill="#f8fafc" />
            <circle cx="-3.5" cy="-2.5" r="2.6" fill="#cbd5e1" opacity="0.8" />
            <circle cx="4.2" cy="3.8" r="1.9" fill="#cbd5e1" opacity="0.7" />
          </g>
        </svg>

        {/* Center reactive companion + readout */}
        <div className="pointer-events-none absolute inset-x-0 bottom-[14%] flex flex-col items-center justify-end text-center text-white">
          {!isMoon && (
            <motion.div
              key={companion}
              initial={{ opacity: 0, scale: 0.86 }}
              animate={{
                opacity: 1,
                scale: 1,
                y:
                  energy.tier === 'charged'
                    ? [0, -3, 0]
                    : energy.tier === 'steady'
                    ? [0, -1.5, 0]
                    : 0,
              }}
              transition={
                energy.tier === 'charged' || energy.tier === 'steady'
                  ? {
                      scale: calmSpring,
                      y: { duration: energy.tier === 'charged' ? 2.2 : 3.4, repeat: Infinity, ease: 'easeInOut' },
                    }
                  : calmSpring
              }
              className="mb-0.5"
            >
              <SleepCompanionArt
                companion={companion}
                hours={draftHours}
                size={compact ? 48 : 66}
              />
            </motion.div>
          )}

          <div
            className={`font-display font-bold leading-none tracking-tight tabular-nums ${
              compact ? (isMoon ? 'text-3xl' : 'text-xl') : isMoon ? 'text-5xl' : 'text-3xl'
            }`}
          >
            {hrs}
            <span className="text-[0.5em] font-semibold opacity-85 ml-0.5">h</span>
            {mins > 0 && (
              <>
                {' '}
                {mins}
                <span className="text-[0.5em] font-semibold opacity-85 ml-0.5">m</span>
              </>
            )}
          </div>

          <p className="mt-1 text-[11px] sm:text-xs font-medium text-white/80">
            {energy.message}
            {!isMoon && (
              <span className="opacity-65"> · {energy.energyLabel}</span>
            )}
          </p>
        </div>
      </div>
    </div>
  );

  if (compact) {
    return (
      <>
        {twilightCanvas}
        <AnimatedModal
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          title="Sleep companion"
          subtitle="Pick a moon, animal, or character that reflects your rest energy."
          maxWidthClass="max-w-lg"
        >
          <SleepCompanionPicker
            value={companion}
            hours={draftHours}
            onChange={(next) => {
              onChangeCompanion(next);
              setPickerOpen(false);
            }}
          />
        </AnimatedModal>
      </>
    );
  }

  return (
    <section className="soft-card p-5 flex flex-col gap-5">
      {twilightCanvas}

      <div className="flex flex-col gap-1">
        <h2
          className="font-display text-lg font-bold tracking-tight"
          style={{ color: 'var(--text)' }}
        >
          Notice how you slept
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
          Drag the moon to last night&apos;s hours. After a week you&apos;ll see the pattern.
        </p>
      </div>

      <div className="pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
        <SleepCompanionPicker
          value={companion}
          hours={draftHours}
          onChange={onChangeCompanion}
        />
      </div>
    </section>
  );
};
