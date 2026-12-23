import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Plus, Search } from 'lucide-react';
import { calmSpring, softEase } from './MotionPrimitives';

export interface SelectOption {
  value: string;
  label: string;
  sub?: string;
}

interface SearchableSelectProps {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  onCreateOption?: (label: string) => string | null | void;
  placeholder?: string;
  searchPlaceholder?: string;
  createLabel?: (query: string) => string;
  ariaLabel?: string;
  className?: string;
  compact?: boolean;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  options,
  value,
  onChange,
  onCreateOption,
  placeholder = 'Select…',
  searchPlaceholder = 'Type to search or create…',
  createLabel = (q) => `Create "${q}"`,
  ariaLabel,
  className = '',
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const selected = useMemo(
    () => options.find((o) => o.value === value) || null,
    [options, value]
  );

  const trimmedQuery = query.trim();

  const filtered = useMemo(() => {
    if (!trimmedQuery) return options;
    const q = trimmedQuery.toLowerCase();
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) || (o.sub && o.sub.toLowerCase().includes(q))
    );
  }, [options, trimmedQuery]);

  const exactMatch = useMemo(() => {
    if (!trimmedQuery) return true;
    const q = trimmedQuery.toLowerCase();
    return options.some((o) => o.label.toLowerCase() === q);
  }, [options, trimmedQuery]);

  const showCreate = Boolean(onCreateOption && trimmedQuery && !exactMatch);
  const totalItems = filtered.length + (showCreate ? 1 : 0);

  // Focus input & ensure menu is visible when opening
  useEffect(() => {
    if (open) {
      setActiveIndex(0);
      const id = window.setTimeout(() => {
        inputRef.current?.focus();
        listRef.current?.parentElement?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }, 30);
      return () => window.clearTimeout(id);
    } else {
      setQuery('');
    }
  }, [open]);

  // Reset highlight index when filter changes
  useEffect(() => {
    setActiveIndex(0);
  }, [trimmedQuery]);

  // Close when clicking outside
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [open]);

  // Scroll highlighted option into view
  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.querySelector(`[data-opt-idx="${activeIndex}"]`) as HTMLElement | null;
    if (el) el.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  const handleSelect = (val: string) => {
    onChange(val);
    setOpen(false);
    setQuery('');
  };

  const handleCreate = () => {
    if (!onCreateOption || !trimmedQuery) return;
    const createdVal = onCreateOption(trimmedQuery);
    if (typeof createdVal === 'string' && createdVal) {
      onChange(createdVal);
    }
    setOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (totalItems > 0) setActiveIndex((prev) => (prev + 1) % totalItems);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (totalItems > 0) setActiveIndex((prev) => (prev - 1 + totalItems) % totalItems);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex < filtered.length) {
        handleSelect(filtered[activeIndex].value);
      } else if (showCreate) {
        handleCreate();
      }
    }
  };

  const displayLabel = selected ? selected.label : value || placeholder;
  const isPlaceholder = !selected && !value;

  return (
    <div ref={rootRef} className={`relative w-full ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={ariaLabel || placeholder}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`soft-input w-full flex items-center justify-between gap-2 text-left cursor-pointer ${
          compact ? '!py-2' : ''
        }`}
        style={{
          borderColor: open ? 'var(--accent)' : undefined,
          background: open ? 'var(--card)' : undefined,
        }}
      >
        <span
          className="truncate text-sm"
          style={{ color: isPlaceholder ? 'var(--muted)' : 'var(--text)' }}
        >
          {displayLabel}
        </span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={calmSpring}
          className="shrink-0 flex items-center"
          style={{ color: 'var(--muted)' }}
        >
          <ChevronDown className="h-4 w-4" />
        </motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: softEase }}
            className="absolute left-0 right-0 z-[150] mt-1.5 rounded-2xl border shadow-xl overflow-hidden"
            style={{
              background: 'var(--card)',
              borderColor: 'var(--border)',
              boxShadow: 'var(--shadow-lift)',
            }}
            role="listbox"
          >
            {/* Search input */}
            <div
              className="flex items-center gap-2 px-3 py-2 border-b"
              style={{ borderColor: 'var(--border)', background: 'var(--surface-2)' }}
            >
              <Search className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--muted)' }} />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={searchPlaceholder}
                className="w-full bg-transparent text-sm outline-none"
                style={{ color: 'var(--text)' }}
                aria-label="Filter options"
              />
            </div>

            {/* Scrollable options */}
            <div ref={listRef} className="max-h-52 overflow-y-auto p-1.5 flex flex-col gap-0.5">
              {filtered.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    data-opt-idx={idx}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(opt.value)}
                    className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm cursor-pointer transition-colors"
                    style={{
                      background: isActive ? 'var(--surface-2)' : 'transparent',
                      color: isSelected ? 'var(--accent)' : 'var(--text)',
                      fontWeight: isSelected ? 600 : 400,
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate">{opt.label}</div>
                      {opt.sub && (
                        <div className="text-xs truncate" style={{ color: 'var(--muted)' }}>
                          {opt.sub}
                        </div>
                      )}
                    </div>
                    {isSelected && (
                      <Check
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: 'var(--accent)' }}
                        strokeWidth={2.5}
                      />
                    )}
                  </button>
                );
              })}

              {showCreate && (
                <button
                  type="button"
                  data-opt-idx={filtered.length}
                  onMouseEnter={() => setActiveIndex(filtered.length)}
                  onClick={handleCreate}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold cursor-pointer transition-colors"
                  style={{
                    background:
                      activeIndex === filtered.length ? 'var(--accent-soft)' : 'transparent',
                    color: 'var(--accent)',
                  }}
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span className="truncate">{createLabel(trimmedQuery)}</span>
                </button>
              )}

              {filtered.length === 0 && !showCreate && (
                <div className="px-3 py-3 text-center text-xs" style={{ color: 'var(--muted)' }}>
                  No matching options
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
