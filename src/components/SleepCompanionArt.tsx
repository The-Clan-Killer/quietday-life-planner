import React from 'react';
import type { SleepCompanionId } from '../types/softhour';

export type SleepEnergyTier = 'low' | 'restless' | 'steady' | 'charged';

export interface SleepEnergyInfo {
  tier: SleepEnergyTier;
  message: string;
  energyLabel: string;
  energyPct: number;
  auraColor: string;
}

export function getSleepEnergy(hours: number): SleepEnergyInfo {
  const h = Math.max(0, Math.min(12, Number.isFinite(hours) ? hours : 0));
  if (h < 4) {
    return {
      tier: 'low',
      message: 'Be gentle today',
      energyLabel: 'Low energy',
      energyPct: Math.round(15 + (h / 4) * 20),
      auraColor: 'rgba(143, 127, 232, 0.25)',
    };
  }
  if (h < 6.5) {
    return {
      tier: 'restless',
      message: 'Restless night',
      energyLabel: 'Recovering',
      energyPct: Math.round(38 + ((h - 4) / 2.5) * 22),
      auraColor: 'rgba(176, 152, 224, 0.3)',
    };
  }
  if (h < 8) {
    return {
      tier: 'steady',
      message: 'Nearly there',
      energyLabel: 'Calm energy',
      energyPct: Math.round(66 + ((h - 6.5) / 1.5) * 16),
      auraColor: 'rgba(230, 169, 198, 0.35)',
    };
  }
  return {
    tier: 'charged',
    message: 'Well rested',
    energyLabel: 'Full energy',
    energyPct: Math.round(88 + ((h - 8) / 4) * 12),
    auraColor: 'rgba(245, 205, 160, 0.48)',
  };
}

const Eyes: React.FC<{
  tier: SleepEnergyTier;
  lx: number;
  rx: number;
  y: number;
  color?: string;
}> = ({ tier, lx, rx, y, color = '#1e293b' }) => {
  if (tier === 'low') {
    return (
      <g stroke={color} strokeWidth="2.4" strokeLinecap="round" fill="none">
        <path d={`M${lx - 4} ${y} Q${lx} ${y + 3} ${lx + 4} ${y}`} />
        <path d={`M${rx - 4} ${y} Q${rx} ${y + 3} ${rx + 4} ${y}`} />
      </g>
    );
  }
  if (tier === 'restless') {
    return (
      <g fill={color}>
        <ellipse cx={lx} cy={y + 0.5} rx="3.2" ry="2" />
        <ellipse cx={rx} cy={y + 0.5} rx="3.2" ry="2" />
        <line x1={lx - 4} y1={y - 1.5} x2={lx + 4} y2={y - 1} stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        <line x1={rx - 4} y1={y - 1} x2={rx + 4} y2={y - 1.5} stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      </g>
    );
  }
  if (tier === 'steady') {
    return (
      <g fill={color}>
        <circle cx={lx} cy={y} r="2.8" />
        <circle cx={rx} cy={y} r="2.8" />
        <circle cx={lx - 0.9} cy={y - 0.9} r="0.9" fill="#ffffff" />
        <circle cx={rx - 0.9} cy={y - 0.9} r="0.9" fill="#ffffff" />
      </g>
    );
  }
  return (
    <g>
      <circle cx={lx} cy={y} r="3.4" fill={color} />
      <circle cx={rx} cy={y} r="3.4" fill={color} />
      <circle cx={lx - 1.1} cy={y - 1.1} r="1.2" fill="#ffffff" />
      <circle cx={rx - 1.1} cy={y - 1.1} r="1.2" fill="#ffffff" />
      <circle cx={lx + 1.1} cy={y + 1.1} r="0.6" fill="#fde68a" />
      <circle cx={rx + 1.1} cy={y + 1.1} r="0.6" fill="#fde68a" />
    </g>
  );
};

const Mouth: React.FC<{ tier: SleepEnergyTier; x: number; y: number; color?: string }> = ({
  tier,
  x,
  y,
  color = '#1e293b',
}) => {
  if (tier === 'low') {
    return <path d={`M${x - 3} ${y + 1.5} Q${x} ${y - 1} ${x + 3} ${y + 1.5}`} stroke={color} strokeWidth="2" strokeLinecap="round" fill="none" />;
  }
  if (tier === 'restless') {
    return <circle cx={x} cy={y + 1} r="2.2" fill="none" stroke={color} strokeWidth="1.8" />;
  }
  if (tier === 'steady') {
    return <path d={`M${x - 4} ${y} Q${x} ${y + 3.5} ${x + 4} ${y}`} stroke={color} strokeWidth="2" strokeLinecap="round" fill="none" />;
  }
  return <path d={`M${x - 5.5} ${y - 0.5} Q${x} ${y + 5.5} ${x + 5.5} ${y - 0.5}`} stroke={color} strokeWidth="2.2" strokeLinecap="round" fill="none" />;
};

