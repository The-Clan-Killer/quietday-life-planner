import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Layers,
  X,
} from 'lucide-react';
import { HERO_SCENES, HERO_SKY_MODES } from '../types/softhour';
import {
  fmtLong,
  greetingForPhase,
  heroSubtitleForPhase,
  isSafeImageUrl,
  levelFromXP,
  resolveHeroSky,
} from '../utils/helpers';
import { useSoftHour } from '../store/useSoftHour';
import { HeroSceneArt } from './HeroSceneArt';
import { calmSpring, softEase } from './MotionPrimitives';

interface StarSpec {
  left: string;
  top: string;
  size: number;
  delay: number;
  duration: number;
}

const STAR_OPACITY: Record<string, number> = {
  midnight: 1,
  night: 1,
  evening: 0.72,
  sunset: 0.35,
  sunrise: 0.22,
  morning: 0,
  afternoon: 0,
};

export const SkyHero: React.FC<{ onOpenProfile?: () => void }> = ({ onOpenProfile }) => {
  const { state, setHeroScene, setHeroSkyMode } = useSoftHour();
  const reduced = Boolean(useReducedMotion());
  const [now, setNow] = useState(() => new Date());
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [parallax, setParallax] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const heroRef = useRef<HTMLElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!pickerOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (heroRef.current && !heroRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickerOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [pickerOpen]);

  const profileName = (state.profile?.name || '').trim();
  const profileAvatar = (state.profile?.avatar || '').trim();
  const showAvatarImg = Boolean(profileAvatar) && isSafeImageUrl(profileAvatar) && !avatarFailed;

  useEffect(() => {
    setAvatarFailed(false);
  }, [profileAvatar]);

  const initials = useMemo(() => {
    if (!profileName) return '';
    const parts = profileName.split(/\s+/).filter(Boolean);
    return parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
  }, [profileName]);

  const skyMode = state.heroSkyMode || 'auto';
  const activeScene = HERO_SCENES.find((s) => s.id === state.heroScene) || HERO_SCENES[0];
  const { phase, pos } = resolveHeroSky(now, skyMode, activeScene.id);
  const activeMoodDef = HERO_SKY_MODES.find((m) => m.id === skyMode) || HERO_SKY_MODES[0];

  const lv = levelFromXP(state.xp);
  const xpPct = state.xp % 100;
  const greetingText = profileName
    ? `${greetingForPhase(phase)}, ${profileName}`
    : greetingForPhase(phase);

  const stars = useMemo<StarSpec[]>(() => {
    let seed = 13;
    const rand = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    return Array.from({ length: 58 }).map(() => ({
      left: `${(rand() * 100).toFixed(1)}%`,
      top: `${(rand() * 58).toFixed(1)}%`,
      size: 1 + rand() * 2.2,
      delay: rand() * 4,
      duration: 2.6 + rand() * 3.2,
    }));
  }, []);

  const showAurora =
    phase === 'night' || phase === 'midnight' || (phase === 'evening' && activeScene.id === 'sky');
  const showShootingStars = phase === 'night' || phase === 'midnight';

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (reduced) return;
    const rect = heroRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setParallax({
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    });
  };

  const handleMouseLeave = () => {
    setParallax({ x: 0, y: 0 });
  };

  const scrollStrip = (dir: -1 | 1) => {
    const el = stripRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 260, behavior: 'smooth' });
  };

  return (
    <motion.section
      ref={heroRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: softEase }}
      className="relative rounded-[22px] px-6 py-7 sm:px-8 sm:py-8 min-h-[232px] text-white flex flex-col justify-end select-none overflow-hidden"
      style={{
        boxShadow: 'var(--shadow-card)',
      }}
    >
      {/* Live sky gradient, aurora, starfield, shooting stars, drifting orb, cross-fading scene & scrim */}
      <div
        className={`sky-${phase} pointer-events-none absolute inset-0 overflow-hidden rounded-[22px]`}
        style={{ transition: 'background 1s cubic-bezier(0.22, 1, 0.36, 1)' }}
      >
        {/* Subtle night/evening aurora veil */}
        <motion.div
          className="hero-aurora pointer-events-none absolute inset-x-[-10%] top-[-15%] h-[70%] z-[1]"
          animate={{ opacity: showAurora ? 0.55 : 0 }}
          transition={{ duration: 1.2 }}
        />

        {/* Twinkling starfield + occasional shooting stars */}
        <motion.div
          className="pointer-events-none absolute inset-0 z-[1]"
          animate={{ opacity: STAR_OPACITY[phase] ?? 0 }}
          transition={{ duration: 1 }}
        >
          {stars.map((s, i) => (
            <span
              key={i}
              className="hero-star"
              style={{
                left: s.left,
                top: s.top,
                width: `${s.size}px`,
                height: `${s.size}px`,
                animationDelay: `${s.delay.toFixed(1)}s`,
                animationDuration: `${s.duration.toFixed(1)}s`,
              }}
            />
          ))}
          {showShootingStars && (
            <>
              <span
                className="hero-shooting-star"
                style={{ left: '18%', top: '16%', animationDelay: '1.5s', animationDuration: '10s' }}
              />
              <span
                className="hero-shooting-star"
                style={{ left: '62%', top: '12%', animationDelay: '6.2s', animationDuration: '12s' }}
              />
            </>
          )}
        </motion.div>

        {/* Drifting sun or moon orb */}
        <div
          className="pointer-events-none absolute z-[1] h-[58px] w-[58px]"
          style={{
            left: `${pos.x}%`,
            top: `${pos.y}%`,
            transform: `translate(-50%, -50%) translate3d(${(parallax.x * -5).toFixed(2)}px, ${(
              parallax.y * -3
            ).toFixed(2)}px, 0)`,
            transition:
              'left 1.1s cubic-bezier(0.22, 1, 0.36, 1), top 1.1s cubic-bezier(0.22, 1, 0.36, 1), transform 220ms ease-out',
          }}
        >
          <motion.div
            className={`h-full w-full rounded-full ${pos.isSun ? 'hero-orb-sun' : 'hero-orb-moon'}`}
            style={{ transition: 'background 0.9s ease, box-shadow 0.9s ease' }}
            animate={reduced ? undefined : { scale: [1, 1.045, 1] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>

        {/* Smoothly cross-fading animated silhouette environment */}
        <AnimatePresence mode="sync" initial={false}>
          <motion.div
            key={activeScene.id}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 1.015 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.99 }}
            transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-0 z-[2]"
          >
            <HeroSceneArt
              scene={activeScene.id}
              phase={phase}
              isSun={pos.isSun}
              sunX={pos.x}
              parallaxX={parallax.x}
              parallaxY={parallax.y}
            />
          </motion.div>
        </AnimatePresence>

        {/* Measured contrast scrim for crisp typography across all sky moods */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[66%] z-[3]"
          style={{
            background:
              'linear-gradient(0deg, rgba(6,10,20,0.62), rgba(6,10,20,0.22) 55%, transparent)',
          }}
        />
      </div>

      {/* Top-left subtle environment trigger */}
      <div className="absolute top-5 left-6 sm:top-6 sm:left-8 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPickerOpen((v) => !v)}
          aria-expanded={pickerOpen}
          aria-controls="hero-scene-picker"
          aria-label={`Change scene: ${activeScene.name}${
            skyMode !== 'auto' ? `, ${activeMoodDef.label} sky` : ''
          }`}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-white/95 cursor-pointer transition-colors hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/90"
          style={{
            background: pickerOpen ? 'rgba(15, 23, 42, 0.52)' : 'rgba(15, 23, 42, 0.28)',
            border: '1px solid rgba(255, 255, 255, 0.30)',
            backdropFilter: 'blur(10px)',
          }}
        >
          <Layers className="h-3.5 w-3.5 shrink-0 opacity-95" />
          <span className="whitespace-nowrap">{activeScene.name}</span>
          {skyMode !== 'auto' && (
            <>
              <span aria-hidden="true" className="opacity-55">
                ·
              </span>
              <span className="whitespace-nowrap opacity-90">{activeMoodDef.label}</span>
            </>
          )}
          <ChevronDown
            className={`h-3 w-3 opacity-85 transition-transform duration-200 ${
              pickerOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      {/* Top-right clickable profile avatar */}
      {(showAvatarImg || initials) && (
        <motion.button
          type="button"
          whileHover={{ scale: 1.06, y: -1 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => onOpenProfile?.()}
          aria-label={profileName ? `${profileName} — Open profile` : 'Open profile'}
          title={profileName ? `${profileName} · Profile` : 'Open profile'}
          className="absolute top-5 right-6 sm:top-6 sm:right-8 z-[5] h-12 w-12 sm:h-14 sm:w-14 shrink-0 rounded-full overflow-hidden grid place-items-center font-display text-base sm:text-lg font-bold tracking-tight select-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/90"
          style={{
            background: 'rgba(255,255,255,0.22)',
            border: '2px solid rgba(255,255,255,0.68)',
            boxShadow: '0 4px 16px rgba(0,0,0,0.28)',
            backdropFilter: 'blur(6px)',
          }}
        >
          {showAvatarImg ? (
            <img
              src={profileAvatar}
              alt={profileName || 'Profile picture'}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span style={{ textShadow: '0 1px 4px rgba(0,0,0,0.25)' }}>{initials}</span>
          )}
        </motion.button>
      )}

      {/* Primary Hero Content */}
      <div className="relative z-[4] flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-10">
        <div className="min-w-0">
          <div className="text-xs font-medium tracking-wider opacity-90">
            {fmtLong(now)}
          </div>
          <h1
            className="font-display mt-1 text-3xl sm:text-[34px] font-extrabold tracking-tight leading-tight break-words"
            style={{
              textWrap: 'balance',
              textShadow: '0 2px 16px rgba(0,0,0,0.42), 0 1px 3px rgba(0,0,0,0.45)',
            }}
          >
            {greetingText}
          </h1>
          <p
            className="mt-1.5 text-sm opacity-95 max-w-md"
            style={{ textShadow: '0 1px 6px rgba(0,0,0,0.35)' }}
          >
            {heroSubtitleForPhase(phase)}
          </p>
        </div>

        <div className="sm:text-right min-w-[152px] shrink-0">
          <div
            className="font-display text-base font-extrabold tabular-nums"
            style={{ textShadow: '0 1px 8px rgba(0,0,0,0.35)' }}
          >
            Lv {lv}
          </div>
          <div
            className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full backdrop-blur-xs"
            style={{ background: 'rgba(255,255,255,0.28)' }}
          >
            <motion.div
              className="h-full rounded-full bg-white"
              style={{ transformOrigin: '0% 50%' }}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: xpPct / 100 }}
              transition={{ duration: 0.65, ease: softEase }}
            />
          </div>
          <div className="mt-1.5 font-mono-num text-[11px] opacity-90">
            {state.xp} XP · {100 - xpPct} to Lv {lv + 1}
          </div>
        </div>
      </div>

      {/* Expandable frosted glass scene-picker strip inside the Hero */}
      <AnimatePresence initial={false}>
        {pickerOpen && (
          <motion.div
            id="hero-scene-picker"
            role="region"
            aria-label="Hero environment picker"
            initial={reduced ? { opacity: 0 } : { opacity: 0, height: 0, marginTop: 0 }}
            animate={{ opacity: 1, height: 'auto', marginTop: 20 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0, marginTop: 0 }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 overflow-hidden"
          >
            <div
              className="rounded-[16px] p-3.5 sm:p-4 flex flex-col gap-3"
              style={{
                background: 'rgba(10, 14, 26, 0.44)',
                border: '1px solid rgba(255, 255, 255, 0.22)',
                backdropFilter: 'blur(16px)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14)',
              }}
            >
              {/* Header row: Active scene info + Sky Mood selector + Close */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                <div className="min-w-0 flex items-baseline gap-2">
                  <span className="font-display text-sm font-bold text-white whitespace-nowrap">
                    {activeScene.name}
                  </span>
                  <span className="text-xs text-white/75 truncate">
                    {activeScene.subtitle}
                  </span>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2">
                  {/* Sky Mood segmented control */}
                  <div
                    role="radiogroup"
                    aria-label="Sky mood"
                    className="inline-flex items-center gap-0.5 rounded-xl p-0.5 overflow-x-auto no-scrollbar max-w-full"
                    style={{
                      background: 'rgba(255, 255, 255, 0.12)',
                      border: '1px solid rgba(255, 255, 255, 0.14)',
                    }}
                  >
                    {HERO_SKY_MODES.map((m) => {
                      const active = skyMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setHeroSkyMode(m.id)}
                          className="relative px-2.5 py-1.5 rounded-[9px] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                          style={{
                            color: active ? '#0f172a' : 'rgba(255,255,255,0.86)',
                            background: active ? 'rgba(255,255,255,0.95)' : 'transparent',
                          }}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setPickerOpen(false)}
                    aria-label="Close environment picker"
                    className="h-8 w-8 shrink-0 grid place-items-center rounded-xl text-white/85 hover:text-white hover:bg-white/15 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable 10-scene live miniature strip */}
              <div className="relative flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => scrollStrip(-1)}
                  aria-label="Scroll scenes left"
                  className="hidden sm:grid h-8 w-8 shrink-0 place-items-center rounded-full text-white/85 hover:text-white hover:bg-white/15 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <div
                  ref={stripRef}
                  className="flex-1 flex items-stretch gap-2.5 overflow-x-auto no-scrollbar scroll-smooth py-0.5 px-0.5"
                >
                  {HERO_SCENES.map((s) => {
                    const active = activeScene.id === s.id;
                    const thumbSky = resolveHeroSky(now, skyMode, s.id);
                    return (
                      <motion.button
                        key={s.id}
                        type="button"
                        whileHover={reduced ? undefined : { y: -2, scale: 1.025 }}
                        whileTap={reduced ? undefined : { scale: 0.97 }}
                        transition={calmSpring}
                        onClick={() => setHeroScene(s.id)}
                        aria-pressed={active}
                        className="group relative flex flex-col w-[112px] sm:w-[122px] shrink-0 overflow-hidden rounded-[12px] text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                        style={{
                          background: active
                            ? 'rgba(255,255,255,0.22)'
                            : 'rgba(255,255,255,0.08)',
                          border: active
                            ? '1.5px solid rgba(255,255,255,0.92)'
                            : '1px solid rgba(255,255,255,0.18)',
                          boxShadow: active ? '0 6px 18px rgba(0,0,0,0.3)' : 'none',
                        }}
                      >
                        <div
                          className={`sky-${thumbSky.phase} relative h-[52px] w-full overflow-hidden`}
                        >
                          <span
                            className={`pointer-events-none absolute z-[1] h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                              thumbSky.pos.isSun ? 'hero-orb-sun' : 'hero-orb-moon'
                            }`}
                            style={{
                              left: `${thumbSky.pos.x}%`,
                              top: `${Math.min(54, thumbSky.pos.y)}%`,
                            }}
                          />
                          <HeroSceneArt
                            scene={s.id}
                            phase={thumbSky.phase}
                            isSun={thumbSky.pos.isSun}
                            sunX={thumbSky.pos.x}
                            mini
                          />
                          {active && (
                            <span className="absolute top-1.5 right-1.5 z-10 grid h-4 w-4 place-items-center rounded-full bg-white text-slate-900 shadow-sm">
                              <Check className="h-2.5 w-2.5" strokeWidth={3} />
                            </span>
                          )}
                        </div>
                        <div className="px-2 py-1.5">
                          <div className="font-display text-[11px] font-bold text-white truncate">
                            {s.name}
                          </div>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => scrollStrip(1)}
                  aria-label="Scroll scenes right"
                  className="hidden sm:grid h-8 w-8 shrink-0 place-items-center rounded-full text-white/85 hover:text-white hover:bg-white/15 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
};
