import React from 'react';
import { motion } from 'framer-motion';
import { Flame, Landmark, X } from 'lucide-react';
import type { Habit, HabitPositionId } from '../types/softhour';
import { POSITIONS } from '../types/softhour';
import {
  HABIT_ICONS,
  getHabitBgSvg,
  habitBgCss,
  resolveHabitBgId,
  resolveHabitIconId,
  resolveHabitPos,
  resolveHabitType,
} from '../data/habitAssets';
import { todayKey } from '../utils/helpers';
import { calmSpring, snappySpring } from './MotionPrimitives';

export const HabitIconSvg: React.FC<{
  iconId: string;
  className?: string;
  strokeWidth?: number;
}> = ({ iconId, className = '', strokeWidth = 1.8 }) => {
  const preset = HABIT_ICONS.find((x) => x.id === iconId) || HABIT_ICONS[0];
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {preset.paths.map((p, idx) => {
        if (p.tag === 'path') return <path key={idx} d={p.d} />;
        if (p.tag === 'circle')
          return <circle key={idx} cx={p.cx} cy={p.cy} r={p.r} fill={p.fill || 'none'} />;
        return <rect key={idx} x={p.x} y={p.y} width={p.width} height={p.height} rx={p.rx} />;
      })}
    </svg>
  );
};

function getPosScale(pos: HabitPositionId): number {
  if (pos === 'center') return 1;
  if (pos.includes('top-') || pos.includes('bottom-')) {
    if (pos.endsWith('-left') || pos.endsWith('-right')) return 0.76;
  }
  return 0.86;
}

interface HabitCardProps {
  habit: Habit;
  onCheck?: (id: string) => void;
  onDelete?: (id: string) => void;
  preview?: boolean;
  index?: number;
}

export const HabitCard: React.FC<HabitCardProps> = ({
  habit,
  onCheck,
  onDelete,
  preview = false,
  index = 0,
}) => {
  const done = !preview && habit.lastDone === todayKey();
  const bgUrl = habitBgCss(getHabitBgSvg(resolveHabitBgId(habit)));
  const iconType = resolveHabitType(habit);
  const posId = resolveHabitPos(habit.iconPos);
  const posMeta = POSITIONS.find((p) => p.id === posId) || POSITIONS[4];
  const scale = getPosScale(posId);

  return (
    <motion.div
      layout={!preview}
      initial={preview ? false : { opacity: 0, y: 12, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ ...calmSpring, delay: preview ? 0 : Math.min(index * 0.04, 0.24) }}
      whileHover={preview ? undefined : { y: -4, scale: 1.015 }}
      whileTap={preview ? undefined : { scale: 0.975 }}
      onClick={() => !preview && onCheck?.(habit.id)}
      role={preview ? 'region' : 'button'}
      tabIndex={preview ? -1 : 0}
      onKeyDown={(e) => {
        if (!preview && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onCheck?.(habit.id);
        }
      }}
      aria-label={preview ? 'Habit preview card' : `${habit.name}${done ? ', completed today' : ''}`}
      className={`group relative aspect-[5/4] overflow-hidden rounded-xl bg-cover bg-center p-2.5 text-white flex flex-col justify-between select-none ${
        preview ? 'w-full max-w-[168px]' : 'cursor-pointer'
      }`}
      style={{
        backgroundImage: bgUrl,
        boxShadow: '0 4px 12px rgba(0,0,0,0.14)',
        border: done ? '2px solid var(--good)' : '1.5px solid rgba(255,255,255,0.18)',
      }}
    >
      {/* Contrast scrim */}
      <div
        className="pointer-events-none absolute inset-0 z-[1] transition-all duration-300"
        style={{
          background: done
            ? 'linear-gradient(180deg, rgba(22,163,74,0.44) 0%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.74) 100%)'
            : 'linear-gradient(180deg, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0) 34%, rgba(0,0,0,0) 54%, rgba(0,0,0,0.76) 100%)',
        }}
      />

      {/* Top row */}
      <div className="relative z-[3] flex items-center gap-1">
        <span className="inline-flex items-center gap-0.5 rounded-full bg-black/40 px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums backdrop-blur-md">
          <Flame className="h-2.5 w-2.5 text-amber-300" />
          {habit.streak}
        </span>
        {habit.banked > 0 && (
          <span className="inline-flex items-center gap-0.5 rounded-full bg-black/40 px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums backdrop-blur-md">
            <Landmark className="h-2.5 w-2.5 text-sky-200" />
            {habit.banked}
          </span>
        )}
        {!preview && onDelete && (
          <button
            type="button"
            title="Delete habit"
            aria-label={`Delete ${habit.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onDelete(habit.id);
            }}
            className="ml-auto grid h-5 w-5 place-items-center rounded-full bg-black/45 text-white opacity-0 transition-all duration-150 group-hover:opacity-100 hover:bg-red-600 focus-visible:opacity-100 cursor-pointer"
          >
            <X className="h-2.5 w-2.5" />
          </button>
        )}
      </div>

      {/* Center media with smooth animated 3x3 alignment */}
      <motion.div
        className="pointer-events-none absolute z-[2] -translate-x-1/2 -translate-y-1/2"
        animate={{
          left: posMeta.x,
          top: posMeta.y,
          scale: done ? scale * 1.06 : scale,
        }}
        transition={snappySpring}
      >
        {iconType === 'emoji' && habit.emoji ? (
          <span
            className="block text-[30px] leading-none"
            style={{
              filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.46))',
            }}
            aria-hidden="true"
          >
            {habit.emoji}
          </span>
        ) : (
          <HabitIconSvg
            iconId={resolveHabitIconId(habit)}
            className="h-8 w-8 text-white"
            strokeWidth={1.85}
          />
        )}
      </motion.div>

      {/* Bottom name + animated checkmark circle */}
      <div className="relative z-[3] flex items-end justify-between gap-1.5">
        <div
          className="text-[11.5px] font-bold leading-tight line-clamp-2 flex-1"
          style={{ textShadow: '0 1px 4px rgba(0,0,0,0.85)' }}
        >
          {habit.name || 'Habit name'}
        </div>
        <motion.div
          className="grid h-6.5 w-6.5 shrink-0 place-items-center rounded-full border-2 backdrop-blur-md"
          animate={{
            backgroundColor: done ? 'var(--good)' : 'rgba(255,255,255,0.22)',
            borderColor: done ? 'var(--good)' : 'rgba(255,255,255,0.6)',
            scale: done ? [1, 1.16, 1] : 1,
          }}
          transition={snappySpring}
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="#fff" strokeWidth="3.2">
            <motion.path
              d="M5 12.5l4.5 4.5L19 7.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={false}
              animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
              transition={{ duration: 0.28, ease: 'easeOut' }}
            />
          </svg>
        </motion.div>
      </div>
    </motion.div>
  );
};
