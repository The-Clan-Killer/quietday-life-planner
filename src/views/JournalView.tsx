import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { JournalEntry, JournalFontId } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import { monthKeyOf, monthLabel } from '../utils/helpers';
import { extractHashtags } from '../utils/mediaUtils';
import { AnimatedModal, calmSpring, softEase } from '../components/MotionPrimitives';
import { getJournalFontDef, getJournalFontStyle, JournalFontSelect } from '../components/JournalFontSelect';
import {
  HeaderActions,
  HeaderPrimaryButton,
  HeaderViewSwitcher,
} from '../components/HeaderSlot';

type JournalTab = 'overview' | 'entries';

interface StarNode {
  tag: string;
  count: number;
  x: number;
  y: number;
  radius: number;
}

interface StarEdge {
  from: string;
  to: string;
  weight: number;
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const ConstellationOfThought: React.FC<{
  selectedTag: string | null;
  onSelectTag: (tag: string | null) => void;
}> = ({ selectedTag, onSelectTag }) => {
  const { state } = useSoftHour();

  const { nodes, edges } = useMemo(() => {
    const counts: Record<string, number> = {};
    const edgeMap: Record<string, StarEdge> = {};

    for (const j of state.journal) {
      const tags = extractHashtags(j.text);
      for (const t of tags) {
        counts[t] = (counts[t] || 0) + 1;
      }
      for (let i = 0; i < tags.length; i++) {
        for (let k = i + 1; k < tags.length; k++) {
          const [a, b] = [tags[i], tags[k]].sort();
          const key = `${a}__${b}`;
          if (!edgeMap[key]) edgeMap[key] = { from: a, to: b, weight: 0 };
          edgeMap[key].weight += 1;
        }
      }
    }

    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const W = 720;
    const H = 260;

    const starNodes: StarNode[] = entries.map(([tag, count], idx) => {
      const seed = hashStr(tag);
      const angle = idx * 2.39996 + (seed % 100) * 0.008;
      const maxRing = Math.min(entries.length, 16);
      const ringFactor = Math.sqrt((idx + 0.6) / Math.max(1, maxRing));
      const rx = 285 * ringFactor;
      const ry = 92 * ringFactor;
      const jitterX = ((seed % 21) - 10) * 1.1;
      const jitterY = (((seed >> 4) % 15) - 7) * 0.9;
      return {
        tag,
        count,
        x: Math.max(58, Math.min(W - 58, W / 2 + Math.cos(angle) * rx + jitterX)),
        y: Math.max(38, Math.min(H - 36, H / 2 + Math.sin(angle) * ry + jitterY)),
        radius: Math.min(18, 5.5 + Math.sqrt(count) * 4.2),
      };
    });

    return { nodes: starNodes, edges: Object.values(edgeMap) };
  }, [state.journal]);

  const bgStars = useMemo(() => {
    let seed = 77;
    const rand = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    return Array.from({ length: 42 }).map(() => ({
      x: rand() * 720,
      y: rand() * 260,
      r: 0.7 + rand() * 1.3,
      delay: rand() * 4,
    }));
  }, []);

  const connectedToSelected = useMemo(() => {
    const set = new Set<string>();
    if (!selectedTag) return set;
    set.add(selectedTag);
    for (const e of edges) {
      if (e.from === selectedTag) set.add(e.to);
      if (e.to === selectedTag) set.add(e.from);
    }
    return set;
  }, [selectedTag, edges]);

  return (
    <section
      className="relative overflow-hidden rounded-[22px] p-5 text-white border"
      style={{
        background: 'radial-gradient(ellipse at 50% 35%, #192248 0%, #0b1024 62%, #050814 100%)',
        borderColor: 'rgba(255,255,255,0.1)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-300" />
          <h2 className="font-display text-sm font-bold tracking-wide text-white/95">
            Constellation of Thought
          </h2>
          <span className="font-mono-num text-xs text-white/60">
            · {nodes.length} {nodes.length === 1 ? 'star' : 'stars'}
          </span>
        </div>
        {selectedTag && (
          <button
            type="button"
            onClick={() => onSelectTag(null)}
            className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/25 transition-colors cursor-pointer"
          >
            Clear #{selectedTag}
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {nodes.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-sm text-white/75">
            No tags
          </p>
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox="0 0 720 260"
            className="w-full min-w-[460px] h-auto block select-none"
            role="img"
            aria-label="Interactive hashtag star constellation"
          >
            <defs>
              <radialGradient id="starGlow">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
                <stop offset="40%" stopColor="#a5b4fc" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
              </radialGradient>
            </defs>

            {bgStars.map((s, i) => (
              <circle
                key={i}
                cx={s.x}
                cy={s.y}
                r={s.r}
                fill="#fff"
                opacity="0.32"
                className="hero-star"
                style={{ animationDelay: `${s.delay}s` }}
              />
            ))}

            {edges.map((e) => {
              const a = nodes.find((n) => n.tag === e.from);
              const b = nodes.find((n) => n.tag === e.to);
              if (!a || !b) return null;
              const isHighlighted =
                !selectedTag || e.from === selectedTag || e.to === selectedTag;
              return (
                <motion.line
                  key={`${e.from}-${e.to}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke="#a5b4fc"
                  strokeWidth={Math.min(2.6, 0.7 + e.weight * 0.45)}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{
                    pathLength: 1,
                    opacity: isHighlighted ? (selectedTag ? 0.8 : 0.34) : 0.08,
                  }}
                  transition={{ duration: 0.7, ease: softEase }}
                />
              );
            })}

            {nodes.map((n) => {
              const isSelected = selectedTag === n.tag;
              const isDim = selectedTag !== null && !connectedToSelected.has(n.tag);
              return (
                <motion.g
                  key={n.tag}
                  className="cursor-pointer"
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: isSelected ? 1.18 : 1, opacity: isDim ? 0.28 : 1 }}
                  whileHover={{ scale: 1.15 }}
                  transition={calmSpring}
                  style={{ transformOrigin: `${n.x}px ${n.y}px` }}
                  onClick={() => onSelectTag(n.tag)}
                >
                  <circle cx={n.x} cy={n.y} r={n.radius * 2.1} fill="url(#starGlow)" />
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={Math.max(4, n.radius * 0.48)}
                    fill={isSelected ? '#fde68a' : '#ffffff'}
                  />
                  <text
                    x={n.x}
                    y={n.y + Math.max(14, n.radius * 0.72 + 12)}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight={isSelected ? '700' : '500'}
                    fill={isSelected ? '#fde68a' : 'rgba(255,255,255,0.88)'}
                  >
                    #{n.tag} ({n.count})
                  </text>
                </motion.g>
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
};

export const JournalView: React.FC = () => {
  const {
    state,
    addJournal,
    updateJournalEntry,
    deleteJournalEntry,
    navigationTarget,
    clearNavigationTarget,
    requestConfirm,
    toast,
  } = useSoftHour();

  const [activeTab, setActiveTab] = useState<JournalTab>('overview');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [entryText, setEntryText] = useState('');
  const [entryFont, setEntryFont] = useState<JournalFontId | undefined>(undefined);
  const [showReset, setShowReset] = useState(false);
  const [sr1, setSr1] = useState('');
  const [sr2, setSr2] = useState('');
  const [sr3, setSr3] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');

  useEffect(() => {
    if (!navigationTarget || navigationTarget.tab !== 'journal' || navigationTarget.kind !== 'journal') {
      return;
    }
    const { id, date, query } = navigationTarget;
    clearNavigationTarget(id);
    setActiveTab('entries');
    setSelectedTag(null);
    setSelectedMonth(date ? monthKeyOf(date) : 'all');
    setSearchQuery(date || query || '');
  }, [clearNavigationTarget, navigationTarget]);

  const composerFontStyle = getJournalFontStyle(entryFont, state.journalFont, 14, '1.65');

  const uniqueTags = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const j of state.journal) {
      for (const t of extractHashtags(j.text)) {
        counts[t] = (counts[t] || 0) + 1;
      }
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [state.journal]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const j of state.journal) {
      const ym = monthKeyOf(j.date);
      if (ym) set.add(ym);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [state.journal]);

  const sortedEntries = useMemo(
    () => [...state.journal].sort((a, b) => b.date.localeCompare(a.date)),
    [state.journal]
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedEntries.filter((j) => {
      if (selectedTag && !extractHashtags(j.text).includes(selectedTag)) return false;
      if (selectedMonth !== 'all' && monthKeyOf(j.date) !== selectedMonth) return false;
      if (q) {
        const hay = `${j.text} ${j.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sortedEntries, selectedTag, selectedMonth, searchQuery]);

  const groupedByMonth = useMemo(() => {
    const map = new Map<string, JournalEntry[]>();
    for (const entry of filteredEntries) {
      const ym = monthKeyOf(entry.date) || 'other';
      const arr = map.get(ym) || [];
      arr.push(entry);
      map.set(ym, arr);
    }
    return Array.from(map.entries()).sort(([a], [b]) => b.localeCompare(a));
  }, [filteredEntries]);

  const openNewModal = () => {
    setEditingEntry(null);
    setEntryText('');
    setEntryFont(undefined);
    setShowReset(false);
    setModalOpen(true);
  };

  const openEditModal = (entry: JournalEntry) => {
    setEditingEntry(entry);
    setEntryText(entry.text);
    setEntryFont(entry.font);
    setShowReset(false);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryText.trim()) {
      toast('Write something first', 'warn');
      return;
    }
    if (editingEntry) {
      updateJournalEntry(editingEntry.id, entryText, entryFont ?? null);
    } else {
      addJournal(entryText, 5, undefined, entryFont);
    }
    setEntryText('');
    setEntryFont(undefined);
    setEditingEntry(null);
    setModalOpen(false);
  };

  const handleSundaySave = () => {
    const combined = `What went well: ${sr1.trim() || '—'}\nWhat can wait: ${
      sr2.trim() || '—'
    }\nWhat's next: ${sr3.trim() || '—'}`;
    addJournal(combined, 15, undefined, entryFont);
    setSr1('');
    setSr2('');
    setSr3('');
    setEntryFont(undefined);
    setShowReset(false);
    setModalOpen(false);
  };

  const handleStarSelect = (tag: string | null) => {
    if (!tag) {
      setSelectedTag(null);
      return;
    }
    setSelectedTag(tag);
    setActiveTab('entries');
  };

  const hasFilters = Boolean(selectedTag || searchQuery.trim() || selectedMonth !== 'all');
  const clearFilters = () => {
    setSelectedTag(null);
    setSearchQuery('');
    setSelectedMonth('all');
  };

  return (
    <div className="flex flex-col gap-4">
      <HeaderViewSwitcher
        ariaLabel="Journal sections"
        value={activeTab}
        onChange={setActiveTab}
        options={[
          { id: 'overview', label: 'Overview' },
          { id: 'entries', label: 'Past Entries', count: state.journal.length },
        ]}
      />
      <HeaderActions>
        <JournalFontSelect variant="surface" compactMobile />
        <HeaderPrimaryButton
          label="New journal"
          icon={<Plus className="h-4 w-4" />}
          onClick={openNewModal}
        />
      </HeaderActions>

      <AnimatePresence mode="wait">
        {activeTab === 'overview' ? (
          <motion.div
            key="overview"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: softEase }}
            className="flex flex-col gap-5"
          >
            {/* Constellation of Thought */}
            <ConstellationOfThought selectedTag={selectedTag} onSelectTag={handleStarSelect} />

            {/* Quiet Summary Strip */}
            <section className="soft-card p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-0 sm:divide-x" style={{ borderColor: 'var(--border)' }}>
              <div className="sm:pr-5">
                <div className="text-xs" style={{ color: 'var(--muted)' }}>
                  Total entries
                </div>
                <div className="font-mono-num text-2xl font-bold mt-1" style={{ color: 'var(--text)' }}>
                  {state.journal.length}
                </div>
              </div>
              <div className="sm:px-5" style={{ borderColor: 'var(--border)' }}>
                <div className="text-xs" style={{ color: 'var(--muted)' }}>
                  Unique hashtags
                </div>
                <div className="font-mono-num text-2xl font-bold mt-1" style={{ color: 'var(--text)' }}>
                  {uniqueTags.length}
                </div>
              </div>
              <div className="sm:pl-5 flex items-center justify-between gap-3" style={{ borderColor: 'var(--border)' }}>
                <div>
                  <div className="text-xs" style={{ color: 'var(--muted)' }}>
                    Latest reflection
                  </div>
                  <div className="font-mono-num text-base font-bold mt-1" style={{ color: 'var(--text)' }}>
                    {sortedEntries[0]?.date || '—'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('entries')}
                  className="soft-btn-ghost !text-xs !px-3 !py-1.5 whitespace-nowrap shrink-0"
                >
                  Open archive
                </button>
              </div>
            </section>

            {/* Popular hashtags quick jump */}
            {uniqueTags.length > 0 && (
              <section className="soft-card p-5">
                <div className="flex items-center justify-between mb-2.5">
                  <h2 className="section-label">Themes & hashtags</h2>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  {uniqueTags.slice(0, 14).map(([tag, count]) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleStarSelect(tag)}
                      className="text-sm font-medium cursor-pointer hover:underline transition-opacity inline-flex items-baseline gap-1"
                      style={{ color: 'var(--accent)' }}
                    >
                      <span>#{tag}</span>
                      <span className="font-mono-num text-xs" style={{ color: 'var(--muted)' }}>
                        {count}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="entries"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: softEase }}
            className="flex flex-col gap-5"
          >
            {/* Archive toolbar: Search + Month dropdown + Hashtag filter */}
            <section className="soft-card p-4 flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1 min-w-0">
                  <Search
                    className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--muted)' }}
                  />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search reflections, dates, or #hashtags..."
                    className="soft-input w-full !pl-9"
                    aria-label="Search past journal entries"
                  />
                </div>

                {availableMonths.length > 0 && (
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="soft-input sm:w-48 shrink-0"
                    aria-label="Filter by month"
                  >
                    <option value="all">All months</option>
                    {availableMonths.map((ym) => (
                      <option key={ym} value={ym}>
                        {monthLabel(ym)}
                      </option>
                    ))}
                  </select>
                )}

                {hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="soft-btn-ghost !text-xs whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1"
                  >
                    <X className="h-3.5 w-3.5" />
                    Clear
                  </button>
                )}
              </div>

              {uniqueTags.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 border-t text-xs" style={{ borderColor: 'var(--border)' }}>
                  <span style={{ color: 'var(--muted)' }}>Hashtags:</span>
                  {uniqueTags.slice(0, 12).map(([tag, count]) => {
                    const active = selectedTag === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSelectedTag(active ? null : tag)}
                        className="cursor-pointer transition-colors hover:underline inline-flex items-baseline gap-1 whitespace-nowrap"
                        style={{
                          color: active ? 'var(--accent)' : 'var(--text)',
                          fontWeight: active ? 700 : 500,
                        }}
                      >
                        <span>#{tag}</span>
                        <span className="font-mono-num text-[11px]" style={{ color: 'var(--muted)' }}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Month-grouped Past Entries */}
            {groupedByMonth.length > 0 ? (
              <div className="flex flex-col gap-5">
                {groupedByMonth.map(([ym, entries]) => (
                  <section key={ym} className="soft-card p-5">
                    <div
                      className="flex items-center justify-between gap-2 pb-3 mb-1 border-b"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <h2 className="font-display text-sm font-bold tracking-tight" style={{ color: 'var(--text)' }}>
                        {ym === 'other' ? 'Earlier' : monthLabel(ym)}
                      </h2>
                      <span className="font-mono-num text-xs" style={{ color: 'var(--muted)' }}>
                        {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
                      </span>
                    </div>

                    <div className="flex flex-col">
                      <AnimatePresence mode="popLayout">
                        {entries.map((j) => {
                          const tags = extractHashtags(j.text);
                          const entryFontStyle = getJournalFontStyle(
                            j.font,
                            state.journalFont,
                            14,
                            '1.65'
                          );
                          const customFontLabel =
                            j.font && j.font !== state.journalFont
                              ? getJournalFontDef(j.font).label
                              : null;
                          return (
                            <motion.article
                              key={j.id}
                              layout
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -6 }}
                              transition={calmSpring}
                              className="group py-4 border-b last:border-b-0 flex flex-col gap-1.5"
                              style={{ borderColor: 'var(--border)' }}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                                  <span
                                    className="font-mono-num text-xs font-medium"
                                    style={{ color: 'var(--muted)' }}
                                  >
                                    {j.date}
                                  </span>
                                  {customFontLabel && (
                                    <span
                                      className="text-xs"
                                      style={{ color: 'var(--muted)' }}
                                    >
                                      · {customFontLabel}
                                    </span>
                                  )}
                                  {tags.map((t) => (
                                    <button
                                      key={t}
                                      type="button"
                                      onClick={() => setSelectedTag(selectedTag === t ? null : t)}
                                      className="text-xs font-medium cursor-pointer hover:underline"
                                      style={{ color: 'var(--accent)' }}
                                    >
                                      #{t}
                                    </button>
                                  ))}
                                </div>

                                <div className="flex items-center gap-1 shrink-0 sm:opacity-75 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(j)}
                                    aria-label={`Edit entry from ${j.date}`}
                                    title="Edit entry"
                                    className="soft-btn-ghost !p-1.5"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      requestConfirm({
                                        title: 'Delete journal entry?',
                                        message: `Remove your reflection from ${j.date}?`,
                                        confirmLabel: 'Delete',
                                        destructive: true,
                                        onConfirm: () => deleteJournalEntry(j.id),
                                      })
                                    }
                                    aria-label={`Delete entry from ${j.date}`}
                                    title="Delete entry"
                                    className="soft-btn-ghost soft-btn-danger !p-1.5"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>

                              <p
                                className="text-sm leading-relaxed whitespace-pre-line"
                                style={{ color: 'var(--text)', ...entryFontStyle }}
                              >
                                {j.text}
                              </p>
                            </motion.article>
                          );
                        })}
                      </AnimatePresence>
                    </div>
                  </section>
                ))}
              </div>
            ) : (
              <section className="soft-card p-8 flex flex-col items-center justify-center text-center gap-3">
                <p className="text-sm" style={{ color: 'var(--muted)' }}>
                  {hasFilters ? 'No matches' : 'No entries'}
                </p>
                {hasFilters ? (
                  <button type="button" onClick={clearFilters} className="soft-btn-ghost text-xs">
                    Clear filters
                  </button>
                ) : (
                  <button type="button" onClick={openNewModal} className="soft-btn-primary text-xs">
                    Write first entry
                  </button>
                )}
              </section>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Shared New / Edit Journal Modal */}
      <AnimatedModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingEntry(null);
        }}
        title={editingEntry ? `Edit entry · ${editingEntry.date}` : 'New journal entry'}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs" style={{ color: 'var(--muted)' }}>
              {editingEntry ? editingEntry.date : 'Entry font'}
            </span>
            <JournalFontSelect
              variant="surface"
              size="xs"
              value={entryFont}
              onChange={setEntryFont}
              allowDefaultOption
              ariaLabel="Font for this entry"
            />
          </div>
          <textarea
            value={entryText}
            onChange={(e) => setEntryText(e.target.value)}
            placeholder="What's on your mind? Try adding #calm or #wins…"
            rows={6}
            className="soft-input w-full resize-y min-h-[140px]"
            style={composerFontStyle}
            autoFocus
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            {!editingEntry ? (
              <button
                type="button"
                onClick={() => setShowReset((prev) => !prev)}
                className="soft-btn-ghost inline-flex items-center gap-1.5"
              >
                <span>Sunday Reset</span>
                <motion.span
                  animate={{ rotate: showReset ? 180 : 0 }}
                  transition={calmSpring}
                  className="inline-flex"
                >
                  <ChevronDown className="h-4 w-4" />
                </motion.span>
              </button>
            ) : (
              <span className="text-xs font-mono-num" style={{ color: 'var(--muted)' }}>
                {editingEntry.date}
              </span>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setEditingEntry(null);
                }}
                className="soft-btn-ghost"
              >
                Cancel
              </button>
              <button type="submit" className="soft-btn-primary">
                {editingEntry ? 'Save changes' : 'Save entry'}
              </button>
            </div>
          </div>
        </form>

        {!editingEntry && (
          <AnimatePresence initial={false}>
            {showReset && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25, ease: softEase }}
                className="overflow-hidden"
              >
                <div
                  className="mt-4 rounded-2xl p-4 flex flex-col gap-3"
                  style={{ background: 'var(--surface-2)' }}
                >
                  <div>
                    <h3 className="font-display text-sm font-bold" style={{ color: 'var(--text)' }}>
                      Sunday Reset
                    </h3>
                  </div>
                  <textarea
                    value={sr1}
                    onChange={(e) => setSr1(e.target.value)}
                    placeholder="What went well this week?"
                    rows={2}
                    className="soft-input w-full resize-y"
                    style={{ background: 'var(--card)' }}
                  />
                  <textarea
                    value={sr2}
                    onChange={(e) => setSr2(e.target.value)}
                    placeholder="What can wait?"
                    rows={2}
                    className="soft-input w-full resize-y"
                    style={{ background: 'var(--card)' }}
                  />
                  <textarea
                    value={sr3}
                    onChange={(e) => setSr3(e.target.value)}
                    placeholder="What's next?"
                    rows={2}
                    className="soft-input w-full resize-y"
                    style={{ background: 'var(--card)' }}
                  />
                  <div className="flex justify-end">
                    <button type="button" onClick={handleSundaySave} className="soft-btn-primary">
                      Finish reset
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </AnimatedModal>
    </div>
  );
};
