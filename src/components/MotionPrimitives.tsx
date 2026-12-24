import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, CheckCircle2, Info, Sparkles, X } from 'lucide-react';
import { useSoftHour } from '../store/useSoftHour';

export const calmSpring = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 28,
  mass: 0.9,
};

export const snappySpring = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.75,
};

export const softEase: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const cardReveal = {
  initial: { opacity: 0, y: 12, scale: 0.99 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -8, scale: 0.985 },
  transition: { duration: 0.28, ease: softEase },
};

export const PageTransition: React.FC<{ viewKey: string; children: React.ReactNode }> = ({
  viewKey,
  children,
}) => (
  <motion.div
    key={viewKey}
    initial={{ opacity: 0, y: 14 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -10 }}
    transition={{ duration: 0.26, ease: softEase }}
    className="flex flex-col gap-5"
  >
    {children}
  </motion.div>
);

export const AnimatedProgressBar: React.FC<{
  percent: number;
  color?: string;
  height?: number;
  className?: string;
}> = ({ percent, color, height = 7, className = '' }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div
      className={`w-full overflow-hidden rounded-full ${className}`}
      style={{ height, background: 'var(--surface-2)' }}
    >
      <motion.div
        className="h-full rounded-full"
        style={{
          background: color || 'linear-gradient(90deg, var(--accent), var(--accent-2))',
          transformOrigin: '0% 50%',
        }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: clamped / 100 }}
        transition={{ duration: 0.55, ease: softEase }}
      />
    </div>
  );
};

export const ToastViewport: React.FC = () => {
  const { toasts, dismissToast } = useSoftHour();

  return (
    <div
      className="fixed bottom-6 left-1/2 z-[120] flex -translate-x-1/2 flex-col items-center gap-2 pointer-events-none px-4 w-full max-w-md"
      aria-live="polite"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((t) => {
          const isTrophy = t.tone === 'trophy';
          const isGood = t.tone === 'good';
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={calmSpring}
              className="pointer-events-auto flex items-center gap-2.5 rounded-2xl px-4 py-2.5 text-sm font-medium shadow-lg border backdrop-blur-md"
              style={{
                background: isTrophy
                  ? 'linear-gradient(135deg, var(--accent), var(--accent-2))'
                  : 'color-mix(in srgb, var(--card) 94%, var(--text) 6%)',
                borderColor: isTrophy ? 'rgba(255,255,255,0.2)' : 'var(--border)',
                color: isTrophy ? '#ffffff' : 'var(--text)',
              }}
            >
              {isTrophy ? (
                <Award className="h-4 w-4 shrink-0" />
              ) : isGood ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: 'var(--good)' }} />
              ) : (
                <Info className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              )}
              <span className="flex-1 min-w-0 truncate">{t.message}</span>
              {t.actionLabel && t.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    t.onAction?.();
                    dismissToast(t.id);
                  }}
                  className="shrink-0 rounded-lg px-2 py-0.5 text-xs font-semibold cursor-pointer transition-colors hover:bg-black/10"
                  style={{ color: isTrophy ? '#ffffff' : 'var(--accent)' }}
                >
                  {t.actionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="ml-0.5 rounded-full p-0.5 opacity-60 transition-opacity hover:opacity-100 cursor-pointer shrink-0"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};

export const FloatingXpBursts: React.FC = () => {
  const { xpBursts } = useSoftHour();

  return (
    <div className="pointer-events-none fixed right-6 top-16 z-[110] flex flex-col items-end gap-1.5">
      <AnimatePresence>
        {xpBursts.map((b) => (
          <motion.div
            key={b.id}
            initial={{ opacity: 0, y: 12, scale: 0.85 }}
            animate={{ opacity: 1, y: -6, scale: 1 }}
            exit={{ opacity: 0, y: -26, scale: 0.92 }}
            transition={{ duration: 0.85, ease: softEase }}
            className="flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold shadow-sm font-mono-num select-none"
            style={{
              background: 'var(--accent)',
              color: '#fff',
            }}
          >
            <Sparkles className="h-3 w-3" />+{b.amount} XP
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

export const ConfirmModal: React.FC = () => {
  const { confirmRequest, closeConfirm } = useSoftHour();

  return (
    <AnimatePresence>
      {confirmRequest && (
        <motion.div
          className="fixed inset-0 z-[130] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
        >
          <motion.div
            className="absolute inset-0 bg-black/45 backdrop-blur-xs"
            onClick={closeConfirm}
          />
          <motion.div
            className="relative z-10 w-full max-w-sm soft-card p-6"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={calmSpring}
          >
            <h3
              id="confirm-modal-title"
              className="text-lg font-bold tracking-tight"
              style={{ color: 'var(--text)' }}
            >
              {confirmRequest.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              {confirmRequest.message}
            </p>
            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                className="soft-btn-ghost"
                onClick={closeConfirm}
              >
                Cancel
              </button>
              <button
                type="button"
                className="rounded-xl px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110 active:scale-97 cursor-pointer"
                style={{
                  background: confirmRequest.destructive ? 'var(--bad)' : 'var(--accent)',
                }}
                onClick={() => {
                  const fn = confirmRequest.onConfirm;
                  closeConfirm();
                  fn();
                }}
              >
                {confirmRequest.confirmLabel || 'Confirm'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const AnimatedModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidthClass = 'max-w-lg', children }) => {
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[115] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            onClick={onClose}
          />
          <motion.div
            className={`relative z-10 w-full ${maxWidthClass} soft-card p-5 sm:p-6 max-h-[90vh] overflow-y-auto`}
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={calmSpring}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0">
                <h2
                  className="font-display text-lg font-bold tracking-tight"
                  style={{ color: 'var(--text)' }}
                >
                  {title}
                </h2>
                {subtitle && (
                  <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={`Close ${title}`}
                className="grid h-8.5 w-8.5 place-items-center rounded-xl transition-colors cursor-pointer shrink-0"
                style={{ color: 'var(--muted)', background: 'var(--surface-2)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

