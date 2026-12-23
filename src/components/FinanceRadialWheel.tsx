import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import type { CurrencyCode, FinanceCategory, FinanceEntry } from '../types/softhour';
import { catName, entryYourExpense, fmtCurrency } from '../utils/helpers';
import { calmSpring, softEase } from './MotionPrimitives';

type WheelTab = 'expense' | 'income' | 'investment';

interface WheelSlice {
  key: string;
  label: string;
  amount: number;
  count: number;
  pct: number;
  color: string;
  normRadius: number; // 0..1 relative to outer radius
}

// Harmonious muted palette inspired by the flat concentric Wheel of Life chart
const WEDGE_PALETTE = [
  '#ef6b51', // terracotta
  '#ee9a36', // amber
  '#f7c948', // warm gold
  '#9fb86d', // olive
  '#6d9e70', // sage
  '#74cbe0', // sky cyan
  '#879cd8', // periwinkle
  '#83597a', // plum
  '#e07b8f', // muted rose
  '#58a6a6', // soft teal
];

const TAB_DEFS: { id: WheelTab; label: string; emptyLabel: string }[] = [
  { id: 'expense', label: 'Expenses', emptyLabel: 'No expenses logged this month' },
  { id: 'income', label: 'Income', emptyLabel: 'No income logged this month' },
  { id: 'investment', label: 'Investments', emptyLabel: 'No investments logged this month' },
];

const RING_COUNT = 5;
const SVG_SIZE = 320;
const CX = SVG_SIZE / 2;
const CY = SVG_SIZE / 2;
const MAX_R = 136;

function polarPoint(radius: number, angleRad: number): { x: number; y: number } {
  return {
    x: CX + radius * Math.cos(angleRad),
    y: CY + radius * Math.sin(angleRad),
  };
}

function buildWedgePath(radius: number, startRad: number, endRad: number): string {
  if (radius <= 0.5) return '';
  const sweep = endRad - startRad;
  // Full circle case when there is only 1 slice
  if (sweep >= Math.PI * 2 - 0.001) {
    return [
      `M ${CX} ${CY - radius}`,
      `A ${radius} ${radius} 0 1 1 ${CX} ${CY + radius}`,
      `A ${radius} ${radius} 0 1 1 ${CX} ${CY - radius}`,
      'Z',
    ].join(' ');
  }
  const p1 = polarPoint(radius, startRad);
  const p2 = polarPoint(radius, endRad);
  const largeArc = sweep > Math.PI ? 1 : 0;
  return `M ${CX} ${CY} L ${p1.x} ${p1.y} A ${radius} ${radius} 0 ${largeArc} 1 ${p2.x} ${p2.y} Z`;
}

interface FinanceRadialWheelProps {
  monthEntries: FinanceEntry[];
  categories: Record<'income' | 'expense', FinanceCategory[]>;
  ym: string;
  currency?: CurrencyCode;
  onAddEntry: () => void;
}

