import React, { useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import type { CurrencyCode, FinanceCategory, FinanceEntry } from '../types/softhour';
import { currencyPrefix, entryYourExpense, fmtCurrency, monthLabel } from '../utils/helpers';
import { AnimatedModal, AnimatedProgressBar } from './MotionPrimitives';

interface MonthlyBudgetsCardProps {
  monthEntries: FinanceEntry[];
  expenseCategories: FinanceCategory[];
  budgets: Record<string, number>;
  ym: string;
  currency?: CurrencyCode;
  onSetBudget: (categoryId: string, limit: number) => void;
}

export const MonthlyBudgetsCard: React.FC<MonthlyBudgetsCardProps> = ({
  monthEntries,
  expenseCategories,
  budgets,
  ym,
  currency = 'USD',
  onSetBudget,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const spentByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const f of monthEntries) {
      if (f.type !== 'expense') continue;
      const cid = f.category || 'other';
      map[cid] = (map[cid] || 0) + entryYourExpense(f);
    }
    return map;
  }, [monthEntries]);

  const activeRows = useMemo(() => {
    return expenseCategories
      .filter((c) => (budgets[c.id] || 0) > 0)
      .map((c) => {
        const limit = budgets[c.id] || 0;
        const spent = spentByCategory[c.id] || 0;
        const pct = limit > 0 ? Math.min(100, (spent / limit) * 100) : 0;
        const ratio = limit > 0 ? spent / limit : 0;
        const remaining = limit - spent;
        return { id: c.id, name: c.name, limit, spent, pct, ratio, remaining };
      })
      .sort((a, b) => b.ratio - a.ratio);
  }, [budgets, expenseCategories, spentByCategory]);

  const openEditor = () => {
    const next: Record<string, string> = {};
    expenseCategories.forEach((c) => {
      next[c.id] = budgets[c.id] > 0 ? String(budgets[c.id]) : '';
    });
    setDrafts(next);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    expenseCategories.forEach((c) => {
      const val = parseFloat(drafts[c.id] || '');
      onSetBudget(c.id, Number.isFinite(val) && val > 0 ? val : 0);
    });
    setModalOpen(false);
  };

  const totalBudget = activeRows.reduce((s, r) => s + r.limit, 0);
  const totalBudgetSpent = activeRows.reduce((s, r) => s + r.spent, 0);

  return (
    <>
      <section className="soft-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h2 className="section-label">Monthly budgets</h2>
            {totalBudget > 0 && (
              <span className="font-mono-num text-xs" style={{ color: 'var(--muted)' }}>
                {fmtCurrency(totalBudgetSpent, currency)} / {fmtCurrency(totalBudget, currency)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={openEditor}
            className="soft-btn-ghost border inline-flex items-center gap-1.5 text-xs font-semibold"
            style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{activeRows.length > 0 ? 'Edit budgets' : 'Set budgets'}</span>
          </button>
        </div>

        {activeRows.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
            {activeRows.map((row) => {
              const over = row.ratio > 1;
              const warn = !over && row.ratio >= 0.8;
              const color = over ? 'var(--bad)' : warn ? 'var(--warn)' : 'var(--good)';
              return (
                <div key={row.id} className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold truncate" style={{ color: 'var(--text)' }}>
                      {row.name}
                    </span>
                    <span className="font-mono-num text-xs shrink-0" style={{ color: 'var(--muted)' }}>
                      <strong style={{ color }}>{fmtCurrency(row.spent, currency)}</strong>
                      {` / ${fmtCurrency(row.limit, currency)}`}
                    </span>
                  </div>
                  <AnimatedProgressBar percent={row.pct} height={7} color={color} />
                  <div className="flex items-center justify-between text-[11px] font-mono-num" style={{ color: 'var(--muted)' }}>
                    <span>{Math.round(row.ratio * 100)}% used</span>
                    <span style={{ color: over ? 'var(--bad)' : 'var(--muted)' }}>
                      {over
                        ? `Over by ${fmtCurrency(Math.abs(row.remaining), currency)}`
                        : `${fmtCurrency(row.remaining, currency)} left`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm py-2" style={{ color: 'var(--muted)' }}>
            Set monthly caps per expense category to track your {monthLabel(ym)} spending.
          </p>
        )}
      </section>

      <AnimatedModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Monthly spending budgets"
        subtitle="Leave a category blank or 0 to remove its cap."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSave} className="flex flex-col gap-3">
          <div className="max-h-[340px] overflow-y-auto flex flex-col gap-2.5 pr-0.5">
            {expenseCategories.map((c) => (
              <label key={c.id} className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium truncate" style={{ color: 'var(--text)' }}>
                  {c.name}
                </span>
                <div className="relative w-36 shrink-0">
                  <span
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono-num pointer-events-none"
                    style={{ color: 'var(--muted)' }}
                  >
                    {currencyPrefix(currency).trim()}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={drafts[c.id] || ''}
                    onChange={(e) =>
                      setDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                    }
                    placeholder="No cap"
                    className={`soft-input w-full !py-2 font-mono-num text-right text-sm ${
                      currencyPrefix(currency).trim().length >= 3
                        ? '!pl-12'
                        : currencyPrefix(currency).trim().length === 2
                        ? '!pl-9'
                        : '!pl-7'
                    }`}
                  />
                </div>
              </label>
            ))}
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="soft-btn-ghost">
              Cancel
            </button>
            <button type="submit" className="soft-btn-primary">
              Save budgets
            </button>
          </div>
        </form>
      </AnimatedModal>
    </>
  );
};
