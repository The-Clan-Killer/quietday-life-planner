import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, BellOff, Pause, Play, RotateCcw, Square, Volume2, VolumeX } from 'lucide-react';
import { BREATH_PATTERNS } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import { dateKey, pad, todayKey } from '../utils/helpers';
import { meditationAudio } from '../utils/mediaUtils';
import { calmSpring, softEase } from '../components/MotionPrimitives';
import { HeaderSubtitle, HeaderViewSwitcher } from '../components/HeaderSlot';
import { SleepTrackerCard } from '../components/SleepTrackerCard';

const MED_PRESETS = [3, 5, 10, 15, 20];

const BreathingPanel: React.FC = () => {
  const [selectedId, setSelectedId] = useState(BREATH_PATTERNS[0].id);
  const [running, setRunning] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const timerRef = useRef<number | null>(null);

  const pattern = BREATH_PATTERNS.find((p) => p.id === selectedId) || BREATH_PATTERNS[0];
  const activePhase = pattern.phases[phaseIdx] || pattern.phases[0];

  const stopBreathing = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRunning(false);
    setPhaseIdx(0);
    setRemaining(0);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, []);

  const startBreathing = () => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    let idx = 0;
    let rem = pattern.phases[0].sec;
    setPhaseIdx(0);
    setRemaining(rem);
    setRunning(true);

    timerRef.current = window.setInterval(() => {
      rem -= 1;
      if (rem <= 0) {
        idx = (idx + 1) % pattern.phases.length;
        rem = pattern.phases[idx].sec;
        setPhaseIdx(idx);
      }
      setRemaining(rem);
    }, 1000);
  };

  const targetScale = running ? activePhase.scale : 1;
  const phaseDuration =
    running && (activePhase.label === 'Inhale' || activePhase.label === 'Exhale')
      ? activePhase.sec
      : 0.45;

  return (
    <section className="soft-card p-5 flex flex-col items-center">
      <div className="w-full flex items-center justify-between mb-3">
        <h2 className="section-label">Guided Breathing</h2>
        <span className="font-mono-num text-xs" style={{ color: 'var(--muted)' }}>
          {pattern.desc}
        </span>
      </div>

      <div
        className="w-full flex flex-wrap gap-1 p-1 rounded-xl mb-6"
        style={{ background: 'var(--surface-2)' }}
        role="tablist"
        aria-label="Breathing patterns"
      >
        {BREATH_PATTERNS.map((p) => {
          const active = selectedId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                stopBreathing();
                setSelectedId(p.id);
              }}
              className="relative px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
              style={{ color: active ? '#fff' : 'var(--text)' }}
            >
              {active && (
                <motion.span
                  layoutId="breath-pattern-pill"
                  className="absolute inset-0 rounded-lg"
                  style={{ background: 'var(--accent)' }}
                  transition={calmSpring}
                />
              )}
              <span className="relative z-10">{p.name}</span>
            </button>
          );
        })}
      </div>

      <div className="relative my-4 grid h-52 w-52 place-items-center">
        <motion.div
          className="absolute h-44 w-44 rounded-full pointer-events-none"
          style={{ background: 'color-mix(in srgb, var(--accent) 14%, transparent)' }}
          animate={{ scale: targetScale * 1.12, opacity: running ? 0.8 : 0.35 }}
          transition={{ duration: phaseDuration, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute h-36 w-36 rounded-full pointer-events-none"
          style={{ background: 'color-mix(in srgb, var(--accent-2) 26%, transparent)' }}
          animate={{ scale: targetScale * 1.05, opacity: running ? 0.9 : 0.45 }}
          transition={{ duration: phaseDuration, ease: 'easeInOut' }}
        />
        <motion.div
          className="relative z-10 grid h-28 w-28 place-items-center rounded-full text-white shadow-lg select-none"
          style={{
            background: 'radial-gradient(circle at 35% 30%, var(--accent-2), var(--accent))',
          }}
          animate={{ scale: targetScale }}
          transition={{ duration: phaseDuration, ease: 'easeInOut' }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={running ? `${phaseIdx}-${remaining}` : 'ready'}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.06 }}
              transition={{ duration: 0.22 }}
              className="text-center"
            >
              <div className="font-display text-sm font-bold leading-tight">
                {running ? activePhase.label : 'Ready'}
              </div>
              {running && (
                <div className="font-mono-num text-lg font-bold leading-tight mt-0.5">
                  {remaining}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>

      <button
        type="button"
        onClick={running ? stopBreathing : startBreathing}
        className="soft-btn-primary mt-4 inline-flex items-center gap-2"
      >
        {running ? (
          <>
            <Square className="h-3.5 w-3.5 fill-current" /> Stop
          </>
        ) : (
          <>
            <Play className="h-3.5 w-3.5 fill-current" /> Start
          </>
        )}
      </button>

      <p className="mt-3 text-xs text-center" style={{ color: 'var(--muted)' }}>
        {pattern.desc} — {pattern.phases.map((p) => p.label).join(' → ')}
      </p>
    </section>
  );
};

const MeditationPanel: React.FC = () => {
  const { state, logMeditation } = useSoftHour();
  const [minutes, setMinutes] = useState(5);
  const [customInput, setCustomInput] = useState('5');
  const [secondsLeft, setSecondsLeft] = useState(5 * 60);
  const [running, setRunning] = useState(false);
  const [bellOn, setBellOn] = useState(true);
  const [ambientOn, setAmbientOn] = useState(false);
  const timerRef = useRef<number | null>(null);
  const totalSec = Math.max(60, minutes * 60);

  const stopAudio = () => {
    meditationAudio.stopAmbient();
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      meditationAudio.stopAmbient();
    };
  }, []);

  useEffect(() => {
    if (running && ambientOn) {
      meditationAudio.startAmbient();
    } else {
      meditationAudio.stopAmbient();
    }
  }, [running, ambientOn]);

  const pauseTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRunning(false);
    stopAudio();
  };

  const resetTimer = (nextMins = minutes) => {
    pauseTimer();
    setSecondsLeft(Math.max(1, nextMins) * 60);
  };

  const selectPreset = (m: number) => {
    setMinutes(m);
    setCustomInput(String(m));
    resetTimer(m);
  };

  const startTimer = () => {
    if (secondsLeft <= 0) setSecondsLeft(totalSec);
    if (bellOn) meditationAudio.playBell();
    setRunning(true);
    if (timerRef.current !== null) window.clearInterval(timerRef.current);

    timerRef.current = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current !== null) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
          }
          setRunning(false);
          meditationAudio.stopAmbient();
          if (bellOn) meditationAudio.playBell();
          logMeditation(minutes);
          return totalSec;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const mm = Math.floor(secondsLeft / 60);
  const ss = secondsLeft % 60;
  const progress = Math.max(0, Math.min(1, 1 - secondsLeft / totalSec));
  const R = 82;
  const C = 2 * Math.PI * R;

  return (
    <section className="soft-card p-5 flex flex-col items-center">
      <div className="w-full flex items-center justify-between mb-3">
        <h2 className="section-label">Meditation Timer</h2>
        <span className="font-mono-num text-xs" style={{ color: 'var(--muted)' }}>
          {state.meditation?.sessions || 0} sessions · {state.meditation?.totalMinutes || 0} min
        </span>
      </div>

      {/* Presets + custom minutes */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 mb-5">
        {MED_PRESETS.map((m) => {
          const active = minutes === m;
          return (
            <button
              key={m}
              type="button"
              onClick={() => selectPreset(m)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold font-mono-num cursor-pointer transition-colors"
              style={{
                background: active ? 'var(--accent)' : 'var(--surface-2)',
                color: active ? '#fff' : 'var(--text)',
              }}
            >
              {m}m
            </button>
          );
        })}
        <input
          type="number"
          min="1"
          max="120"
          value={customInput}
          onChange={(e) => {
            setCustomInput(e.target.value);
            const val = parseInt(e.target.value, 10);
            if (val >= 1 && val <= 120) {
              setMinutes(val);
              if (!running) setSecondsLeft(val * 60);
            }
          }}
          aria-label="Custom minutes"
          className="soft-input w-16 !py-1.5 !px-2 text-center text-xs font-mono-num"
        />
      </div>

      {/* Circular SVG countdown ring */}
      <div className="relative my-2 grid h-52 w-52 place-items-center">
        <motion.div
          className="absolute h-44 w-44 rounded-full pointer-events-none"
          style={{ background: 'color-mix(in srgb, var(--accent) 10%, transparent)' }}
          animate={running ? { scale: [1, 1.07, 1], opacity: [0.55, 0.9, 0.55] } : { scale: 1, opacity: 0.35 }}
          transition={running ? { duration: 6, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.4 }}
        />
        <svg className="h-48 w-48 -rotate-90" viewBox="0 0 190 190">
          <circle
            cx="95"
            cy="95"
            r={R}
            fill="none"
            stroke="var(--surface-2)"
            strokeWidth="8"
          />
          <motion.circle
            cx="95"
            cy="95"
            r={R}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={C}
            animate={{ strokeDashoffset: C * (1 - progress) }}
            transition={{ duration: 0.45, ease: softEase }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center select-none">
          <span
            className="font-mono-num text-3xl font-bold tracking-tight"
            style={{ color: 'var(--text)' }}
          >
            {pad(mm)}:{pad(ss)}
          </span>
          <span className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
            {running ? 'Breathe gently' : secondsLeft === totalSec ? 'Ready' : 'Paused'}
          </span>
        </div>
      </div>

      {/* Controls */}
      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={running ? pauseTimer : startTimer}
          className="soft-btn-primary inline-flex items-center gap-2"
        >
          {running ? (
            <>
              <Pause className="h-3.5 w-3.5 fill-current" /> Pause
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 fill-current" /> Begin
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() => resetTimer()}
          aria-label="Reset timer"
          className="soft-btn-ghost border !p-2.5"
          style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      {/* Audio toggles */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => {
            const next = !bellOn;
            setBellOn(next);
            if (next) meditationAudio.playBell();
          }}
          className="soft-btn-ghost border inline-flex items-center gap-1.5 text-xs"
          style={{
            borderColor: bellOn ? 'var(--accent)' : 'var(--border)',
            color: bellOn ? 'var(--accent)' : 'var(--muted)',
          }}
        >
          {bellOn ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
          <span>Soft bell</span>
        </button>
        <button
          type="button"
          onClick={() => setAmbientOn((prev) => !prev)}
          className="soft-btn-ghost border inline-flex items-center gap-1.5 text-xs"
          style={{
            borderColor: ambientOn ? 'var(--accent)' : 'var(--border)',
            color: ambientOn ? 'var(--accent)' : 'var(--muted)',
          }}
        >
          {ambientOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          <span>Ambient sound</span>
        </button>
      </div>
    </section>
  );
};

export const WellnessView: React.FC = () => {
  const { state, setSleep, setSleepCompanion } = useSoftHour();
  const [tab, setTab] = useState<'breathing' | 'meditation' | 'sleep'>('breathing');
  const today = todayKey();

  const days = Array.from({ length: 7 }).map((_, i) => {
    const k = dateKey(Date.now() - (6 - i) * 864e5);
    return {
      key: k,
      label: k.slice(5),
      water: state.water[k] || 0,
      mood: state.mood[k] || 0,
      sleep: state.sleep[k] || 0,
    };
  });

  const moodSymbols = ['—', '😞', '🙁', '😐', '🙂', '😄'];

  return (
    <div className="flex flex-col gap-4">
      <HeaderSubtitle
        text={
          tab === 'sleep'
            ? `${state.sleep[today] ? `${state.sleep[today]}h last night` : 'Log last night'}`
            : `${state.meditation?.totalMinutes || 0} mindful min`
        }
      />
      <HeaderViewSwitcher
        ariaLabel="Wellness practices"
        value={tab}
        onChange={setTab}
        options={[
          { id: 'breathing', label: 'Breathing' },
          { id: 'meditation', label: 'Meditation' },
          { id: 'sleep', label: 'Sleep' },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <AnimatePresence mode="wait">
          {tab === 'breathing' ? (
            <motion.div
              key="breathing-tab"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <BreathingPanel />
            </motion.div>
          ) : tab === 'meditation' ? (
            <motion.div
              key="meditation-tab"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <MeditationPanel />
            </motion.div>
          ) : (
            <motion.div
              key="sleep-tab"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <SleepTrackerCard
                hours={state.sleep[today] ?? 7}
                companion={state.sleepCompanion || 'moon'}
                onCommitHours={setSleep}
                onChangeCompanion={setSleepCompanion}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <section className="soft-card p-5 flex flex-col gap-5">
          <h2 className="section-label">Last 7 days</h2>

          {(() => {
            const avgWater =
              days.reduce((s, d) => s + d.water, 0) / Math.max(1, days.length);
            const sleepDays = days.filter((d) => d.sleep > 0);
            const avgSleep = sleepDays.length
              ? sleepDays.reduce((s, d) => s + d.sleep, 0) / sleepDays.length
              : 0;
            const moodDays = days.filter((d) => d.mood > 0);
            const avgMood = moodDays.length
              ? moodDays.reduce((s, d) => s + d.mood, 0) / moodDays.length
              : 0;
            const maxWater = Math.max(8, ...days.map((d) => d.water));
            const maxSleep = Math.max(9, ...days.map((d) => d.sleep));

            // Mood sparkline coordinates (viewBox 280x64)
            const moodPoints = days
              .map((d, i) => {
                if (!d.mood) return null;
                const x = 20 + i * 40;
                const y = 52 - ((d.mood - 1) / 4) * 40;
                return { x, y, val: d.mood, label: d.label };
              })
              .filter(Boolean) as { x: number; y: number; val: number; label: string }[];
            const moodPolyline = moodPoints.map((p) => `${p.x},${p.y}`).join(' ');

            return (
              <>
                {/* Water 7-day bars */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
                      Water
                    </span>
                    <span className="font-mono-num text-[11px]" style={{ color: 'var(--muted)' }}>
                      Avg {avgWater.toFixed(1)} / 8 glasses
                    </span>
                  </div>
                  <div className="relative h-20 flex items-end gap-2 pt-3">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 border-t border-dashed"
                      style={{
                        bottom: `${(8 / maxWater) * 60}px`,
                        borderColor: 'color-mix(in srgb, #0ea5e9 45%, transparent)',
                      }}
                    />
                    {days.map((d) => {
                      const h = Math.max(d.water > 0 ? 6 : 2, Math.round((d.water / maxWater) * 60));
                      return (
                        <div key={d.key} className="flex-1 flex flex-col items-center gap-1" title={`${d.label}: ${d.water} / 8`}>
                          <div className="h-[60px] w-full flex items-end justify-center">
                            <motion.div
                              initial={{ scaleY: 0 }}
                              animate={{ scaleY: 1 }}
                              transition={{ duration: 0.35 }}
                              className="w-full max-w-[26px] rounded-t-md"
                              style={{
                                height: `${h}px`,
                                transformOrigin: '50% 100%',
                                background:
                                  d.water >= 8
                                    ? '#0ea5e9'
                                    : d.water > 0
                                    ? 'color-mix(in srgb, #38bdf8 72%, var(--surface-2))'
                                    : 'var(--surface-2)',
                              }}
                            />
                          </div>
                          <span className="font-mono-num text-[10px]" style={{ color: 'var(--muted)' }}>
                            {d.label.slice(0, 3)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Sleep 7-day bars */}
                <div className="flex flex-col gap-2 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
                      Sleep
                    </span>
                    <span className="font-mono-num text-[11px]" style={{ color: 'var(--muted)' }}>
                      {avgSleep > 0 ? `Avg ${avgSleep.toFixed(1)}h · Goal 8h` : 'No sleep logged'}
                    </span>
                  </div>
                  <div className="relative h-20 flex items-end gap-2 pt-3">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 border-t border-dashed"
                      style={{
                        bottom: `${(8 / maxSleep) * 60}px`,
                        borderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)',
                      }}
                    />
                    {days.map((d) => {
                      const h = Math.max(d.sleep > 0 ? 6 : 2, Math.round((d.sleep / maxSleep) * 60));
                      return (
                        <div key={d.key} className="flex-1 flex flex-col items-center gap-1" title={`${d.label}: ${d.sleep ? `${d.sleep}h` : '—'}`}>
                          <div className="h-[60px] w-full flex items-end justify-center">
                            <motion.div
                              initial={{ scaleY: 0 }}
                              animate={{ scaleY: 1 }}
                              transition={{ duration: 0.35 }}
                              className="w-full max-w-[26px] rounded-t-md"
                              style={{
                                height: `${h}px`,
                                transformOrigin: '50% 100%',
                                background:
                                  d.sleep >= 7.5
                                    ? 'var(--accent)'
                                    : d.sleep > 0
                                    ? 'color-mix(in srgb, var(--accent) 55%, var(--surface-2))'
                                    : 'var(--surface-2)',
                              }}
                            />
                          </div>
                          <span className="font-mono-num text-[10px]" style={{ color: 'var(--muted)' }}>
                            {d.label.slice(0, 3)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Mood 7-day trend */}
                <div className="flex flex-col gap-2 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
                      Mood
                    </span>
                    <span className="font-mono-num text-[11px]" style={{ color: 'var(--muted)' }}>
                      {avgMood > 0
                        ? `Avg ${avgMood.toFixed(1)} / 5 ${moodSymbols[Math.round(avgMood)] || ''}`
                        : 'No moods logged'}
                    </span>
                  </div>
                  <svg viewBox="0 0 280 64" className="w-full h-16 overflow-visible">
                    <line x1="8" y1="32" x2="272" y2="32" stroke="var(--border)" strokeDasharray="3 4" />
                    {moodPoints.length >= 2 && (
                      <polyline
                        fill="none"
                        stroke="var(--accent)"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={moodPolyline}
                      />
                    )}
                    {days.map((d, i) => {
                      const x = 20 + i * 40;
                      const y = d.mood ? 52 - ((d.mood - 1) / 4) * 40 : 32;
                      return (
                        <g key={d.key}>
                          <circle
                            cx={x}
                            cy={y}
                            r={d.mood ? 5 : 2.5}
                            fill={d.mood ? 'var(--accent)' : 'var(--border)'}
                            stroke={d.mood ? 'var(--card)' : 'none'}
                            strokeWidth="2"
                          >
                            <title>{`${d.label}: ${d.mood ? moodSymbols[d.mood] : 'Not logged'}`}</title>
                          </circle>
                        </g>
                      );
                    })}
                  </svg>
                  <div className="grid grid-cols-7 gap-1 text-center">
                    {days.map((d) => (
                      <div key={d.key} className="flex flex-col items-center gap-0.5">
                        <span className="text-sm leading-none">{moodSymbols[d.mood] || '·'}</span>
                        <span className="font-mono-num text-[10px]" style={{ color: 'var(--muted)' }}>
                          {d.label.slice(0, 3)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            );
          })()}
        </section>
      </div>
    </div>
  );
};
