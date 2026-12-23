import type { SoftHourState, ThemeId, VisionGoal } from '../types/softhour';

export interface ResolvedGoal {
  pct: number;
  currentVal: number;
  targetVal: number;
  autoLabel: string;
  isAuto: boolean;
  isAchieved: boolean;
}

export interface OverallVisionProgress {
  pct: number;
  achievedCount: number;
  totalCount: number;
  hasGoals: boolean;
}

export type VisionGlowTier = 'idle' | 'starting' | 'building' | 'achieved';

export interface VisionGlowStyle {
  tier: VisionGlowTier;
  pct: number;
  hasGlow: boolean;
  /** Primary color for progress rings, completion strips, and active marks */
  accentColor: string;
  /** Card / node border color */
  borderColor: string;
  /** Ambient layered box-shadow for cards and vision nodes */
  cardShadow: string;
  /** Subtle ambient shadow specifically for the center orb */
  orbShadow: string;
  /** Subtle surface wash tint blended into card backgrounds */
  surfaceWash: string;
  /** Main neural thread stroke color */
  threadColor: string;
  /** Soft outer neural thread glow color */
  threadGlowColor: string;
  /** Main neural thread opacity */
  threadOpacity: number;
  /** Outer blurred neural thread glow opacity */
  threadGlowOpacity: number;
  /** Main neural thread stroke width boost */
  threadWidth: number;
}

const GOLD_PRIMARY = '#f5b942';
const GOLD_BRIGHT = '#fbbf24';
const GOLD_DEEP = '#d99018';

export function isDarkTheme(theme?: ThemeId): boolean {
  return theme === 'dark' || theme === 'midnight';
}

export function resolveGoalProgress(goal: VisionGoal, state: SoftHourState): ResolvedGoal {
  if (goal.mode === 'numeric') {
    const targetVal = Math.max(1, Number(goal.target) || 1);
    let currentVal = Number(goal.current) || 0;
    let autoLabel = '';
    let isAuto = false;

    if (goal.autoSource === 'meditation') {
      currentVal = state.meditation?.sessions || 0;
      autoLabel = 'Counting Meditation automatically';
      isAuto = true;
    } else if (goal.autoSource === 'books_finished') {
      currentVal = state.books.filter((b) => b.pages > 0 && b.read >= b.pages).length;
      autoLabel = 'Counting finished Books automatically';
      isAuto = true;
    } else if (goal.autoSource === 'journal_entries') {
      currentVal = state.journal.length;
      autoLabel = 'Counting Journal entries automatically';
      isAuto = true;
    }

    const isAchieved = Boolean(goal.achieved || currentVal >= targetVal);
    const pct = isAchieved ? 100 : Math.min(100, Math.round((currentVal / targetVal) * 100));
    return { pct, currentVal, targetVal, autoLabel, isAuto, isAchieved };
  }

  if (goal.mode === 'streak') {
    const targetVal = Math.max(1, Number(goal.targetStreak) || 30);
    let currentVal = Number(goal.streak) || 0;
    let autoLabel = '';
    let isAuto = false;

    if (goal.autoSource === 'habit_streak' && goal.linkedHabitId) {
      const h = state.habits.find((x) => x.id === goal.linkedHabitId);
      if (h) {
        currentVal = h.streak || 0;
        autoLabel = `Counting ${h.name} automatically`;
        isAuto = true;
      }
    }

    const isAchieved = Boolean(goal.achieved || currentVal >= targetVal);
    const pct = isAchieved ? 100 : Math.min(100, Math.round((currentVal / targetVal) * 100));
    return { pct, currentVal, targetVal, autoLabel, isAuto, isAchieved };
  }

  const items = goal.items || [];
  const doneCount = items.filter((i) => i.done).length;
  const totalCount = items.length;
  const isAchieved = Boolean(goal.achieved || (totalCount > 0 && doneCount >= totalCount));
  const pct = isAchieved
    ? 100
    : totalCount > 0
    ? Math.round((doneCount / totalCount) * 100)
    : 0;
  return { pct, currentVal: doneCount, targetVal: totalCount, autoLabel: '', isAuto: false, isAchieved };
}

