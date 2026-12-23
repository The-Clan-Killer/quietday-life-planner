import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { BookOpen, Minus, Plus } from 'lucide-react';
import type {
  Book,
  CurrencyCode,
  FinanceCategory,
  FinanceEntry,
  JournalEntry,
  VisionCenter,
  VisionItem,
} from '../types/softhour';
import { catName, entryYourExpense, fmtCurrency } from '../utils/helpers';
import { extractHashtags } from '../utils/mediaUtils';
import { calmSpring } from './MotionPrimitives';

/* ---------------- 1. One-Rack Mini Library Shelf ---------------- */

const SPINE_COLORS = [
  '#4d7c6f',
  '#4b6b94',
  '#7a6394',
  '#a88246',
  '#b56e58',
  '#5d7b7d',
  '#6b7b56',
  '#8c5a67',
];

function spineTone(title: string, idx: number): string {
  let hash = idx;
  for (let i = 0; i < title.length; i++) hash += title.charCodeAt(i);
  return SPINE_COLORS[hash % SPINE_COLORS.length];
}

export const MiniLibraryRack: React.FC<{
  books: Book[];
  todayPages: number;
  onUpdateRead: (id: string, pages: number) => void;
  onOpenBooks: () => void;
  onOpenBook?: (book: Book) => void;
}> = ({ books, todayPages, onUpdateRead, onOpenBooks, onOpenBook }) => {
  const rackBooks = useMemo(() => books.slice(0, 8), [books]);
  const lastTapRef = useRef<{ id: string; time: number } | null>(null);

  const defaultId = useMemo(() => {
    if (!books.length) return '';
    const inProgress = books
      .filter((b) => b.pages > 0 && b.read < b.pages)
      .sort((a, b) => b.read / b.pages - a.read / a.pages);
    return (inProgress[0] || books[0]).id;
  }, [books]);

  const [selectedId, setSelectedId] = useState<string>('');
  const activeBook =
    books.find((b) => b.id === selectedId) ||
    books.find((b) => b.id === defaultId) ||
    books[0] ||
    null;

  const handleSpineClick = (book: Book) => {
    const now = Date.now();
    if (
      onOpenBook &&
      lastTapRef.current &&
      lastTapRef.current.id === book.id &&
      now - lastTapRef.current.time < 340
    ) {
      lastTapRef.current = null;
      setSelectedId(book.id);
      onOpenBook(book);
      return;
    }
    lastTapRef.current = { id: book.id, time: now };
    setSelectedId(book.id);
  };

  if (!activeBook) {
    return (
      <div className="flex flex-col items-start gap-3 py-1">
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Your wooden shelf rack is empty. Add your first book to track pages right from Today.
        </p>
        <button type="button" onClick={onOpenBooks} className="soft-btn-primary !text-xs">
          Open Library
        </button>
      </div>
    );
  }

  const pct =
    activeBook.pages > 0
      ? Math.min(100, Math.round((activeBook.read / activeBook.pages) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-3.5">
      {/* Single cozy wooden shelf rack */}
      <div className="relative pt-3 pb-0.5 px-2.5 rounded-xl" style={{ background: 'var(--surface-2)' }}>
        <div className="flex items-end justify-start gap-1.5 min-h-[104px] overflow-x-auto pb-0.5">
          {rackBooks.map((book, idx) => {
            const isSelected = book.id === activeBook.id;
            const bPct = book.pages > 0 ? Math.min(100, Math.round((book.read / book.pages) * 100)) : 0;
            const heightPx = 76 + ((idx * 13 + book.title.length * 3) % 24);
            const widthPx = Math.max(24, Math.min(34, 22 + Math.round((book.pages || 200) / 36)));
            const color = spineTone(book.title, idx);
            return (
              <motion.button
                key={book.id}
                type="button"
                onClick={() => handleSpineClick(book)}
                whileHover={{ y: -5 }}
                animate={{ y: isSelected ? -6 : 0 }}
                transition={calmSpring}
                title={`${book.title} · ${book.read}/${book.pages} pages (${bPct}%) · Double-tap to read`}
                aria-label={`Select ${book.title}. Double-tap to open.`}
                className="relative shrink-0 rounded-t-[4px] rounded-b-[1px] flex flex-col items-center justify-between py-1.5 px-0.5 cursor-pointer text-white select-none border-x border-t"
                style={{
                  width: `${widthPx}px`,
                  height: `${heightPx}px`,
                  background: `linear-gradient(90deg, color-mix(in srgb, ${color} 82%, #000) 0%, ${color} 32%, color-mix(in srgb, ${color} 90%, #fff) 65%, color-mix(in srgb, ${color} 78%, #000) 100%)`,
                  borderColor: isSelected ? '#ffffff' : 'rgba(255,255,255,0.18)',
                  boxShadow: isSelected ? '0 8px 16px rgba(0,0,0,0.28)' : '0 2px 5px rgba(0,0,0,0.18)',
                }}
              >
                <span className="h-[1px] w-3 bg-white/45 rounded-full shrink-0" />
                <span
                  className="text-[8.5px] font-bold tracking-tight leading-none overflow-hidden text-ellipsis whitespace-nowrap max-h-[60px]"
                  style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                >
                  {book.title}
                </span>
                <span className="h-[3px] w-3 rounded-full overflow-hidden bg-black/25 shrink-0">
                  <span
                    className="block h-full bg-white/90"
                    style={{ width: `${bPct}%` }}
                  />
                </span>
              </motion.button>
            );
          })}
          {books.length > 8 && (
            <button
              type="button"
              onClick={onOpenBooks}
              className="self-center ml-1 text-[11px] font-mono-num shrink-0 cursor-pointer hover:underline"
              style={{ color: 'var(--muted)' }}
            >
              +{books.length - 8}
            </button>
          )}
        </div>
        {/* Wooden shelf ledge */}
        <div
          aria-hidden="true"
          className="h-2.5 -mx-2.5 rounded-b-xl border-t"
          style={{
            background: 'linear-gradient(180deg, #9c6f46 0%, #6f4c2e 100%)',
            borderColor: '#b98b5f',
          }}
        />
      </div>

      {/* Selected book progress, Read button & quick ±10 page controls */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <div className="text-sm font-bold truncate" style={{ color: 'var(--text)' }}>
              {activeBook.title}
            </div>
            <div className="text-xs truncate" style={{ color: 'var(--muted)' }}>
              {activeBook.author || 'Untitled author'}
              {activeBook.source === 'pdf' ? ' · PDF' : ''}
            </div>
          </div>
          {onOpenBook && (
            <button
              type="button"
              onClick={() => onOpenBook(activeBook)}
              className="soft-btn-primary !px-2.5 !py-1.5 !text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              aria-label={`Read ${activeBook.title}`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Read</span>
            </button>
          )}
        </div>

        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--surface-2)' }}>
          <div
            className="h-full rounded-full transition-[width] duration-300"
            style={{
              width: `${pct}%`,
              background: spineTone(activeBook.title, rackBooks.indexOf(activeBook) >= 0 ? rackBooks.indexOf(activeBook) : 0),
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="font-mono-num text-[11px] truncate" style={{ color: 'var(--muted)' }}>
            {activeBook.read} / {activeBook.pages} pp · {pct}%
            {todayPages > 0 ? ` · +${todayPages} today` : ''}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onUpdateRead(activeBook.id, Math.max(0, activeBook.read - 10))}
              disabled={activeBook.read <= 0}
              className="soft-btn-ghost !px-2 !py-1 !text-xs font-mono-num inline-flex items-center gap-0.5 disabled:opacity-40"
              aria-label="Subtract 10 pages"
            >
              <Minus className="h-3 w-3" />
              10
            </button>
            <button
              type="button"
              onClick={() => onUpdateRead(activeBook.id, Math.min(activeBook.pages, activeBook.read + 10))}
              disabled={activeBook.read >= activeBook.pages}
              className="soft-btn-ghost border !px-2 !py-1 !text-xs font-mono-num inline-flex items-center gap-0.5 disabled:opacity-40"
              style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
              aria-label="Add 10 pages"
            >
              <Plus className="h-3 w-3" />
              10
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------------- 2. Mini Constellation of Thought ---------------- */

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export const MiniConstellationGraph: React.FC<{
  entries: JournalEntry[];
  onOpenJournal: () => void;
}> = ({ entries, onOpenJournal }) => {
  const [hoveredTag, setHoveredTag] = useState<string | null>(null);

  const { nodes, edges } = useMemo(() => {
    const counts: Record<string, number> = {};
    const edgeMap: Record<string, { from: string; to: string; weight: number }> = {};

    for (const j of entries) {
      const tags = extractHashtags(j.text);
      for (const t of tags) counts[t] = (counts[t] || 0) + 1;
      for (let i = 0; i < tags.length; i++) {
        for (let k = i + 1; k < tags.length; k++) {
          const [a, b] = [tags[i], tags[k]].sort();
          const key = `${a}__${b}`;
          if (!edgeMap[key]) edgeMap[key] = { from: a, to: b, weight: 0 };
          edgeMap[key].weight += 1;
        }
      }
    }

    const sorted = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12);

    const W = 280;
    const H = 152;
    const starNodes = sorted.map(([tag, count], idx) => {
      const seed = hashStr(tag);
      const angle = idx * 2.39996 + (seed % 80) * 0.01;
      const ring = Math.sqrt((idx + 0.6) / Math.max(1, sorted.length));
      return {
        tag,
        count,
        x: Math.max(26, Math.min(W - 26, W / 2 + Math.cos(angle) * (104 * ring))),
        y: Math.max(22, Math.min(H - 22, H / 2 + Math.sin(angle) * (54 * ring))),
        r: Math.min(7, 2.8 + Math.sqrt(count) * 1.6),
      };
    });

    const nodeSet = new Set(starNodes.map((n) => n.tag));
    const starEdges = Object.values(edgeMap).filter(
      (e) => nodeSet.has(e.from) && nodeSet.has(e.to)
    );
    return { nodes: starNodes, edges: starEdges };
  }, [entries]);

  const hovered = nodes.find((n) => n.tag === hoveredTag) || null;

  return (
    <div
      className="relative rounded-xl overflow-hidden cursor-pointer select-none"
      onClick={onOpenJournal}
      style={{
        background: 'radial-gradient(ellipse at 50% 35%, #1d2856 0%, #0b1024 65%, #060916 100%)',
        height: '152px',
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenJournal();
        }
      }}
      aria-label="Open Journal Constellation of Thought"
    >
      {nodes.length === 0 ? (
        <div className="h-full flex flex-col items-center justify-center px-4 text-center">
          <p className="text-xs text-white/80">
            Add <span className="font-mono text-indigo-300">#hashtags</span> in your journal to light up stars.
          </p>
        </div>
      ) : (
        <>
          <svg viewBox="0 0 280 152" className="w-full h-full block">
            <defs>
              <radialGradient id="miniStarGlow">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
                <stop offset="45%" stopColor="#a5b4fc" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
              </radialGradient>
            </defs>

            {edges.map((e) => {
              const a = nodes.find((n) => n.tag === e.from);
              const b = nodes.find((n) => n.tag === e.to);
              if (!a || !b) return null;
              const active = !hoveredTag || e.from === hoveredTag || e.to === hoveredTag;
              return (
                <line
                  key={`${e.from}-${e.to}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke="#a5b4fc"
                  strokeWidth={1.1}
                  opacity={active ? (hoveredTag ? 0.78 : 0.34) : 0.1}
                />
              );
            })}

            {nodes.map((n, i) => {
              const isHov = hoveredTag === n.tag;
              const showShortLabel = i < 4 || isHov;
              return (
                <g
                  key={n.tag}
                  onMouseEnter={() => setHoveredTag(n.tag)}
                  onMouseLeave={() => setHoveredTag(null)}
                >
                  <circle cx={n.x} cy={n.y} r={n.r * 2.4} fill="url(#miniStarGlow)" />
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={isHov ? n.r * 0.95 : n.r * 0.7}
                    fill={isHov ? '#fde68a' : '#ffffff'}
                  />
                  {showShortLabel && (
                    <text
                      x={n.x}
                      y={n.y + n.r + 9}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight={isHov ? '700' : '500'}
                      fill={isHov ? '#fde68a' : 'rgba(255,255,255,0.78)'}
                    >
                      #{n.tag}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {hovered && (
            <div className="pointer-events-none absolute top-2 left-2 rounded-lg bg-black/75 text-white px-2 py-1 text-[11px] font-medium backdrop-blur-sm">
              #{hovered.tag} · <span className="font-mono-num">{hovered.count}</span>
            </div>
          )}
        </>
      )}
    </div>
  );
};

/* ---------------- 3. Mini Finance Radial Wheel (Tooltip-Only Legend) ---------------- */

type WheelTab = 'expense' | 'income' | 'investment';

const WEDGE_PALETTE = [
  '#ef6b51',
  '#ee9a36',
  '#f7c948',
  '#9fb86d',
  '#6d9e70',
  '#74cbe0',
  '#879cd8',
  '#83597a',
  '#e07b8f',
  '#58a6a6',
];

const MINI_WHEEL_SIZE = 200;
const MINI_CX = MINI_WHEEL_SIZE / 2;
const MINI_CY = MINI_WHEEL_SIZE / 2;
const MINI_MAX_R = 86;

function polar(radius: number, rad: number) {
  return { x: MINI_CX + radius * Math.cos(rad), y: MINI_CY + radius * Math.sin(rad) };
}

function wedgePath(radius: number, startRad: number, endRad: number): string {
  if (radius <= 0.5) return '';
  const sweep = endRad - startRad;
  if (sweep >= Math.PI * 2 - 0.001) {
    return `M ${MINI_CX} ${MINI_CY - radius} A ${radius} ${radius} 0 1 1 ${MINI_CX} ${MINI_CY + radius} A ${radius} ${radius} 0 1 1 ${MINI_CX} ${MINI_CY - radius} Z`;
  }
  const p1 = polar(radius, startRad);
  const p2 = polar(radius, endRad);
  const large = sweep > Math.PI ? 1 : 0;
  return `M ${MINI_CX} ${MINI_CY} L ${p1.x} ${p1.y} A ${radius} ${radius} 0 ${large} 1 ${p2.x} ${p2.y} Z`;
}

export const MiniFinanceWheel: React.FC<{
  monthEntries: FinanceEntry[];
  categories: Record<'income' | 'expense', FinanceCategory[]>;
  currency?: CurrencyCode;
}> = ({ monthEntries, categories, currency = 'USD' }) => {
  const [tab, setTab] = useState<WheelTab>('expense');
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const { slices, total } = useMemo(() => {
    const map = new Map<string, { label: string; amount: number }>();
    for (const f of monthEntries) {
      if (tab === 'expense' && f.type === 'expense') {
        const amt = entryYourExpense(f);
        if (amt <= 0) continue;
        const k = f.category || 'other_ex';
        const prev = map.get(k);
        if (prev) prev.amount += amt;
        else map.set(k, { label: catName('expense', k, categories), amount: amt });
      } else if (tab === 'income' && f.type === 'income') {
        const amt = Number(f.amount) || 0;
        if (amt <= 0) continue;
        const k = f.category || 'other_in';
        const prev = map.get(k);
        if (prev) prev.amount += amt;
        else map.set(k, { label: catName('income', k, categories), amount: amt });
      } else if (tab === 'investment' && f.type === 'investment') {
        const amt = Number(f.amount) || 0;
        if (amt <= 0) continue;
        const lbl = (f.toAccount || f.narration || 'General').trim();
        const k = lbl.toLowerCase();
        const prev = map.get(k);
        if (prev) prev.amount += amt;
        else map.set(k, { label: lbl, amount: amt });
      }
    }
    const sorted = Array.from(map.entries())
      .map(([key, v]) => ({ key, ...v }))
      .sort((a, b) => b.amount - a.amount);
    const sum = sorted.reduce((s, x) => s + x.amount, 0);
    const maxVal = sorted[0]?.amount || 0;
    return {
      total: sum,
      slices: sorted.map((item, idx) => ({
        ...item,
        pct: sum > 0 ? Math.round((item.amount / sum) * 100) : 0,
        color: WEDGE_PALETTE[idx % WEDGE_PALETTE.length],
        normRadius: maxVal > 0 ? Math.min(1, Math.max(0.24, Math.sqrt(item.amount / maxVal))) : 0,
      })),
    };
  }, [monthEntries, categories, tab]);

  const focused = slices.find((s) => s.key === activeKey) || null;
  const sectorCount = slices.length >= 3 ? slices.length : 8;
  const startOffset = -Math.PI / 2;

  return (
    <div className="flex flex-col items-center gap-2.5">
      {/* Compact category mode switcher */}
      <div
        className="inline-flex items-center gap-0.5 p-0.5 rounded-lg"
        style={{ background: 'var(--surface-2)' }}
        role="tablist"
        aria-label="Finance mini wheel view"
      >
        {(['expense', 'income', 'investment'] as WheelTab[]).map((id) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(id);
                setActiveKey(null);
              }}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold capitalize cursor-pointer whitespace-nowrap transition-colors"
              style={
                active
                  ? { background: 'var(--card)', color: 'var(--text)', boxShadow: '0 1px 2px rgba(0,0,0,0.06)' }
                  : { color: 'var(--muted)' }
              }
            >
              {id === 'expense' ? 'Expenses' : id === 'income' ? 'Income' : 'Invest'}
            </button>
          );
        })}
      </div>

      {/* Concentric radial wedge chart + tooltip-only legend */}
      <div className="relative w-[200px] h-[200px] select-none">
        <svg viewBox={`0 0 ${MINI_WHEEL_SIZE} ${MINI_WHEEL_SIZE}`} className="w-full h-full block">
          {/* Concentric guide rings */}
          {[1, 2, 3, 4, 5].map((rIdx) => (
            <circle
              key={rIdx}
              cx={MINI_CX}
              cy={MINI_CY}
              r={(MINI_MAX_R * rIdx) / 5}
              fill="none"
              stroke="var(--border)"
              strokeWidth={1}
            />
          ))}

          {/* Divider spokes */}
          {Array.from({ length: sectorCount }).map((_, i) => {
            const ang = startOffset + (i * Math.PI * 2) / sectorCount;
            const edge = polar(MINI_MAX_R, ang);
            return (
              <line
                key={i}
                x1={MINI_CX}
                y1={MINI_CY}
                x2={edge.x}
                y2={edge.y}
                stroke="var(--border)"
                strokeWidth={1}
                opacity={0.7}
              />
            );
          })}

          {/* Wedges */}
          {slices.map((slice, idx) => {
            const step = (Math.PI * 2) / Math.max(1, slices.length);
            const a0 = startOffset + idx * step;
            const a1 = a0 + step;
            const isActive = activeKey === slice.key;
            const isDim = activeKey !== null && !isActive;
            const r = slice.normRadius * MINI_MAX_R;
            return (
              <path
                key={slice.key}
                d={wedgePath(r, a0, a1)}
                fill={slice.color}
                stroke="var(--card)"
                strokeWidth={1.5}
                opacity={isDim ? 0.35 : 0.94}
                className="cursor-pointer transition-opacity duration-150"
                onMouseEnter={() => setActiveKey(slice.key)}
                onMouseLeave={() => setActiveKey(null)}
                onClick={() => setActiveKey((prev) => (prev === slice.key ? null : slice.key))}
              />
            );
          })}

          {/* Crisp center cap */}
          <circle cx={MINI_CX} cy={MINI_CY} r={20} fill="var(--card)" stroke="var(--border)" strokeWidth={1} />
          <text
            x={MINI_CX}
            y={MINI_CY + 3}
            textAnchor="middle"
            fontSize="9"
            fontWeight="700"
            fill="var(--text)"
            className="font-mono-num"
          >
            {total > 0
              ? fmtCurrency(total, currency, { round: true })
              : fmtCurrency(0, currency, { round: true })}
          </text>
        </svg>

        {/* Tooltip-only category legend on hover / tap */}
        {focused && (
          <div
            className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shadow-md border"
            style={{
              background: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ background: focused.color }}
            />
            <span>{focused.label}</span>
            <span className="font-mono-num font-bold">
              {fmtCurrency(focused.amount, currency)}
            </span>
            <span className="font-mono-num" style={{ color: 'var(--muted)' }}>
              {focused.pct}%
            </span>
          </div>
        )}
      </div>

      <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
        {slices.length > 0 ? 'Hover or tap a wedge for category details' : 'No entries logged this month'}
      </span>
    </div>
  );
};

/* ---------------- 4. Small Connected Vision Radial Graph ---------------- */

export const MiniVisionGraph: React.FC<{
  vision: VisionItem[];
  center: VisionCenter;
  onOpenVision: () => void;
}> = ({ vision, center, onOpenVision }) => {
  const { nodes, edges } = useMemo(() => {
    const W = 280;
    const H = 156;
    const cx = W / 2;
    const cy = H / 2;

    const validIds = new Set(vision.map((v) => v.id));
    const roots = vision.filter((v) => !v.parentId || !validIds.has(v.parentId)).slice(0, 7);
    const placed = new Map<string, { x: number; y: number; depth: number; label: string }>();
    placed.set('__center__', { x: cx, y: cy, depth: 0, label: center.name || 'My Life' });

    const outEdges: { id: string; x1: number; y1: number; x2: number; y2: number; depth: number }[] = [];

    roots.forEach((root, idx) => {
      const step = (Math.PI * 2) / Math.max(1, roots.length);
      const ang = -Math.PI / 2 + idx * step;
      const rx = 86;
      const ry = 48;
      const x = cx + Math.cos(ang) * rx;
      const y = cy + Math.sin(ang) * ry;
      placed.set(root.id, { x, y, depth: 1, label: root.caption || 'Vision' });
      outEdges.push({ id: `c-${root.id}`, x1: cx, y1: cy, x2: x, y2: y, depth: 1 });

      const children = vision.filter((v) => v.parentId === root.id).slice(0, 2);
      children.forEach((child, cIdx) => {
        const subAng = ang + (cIdx === 0 ? -0.32 : 0.32);
        const sx = Math.max(14, Math.min(W - 14, x + Math.cos(subAng) * 32));
        const sy = Math.max(12, Math.min(H - 12, y + Math.sin(subAng) * 24));
        placed.set(child.id, { x: sx, y: sy, depth: 2, label: child.caption || '' });
        outEdges.push({ id: `${root.id}-${child.id}`, x1: x, y1: y, x2: sx, y2: sy, depth: 2 });
      });
    });

    return {
      nodes: Array.from(placed.entries()).map(([id, p]) => ({ id, ...p })),
      edges: outEdges,
    };
  }, [vision, center]);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpenVision}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenVision();
        }
      }}
      className="rounded-xl overflow-hidden cursor-pointer select-none"
      style={{
        background: 'radial-gradient(circle at 50% 50%, var(--accent-soft) 0%, var(--surface-2) 72%)',
        height: '156px',
      }}
      aria-label="Open Vision map"
    >
      <svg viewBox="0 0 280 156" className="w-full h-full block">
        {edges.map((e) => (
          <line
            key={e.id}
            x1={e.x1}
            y1={e.y1}
            x2={e.x2}
            y2={e.y2}
            stroke={e.depth === 1 ? 'var(--accent)' : 'var(--muted)'}
            strokeWidth={e.depth === 1 ? 1.5 : 1}
            strokeDasharray={e.depth > 1 ? '3 3' : undefined}
            opacity={e.depth === 1 ? 0.55 : 0.4}
          />
        ))}
        {nodes.map((n) => {
          if (n.depth === 0) {
            return (
              <g key={n.id}>
                <circle cx={n.x} cy={n.y} r={16} fill="var(--card)" stroke="var(--accent)" strokeWidth={2} />
                <text
                  x={n.x}
                  y={n.y + 26}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="700"
                  fill="var(--text)"
                >
                  {n.label.slice(0, 14)}
                </text>
                <circle cx={n.x} cy={n.y} r={5} fill="var(--accent)" />
              </g>
            );
          }
          if (n.depth === 1) {
            const short = n.label.length > 13 ? `${n.label.slice(0, 12)}…` : n.label;
            return (
              <g key={n.id}>
                <circle cx={n.x} cy={n.y} r={5.5} fill="var(--card)" stroke="var(--accent)" strokeWidth={1.6} />
                <text
                  x={n.x}
                  y={n.y - 9}
                  textAnchor="middle"
                  fontSize="8"
                  fontWeight="600"
                  fill="var(--text)"
                >
                  {short}
                </text>
              </g>
            );
          }
          return (
            <circle
              key={n.id}
              cx={n.x}
              cy={n.y}
              r={3}
              fill="var(--accent)"
              opacity={0.7}
            />
          );
        })}
      </svg>
    </div>
  );
};
