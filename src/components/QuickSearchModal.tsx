import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CalendarRange,
  CheckSquare,
  CornerDownLeft,
  Download,
  Flame,
  Keyboard,
  Lock,
  NotebookPen,
  Palette,
  Search,
  Settings,
  Sun,
  Target,
  Timer,
  User,
  Wallet,
  Wind,
} from 'lucide-react';
import type { TabId } from '../types/softhour';
import { THEMES } from '../types/softhour';
import type { NavigationTarget } from '../store/useSoftHour';
import { useSoftHour } from '../store/useSoftHour';
import { fmtCurrency } from '../utils/helpers';
import { AnimatedModal } from './MotionPrimitives';

interface SearchResult {
  id: string;
  kind:
    | 'Action'
    | 'Page'
    | 'Task'
    | 'Event'
    | 'Habit'
    | 'Journal'
    | 'Book'
    | 'Vision'
    | 'Finance';
  title: string;
  subtitle?: string;
  tab: TabId;
  icon: React.ComponentType<{ className?: string }>;
  action?: () => void;
  target?: Omit<NavigationTarget, 'id'>;
}

const PAGES: {
  tab: TabId;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { tab: 'today', label: 'Today', desc: 'Daily overview, sky greeting & quick add', icon: Sun },
  { tab: 'habits', label: 'Habits', desc: 'Daily habits & streak calendars', icon: Flame },
  { tab: 'tasks', label: 'Tasks', desc: 'Urgent queue & 2×2 Eisenhower matrix', icon: CheckSquare },
  { tab: 'calendar', label: 'Calendar', desc: 'Unified events & task deadlines', icon: Calendar },
  { tab: 'finance', label: 'Finance', desc: 'Expenses, radial wheel & budgets', icon: Wallet },
  { tab: 'journal', label: 'Journal', desc: 'Reflections & hashtag constellation', icon: NotebookPen },
  { tab: 'wellness', label: 'Wellness', desc: 'Breathing, meditation & 7-day charts', icon: Wind },
  { tab: 'books', label: 'Books', desc: 'Study room shelf & reading progress', icon: BookOpen },
  { tab: 'vision', label: 'Vision', desc: 'Thread-linked vision board & goals', icon: Target },
  { tab: 'profile', label: 'Profile', desc: 'Identity, XP, stats & trophies', icon: User },
  { tab: 'settings', label: 'Settings', desc: 'Theme, App Lock, accounts & backups', icon: Settings },
];