export function getOverallVisionProgress(
  goals: VisionGoal[] | undefined,
  state: SoftHourState
): OverallVisionProgress {
  const list = goals || [];
  if (list.length === 0) {
    return { pct: 0, achievedCount: 0, totalCount: 0, hasGoals: false };
  }

  let pctSum = 0;
  let achievedCount = 0;
  for (const g of list) {
    const r = resolveGoalProgress(g, state);
    pctSum += r.pct;
    if (r.isAchieved) achievedCount += 1;
  }

  return {
    pct: Math.round(pctSum / list.length),
    achievedCount,
    totalCount: list.length,
    hasGoals: true,
  };
}

/**
 * Computes calm, progressive glow styling from cool muted (0%) through theme
 * accent (1–49%) and warm amber-accent (50–99%) to sunlit golden radiance (100%).
 */
export function getVisionGlow(
  rawPct: number,
  isAchieved = false,
  opts?: { isDark?: boolean; subtle?: boolean; depth?: number }
): VisionGlowStyle {
  const pct = isAchieved ? 100 : Math.max(0, Math.min(100, Math.round(rawPct || 0)));
  const dark = Boolean(opts?.isDark);
  const subtle = Boolean(opts?.subtle);
  const depth = opts?.depth ?? 1;
  const intensityScale = subtle ? 0.52 : 1;

  if (pct <= 0) {
    return {
      tier: 'idle',
      pct: 0,
      hasGlow: false,
      accentColor: 'color-mix(in srgb, var(--muted) 55%, var(--border))',
      borderColor: 'var(--border)',
      cardShadow: 'var(--shadow-card)',
      orbShadow: 'var(--shadow-card)',
      surfaceWash: 'transparent',
      threadColor: 'color-mix(in srgb, var(--muted) 42%, var(--border))',
      threadGlowColor: 'transparent',
      threadOpacity: depth === 1 ? 0.36 : 0.28,
      threadGlowOpacity: 0,
      threadWidth: depth === 1 ? 1.5 : 1.25,
    };
  }

  if (pct >= 100) {
    const outerAlpha = (dark ? 0.36 : 0.28) * intensityScale;
    const innerAlpha = (dark ? 0.28 : 0.2) * intensityScale;
    const orbOuter = dark ? 0.48 : 0.38;
    const orbInner = dark ? 0.34 : 0.26;
    const goldEdge = subtle
      ? `color-mix(in srgb, ${GOLD_PRIMARY} 62%, var(--border))`
      : dark
      ? GOLD_BRIGHT
      : GOLD_PRIMARY;

    return {
      tier: 'achieved',
      pct: 100,
      hasGlow: true,
      accentColor: dark ? GOLD_BRIGHT : GOLD_DEEP,
      borderColor: goldEdge,
      cardShadow: `0 0 0 1px rgba(245, 185, 66, ${(0.28 * intensityScale).toFixed(3)}), 0 10px 28px -8px rgba(245, 185, 66, ${outerAlpha.toFixed(3)}), 0 0 18px rgba(251, 191, 36, ${innerAlpha.toFixed(3)})`,
      orbShadow: `0 0 0 4px rgba(245, 185, 66, ${(dark ? 0.22 : 0.2).toFixed(3)}), 0 0 36px rgba(245, 185, 66, ${orbOuter.toFixed(3)}), 0 0 16px rgba(251, 191, 36, ${orbInner.toFixed(3)})`,
      surfaceWash: `color-mix(in srgb, ${GOLD_PRIMARY} ${(subtle ? 6 : dark ? 14 : 11)}%, var(--card))`,
      threadColor: dark ? GOLD_BRIGHT : GOLD_PRIMARY,
      threadGlowColor: GOLD_BRIGHT,
      threadOpacity: subtle ? 0.72 : 0.94,
      threadGlowOpacity: (dark ? 0.62 : 0.48) * intensityScale,
      threadWidth: depth === 1 ? (subtle ? 2.1 : 2.6) : subtle ? 1.7 : 2.1,
    };
  }

  if (pct >= 50) {
    // 50%..99%: smoothly warm from theme accent toward golden amber
    const t = (pct - 50) / 50; // 0..0.98
    const goldMix = Math.round(28 + t * 54); // 28%..81% gold
    const accentColor = `color-mix(in srgb, ${GOLD_PRIMARY} ${goldMix}%, var(--accent))`;
    const borderMix = subtle ? Math.round(42 + t * 24) : Math.round(58 + t * 30);
    const borderColor = `color-mix(in srgb, ${GOLD_PRIMARY} ${Math.round(borderMix * (0.45 + t * 0.5))}% , var(--accent))`;
    const warmHaloAlpha = ((dark ? 0.16 : 0.11) + t * 0.14) * intensityScale;
    const accentHaloPct = Math.round(((dark ? 22 : 14) * (1 - t * 0.45)) * intensityScale);
    const orbGoldAlpha = ((dark ? 0.24 : 0.18) + t * 0.16).toFixed(3);
    const orbRingAlpha = (0.16 + t * 0.12).toFixed(3);

    return {
      tier: 'building',
      pct,
      hasGlow: true,
      accentColor,
      borderColor,
      cardShadow: `0 8px 24px -8px color-mix(in srgb, var(--accent) ${accentHaloPct}%, transparent), 0 0 18px rgba(245, 185, 66, ${warmHaloAlpha.toFixed(3)}), var(--shadow-card)`,
      orbShadow: `0 0 0 3px rgba(245, 185, 66, ${orbRingAlpha}), 0 0 28px rgba(245, 185, 66, ${orbGoldAlpha}), 0 0 18px color-mix(in srgb, var(--accent) ${dark ? 26 : 18}%, transparent)`,
      surfaceWash: `color-mix(in srgb, ${GOLD_PRIMARY} ${Math.round((subtle ? 2 : dark ? 6 : 4) + t * (subtle ? 3 : 6))}%, var(--card))`,
      threadColor: accentColor,
      threadGlowColor: `color-mix(in srgb, ${GOLD_BRIGHT} ${Math.round(35 + t * 48)}%, var(--accent-2))`,
      threadOpacity: (depth === 1 ? 0.68 : 0.56) + t * 0.18,
      threadGlowOpacity: ((dark ? 0.34 : 0.24) + t * 0.18) * intensityScale,
      threadWidth: depth === 1 ? 2 + t * 0.45 : 1.55 + t * 0.35,
    };
  }

  // 1%..49%: soft cool-muted rising gently into theme accent
  const t = pct / 50; // 0.02..0.98
  const accentMix = Math.round(36 + t * 48); // 36%..83% accent
  const accentColor = `color-mix(in srgb, var(--accent) ${accentMix}%, var(--muted))`;
  const borderMix = subtle ? Math.round(22 + t * 24) : Math.round(30 + t * 32);
  const borderColor = `color-mix(in srgb, var(--accent) ${borderMix}%, var(--border))`;
  const haloPct = Math.round(((dark ? 16 : 10) + t * 10) * intensityScale);

  return {
    tier: 'starting',
    pct,
    hasGlow: true,
    accentColor,
    borderColor,
    cardShadow: `0 6px 18px -8px color-mix(in srgb, var(--accent) ${haloPct}%, transparent), var(--shadow-card)`,
    orbShadow: `0 0 0 2px color-mix(in srgb, var(--accent) ${Math.round(14 + t * 12)}%, transparent), 0 0 18px color-mix(in srgb, var(--accent) ${Math.round((dark ? 22 : 16) + t * 10)}%, transparent)`,
    surfaceWash: `color-mix(in srgb, var(--accent) ${(subtle ? 2 : dark ? 6 : 4)}%, var(--card))`,
    threadColor: `color-mix(in srgb, var(--accent) ${Math.round(45 + t * 40)}%, var(--border))`,
    threadGlowColor: 'var(--accent)',
    threadOpacity: (depth === 1 ? 0.46 : 0.38) + t * 0.16,
    threadGlowOpacity: ((dark ? 0.18 : 0.11) + t * 0.1) * intensityScale,
    threadWidth: depth === 1 ? 1.7 + t * 0.25 : 1.35 + t * 0.2,
  };
}
