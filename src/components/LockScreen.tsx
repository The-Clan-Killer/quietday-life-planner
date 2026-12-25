import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, HelpCircle, Lock, RotateCcw } from 'lucide-react';
import { useSoftHour } from '../store/useSoftHour';
import { MAX_LOCK_PASSWORD_LENGTH } from '../utils/lockCrypto';
import { calmSpring, softEase } from './MotionPrimitives';

const BrandSunMark: React.FC = () => (
  <svg
    className="h-7 w-7"
    style={{ color: 'var(--accent)' }}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="4.5" fill="currentColor" stroke="none" />
    <line x1="12" y1="2" x2="12" y2="4.5" />
    <line x1="12" y1="19.5" x2="12" y2="22" />
    <line x1="2" y1="12" x2="4.5" y2="12" />
    <line x1="19.5" y1="12" x2="22" y2="12" />
    <line x1="4.9" y1="4.9" x2="6.7" y2="6.7" />
    <line x1="17.3" y1="17.3" x2="19.1" y2="19.1" />
    <line x1="4.9" y1="19.1" x2="6.7" y2="17.3" />
    <line x1="17.3" y1="6.7" x2="19.1" y2="4.9" />
  </svg>
);

export const LockScreen: React.FC = () => {
  const { state, isLocked, lockCooldownSec, unlockApp, requestConfirm, resetAll } = useSoftHour();
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [cooldownSec, setCooldownSec] = useState(lockCooldownSec);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isLocked) {
      setPassword('');
      setError('');
      setShowHint(false);
      if (lockCooldownSec > 0) {
        setCooldownSec((prev) => Math.max(prev, lockCooldownSec));
      }
      window.setTimeout(() => inputRef.current?.focus(), 120);
    } else {
      setCooldownSec(0);
    }
  }, [isLocked, lockCooldownSec]);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = window.setTimeout(() => setCooldownSec((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldownSec]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checking || cooldownSec > 0) return;
    setChecking(true);
    const res = await unlockApp(password);
    setChecking(false);
    if (!res.ok) {
      if (res.retryAfterSec && res.retryAfterSec > 0) {
        setCooldownSec(res.retryAfterSec);
      }
      setError(res.error || 'Incorrect password.');
      setShakeKey((k) => k + 1);
      inputRef.current?.select();
    } else {
      setPassword('');
      setError('');
      setCooldownSec(0);
    }
  };

  const hint = state.appLock?.hint?.trim();

  return (
    <AnimatePresence>
      {isLocked && (
        <motion.div
          key="quietday-lock-screen"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: softEase }}
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 backdrop-blur-xl"
          style={{
            background: 'color-mix(in srgb, var(--bg) 94%, transparent)',
          }}
          role="dialog"
          aria-modal="true"
          aria-label="QuietDay locked"
        >
          <div
            className="app-drag-region fixed top-0 left-0 right-[150px] h-[60px] z-[75]"
            aria-hidden="true"
          />
          <motion.div
            key={`card-${shakeKey}`}
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={
              shakeKey > 0
                ? {
                    opacity: 1,
                    y: 0,
                    scale: 1,
                    x: [0, -10, 10, -7, 7, -3, 3, 0],
                  }
                : { opacity: 1, y: 0, scale: 1, x: 0 }
            }
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={
              shakeKey > 0
                ? { duration: 0.42, ease: 'easeOut' }
                : calmSpring
            }
            className="soft-card w-full max-w-sm p-7 flex flex-col items-center text-center shadow-2xl"
          >
            <div
              className="grid h-14 w-14 place-items-center rounded-2xl mb-4"
              style={{ background: 'var(--accent-soft)' }}
            >
              <BrandSunMark />
            </div>

            <h1
              className="font-display text-xl font-extrabold tracking-tight"
              style={{ color: 'var(--text)' }}
            >
              Quiet<span style={{ color: 'var(--accent)' }}>Day</span>
            </h1>

            <form onSubmit={handleSubmit} className="w-full mt-5 flex flex-col gap-3 text-left">
              <div className="relative">
                <Lock
                  className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--muted)' }}
                />
                <input
                  ref={inputRef}
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Password"
                  maxLength={MAX_LOCK_PASSWORD_LENGTH}
                  autoComplete="current-password"
                  className="soft-input w-full !pl-9 !pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg cursor-pointer"
                  style={{ color: 'var(--muted)' }}
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {(error || cooldownSec > 0) && (
                <p className="text-xs font-medium text-center" style={{ color: 'var(--bad)' }}>
                  {cooldownSec > 0 ? `Wait ${cooldownSec}s before trying again.` : error}
                </p>
              )}

              <motion.button
                type="submit"
                whileTap={{ scale: 0.97 }}
                disabled={checking || cooldownSec > 0}
                className="soft-btn-primary w-full !py-2.5 justify-center font-semibold disabled:opacity-60"
              >
                {checking
                  ? 'Checking…'
                  : cooldownSec > 0
                  ? `Wait ${cooldownSec}s`
                  : 'Unlock'}
              </motion.button>
            </form>

            <div className="w-full mt-4 flex flex-col items-center gap-2">
              {hint && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowHint((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    <span>{showHint ? 'Hide hint' : 'Show hint'}</span>
                  </button>
                  <AnimatePresence initial={false}>
                    {showHint && (
                      <motion.p
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="text-xs px-3 py-2 rounded-xl overflow-hidden w-full"
                        style={{
                          background: 'var(--surface-2)',
                          color: 'var(--text)',
                        }}
                      >
                        Hint: {hint}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </>
              )}

              <button
                type="button"
                onClick={() =>
                  requestConfirm({
                    title: 'Reset local data?',
                    message:
                      'Because QuietDay stores everything locally with no server, resetting clears all saved planner data and removes the password lock.',
                    confirmLabel: 'Reset & unlock',
                    destructive: true,
                    onConfirm: resetAll,
                  })
                }
                className="inline-flex items-center gap-1 text-xs cursor-pointer mt-1 hover:underline"
                style={{ color: 'var(--muted)' }}
              >
                <RotateCcw className="h-3 w-3" />
                <span>Forgot password? Reset local data</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