export const FinanceRadialWheel: React.FC<FinanceRadialWheelProps> = ({
  monthEntries,
  categories,
  ym,
  currency = 'USD',
  onAddEntry,
}) => {
  const [tab, setTab] = useState<WheelTab>('expense');
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const { slices, total } = useMemo(() => {
    const map = new Map<string, { label: string; amount: number; count: number }>();

    for (const f of monthEntries) {
      if (tab === 'expense' && f.type === 'expense') {
        const amt = entryYourExpense(f);
        if (amt <= 0) continue;
        const k = f.category || 'other_ex';
        const cur = map.get(k);
        if (cur) {
          cur.amount += amt;
          cur.count += 1;
        } else {
          map.set(k, { label: catName('expense', k, categories), amount: amt, count: 1 });
        }
      } else if (tab === 'income' && f.type === 'income') {
        const amt = Number(f.amount) || 0;
        if (amt <= 0) continue;
        const k = f.category || 'other_in';
        const cur = map.get(k);
        if (cur) {
          cur.amount += amt;
          cur.count += 1;
        } else {
          map.set(k, { label: catName('income', k, categories), amount: amt, count: 1 });
        }
      } else if (tab === 'investment' && f.type === 'investment') {
        const amt = Number(f.amount) || 0;
        if (amt <= 0) continue;
        const rawLabel = (f.toAccount || f.narration || 'General').trim();
        const k = rawLabel.toLowerCase();
        const cur = map.get(k);
        if (cur) {
          cur.amount += amt;
          cur.count += 1;
        } else {
          map.set(k, { label: rawLabel, amount: amt, count: 1 });
        }
      }
    }

    const sorted = Array.from(map.entries())
      .map(([key, v]) => ({ key, ...v }))
      .sort((a, b) => b.amount - a.amount);

    const sum = sorted.reduce((s, x) => s + x.amount, 0);
    const maxVal = sorted[0]?.amount || 0;

    const list: WheelSlice[] = sorted.map((item, idx) => {
      // Square-root scale softens extreme skew while preserving clear rank order across the 5 rings
      const rawRatio = maxVal > 0 ? Math.sqrt(item.amount / maxVal) : 0;
      const normRadius = Math.min(1, Math.max(0.24, rawRatio));
      return {
        key: item.key,
        label: item.label,
        amount: item.amount,
        count: item.count,
        pct: sum > 0 ? Math.round((item.amount / sum) * 100) : 0,
        color: WEDGE_PALETTE[idx % WEDGE_PALETTE.length],
        normRadius,
      };
    });

    return { slices: list, total: sum };
  }, [monthEntries, categories, tab]);

  const focusedSlice = useMemo(
    () => slices.find((s) => s.key === activeKey) || null,
    [slices, activeKey]
  );

  // Number of divider spokes: match slices when >= 3, else show 8 balanced Wheel-of-Life sectors
  const sectorCount = slices.length >= 3 ? slices.length : 8;
  const startOffset = -Math.PI / 2;
  const activeTabDef = TAB_DEFS.find((t) => t.id === tab)!;

  return (
    <section className="soft-card p-5 flex flex-col gap-5">
      {/* Header + switchable Expenses / Income / Investments tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="section-label">Finance wheel</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
            Compare monthly proportions across each ring
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl"
          style={{ background: 'var(--surface-2)' }}
          role="tablist"
          aria-label="Finance breakdown category"
        >
          {TAB_DEFS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setTab(t.id);
                  setActiveKey(null);
                }}
                className="relative px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                style={{ color: active ? '#ffffff' : 'var(--text)' }}
              >
                {active && (
                  <motion.span
                    layoutId="finance-wheel-tab-pill"
                    className="absolute inset-0 rounded-lg"
                    style={{ background: 'var(--accent)' }}
                    transition={calmSpring}
                  />
                )}
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main layout: Flat concentric radial wedge chart + synchronized legend */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${ym}-${tab}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: softEase }}
          className="grid grid-cols-1 lg:grid-cols-[minmax(280px,360px)_1fr] gap-6 items-center"
        >
          {/* SVG Radial Wedge Wheel */}
          <div className="flex flex-col items-center justify-center">
            <div className="relative w-full max-w-[320px] aspect-square">
              <svg
                viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
                className="w-full h-full overflow-visible select-none"
                role="img"
                aria-label={`${activeTabDef.label} radial chart totaling ${fmtCurrency(total, currency)}`}
                onMouseLeave={() => setActiveKey(null)}
              >
                {/* Filled proportional wedges layered beneath guide rings */}
                {slices.map((slice, idx) => {
                  const sweep = (Math.PI * 2) / Math.max(1, slices.length);
                  const startRad = startOffset + idx * sweep;
                  const endRad = startRad + sweep;
                  const isActive = activeKey === slice.key;
                  const isDimmed = activeKey !== null && !isActive;
                  const wedgePath = buildWedgePath(slice.normRadius * MAX_R, startRad, endRad);

                  return (
                    <motion.path
                      key={slice.key}
                      d={wedgePath}
                      fill={slice.color}
                      fillOpacity={isDimmed ? 0.28 : isActive ? 0.96 : 0.88}
                      stroke={isActive ? 'var(--text)' : 'none'}
                      strokeWidth={isActive ? 1.5 : 0}
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: isActive ? 1.035 : 1, opacity: 1 }}
                      transition={{
                        ...calmSpring,
                        delay: activeKey ? 0 : Math.min(idx * 0.035, 0.28),
                      }}
                      style={{
                        transformOrigin: `${CX}px ${CY}px`,
                        cursor: 'pointer',
                        transition: 'fill-opacity 180ms ease',
                      }}
                      onMouseEnter={() => setActiveKey(slice.key)}
                      onClick={() =>
                        setActiveKey((prev) => (prev === slice.key ? null : slice.key))
                      }
                    />
                  );
                })}

                {/* Outer background ring tint when empty */}
                {slices.length === 0 && (
                  <circle
                    cx={CX}
                    cy={CY}
                    r={MAX_R}
                    fill="var(--surface-2)"
                    fillOpacity={0.45}
                  />
                )}

                {/* 5 Concentric guide rings */}
                {Array.from({ length: RING_COUNT }).map((_, i) => {
                  const r = (MAX_R / RING_COUNT) * (i + 1);
                  const isOuter = i === RING_COUNT - 1;
                  return (
                    <circle
                      key={`ring-${i}`}
                      cx={CX}
                      cy={CY}
                      r={r}
                      fill="none"
                      stroke="var(--text)"
                      strokeOpacity={isOuter ? 0.34 : 0.22}
                      strokeWidth={isOuter ? 1.15 : 0.8}
                      pointerEvents="none"
                    />
                  );
                })}

                {/* Radial sector divider spokes */}
                {slices.length !== 1 &&
                  Array.from({ length: slices.length >= 2 ? slices.length : sectorCount }).map(
                    (_, i) => {
                      const count = slices.length >= 2 ? slices.length : sectorCount;
                      const angle = startOffset + ((Math.PI * 2) / count) * i;
                      const end = polarPoint(MAX_R, angle);
                      return (
                        <line
                          key={`spoke-${i}`}
                          x1={CX}
                          y1={CY}
                          x2={end.x}
                          y2={end.y}
                          stroke="var(--text)"
                          strokeOpacity={0.26}
                          strokeWidth={0.85}
                          pointerEvents="none"
                        />
                      );
                    }
                  )}

                {/* Tiny center anchor dot */}
                <circle
                  cx={CX}
                  cy={CY}
                  r={2.5}
                  fill="var(--text)"
                  fillOpacity={0.45}
                  pointerEvents="none"
                />
              </svg>
            </div>
          </div>

          {/* Right column: Focused Readout + Synchronized Interactive Legend */}
          <div className="flex flex-col gap-4 min-w-0">
            <div
              className="rounded-xl p-4 flex flex-wrap items-baseline justify-between gap-2"
              style={{ background: 'var(--surface-2)' }}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--muted)' }}>
                  {focusedSlice && (
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ background: focusedSlice.color }}
                    />
                  )}
                  <span className="truncate">
                    {focusedSlice ? focusedSlice.label : `Total ${activeTabDef.label.toLowerCase()}`}
                  </span>
                </div>
                <div
                  className="font-mono-num text-2xl font-bold mt-0.5"
                  style={{ color: 'var(--text)' }}
                >
                  {fmtCurrency(focusedSlice ? focusedSlice.amount : total, currency)}
                </div>
              </div>
              <div className="text-right font-mono-num text-xs" style={{ color: 'var(--muted)' }}>
                {focusedSlice ? (
                  <>
                    <div className="font-semibold" style={{ color: 'var(--text)' }}>
                      {focusedSlice.pct}% of total
                    </div>
                    <div>
                      {focusedSlice.count} {focusedSlice.count === 1 ? 'entry' : 'entries'}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="font-semibold" style={{ color: 'var(--text)' }}>
                      {slices.length} {slices.length === 1 ? 'category' : 'categories'}
                    </div>
                    <div>Hover a slice to inspect</div>
                  </>
                )}
              </div>
            </div>

            {slices.length > 0 ? (
              <div className="flex flex-col max-h-[252px] overflow-y-auto pr-1">
                {slices.map((slice) => {
                  const isActive = activeKey === slice.key;
                  const isDimmed = activeKey !== null && !isActive;
                  return (
                    <button
                      key={slice.key}
                      type="button"
                      onMouseEnter={() => setActiveKey(slice.key)}
                      onMouseLeave={() => setActiveKey(null)}
                      onClick={() =>
                        setActiveKey((prev) => (prev === slice.key ? null : slice.key))
                      }
                      className="flex items-center gap-3 py-2.5 px-2 rounded-xl border-b last:border-b-0 text-left cursor-pointer transition-all"
                      style={{
                        borderColor: 'var(--border)',
                        background: isActive ? 'var(--surface-2)' : 'transparent',
                        opacity: isDimmed ? 0.52 : 1,
                      }}
                    >
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ background: slice.color }}
                      />
                      <span
                        className="flex-1 min-w-0 text-sm font-medium truncate"
                        style={{ color: 'var(--text)' }}
                      >
                        {slice.label}
                      </span>
                      <span
                        className="font-mono-num text-xs font-semibold shrink-0"
                        style={{ color: 'var(--text)' }}
                      >
                        {fmtCurrency(slice.amount, currency)}
                      </span>
                      <span
                        className="font-mono-num text-xs w-10 text-right shrink-0"
                        style={{ color: 'var(--muted)' }}
                      >
                        {slice.pct}%
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-start gap-3 py-2">
                <p className="text-sm" style={{ color: 'var(--muted)' }}>
                  {activeTabDef.emptyLabel}. Add an entry to populate this wheel.
                </p>
                <button
                  type="button"
                  onClick={onAddEntry}
                  className="soft-btn-primary inline-flex items-center gap-1.5 text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add entry</span>
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </section>
  );
};
