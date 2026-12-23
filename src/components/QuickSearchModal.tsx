import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckSquare,
  CornerDownLeft,
  Flame,
  NotebookPen,
  Search,
  Settings,
  Sun,
  Target,
  User,
  Wallet,
  Wind,
} from 'lucide-react';
import type { TabId } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import { fmtCurrency } from '../utils/helpers';
import { AnimatedModal } from './MotionPrimitives';

interface SearchResult {
  id: string;
  kind: 'Page' | 'Task' | 'Event' | 'Habit' | 'Journal' | 'Book' | 'Finance';
  title: string;
  subtitle?: string;
  tab: TabId;
  icon: React.ComponentType<{ className?: string }>;
}

const PAGES: { tab: TabId; label: string; desc: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { tab: 'today', label: 'Today', desc: 'Daily overview, sky greeting & quick add', icon: Sun },
  { tab: 'habits', label: 'Habits', desc: 'Daily habits & streak calendars', icon: Flame },
  { tab: 'tasks', label: 'Tasks', desc: 'Ongoing, pending & completed tasks', icon: CheckSquare },
  { tab: 'calendar', label: 'Calendar', desc: 'Unified events & task deadlines', icon: Calendar },
  { tab: 'finance', label: 'Finance', desc: 'Expenses, radial wheel & budgets', icon: Wallet },
  { tab: 'journal', label: 'Journal', desc: 'Reflections & hashtag constellation', icon: NotebookPen },
  { tab: 'wellness', label: 'Wellness', desc: 'Breathing, meditation & 7-day charts', icon: Wind },
  { tab: 'books', label: 'Books', desc: 'Study room shelf & reading progress', icon: BookOpen },
  { tab: 'vision', label: 'Vision', desc: 'Thread-linked vision board', icon: Target },
  { tab: 'profile', label: 'Profile', desc: 'Identity, XP, stats & trophies', icon: User },
  { tab: 'settings', label: 'Settings', desc: 'Theme, App Lock, accounts & backups', icon: Settings },
];

interface QuickSearchModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: TabId) => void;
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  open,
  onClose,
  onNavigate,
}) => {
  const { state } = useSoftHour();
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      const id = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return PAGES.map((p) => ({
        id: `page-${p.tab}`,
        kind: 'Page',
        title: p.label,
        subtitle: p.desc,
        tab: p.tab,
        icon: p.icon,
      }));
    }

    const hits: SearchResult[] = [];

    PAGES.forEach((p) => {
      if (p.label.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q)) {
        hits.push({
          id: `page-${p.tab}`,
          kind: 'Page',
          title: p.label,
          subtitle: p.desc,
          tab: p.tab,
          icon: p.icon,
        });
      }
    });

    state.tasks.forEach((t) => {
      if (t.text.toLowerCase().includes(q)) {
        hits.push({
          id: `task-${t.id}`,
          kind: 'Task',
          title: t.text,
          subtitle: t.done
            ? 'Completed'
            : t.deadlineDate
            ? `Due ${t.deadlineDate}${t.deadlineTime ? ` · ${t.deadlineTime}` : ''}`
            : t.status === 'pending'
            ? 'Pending'
            : 'Ongoing',
          tab: 'tasks',
          icon: CheckSquare,
        });
      }
    });

    state.events.forEach((ev) => {
      if (ev.text.toLowerCase().includes(q) || ev.date.includes(q)) {
        hits.push({
          id: `ev-${ev.id}`,
          kind: 'Event',
          title: ev.text,
          subtitle: `${ev.date}${ev.time ? ` · ${ev.time}` : ''}`,
          tab: 'calendar',
          icon: Calendar,
        });
      }
    });

    state.habits.forEach((h) => {
      if (h.name.toLowerCase().includes(q)) {
        hits.push({
          id: `habit-${h.id}`,
          kind: 'Habit',
          title: h.name,
          subtitle: `${h.streak} day streak`,
          tab: 'habits',
          icon: Flame,
        });
      }
    });

    state.journal.forEach((j) => {
      if (j.text.toLowerCase().includes(q) || j.date.includes(q)) {
        const snippet = j.text.replace(/\s+/g, ' ').trim();
        hits.push({
          id: `journal-${j.id}`,
          kind: 'Journal',
          title: snippet.length > 64 ? `${snippet.slice(0, 64)}…` : snippet,
          subtitle: j.date,
          tab: 'journal',
          icon: NotebookPen,
        });
      }
    });

    state.books.forEach((b) => {
      if (
        b.title.toLowerCase().includes(q) ||
        (b.author || '').toLowerCase().includes(q)
      ) {
        hits.push({
          id: `book-${b.id}`,
          kind: 'Book',
          title: b.title,
          subtitle: b.author ? `${b.author} · ${b.read}/${b.pages} pages` : `${b.read}/${b.pages} pages`,
          tab: 'books',
          icon: BookOpen,
        });
      }
    });

    state.finances.forEach((f) => {
      if (
        (f.narration || '').toLowerCase().includes(q) ||
        (f.person || '').toLowerCase().includes(q) ||
        f.type.includes(q)
      ) {
        hits.push({
          id: `fin-${f.id}`,
          kind: 'Finance',
          title: f.narration || f.type,
          subtitle: `${fmtCurrency(f.amount, state.currency)} · ${f.date}`,
          tab: 'finance',
          icon: Wallet,
        });
      }
    });

    return hits.slice(0, 24);
  }, [query, state]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const handleSelect = (item: SearchResult) => {
    onNavigate(item.tab);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = results[activeIdx] || results[0];
      if (target) handleSelect(target);
    }
  };

  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      title="Quick search"
      subtitle="Jump to any page or search tasks, events, notes, books, and entries."
      maxWidthClass="max-w-lg"
    >
      <div className="flex flex-col gap-3" onKeyDown={handleKeyDown}>
        <div className="relative">
          <Search
            className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--muted)' }}
          />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search QuietDay…"
            className="soft-input w-full !pl-10"
            aria-label="Search QuietDay"
          />
        </div>

        <div className="max-h-[340px] overflow-y-auto flex flex-col gap-0.5">
          {results.length > 0 ? (
            results.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => handleSelect(item)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left cursor-pointer transition-colors"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'transparent',
                    color: 'var(--text)',
                  }}
                >
                  <div
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg"
                    style={{
                      background: active ? 'var(--accent)' : 'var(--surface-2)',
                      color: active ? '#ffffff' : 'var(--muted)',
                    }}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">{item.title}</div>
                    {item.subtitle && (
                      <div className="text-xs truncate" style={{ color: 'var(--muted)' }}>
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                  <span
                    className="text-[11px] font-medium shrink-0 flex items-center gap-1"
                    style={{ color: active ? 'var(--accent)' : 'var(--muted)' }}
                  >
                    {active ? <CornerDownLeft className="h-3.5 w-3.5" /> : item.kind}
                  </span>
                </button>
              );
            })
          ) : (
            <p className="py-8 text-center text-sm" style={{ color: 'var(--muted)' }}>
              No matches for “{query}”
            </p>
          )}
        </div>
      </div>
    </AnimatedModal>
  );
};