const EnergyProps: React.FC<{ tier: SleepEnergyTier }> = ({ tier }) => {
  if (tier === 'low') {
    return (
      <g fill="#c7d2fe" fontFamily="monospace" fontWeight="700" opacity="0.88">
        <text x="64" y="24" fontSize="9">z</text>
        <text x="71" y="16" fontSize="12">Z</text>
      </g>
    );
  }
  if (tier === 'charged') {
    return (
      <g fill="#fde68a">
        <path d="M16 20 L18 14 L20 20 L26 22 L20 24 L18 30 L16 24 L10 22 Z" opacity="0.95" />
        <path d="M74 18 L75.5 13 L77 18 L82 19.5 L77 21 L75.5 26 L74 21 L69 19.5 Z" opacity="0.9" />
        <circle cx="72" cy="34" r="2" fill="#f5cda0" opacity="0.85" />
        <circle cx="15" cy="38" r="1.6" fill="#f5cda0" opacity="0.8" />
      </g>
    );
  }
  if (tier === 'steady') {
    return (
      <g fill="#e6a9c6" opacity="0.75">
        <circle cx="72" cy="22" r="2" />
        <circle cx="18" cy="26" r="1.5" />
      </g>
    );
  }
  return null;
};

export const SleepCompanionArt: React.FC<{
  companion: SleepCompanionId;
  hours: number;
  size?: number;
}> = ({ companion, hours, size = 76 }) => {
  const info = getSleepEnergy(hours);
  const { tier } = info;
  const tilt = tier === 'low' ? 6 : tier === 'restless' ? 3 : tier === 'steady' ? 0 : -2;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 90 90"
      fill="none"
      aria-hidden="true"
      className="overflow-visible select-none"
    >
      {/* Energy Aura */}
      <circle cx="45" cy="48" r={tier === 'charged' ? 36 : 30} fill={info.auraColor} />
      <EnergyProps tier={tier} />

      <g transform={`rotate(${tilt} 45 50)`}>
        {companion === 'moon' && (
          <g>
            <circle cx="45" cy="48" r="23" fill="#f8fafc" />
            <circle cx="35" cy="39" r="4" fill="#cbd5e1" opacity="0.7" />
            <circle cx="56" cy="56" r="3" fill="#cbd5e1" opacity="0.65" />
            <circle cx="54" cy="38" r="2.2" fill="#cbd5e1" opacity="0.55" />
            <Eyes tier={tier} lx={38} rx={52} y={48} />
            <Mouth tier={tier} x={45} y={55} />
          </g>
        )}

        {companion === 'cat' && (
          <g>
            {/* Ears */}
            <path d="M26 39 L22 20 L38 30 Z" fill="#f3e8ff" stroke="#d8b4fe" strokeWidth="1.5" />
            <path d="M64 39 L68 20 L52 30 Z" fill="#f3e8ff" stroke="#d8b4fe" strokeWidth="1.5" />
            <path d="M27 36 L25 25 L34 31 Z" fill="#f5b8d0" />
            <path d="M63 36 L65 25 L56 31 Z" fill="#f5b8d0" />
            {/* Head */}
            <ellipse cx="45" cy="50" rx="23" ry="20" fill="#f3e8ff" />
            {/* Blush */}
            {tier !== 'low' && (
              <>
                <ellipse cx="30" cy="53" rx="4" ry="2.2" fill="#f9a8d4" opacity="0.55" />
                <ellipse cx="60" cy="53" rx="4" ry="2.2" fill="#f9a8d4" opacity="0.55" />
              </>
            )}
            <Eyes tier={tier} lx={36} rx={54} y={48} />
            <path d="M43 52.5 L47 52.5 L45 55 Z" fill="#ec4899" />
            <Mouth tier={tier} x={45} y={57} />
            {/* Whiskers */}
            <g stroke="#a78bfa" strokeWidth="1.4" strokeLinecap="round" opacity="0.65">
              <line x1="20" y1="51" x2="29" y2="52" />
              <line x1="20" y1="56" x2="29" y2="55" />
              <line x1="61" y1="52" x2="70" y2="51" />
              <line x1="61" y1="55" x2="70" y2="56" />
            </g>
          </g>
        )}

        {companion === 'fox' && (
          <g>
            {/* Ears */}
            <path d="M24 41 L20 19 L40 31 Z" fill="#fb923c" />
            <path d="M66 41 L70 19 L50 31 Z" fill="#fb923c" />
            <path d="M25 37 L23 25 L35 32 Z" fill="#fef3c7" />
            <path d="M65 37 L67 25 L55 32 Z" fill="#fef3c7" />
            {/* Head */}
            <path d="M21 48 Q45 27 69 48 Q64 70 45 70 Q26 70 21 48 Z" fill="#fb923c" />
            {/* White cheeks */}
            <path d="M22 50 Q33 50 45 60 Q57 50 68 50 Q62 70 45 70 Q28 70 22 50 Z" fill="#fff7ed" />
            <Eyes tier={tier} lx={36} rx={54} y={48} color="#431407" />
            <ellipse cx="45" cy="56" rx="3.2" ry="2.2" fill="#431407" />
            <Mouth tier={tier} x={45} y={60} color="#431407" />
          </g>
        )}

        {companion === 'owl' && (
          <g>
            {/* Tufts */}
            <path d="M27 32 L22 21 L35 28 Z" fill="#94a3b8" />
            <path d="M63 32 L68 21 L55 28 Z" fill="#94a3b8" />
            {/* Body */}
            <ellipse cx="45" cy="51" rx="22" ry="23" fill="#64748b" />
            <ellipse cx="45" cy="58" rx="14" ry="13" fill="#e2e8f0" />
            {/* Eye discs */}
            <circle cx="36" cy="45" r="9" fill="#f1f5f9" />
            <circle cx="54" cy="45" r="9" fill="#f1f5f9" />
            <Eyes tier={tier} lx={36} rx={54} y={45} color="#0f172a" />
            {/* Beak */}
            <path d="M42 50 L48 50 L45 57 Z" fill="#f59e0b" />
          </g>
        )}

        {companion === 'bear' && (
          <g>
            {/* Ears */}
            <circle cx="26" cy="30" r="8" fill="#a16207" />
            <circle cx="64" cy="30" r="8" fill="#a16207" />
            <circle cx="26" cy="30" r="4.5" fill="#fde68a" opacity="0.7" />
            <circle cx="64" cy="30" r="4.5" fill="#fde68a" opacity="0.7" />
            {/* Head */}
            <ellipse cx="45" cy="50" rx="24" ry="21" fill="#b45309" />
            {/* Snout */}
            <ellipse cx="45" cy="57" rx="10" ry="7.5" fill="#fef3c7" />
            <Eyes tier={tier} lx={35} rx={55} y={46} color="#292524" />
            <ellipse cx="45" cy="54" rx="3.4" ry="2.2" fill="#292524" />
            <Mouth tier={tier} x={45} y={59} color="#292524" />
          </g>
        )}

        {companion === 'astronaut' && (
          <g>
            {/* Antenna */}
            <line x1="45" y1="24" x2="45" y2="15" stroke="#cbd5e1" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="45" cy="14" r="3" fill={tier === 'charged' ? '#fde68a' : '#8f7fe8'} />
            {/* Helmet */}
            <circle cx="45" cy="48" r="24" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
            {/* Ear pods */}
            <rect x="17" y="42" width="6" height="12" rx="3" fill="#94a3b8" />
            <rect x="67" y="42" width="6" height="12" rx="3" fill="#94a3b8" />
            {/* Visor */}
            <rect x="27" y="34" width="36" height="26" rx="12" fill="#0f172a" />
            <path d="M32 39 Q40 36 48 39" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" opacity="0.45" />
            <Eyes tier={tier} lx={38} rx={52} y={46} color={tier === 'charged' ? '#fde68a' : '#e0f2fe'} />
            <Mouth tier={tier} x={45} y={52} color={tier === 'charged' ? '#fde68a' : '#e0f2fe'} />
          </g>
        )}

        {companion === 'camper' && (
          <g>
            {/* Warm beanie */}
            <path d="M23 44 Q23 20 45 20 Q67 20 67 44 Z" fill="#f97316" />
            <rect x="21" y="38" width="48" height="9" rx="4.5" fill="#ea580c" />
            <circle cx="45" cy="18" r="5" fill="#fed7aa" />
            {/* Face */}
            <ellipse cx="45" cy="54" rx="19" ry="17" fill="#fde6d2" />
            {/* Blush */}
            {tier !== 'low' && (
              <>
                <ellipse cx="33" cy="57" rx="3.4" ry="2" fill="#fda4af" opacity="0.55" />
                <ellipse cx="57" cy="57" rx="3.4" ry="2" fill="#fda4af" opacity="0.55" />
              </>
            )}
            <Eyes tier={tier} lx={38} rx={52} y={53} color="#334155" />
            <Mouth tier={tier} x={45} y={60} color="#334155" />
          </g>
        )}

        {companion === 'robot' && (
          <g>
            {/* Antenna */}
            <line x1="45" y1="28" x2="45" y2="17" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />
            <circle
              cx="45"
              cy="15"
              r="3.8"
              fill={
                tier === 'low'
                  ? '#818cf8'
                  : tier === 'restless'
                  ? '#c084fc'
                  : tier === 'steady'
                  ? '#f9a8d4'
                  : '#fde047'
              }
            />
            {/* Chassis */}
            <rect x="22" y="28" width="46" height="40" rx="12" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.8" />
            {/* Side bolts */}
            <rect x="17" y="42" width="5" height="12" rx="2.5" fill="#64748b" />
            <rect x="68" y="42" width="5" height="12" rx="2.5" fill="#64748b" />
            {/* Screen face */}
            <rect x="28" y="36" width="34" height="24" rx="7" fill="#0f172a" />
            <Eyes
              tier={tier}
              lx={38}
              rx={52}
              y={46}
              color={tier === 'charged' ? '#4ade80' : tier === 'low' ? '#818cf8' : '#7dd3fc'}
            />
            <Mouth
              tier={tier}
              x={45}
              y={53}
              color={tier === 'charged' ? '#4ade80' : tier === 'low' ? '#818cf8' : '#7dd3fc'}
            />
          </g>
        )}
      </g>
    </svg>
  );
};