interface QuickSearchModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: TabId) => void;
  onOpenShortcuts: () => void;
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  open,
  onClose,
  onNavigate,
  onOpenShortcuts,
}) => {
  const {
    state,
    startFocusSession,
    openWeeklyReview,
    openFinanceModal,
    setTheme,
    exportJson,
    lockApp,
    setNavigationTarget,
  } = useSoftHour();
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

  const quickActions = useMemo<SearchResult[]>(() => {
    const actions: SearchResult[] = [
      {
        id: 'act-focus-25',
        kind: 'Action',
        title: 'Start 25m focus session',
        subtitle: 'Launch Pomodoro sprint across QuietDay',
        tab: 'today',
        icon: Timer,
        action: () => startFocusSession({ minutes: 25, mode: 'focus' }),
      },
      {
        id: 'act-weekly-review',
        kind: 'Action',
        title: 'Open Weekly Review',
        subtitle: '7-day digest across habits, mood, focus & spend',
        tab: 'today',
        icon: CalendarRange,
        action: () => openWeeklyReview(),
      },
      {
        id: 'act-log-finance',
        kind: 'Action',
        title: 'Log finance entry',
        subtitle: 'Record expense, income, transfer, or loan',
        tab: 'finance',
        icon: Wallet,
        action: () => openFinanceModal(),
      },
      {
        id: 'act-shortcuts',
        kind: 'Action',
        title: 'Open Keyboard Shortcuts',
        subtitle: 'View search, navigation & reader keys',
        tab: 'today',
        icon: Keyboard,
        action: () => onOpenShortcuts(),
      },
      {
        id: 'act-export-json',
        kind: 'Action',
        title: 'Export JSON backup',
        subtitle: 'Download portable local backup file',
        tab: 'settings',
        icon: Download,
        action: () => exportJson(),
      },
    ];

    if (state.appLock?.enabled) {
      actions.push({
        id: 'act-lock-app',
        kind: 'Action',
        title: 'Lock QuietDay now',
        subtitle: 'Encrypt active memory and show lock screen',
        tab: 'today',
        icon: Lock,
        action: () => lockApp(),
      });
    }

    for (const theme of THEMES) {
      actions.push({
        id: `act-theme-${theme.id}`,
        kind: 'Action',
        title: `Switch theme: ${theme.name}`,
        subtitle: state.theme === theme.id ? 'Current theme' : 'Apply palette immediately',
        tab: 'settings',
        icon: Palette,
        action: () => setTheme(theme.id),
      });
    }

    return actions;
  }, [
    exportJson,
    lockApp,
    onOpenShortcuts,
    openFinanceModal,
    openWeeklyReview,
    setTheme,
    startFocusSession,
    state.appLock?.enabled,
    state.theme,
  ]);

  const results = useMemo<SearchResult[]>(() => {
    const raw = query.trim();
    const commandsOnly = raw.startsWith('>');
    const q = (commandsOnly ? raw.slice(1) : raw).trim().toLowerCase();

    if (!raw) {
      return [
        ...quickActions.slice(0, 4),
        ...PAGES.map((p) => ({
          id: `page-${p.tab}`,
          kind: 'Page' as const,
          title: p.label,
          subtitle: p.desc,
          tab: p.tab,
          icon: p.icon,
        })),
      ];
    }

    const hits: SearchResult[] = [];

    quickActions.forEach((act) => {
      if (
        !q ||
        act.title.toLowerCase().includes(q) ||
        (act.subtitle || '').toLowerCase().includes(q)
      ) {
        hits.push(act);
      }
    });

    if (commandsOnly) {
      return hits.slice(0, 24);
    }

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
          target: { tab: 'tasks', kind: 'task', itemId: t.id },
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
          target: { tab: 'calendar', kind: 'event', itemId: ev.id, date: ev.date },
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

    state.books.forEach((b) => {
      if (
        b.title.toLowerCase().includes(q) ||
        (b.author || '').toLowerCase().includes(q)
      ) {
        hits.push({
          id: `book-${b.id}`,
          kind: 'Book',
          title: b.title,
          subtitle: b.author
            ? `${b.author} · ${b.read}/${b.pages} pages`
            : `${b.read}/${b.pages} pages`,
          tab: 'books',
          icon: BookOpen,
          target: { tab: 'books', kind: 'book', itemId: b.id },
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
          target: { tab: 'journal', kind: 'journal', itemId: j.id, date: j.date },
        });
      }
    });

    state.visionGoals.forEach((g) => {
      if (g.title.toLowerCase().includes(q) || (g.quote || '').toLowerCase().includes(q)) {
        hits.push({
          id: `vgoal-${g.id}`,
          kind: 'Vision',
          title: g.title,
          subtitle: 'Vision goal',
          tab: 'vision',
          icon: Target,
          target: { tab: 'vision', kind: 'vision', itemId: g.id, query: 'goals' },
        });
      }
    });

    state.vision.forEach((v) => {
      if ((v.caption || '').toLowerCase().includes(q)) {
        hits.push({
          id: `vitem-${v.id}`,
          kind: 'Vision',
          title: v.caption || 'Vision card',
          subtitle: 'Vision board',
          tab: 'vision',
          icon: Target,
          target: { tab: 'vision', kind: 'vision', itemId: v.id, query: 'board' },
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
          target: {
            tab: 'finance',
            kind: 'finance',
            itemId: f.id,
            date: f.date,
            query: f.narration || f.person || f.date,
          },
        });
      }
    });

    return hits.slice(0, 24);
  }, [query, quickActions, state]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const handleSelect = (item: SearchResult) => {
    if (item.action) {
      item.action();
      onClose();
      return;
    }
    if (item.target) {
      setNavigationTarget(item.target);
    }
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
            placeholder="Search items or type > for quick actions…"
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
              No matches
            </p>
          )}
        </div>
      </div>
    </AnimatedModal>
  );
};
