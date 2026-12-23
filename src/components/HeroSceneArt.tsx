import React, { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { HeroSceneId } from '../types/softhour';
import type { TimePhase } from '../utils/helpers';

interface HeroSceneArtProps {
  scene: HeroSceneId;
  phase: TimePhase;
  isSun: boolean;
  sunX?: number;
  mini?: boolean;
  parallaxX?: number;
  parallaxY?: number;
}

interface ScenePalette {
  far: string;
  mid: string;
  near: string;
  water: string;
  shore: string;
  mist: string;
  cloud: string;
  reflection: string;
  litWindow: string;
  glow: string;
  ray: string;
  windowsOn: boolean;
  firefliesOn: boolean;
  birdsOn: boolean;
}

function getPalette(phase: TimePhase, isSun: boolean): ScenePalette {
  const darkSky = phase === 'night' || phase === 'midnight';
  const isSunrise = phase === 'sunrise';
  const isSunset = phase === 'sunset' || phase === 'evening';

  if (darkSky) {
    return {
      far: 'rgba(15, 23, 42, 0.36)',
      mid: 'rgba(12, 19, 36, 0.60)',
      near: 'rgba(6, 10, 22, 0.88)',
      water: 'rgba(15, 26, 52, 0.66)',
      shore: 'rgba(8, 12, 26, 0.90)',
      mist: 'rgba(191, 219, 254, 0.14)',
      cloud: 'rgba(203, 213, 225, 0.14)',
      reflection: 'rgba(226, 232, 240, 0.46)',
      litWindow: '#fde68a',
      glow: 'rgba(165, 180, 252, 0.34)',
      ray: 'rgba(199, 210, 254, 0.12)',
      windowsOn: true,
      firefliesOn: true,
      birdsOn: false,
    };
  }

  if (isSunrise) {
    return {
      far: 'rgba(76, 36, 68, 0.28)',
      mid: 'rgba(54, 26, 56, 0.50)',
      near: 'rgba(28, 16, 34, 0.80)',
      water: 'rgba(110, 48, 72, 0.46)',
      shore: 'rgba(30, 17, 36, 0.82)',
      mist: 'rgba(255, 224, 178, 0.26)',
      cloud: 'rgba(255, 234, 210, 0.34)',
      reflection: 'rgba(255, 208, 137, 0.68)',
      litWindow: '#fde68a',
      glow: 'rgba(255, 196, 112, 0.58)',
      ray: 'rgba(255, 232, 175, 0.22)',
      windowsOn: true,
      firefliesOn: false,
      birdsOn: true,
    };
  }

  if (isSunset) {
    return {
      far: 'rgba(52, 22, 54, 0.32)',
      mid: 'rgba(38, 18, 46, 0.54)',
      near: 'rgba(19, 12, 28, 0.84)',
      water: 'rgba(70, 28, 56, 0.52)',
      shore: 'rgba(22, 14, 32, 0.86)',
      mist: 'rgba(255, 183, 122, 0.22)',
      cloud: 'rgba(255, 204, 168, 0.28)',
      reflection: isSun ? 'rgba(255, 170, 96, 0.66)' : 'rgba(226, 232, 240, 0.42)',
      litWindow: '#fcd34d',
      glow: 'rgba(255, 138, 76, 0.56)',
      ray: 'rgba(255, 188, 122, 0.20)',
      windowsOn: true,
      firefliesOn: true,
      birdsOn: true,
    };
  }

  return {
    far: 'rgba(15, 35, 58, 0.18)',
    mid: 'rgba(15, 32, 54, 0.34)',
    near: 'rgba(12, 24, 42, 0.56)',
    water: 'rgba(14, 72, 112, 0.36)',
    shore: 'rgba(15, 30, 46, 0.60)',
    mist: 'rgba(255, 255, 255, 0.24)',
    cloud: 'rgba(255, 255, 255, 0.36)',
    reflection: 'rgba(255, 247, 214, 0.58)',
    litWindow: 'rgba(255, 255, 255, 0.35)',
    glow: 'rgba(255, 244, 204, 0.42)',
    ray: 'rgba(255, 255, 255, 0.18)',
    windowsOn: false,
    firefliesOn: false,
    birdsOn: true,
  };
}

const GlidingBirds: React.FC<{
  color: string;
  animate: boolean;
  xBase?: number;
  yBase?: number;
  count?: 2 | 3;
}> = ({ color, animate, xBase = 520, yBase = 92, count = 3 }) => (
  <motion.g
    stroke={color}
    strokeWidth="2"
    fill="none"
    strokeLinecap="round"
    opacity={0.78}
    animate={animate ? { x: [-36, 98], y: [0, -10, 2, 0] } : undefined}
    transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
  >
    <path d={`M${xBase} ${yBase} Q${xBase + 8} ${yBase - 8} ${xBase + 16} ${yBase} Q${xBase + 24} ${yBase - 8} ${xBase + 32} ${yBase}`} />
    <path d={`M${xBase + 42} ${yBase + 12} Q${xBase + 48} ${yBase + 6} ${xBase + 54} ${yBase + 12} Q${xBase + 60} ${yBase + 6} ${xBase + 66} ${yBase + 12}`} />
    {count === 3 && (
      <path d={`M${xBase - 26} ${yBase + 16} Q${xBase - 21} ${yBase + 11} ${xBase - 16} ${yBase + 16} Q${xBase - 11} ${yBase + 11} ${xBase - 6} ${yBase + 16}`} />
    )}
  </motion.g>
);

const FIREFLY_COORDS = [
  { x: 185, y: 174, d: 0.2, s: 2.2 },
  { x: 310, y: 196, d: 1.4, s: 1.9 },
  { x: 470, y: 182, d: 0.8, s: 2.0 },
  { x: 645, y: 198, d: 2.2, s: 2.4 },
  { x: 820, y: 180, d: 1.1, s: 2.1 },
  { x: 965, y: 192, d: 2.8, s: 1.8 },
  { x: 1085, y: 176, d: 0.5, s: 2.2 },
];

const Fireflies: React.FC<{ animate: boolean }> = ({ animate }) => (
  <g>
    {FIREFLY_COORDS.map((f, i) => (
      <motion.g
        key={i}
        animate={
          animate
            ? {
                y: [0, -10, 4, 0],
                x: [0, i % 2 === 0 ? 7 : -6, 0],
                opacity: [0.15, 0.95, 0.3, 0.15],
              }
            : { opacity: 0.6 }
        }
        transition={{
          duration: 4.5 + (i % 3) * 1.1,
          repeat: Infinity,
          ease: 'easeInOut',
          delay: f.d,
        }}
      >
        <circle cx={f.x} cy={f.y} r={f.s * 2.6} fill="rgba(253, 224, 71, 0.22)" />
        <circle cx={f.x} cy={f.y} r={f.s} fill="#fef08a" />
      </motion.g>
    ))}
  </g>
);

export const HeroSceneArt: React.FC<HeroSceneArtProps> = ({
  scene,
  phase,
  isSun,
  sunX = 50,
  mini = false,
  parallaxX = 0,
  parallaxY = 0,
}) => {
  const uid = useId().replace(/:/g, '');
  const reduced = Boolean(useReducedMotion());
  const animate = !reduced;
  const p = getPalette(phase, isSun);
  const reflectX = Math.max(180, Math.min(1020, (sunX / 100) * 1200));

  const px = reduced || mini ? 0 : parallaxX;
  const py = reduced || mini ? 0 : parallaxY;
  const farStyle = {
    transform: `translate3d(${(px * 4).toFixed(2)}px, ${(py * 2).toFixed(2)}px, 0)`,
    transition: 'transform 180ms ease-out',
  };
  const midStyle = {
    transform: `translate3d(${(px * 9).toFixed(2)}px, ${(py * 4).toFixed(2)}px, 0)`,
    transition: 'transform 180ms ease-out',
  };
  const nearStyle = {
    transform: `translate3d(${(px * 14).toFixed(2)}px, ${(py * 6).toFixed(2)}px, 0)`,
    transition: 'transform 180ms ease-out',
  };

  return (
    <svg
      viewBox="0 0 1200 260"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-0 z-[2] h-full w-full overflow-hidden"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`river-flow-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.reflection} stopOpacity="0.52" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.34" />
        </linearGradient>
        <linearGradient id={`lake-sheen-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.reflection} stopOpacity="0.64" />
          <stop offset="100%" stopColor={p.reflection} stopOpacity="0.04" />
        </linearGradient>
        <radialGradient id={`horizon-glow-${uid}`} cx="50%" cy="100%" r="72%">
          <stop offset="0%" stopColor={p.glow} stopOpacity="0.92" />
          <stop offset="52%" stopColor={p.glow} stopOpacity="0.32" />
          <stop offset="100%" stopColor={p.glow} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`sunrise-dome-${uid}`} cx="26%" cy="88%" r="68%">
          <stop offset="0%" stopColor="#fff7d6" stopOpacity="0.9" />
          <stop offset="28%" stopColor="#ffba6b" stopOpacity="0.62" />
          <stop offset="68%" stopColor="#e86f7c" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#e86f7c" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`sunset-dome-${uid}`} cx="74%" cy="86%" r="68%">
          <stop offset="0%" stopColor="#fff3c4" stopOpacity="0.88" />
          <stop offset="30%" stopColor="#ff944d" stopOpacity="0.62" />
          <stop offset="68%" stopColor="#b04a78" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#b04a78" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`beam-fade-${uid}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#fff5d1" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#fff5d1" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Soft atmospheric clouds for most non-sky scenes */}
      {scene !== 'sky' && scene !== 'sunrise' && scene !== 'sunset' && !mini && (
        <g style={farStyle} opacity={phase === 'night' || phase === 'midnight' ? 0.34 : 0.9}>
          <motion.g
            animate={animate ? { x: [0, 42, 0] } : undefined}
            transition={{ duration: 24, repeat: Infinity, ease: 'easeInOut' }}
          >
            <path
              d="M92 74 Q112 56 142 62 Q166 48 194 64 Q216 64 220 78 H86 Q84 74 92 74 Z"
              fill={p.cloud}
            />
          </motion.g>
          <motion.g
            animate={animate ? { x: [0, -48, 0] } : undefined}
            transition={{ duration: 29, repeat: Infinity, ease: 'easeInOut' }}
          >
            <path
              d="M840 60 Q866 42 900 50 Q926 36 958 54 Q982 56 986 68 H832 Q832 60 840 60 Z"
              fill={p.cloud}
            />
          </motion.g>
          <motion.g
            animate={animate ? { x: [0, 30, 0] } : undefined}
            transition={{ duration: 34, repeat: Infinity, ease: 'easeInOut' }}
            opacity={0.65}
          >
            <path
              d="M450 48 Q468 36 492 42 Q512 32 534 44 Q550 46 554 54 H444 Z"
              fill={p.cloud}
            />
          </motion.g>
        </g>
      )}

      {/* ──────────────── 1. MOUNTAINS ──────────────── */}
      {scene === 'mountains' && (
        <g>
          <g style={farStyle}>
            <ellipse cx="600" cy="210" rx="520" ry="90" fill={`url(#horizon-glow-${uid})`} />
            <path
              d="M0 260 V168 L130 112 L255 154 L410 88 L560 144 L735 96 L895 148 L1045 92 L1200 142 V260 Z"
              fill={p.far}
            />
            {p.birdsOn && !mini && (
              <GlidingBirds color={p.near} animate={animate} xBase={480} yBase={82} />
            )}
          </g>
          <motion.ellipse
            cx="420"
            cy="158"
            rx="300"
            ry="20"
            fill={p.mist}
            animate={animate ? { x: [-28, 38, -28], opacity: [0.4, 0.78, 0.4] } : undefined}
            transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
          />
          <g style={midStyle}>
            <path
              d="M0 260 V192 L95 150 L220 184 L350 132 L495 186 L645 128 L795 182 L945 134 L1095 178 L1200 154 V260 Z"
              fill={p.mid}
            />
          </g>
          {!mini && (
            <motion.ellipse
              cx="840"
              cy="184"
              rx="260"
              ry="15"
              fill={p.mist}
              animate={animate ? { x: [26, -36, 26], opacity: [0.35, 0.68, 0.35] } : undefined}
              transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
          <g style={nearStyle}>
            <path
              d="M0 260 V214 L185 184 L365 212 L575 188 L770 216 L975 182 L1200 210 V260 Z"
              fill={p.near}
            />
            <g fill={p.near}>
              <polygon points="150,192 162,160 174,192" />
              <polygon points="172,194 182,168 192,194" />
              <polygon points="954,190 966,154 978,190" />
              <polygon points="976,192 988,162 1000,192" />
              <polygon points="1002,194 1012,172 1022,194" />
            </g>
            {p.firefliesOn && !mini && <Fireflies animate={animate} />}
          </g>
        </g>
      )}

      {/* ──────────────── 2. SUNRISE ──────────────── */}
      {scene === 'sunrise' && (
        <g>
          <rect x="0" y="0" width="1200" height="260" fill={`url(#sunrise-dome-${uid})`} />

          {/* Soft spreading morning sunbeams */}
          <motion.g
            style={{ originX: '310px', originY: '214px' }}
            animate={animate ? { rotate: [-4, 4, -4], opacity: [0.55, 0.9, 0.55] } : undefined}
            transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          >
            <polygon points="310,214 140,0 240,0" fill={`url(#beam-fade-${uid})`} />
            <polygon points="310,214 315,0 430,0" fill={`url(#beam-fade-${uid})`} />
            <polygon points="310,214 540,0 690,0" fill={`url(#beam-fade-${uid})`} />
            <polygon points="310,214 0,48 0,126" fill={`url(#beam-fade-${uid})`} />
          </motion.g>

          {/* Warm sunlit cloud streaks */}
          {!mini && (
            <g style={farStyle} opacity={0.55}>
              <motion.ellipse
                cx="260"
                cy="98"
                rx="130"
                ry="11"
                fill="rgba(255, 224, 178, 0.55)"
                animate={animate ? { x: [-18, 26, -18] } : undefined}
                transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
              />
              <motion.ellipse
                cx="820"
                cy="78"
                rx="165"
                ry="12"
                fill="rgba(255, 200, 175, 0.45)"
                animate={animate ? { x: [22, -24, 22] } : undefined}
                transition={{ duration: 25, repeat: Infinity, ease: 'easeInOut' }}
              />
            </g>
          )}

          {/* Far ridge */}
          <g style={farStyle}>
            <path
              d="M0 260 V172 Q190 126 390 170 Q620 116 860 162 Q1050 128 1200 166 V260 Z"
              fill={p.far}
            />
            {!mini && <GlidingBirds color={p.near} animate={animate} xBase={420} yBase={102} />}
          </g>

          {/* Golden morning valley mist */}
          <motion.ellipse
            cx="360"
            cy="178"
            rx="340"
            ry="22"
            fill="rgba(255, 232, 185, 0.34)"
            animate={animate ? { x: [-20, 32, -20], opacity: [0.4, 0.85, 0.4] } : undefined}
            transition={{ duration: 13, repeat: Infinity, ease: 'easeInOut' }}
          />

          {/* Mid rolling ridges */}
          <g style={midStyle}>
            <path
              d="M0 260 V196 Q240 164 490 198 Q740 160 1000 196 Q1120 178 1200 192 V260 Z"
              fill={p.mid}
            />
          </g>

          {/* Foreground hill silhouette */}
          <g style={nearStyle}>
            <path
              d="M0 260 V222 Q290 194 610 222 Q920 198 1200 218 V260 Z"
              fill={p.near}
            />
            <g fill={p.near}>
              <polygon points="88,220 98,192 108,220" />
              <polygon points="104,222 112,200 120,222" />
              <polygon points="1074,218 1086,184 1098,218" />
            </g>
          </g>
        </g>
      )}

      {/* ──────────────── 3. SUNSET ──────────────── */}
      {scene === 'sunset' && (
        <g>
          <rect x="0" y="0" width="1200" height="260" fill={`url(#sunset-dome-${uid})`} />

          {/* Backlit elongated dusk clouds */}
          <g style={farStyle}>
            <motion.ellipse
              cx="300"
              cy="76"
              rx="170"
              ry="10"
              fill="rgba(255, 178, 138, 0.34)"
              animate={animate ? { x: [0, 32, 0] } : undefined}
              transition={{ duration: 24, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.ellipse
              cx="880"
              cy="106"
              rx="190"
              ry="12"
              fill="rgba(255, 152, 118, 0.38)"
              animate={animate ? { x: [0, -28, 0] } : undefined}
              transition={{ duration: 21, repeat: Infinity, ease: 'easeInOut' }}
            />
            {!mini && (
              <motion.ellipse
                cx="620"
                cy="62"
                rx="115"
                ry="8"
                fill="rgba(255, 208, 156, 0.32)"
                animate={animate ? { x: [-16, 20, -16] } : undefined}
                transition={{ duration: 28, repeat: Infinity, ease: 'easeInOut' }}
              />
            )}
          </g>

          {/* Soft golden dusk sunbeams */}
          <motion.g
            style={{ originX: '890px', originY: '200px' }}
            animate={animate ? { rotate: [3, -3, 3], opacity: [0.4, 0.78, 0.4] } : undefined}
            transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          >
            <polygon points="890,200 720,0 840,0" fill={`url(#beam-fade-${uid})`} />
            <polygon points="890,200 940,0 1070,0" fill={`url(#beam-fade-${uid})`} />
          </motion.g>

          {/* Distant twilight ridge */}
          <g style={farStyle}>
            <path
              d="M0 260 V168 L185 138 L370 166 L585 128 L790 166 L1010 132 L1200 164 V260 Z"
              fill={p.far}
            />
            {!mini && (
              <GlidingBirds color={p.near} animate={animate} xBase={680} yBase={104} count={3} />
            )}
          </g>

          {/* Calm sunset haze over water */}
          <rect x="0" y="182" width="1200" height="78" fill={p.water} />
          <motion.ellipse
            cx={890}
            cy="202"
            rx="92"
            ry="22"
            fill="rgba(255, 192, 120, 0.56)"
            animate={animate ? { rx: [82, 108, 82], opacity: [0.55, 0.9, 0.55] } : undefined}
            transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
          />
          <g fill="rgba(255, 224, 168, 0.65)">
            <motion.rect
              x="820"
              y="194"
              width="140"
              height="2.6"
              rx="1.3"
              animate={animate ? { scaleX: [0.85, 1.15, 0.85] } : undefined}
              transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.rect
              x="852"
              y="207"
              width="76"
              height="2"
              rx="1"
              animate={animate ? { scaleX: [1.1, 0.8, 1.1] } : undefined}
              transition={{ duration: 4.3, repeat: Infinity, ease: 'easeInOut', delay: 0.7 }}
            />
          </g>

          {/* Sweeping foreground coastal headland */}
          <g style={nearStyle}>
            <path
              d="M0 260 V210 Q180 182 390 226 Q540 248 640 260 Z"
              fill={p.near}
            />
            <path
              d="M1200 260 V214 Q1090 228 1000 260 Z"
              fill={p.near}
            />
            {/* Silhouette palm on left headland */}
            <motion.g
              transform="translate(178 206)"
              animate={animate ? { rotate: [-1.4, 2, -1.4] } : undefined}
              transition={{ duration: 6.4, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: '0px', originY: '0px' }}
            >
              <path d="M0 0 Q10 -30 22 -54" fill="none" stroke={p.near} strokeWidth="3.8" strokeLinecap="round" />
              <g fill={p.near}>
                <path d="M22 -54 Q4 -66 -6 -52 Q8 -50 22 -54 Z" />
                <path d="M22 -54 Q28 -74 44 -68 Q32 -58 22 -54 Z" />
                <path d="M22 -54 Q46 -56 50 -40 Q34 -46 22 -54 Z" />
                <path d="M22 -54 Q18 -72 4 -72 Q12 -60 22 -54 Z" />
              </g>
            </motion.g>
          </g>
        </g>
      )}

      {/* ──────────────── 4. SUN & MOON (OPEN SKY) ──────────────── */}
      {scene === 'sky' && (
        <g>
          <g style={farStyle}>
            <motion.path
              d="M-40 165 Q65 124 165 148 Q245 110 345 146 Q430 128 510 158 Q610 130 710 156 Q810 116 920 148 Q1030 122 1140 152 L1240 160 V260 H-40 Z"
              fill={p.cloud}
              animate={animate ? { x: [0, 36, 0] } : undefined}
              transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
            />
          </g>
          <g style={midStyle}>
            <motion.path
              d="M-40 198 Q95 168 215 188 Q340 156 470 186 Q600 162 730 192 Q865 160 995 188 Q1115 170 1240 194 V260 H-40 Z"
              fill={p.far}
              animate={animate ? { x: [0, -32, 0] } : undefined}
              transition={{ duration: 19, repeat: Infinity, ease: 'easeInOut' }}
            />
          </g>
          <g style={nearStyle}>
            <path
              d="M0 260 V222 Q290 200 600 220 Q910 238 1200 216 V260 Z"
              fill={p.mid}
            />
          </g>
          {p.birdsOn && !mini && (
            <GlidingBirds color={p.near} animate={animate} xBase={540} yBase={96} />
          )}
        </g>
      )}

      {/* ──────────────── 5. VILLAGE ──────────────── */}
      {scene === 'village' && (
        <g>
          <g style={farStyle}>
            <path
              d="M0 260 V184 Q240 140 520 176 Q840 132 1200 174 V260 Z"
              fill={p.far}
            />
            {p.birdsOn && !mini && (
              <GlidingBirds color={p.near} animate={animate} xBase={460} yBase={102} count={2} />
            )}
          </g>
          <g style={midStyle}>
            <path
              d="M0 260 V206 Q280 178 580 198 Q900 172 1200 198 V260 Z"
              fill={p.mid}
            />
            {/* Spinning distant windmill */}
            <g transform="translate(885 154)">
              <polygon points="-10,36 -5,0 5,0 10,36" fill={p.mid} />
              <motion.g
                animate={animate ? { rotate: 360 } : undefined}
                transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
                style={{ originX: '0px', originY: '4px' }}
              >
                <line x1="0" y1="4" x2="0" y2="-18" stroke={p.mid} strokeWidth="2.4" strokeLinecap="round" />
                <line x1="0" y1="4" x2="0" y2="26" stroke={p.mid} strokeWidth="2.4" strokeLinecap="round" />
                <line x1="-22" y1="4" x2="22" y2="4" stroke={p.mid} strokeWidth="2.4" strokeLinecap="round" />
              </motion.g>
            </g>
          </g>

          <g style={nearStyle}>
            <path
              d="M0 260 V218 Q360 196 720 214 Q980 226 1200 206 V260 Z"
              fill={p.near}
            />
            <g fill={p.near}>
              <rect x="260" y="184" width="44" height="30" rx="1" />
              <polygon points="254,185 282,165 310,185" />
              <rect x="292" y="167" width="6" height="12" />
              <rect x="336" y="188" width="38" height="26" rx="1" />
              <polygon points="332,189 355,172 378,189" />
              <rect x="748" y="176" width="22" height="42" />
              <polygon points="745,177 759,150 773,177" />
              <rect x="786" y="186" width="48" height="32" rx="1" />
              <polygon points="780,187 810,166 840,187" />
              <rect x="822" y="169" width="6" height="13" />
              <circle cx="232" cy="196" r="14" />
              <circle cx="394" cy="198" r="12" />
              <circle cx="856" cy="198" r="15" />
            </g>

            {!mini && (
              <g fill={p.mist}>
                <motion.circle
                  cx="295"
                  cy="161"
                  r="5"
                  animate={animate ? { y: [-2, -28], x: [0, 14], opacity: [0, 0.72, 0], scale: [0.7, 1.55] } : undefined}
                  transition={{ duration: 4.5, repeat: Infinity, ease: 'easeOut' }}
                />
                <motion.circle
                  cx="825"
                  cy="163"
                  r="5.5"
                  animate={animate ? { y: [-2, -30], x: [0, 15], opacity: [0, 0.65, 0], scale: [0.7, 1.6] } : undefined}
                  transition={{ duration: 5.2, repeat: Infinity, ease: 'easeOut', delay: 1.8 }}
                />
              </g>
            )}

            {p.windowsOn && (
              <g fill={p.litWindow}>
                <rect x="270" y="193" width="8" height="8" rx="1" />
                <rect x="286" y="193" width="7" height="8" rx="1" />
                <rect x="346" y="196" width="7" height="7" rx="1" />
                <rect x="756" y="185" width="6" height="10" rx="3" />
                <rect x="798" y="195" width="8" height="8" rx="1" />
                <rect x="814" y="195" width="8" height="8" rx="1" />
              </g>
            )}
            {p.firefliesOn && !mini && <Fireflies animate={animate} />}
          </g>
        </g>
      )}

      {/* ──────────────── 6. CITY ──────────────── */}
      {scene === 'city' && (
        <g>
          <g style={farStyle}>
            <ellipse cx="600" cy="220" rx="560" ry="70" fill={`url(#horizon-glow-${uid})`} opacity="0.55" />
            <path
              d="M0 260 V184 H74 V142 H130 V172 H198 V116 H252 V168 H326 V128 H386 V176 H470 V102 H524 V162 H618 V124 H676 V170 H765 V108 H825 V164 H910 V132 H968 V174 H1050 V118 H1112 V170 H1200 V260 Z"
              fill={p.far}
            />
            {/* Blinking distant tower beacons */}
            {!mini && (
              <g>
                <motion.circle
                  cx="497"
                  cy="99"
                  r="2.4"
                  fill="#fb7185"
                  animate={animate ? { opacity: [0.2, 1, 0.2] } : undefined}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                />
                <motion.circle
                  cx="795"
                  cy="105"
                  r="2.2"
                  fill="#fb7185"
                  animate={animate ? { opacity: [1, 0.2, 1] } : undefined}
                  transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut', delay: 0.9 }}
                />
              </g>
            )}
          </g>
          <g style={midStyle}>
            <path
              d="M0 260 V200 H55 V166 H112 V192 H174 V148 H236 V190 H304 V156 H364 V196 H442 V136 H498 V188 H586 V148 H648 V192 H732 V130 H788 V184 H875 V152 H934 V192 H1022 V146 H1082 V190 H1148 V164 H1200 V260 Z"
              fill={p.mid}
            />
          </g>
          <g style={nearStyle}>
            <path
              d="M0 260 V214 H88 V186 H148 V212 H222 V176 H284 V214 H378 V188 H434 V218 H532 V172 H594 V214 H690 V184 H752 V212 H845 V178 H908 V214 H996 V186 H1056 V214 H1136 V190 H1200 V260 Z"
              fill={p.near}
            />
            {p.windowsOn && (
              <g fill={p.litWindow}>
                <motion.g
                  animate={animate ? { opacity: [0.65, 1, 0.65] } : undefined}
                  transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <rect x="234" y="188" width="6" height="6" rx="0.8" />
                  <rect x="248" y="188" width="6" height="6" rx="0.8" />
                  <rect x="234" y="200" width="6" height="6" rx="0.8" />
                  <rect x="546" y="184" width="6" height="6" rx="0.8" />
                  <rect x="560" y="184" width="6" height="6" rx="0.8" />
                  <rect x="560" y="196" width="6" height="6" rx="0.8" />
                  <rect x="858" y="190" width="6" height="6" rx="0.8" />
                  <rect x="872" y="190" width="6" height="6" rx="0.8" />
                </motion.g>
                <motion.g
                  animate={animate ? { opacity: [0.9, 0.45, 0.9] } : undefined}
                  transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut', delay: 1.2 }}
                >
                  <rect x="102" y="196" width="6" height="6" rx="0.8" />
                  <rect x="116" y="196" width="6" height="6" rx="0.8" />
                  <rect x="456" y="150" width="5" height="5" rx="0.8" />
                  <rect x="470" y="150" width="5" height="5" rx="0.8" />
                  <rect x="748" y="146" width="5" height="5" rx="0.8" />
                  <rect x="762" y="146" width="5" height="5" rx="0.8" />
                  <rect x="1010" y="196" width="6" height="6" rx="0.8" />
                  <rect x="1024" y="196" width="6" height="6" rx="0.8" />
                </motion.g>
              </g>
            )}
            {/* Gliding horizon traffic streaks */}
            {!mini && (
              <g>
                <motion.rect
                  y="222"
                  width="32"
                  height="2"
                  rx="1"
                  fill={p.reflection}
                  animate={animate ? { x: [80, 1120], opacity: [0, 0.8, 0] } : undefined}
                  transition={{ duration: 8.5, repeat: Infinity, ease: 'linear' }}
                />
                <motion.rect
                  y="228"
                  width="22"
                  height="1.6"
                  rx="0.8"
                  fill="#fca5a5"
                  animate={animate ? { x: [1100, 60], opacity: [0, 0.65, 0] } : undefined}
                  transition={{ duration: 10.5, repeat: Infinity, ease: 'linear', delay: 2.5 }}
                />
              </g>
            )}
          </g>
        </g>
      )}

      {/* ──────────────── 7. LAKE ──────────────── */}
      {scene === 'lake' && (
        <g>
          <g style={farStyle}>
            <path
              d="M0 176 L175 122 L370 162 L580 132 L785 164 L995 118 L1200 168 V178 H0 Z"
              fill={p.far}
            />
            {p.birdsOn && !mini && (
              <GlidingBirds color={p.near} animate={animate} xBase={520} yBase={96} count={2} />
            )}
          </g>
          <g style={midStyle}>
            <path
              d="M0 178 Q220 156 440 174 Q740 152 1200 176 V178 H0 Z"
              fill={p.mid}
            />
            <g fill={p.mid}>
              <polygon points="145,176 154,150 163,176" />
              <polygon points="164,176 172,154 180,176" />
              <polygon points="1015,176 1024,148 1033,176" />
              <polygon points="1034,176 1042,154 1050,176" />
            </g>
          </g>

          <rect x="0" y="176" width="1200" height="84" fill={p.water} />

          <motion.ellipse
            cx={reflectX}
            cy="208"
            rx="48"
            ry="34"
            fill={`url(#lake-sheen-${uid})`}
            animate={animate ? { rx: [42, 56, 42], opacity: [0.55, 0.88, 0.55] } : undefined}
            transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
          />
          <g fill={p.reflection}>
            <motion.rect
              x={reflectX - 38}
              y="186"
              width="76"
              height="2.4"
              rx="1.2"
              animate={animate ? { scaleX: [0.85, 1.15, 0.85], opacity: [0.4, 0.85, 0.4] } : undefined}
              transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.rect
              x={reflectX - 24}
              y="198"
              width="48"
              height="2"
              rx="1"
              animate={animate ? { scaleX: [1.1, 0.82, 1.1], opacity: [0.35, 0.75, 0.35] } : undefined}
              transition={{ duration: 4.1, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
            />
            <motion.rect
              x={reflectX - 16}
              y="211"
              width="32"
              height="1.8"
              rx="0.9"
              animate={animate ? { scaleX: [0.8, 1.18, 0.8], opacity: [0.25, 0.65, 0.25] } : undefined}
              transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut', delay: 1.1 }}
            />
          </g>

          <g style={nearStyle}>
            <motion.g
              transform="translate(760 189)"
              animate={animate ? { y: [-1.4, 1.8, -1.4], rotate: [-1.2, 1.4, -1.2] } : undefined}
              transition={{ duration: 4.4, repeat: Infinity, ease: 'easeInOut' }}
            >
              <path d="M-20 0 H20 L14 8 H-14 Z" fill={p.near} />
              <line x1="-2" y1="0" x2="-2" y2="-16" stroke={p.near} strokeWidth="1.6" />
              <polygon points="-1,-15 11,-3 -1,-3" fill={p.cloud} />
            </motion.g>
            <path d="M0 260 V222 Q160 228 290 260 Z" fill={p.shore} />
            <path d="M1200 260 V224 Q1030 232 900 260 Z" fill={p.shore} />
            {p.firefliesOn && !mini && <Fireflies animate={animate} />}
          </g>
        </g>
      )}

      {/* ──────────────── 8. RIVERS ──────────────── */}
      {scene === 'rivers' && (
        <g>
          <g style={farStyle}>
            <path
              d="M0 260 V168 Q260 128 560 166 Q880 124 1200 162 V260 Z"
              fill={p.far}
            />
            {p.birdsOn && !mini && (
              <GlidingBirds color={p.near} animate={animate} xBase={580} yBase={98} count={2} />
            )}
          </g>
          <g style={midStyle}>
            <path
              d="M0 260 V188 Q280 160 560 188 Q860 154 1200 186 V260 Z"
              fill={p.mid}
            />
          </g>
          {!mini && (
            <motion.ellipse
              cx="600"
              cy="192"
              rx="180"
              ry="14"
              fill={p.mist}
              animate={animate ? { x: [-18, 22, -18], opacity: [0.35, 0.72, 0.35] } : undefined}
              transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
          <g style={nearStyle}>
            <path
              d="M0 260 V192 Q290 176 540 198 C620 206 470 232 420 260 H0 Z"
              fill={p.near}
            />
            <path
              d="M1200 260 V188 Q920 176 660 198 C590 206 760 232 820 260 H1200 Z"
              fill={p.near}
            />
            <path
              d="M540 198 Q600 196 660 198 C590 206 760 232 820 260 H420 C470 232 620 206 540 198 Z"
              fill={`url(#river-flow-${uid})`}
            />
            <motion.path
              d="M598 199 C575 212 630 232 612 256"
              fill="none"
              stroke={p.reflection}
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="18 22"
              animate={animate ? { strokeDashoffset: [40, 0] } : undefined}
              transition={{ duration: 2.8, repeat: Infinity, ease: 'linear' }}
            />
            <motion.path
              d="M622 200 C600 214 662 234 646 258"
              fill="none"
              stroke={p.reflection}
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="14 26"
              animate={animate ? { strokeDashoffset: [40, 0] } : undefined}
              transition={{ duration: 3.4, repeat: Infinity, ease: 'linear' }}
            />
            {!mini && (
              <motion.g
                stroke={p.near}
                strokeWidth="2"
                strokeLinecap="round"
                animate={animate ? { skewX: [-2, 3, -2] } : undefined}
                transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
              >
                <line x1="395" y1="260" x2="391" y2="232" />
                <line x1="406" y1="260" x2="404" y2="226" />
                <line x1="416" y1="260" x2="419" y2="236" />
              </motion.g>
            )}
            {p.firefliesOn && !mini && <Fireflies animate={animate} />}
          </g>
        </g>
      )}

      {/* ──────────────── 9. BEACHES ──────────────── */}
      {scene === 'beaches' && (
        <g>
          <g style={farStyle}>
            <path d="M0 178 Q120 154 250 178 H0 Z" fill={p.far} />
            {p.birdsOn && !mini && (
              <GlidingBirds color={p.near} animate={animate} xBase={640} yBase={92} />
            )}
          </g>
          <rect x="0" y="176" width="1200" height="84" fill={p.water} />

          <motion.ellipse
            cx={reflectX}
            cy="194"
            rx="54"
            ry="18"
            fill={`url(#lake-sheen-${uid})`}
            animate={animate ? { rx: [46, 62, 46], opacity: [0.5, 0.88, 0.5] } : undefined}
            transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          />

          <motion.path
            d="M-60 212 Q90 202 240 212 T540 212 T840 212 T1140 212 T1320 212 V260 H-60 Z"
            fill={p.mid}
            animate={animate ? { x: [0, 42, 0], y: [0, 3, 0] } : undefined}
            transition={{ duration: 5.8, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.path
            d="M-60 225 Q90 217 240 225 T540 225 T840 225 T1140 225 T1320 225"
            fill="none"
            stroke="rgba(255,255,255,0.5)"
            strokeWidth="2.5"
            strokeLinecap="round"
            animate={animate ? { x: [0, -36, 0], y: [0, -2.5, 0] } : undefined}
            transition={{ duration: 4.9, repeat: Infinity, ease: 'easeInOut' }}
          />

          <g style={nearStyle}>
            <path
              d="M0 260 V232 Q360 218 760 232 Q1020 240 1200 222 V260 Z"
              fill={p.shore}
            />
            <motion.g
              transform="translate(1055 228)"
              animate={animate ? { rotate: [-1.8, 2.2, -1.8] } : undefined}
              transition={{ duration: 6.2, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: '0px', originY: '0px' }}
            >
              <path d="M0 0 Q-10 -34 -22 -64" fill="none" stroke={p.near} strokeWidth="4.2" strokeLinecap="round" />
              <g fill={p.near}>
                <path d="M-22 -64 Q-44 -70 -54 -56 Q-38 -56 -22 -64 Z" />
                <path d="M-22 -64 Q-32 -84 -14 -88 Q-18 -74 -22 -64 Z" />
                <path d="M-22 -64 Q2 -80 14 -64 Q-2 -60 -22 -64 Z" />
                <path d="M-22 -64 Q4 -58 10 -44 Q-6 -50 -22 -64 Z" />
              </g>
            </motion.g>
          </g>
        </g>
      )}

      {/* ──────────────── 10. HOMES ──────────────── */}
      {scene === 'homes' && (
        <g>
          <g style={farStyle}>
            <path
              d="M0 260 V192 Q150 164 310 186 Q490 156 670 188 Q860 158 1040 184 Q1130 172 1200 188 V260 Z"
              fill={p.far}
            />
          </g>
          <g style={midStyle}>
            <path
              d="M0 260 V214 Q420 198 840 212 Q1030 218 1200 206 V260 Z"
              fill={p.mid}
            />
          </g>
          <g style={nearStyle}>
            <g fill={p.near}>
              <rect x="190" y="178" width="54" height="44" rx="1.5" />
              <polygon points="182,180 217,154 252,180" />
              <rect x="230" y="156" width="7" height="14" />
              <rect x="278" y="166" width="60" height="56" rx="1.5" />
              <polygon points="272,167 308,144 344,167" />
              <circle cx="378" cy="186" r="18" />
              <circle cx="394" cy="192" r="14" />
              <rect x="815" y="176" width="62" height="46" rx="1.5" />
              <polygon points="808,177 846,150 884,177" />
              <rect x="862" y="153" width="7" height="14" />
              <rect x="908" y="182" width="52" height="40" rx="1.5" />
              <polygon points="904,183 964,168 964,183" />
              <circle cx="992" cy="190" r="16" />
            </g>

            <path d="M0 260 V220 Q600 212 1200 220 V260 Z" fill={p.near} />

            {!mini && (
              <g fill={p.mist}>
                <motion.circle
                  cx="233"
                  cy="150"
                  r="5.5"
                  animate={animate ? { y: [-2, -28], x: [0, 12], opacity: [0, 0.72, 0], scale: [0.7, 1.5] } : undefined}
                  transition={{ duration: 4.8, repeat: Infinity, ease: 'easeOut' }}
                />
                <motion.circle
                  cx="865"
                  cy="147"
                  r="5"
                  animate={animate ? { y: [-2, -26], x: [0, 14], opacity: [0, 0.65, 0], scale: [0.7, 1.5] } : undefined}
                  transition={{ duration: 5.4, repeat: Infinity, ease: 'easeOut', delay: 1.5 }}
                />
              </g>
            )}

            {p.windowsOn && (
              <g fill={p.litWindow}>
                <rect x="202" y="189" width="10" height="11" rx="1.2" />
                <rect x="222" y="189" width="10" height="11" rx="1.2" />
                <rect x="290" y="176" width="9" height="9" rx="1.2" />
                <rect x="316" y="176" width="9" height="9" rx="1.2" />
                <rect x="290" y="194" width="9" height="11" rx="1.2" />
                <rect x="316" y="194" width="9" height="11" rx="1.2" />
                <rect x="829" y="188" width="11" height="10" rx="1.2" />
                <rect x="852" y="188" width="11" height="10" rx="1.2" />
                <rect x="920" y="192" width="10" height="9" rx="1.2" />
                <rect x="938" y="192" width="10" height="9" rx="1.2" />
              </g>
            )}
            {p.firefliesOn && !mini && <Fireflies animate={animate} />}
          </g>
        </g>
      )}
    </svg>
  );
};
