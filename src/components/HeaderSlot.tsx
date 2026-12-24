import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';

interface HeaderSlotContextValue {
  actionsEl: HTMLDivElement | null;
  setActionsEl: (el: HTMLDivElement | null) => void;
  switcherEl: HTMLDivElement | null;
  setSwitcherEl: (el: HTMLDivElement | null) => void;
  titleOverride: string;
  registerTitle: (ownerId: string, text: string) => void;
  clearTitle: (ownerId: string) => void;
  subtitle: string;
  registerSubtitle: (ownerId: string, text: string) => void;
  clearSubtitle: (ownerId: string) => void;
}

const HeaderSlotContext = createContext<HeaderSlotContextValue | null>(null);

export const HeaderSlotProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [actionsEl, setActionsEl] = useState<HTMLDivElement | null>(null);
  const [switcherEl, setSwitcherEl] = useState<HTMLDivElement | null>(null);
  const [titleOverride, setTitleOverride] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const titleOwnerRef = useRef<string | null>(null);
  const subtitleOwnerRef = useRef<string | null>(null);

  const registerTitle = useCallback((ownerId: string, text: string) => {
    titleOwnerRef.current = ownerId;
    setTitleOverride(text);
  }, []);

  const clearTitle = useCallback((ownerId: string) => {
    if (titleOwnerRef.current === ownerId) {
      titleOwnerRef.current = null;
      setTitleOverride('');
    }
  }, []);

  const registerSubtitle = useCallback((ownerId: string, text: string) => {
    subtitleOwnerRef.current = ownerId;
    setSubtitle(text);
  }, []);

  const clearSubtitle = useCallback((ownerId: string) => {
    if (subtitleOwnerRef.current === ownerId) {
      subtitleOwnerRef.current = null;
      setSubtitle('');
    }
  }, []);

  const value = useMemo<HeaderSlotContextValue>(
    () => ({
      actionsEl,
      setActionsEl,
      switcherEl,
      setSwitcherEl,
      titleOverride,
      registerTitle,
      clearTitle,
      subtitle,
      registerSubtitle,
      clearSubtitle,
    }),
    [
      actionsEl,
      switcherEl,
      titleOverride,
      registerTitle,
      clearTitle,
      subtitle,
      registerSubtitle,
      clearSubtitle,
    ]
  );

  return <HeaderSlotContext.Provider value={value}>{children}</HeaderSlotContext.Provider>;
};

export function useHeaderSlot(): HeaderSlotContextValue {
  const ctx = useContext(HeaderSlotContext);
  if (!ctx) {
    throw new Error('useHeaderSlot must be used inside HeaderSlotProvider');
  }
  return ctx;
}

export function useIsDesktopHeader(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

export const HeaderActions: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const ctx = useContext(HeaderSlotContext);
  if (!ctx?.actionsEl) return null;
  return createPortal(children, ctx.actionsEl);
};

export const HeaderSwitcherPortal: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const ctx = useContext(HeaderSlotContext);
  if (!ctx?.switcherEl) return null;
  return createPortal(children, ctx.switcherEl);
};

export const HeaderTitle: React.FC<{ text: string }> = ({ text }) => {
  const ctx = useContext(HeaderSlotContext);
  const id = useId();
  const register = ctx?.registerTitle;
  const clear = ctx?.clearTitle;

  useEffect(() => {
    if (!register || !clear) return;
    register(id, text);
    return () => clear(id);
  }, [id, text, register, clear]);

  return null;
};

export const HeaderSubtitle: React.FC<{ text: string }> = ({ text }) => {
  const ctx = useContext(HeaderSlotContext);
  const id = useId();
  const register = ctx?.registerSubtitle;
  const clear = ctx?.clearSubtitle;

  useEffect(() => {
    if (!register || !clear) return;
    register(id, text);
    return () => clear(id);
  }, [id, text, register, clear]);

  return null;
};

export interface HeaderTabOption<T extends string> {
  id: T;
  label: string;
  count?: number;
}

interface HeaderViewSwitcherProps<T extends string> {
  ariaLabel: string;
  value: T;
  onChange: (next: T) => void;
  options: readonly HeaderTabOption<T>[];
  className?: string;
  inlineFallbackClassName?: string;
}

/**
 * Renders a single-line segmented mode switcher in the sticky top header on
 * desktop (>= 1024px) via portal, and cleanly in-place as a compact strip on
 * narrower viewports so there is only ever one tablist in the DOM.
 */
export function HeaderViewSwitcher<T extends string>({
  ariaLabel,
  value,
  onChange,
  options,
  className = '',
  inlineFallbackClassName = '',
}: HeaderViewSwitcherProps<T>) {
  const isDesktop = useIsDesktopHeader();

  const control = (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-0.5 p-1 rounded-xl border max-w-full overflow-x-auto select-none ${className}`}
      style={{
        background: 'var(--surface-2)',
        borderColor: 'var(--border)',
      }}
    >
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            style={
              active
                ? {
                    background: 'var(--card)',
                    color: 'var(--text)',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
                  }
                : { color: 'var(--muted)' }
            }
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span className="font-mono-num opacity-75">{opt.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );

  if (isDesktop) {
    return <HeaderSwitcherPortal>{control}</HeaderSwitcherPortal>;
  }

  return <div className={`flex items-center ${inlineFallbackClassName}`}>{control}</div>;
}

interface HeaderButtonProps {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  title?: string;
}

export const HeaderPrimaryButton: React.FC<HeaderButtonProps> = ({
  label,
  icon,
  onClick,
  title,
}) => (
  <motion.button
    type="button"
    whileHover={{ scale: 1.03 }}
    whileTap={{ scale: 0.95 }}
    onClick={onClick}
    aria-label={label}
    title={title || label}
    className="inline-flex items-center justify-center gap-1.5 h-9 w-9 sm:w-auto sm:px-3.5 rounded-xl text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap select-none transition-[filter]"
    style={{
      background: 'var(--accent)',
      color: '#ffffff',
    }}
  >
    {icon}
    <span className="hidden sm:inline">{label}</span>
  </motion.button>
);

export const HeaderGhostButton: React.FC<HeaderButtonProps> = ({
  label,
  icon,
  onClick,
  title,
}) => (
  <motion.button
    type="button"
    whileHover={{ scale: 1.03 }}
    whileTap={{ scale: 0.95 }}
    onClick={onClick}
    aria-label={label}
    title={title || label}
    className="inline-flex items-center justify-center gap-1.5 h-9 w-9 sm:w-auto sm:px-3 rounded-xl border text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap select-none transition-colors"
    style={{
      borderColor: 'var(--border)',
      background: 'var(--card)',
      color: 'var(--text)',
    }}
  >
    {icon}
    <span className="hidden sm:inline">{label}</span>
  </motion.button>
);
