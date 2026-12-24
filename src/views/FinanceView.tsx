import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Handshake,
  Plus,
  Search,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { CurrencyCode, FinanceEntry, FinanceType } from '../types/softhour';
import { CURRENCIES, FIN_TYPES } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import {
  accountBalance,
  acctName,
  catName,
  entriesForMonth,
  entryTypeLabel,
  entryYourExpense,
  fmtCurrency,
  getCurrencyMeta,
  monthLabel,
  payables,
  receivables,
  shiftMonth,
  todayKey,
  totalsForMonth,
} from '../utils/helpers';
import { calmSpring, softEase } from '../components/MotionPrimitives';
import { FinanceRadialWheel } from '../components/FinanceRadialWheel';
import { MonthlyBudgetsCard } from '../components/MonthlyBudgetsCard';
import {
  HeaderActions,
  HeaderPrimaryButton,
  HeaderTitle,
  HeaderViewSwitcher,
} from '../components/HeaderSlot';

export const FinanceView: React.FC = () => {
  const {
    state,
    deleteFinance,
    setBudget,
    setCurrency,
    navigationTarget,
    clearNavigationTarget,
    requestConfirm,
    openFinanceModal,
  } = useSoftHour();
  const currency = state.currency || 'USD';
  const currencyMeta = getCurrencyMeta(currency);
  const [ym, setYm] = useState(() => todayKey().slice(0, 7));
  const [direction, setDirection] = useState(1);
  const [mode, setMode] = useState<'overview' | 'transactions'>('overview');

  // Transactions filter state
  const [txQuery, setTxQuery] = useState('');
  const [txType, setTxType] = useState<FinanceType | 'all'>('all');
  const [txScope, setTxScope] = useState<'month' | 'all'>('all');

  useEffect(() => {
    if (!navigationTarget || navigationTarget.tab !== 'finance' || navigationTarget.kind !== 'finance') {
      return;
    }
    const { id, date, query } = navigationTarget;
    clearNavigationTarget(id);
    if (date && date.length >= 7) setYm(date.slice(0, 7));
    setMode('transactions');
    setTxScope('all');
    setTxType('all');
    setTxQuery(query || date || '');
  }, [clearNavigationTarget, navigationTarget]);

  const stepMonth = (delta: number) => {
    setDirection(delta);
    setYm((prev) => shiftMonth(prev, delta));
  };

  const totals = totalsForMonth(state.finances, ym);
  const monthEntries = entriesForMonth(state.finances, ym).sort((a, b) =>
    b.date.localeCompare(a.date)
  );

  const filteredTx = useMemo(() => {
    const base =
      txScope === 'month'
        ? entriesForMonth(state.finances, ym)
        : state.finances;
    const q = txQuery.trim().toLowerCase();
    return [...base]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((f) => (txType === 'all' ? true : f.type === txType))
      .filter((f) => {
        if (!q) return true;
        const label =
          f.type === 'expense' || f.type === 'income'
            ? catName(f.type, f.category, state.categories)
            : entryTypeLabel(f.type);
        const acct = acctName(state.accounts, f.account);
        const hay = `${label} ${f.narration || ''} ${acct} ${f.person || ''} ${f.toAccount || ''} ${f.date}`.toLowerCase();
        return hay.includes(q);
      });
  }, [state.finances, state.categories, state.accounts, txScope, ym, txType, txQuery]);

  const accts = state.accounts.map((a) => ({
    ...a,
    balance: accountBalance(state.accounts, state.finances, a.id),
  }));
  const totalBalance = accts.reduce((s, a) => s + a.balance, 0);
  const recs = receivables(state.finances);
  const pays = payables(state.finances);

  const renderEntryIcon = (f: FinanceEntry) => {
    if (f.type === 'income') return <ArrowDownLeft className="h-4 w-4" style={{ color: 'var(--good)' }} />;
    if (f.type === 'expense') return <ArrowUpRight className="h-4 w-4" style={{ color: 'var(--bad)' }} />;
    if (f.type === 'transfer') return <ArrowLeftRight className="h-4 w-4" style={{ color: 'var(--accent)' }} />;
    if (f.type === 'investment') return <TrendingUp className="h-4 w-4" style={{ color: 'var(--accent)' }} />;
    return <Handshake className="h-4 w-4" style={{ color: 'var(--warn)' }} />;
  };

  const entryDisplayAmount = (f: FinanceEntry) => {
    const amt = Number(f.amount) || 0;
    if (f.type === 'income')
      return { text: `+${fmtCurrency(amt, currency)}`, color: 'var(--good)' };
    if (f.type === 'expense')
      return { text: `−${fmtCurrency(amt, currency)}`, color: 'var(--bad)' };
    if (f.type === 'transfer')
      return { text: `⇄ ${fmtCurrency(amt, currency)}`, color: 'var(--accent)' };
    if (f.type === 'investment')
      return { text: fmtCurrency(amt, currency), color: 'var(--accent)' };
    return { text: fmtCurrency(amt, currency), color: 'var(--warn)' };
  };

  const renderEntryRow = (f: FinanceEntry) => {
    const label =
      f.type === 'expense' || f.type === 'income'
        ? catName(f.type, f.category, state.categories)
        : entryTypeLabel(f.type);
    const meta: string[] = [f.date];
    if (f.account) meta.push(acctName(state.accounts, f.account));
    if (f.toAccount && f.type === 'transfer')
      meta.push(`→ ${acctName(state.accounts, f.toAccount)}`);
    if (f.toAccount && f.type === 'investment') meta.push(`→ ${f.toAccount}`);
    if (f.person) meta.push(f.person);
    if (f.splits?.length) {
      meta.push(`split with ${f.splits.map((s) => s.person).join(', ')}`);
      meta.push(`your share ${fmtCurrency(entryYourExpense(f), currency)}`);
    }
    const disp = entryDisplayAmount(f);
    return (
      <motion.div
        key={f.id}
        layout
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, x: -12 }}
        transition={calmSpring}
        className="flex items-center gap-3 py-3 border-b last:border-b-0"
        style={{ borderColor: 'var(--border)' }}
      >
        <div
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full"
          style={{ background: 'var(--surface-2)' }}
        >
          {renderEntryIcon(f)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium truncate" style={{ color: 'var(--text)' }}>
            {label}
            {f.narration ? ` · ${f.narration}` : ''}
          </div>
          <div className="text-xs truncate" style={{ color: 'var(--muted)' }}>
            {meta.join(' · ')}
          </div>
        </div>
        <div className="font-mono-num text-sm font-bold shrink-0" style={{ color: disp.color }}>
          {disp.text}
        </div>
        <button
          type="button"
          aria-label="Delete entry"
          onClick={() =>
            requestConfirm({
              title: 'Delete entry?',
              message: `Remove this ${entryTypeLabel(f.type).toLowerCase()} entry of ${fmtCurrency(
                f.amount,
                currency
              )}?`,
              confirmLabel: 'Delete',
              destructive: true,
              onConfirm: () => deleteFinance(f.id),
            })
          }
          className="soft-btn-ghost soft-btn-danger !p-1.5"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </motion.div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <HeaderTitle text={mode === 'transactions' ? 'All Transactions' : 'Finance'} />
      <HeaderViewSwitcher
        ariaLabel="Finance view mode"
        value={mode}
        onChange={setMode}
        options={[
          { id: 'overview', label: 'Overview' },
          { id: 'transactions', label: 'Transactions' },
        ]}
      />
      <HeaderActions>
        <div
          className="relative inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors hover:bg-[var(--surface-2)] focus-within:ring-2 focus-within:ring-[var(--accent)]"
          style={{
            borderColor: 'var(--border)',
            background: 'var(--card)',
            color: 'var(--text)',
          }}
        >
          <span className="font-mono-num whitespace-nowrap">
            {currencyMeta.symbol} {currencyMeta.code}
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--muted)' }} />
          <select
            aria-label="Currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="absolute inset-0 h-full w-full opacity-0 cursor-pointer"
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.symbol} {c.code} — {c.name}
              </option>
            ))}
          </select>
        </div>
        <HeaderPrimaryButton
          label="Add entry"
          icon={<Plus className="h-4 w-4" />}
          onClick={openFinanceModal}
        />
      </HeaderActions>

      <AnimatePresence mode="wait">
      {mode === 'transactions' ? (
        <motion.div
          key="tx-view"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -18 }}
          transition={{ duration: 0.24, ease: softEase }}
          className="flex flex-col gap-5"
        >
          {/* Transactions filter bar */}
          <section className="soft-card p-5 flex flex-col gap-4">

            {/* Search + Scope */}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--muted)' }}
                />
                <input
                  value={txQuery}
                  onChange={(e) => setTxQuery(e.target.value)}
                  placeholder="Search notes, accounts, people, categories…"
                  className="soft-input w-full !pl-9"
                />
              </div>
              <div
                className="inline-flex gap-1 p-1 rounded-xl shrink-0"
                style={{ background: 'var(--surface-2)' }}
              >
                {([
                  { id: 'all', label: 'All time' },
                  { id: 'month', label: monthLabel(ym) },
                ] as const).map((s) => {
                  const active = txScope === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setTxScope(s.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                      style={{
                        background: active ? 'var(--accent)' : 'transparent',
                        color: active ? '#fff' : 'var(--text)',
                      }}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Type filter tabs */}
            <div className="flex flex-wrap gap-1.5">
              {(['all', ...FIN_TYPES] as const).map((t) => {
                const active = txType === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTxType(t)}
                    className="px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                    style={{
                      background: active ? 'var(--accent-soft)' : 'var(--surface-2)',
                      color: active ? 'var(--accent)' : 'var(--muted)',
                    }}
                  >
                    {t === 'all' ? 'All types' : entryTypeLabel(t)}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="soft-card p-5">
            <div className="flex items-center justify-between mb-2">
              <h2 className="section-label">Transactions</h2>
              <span className="font-mono-num text-xs" style={{ color: 'var(--muted)' }}>
                {filteredTx.length} shown
              </span>
            </div>
            {filteredTx.length > 0 ? (
              <AnimatePresence mode="popLayout">{filteredTx.map(renderEntryRow)}</AnimatePresence>
            ) : (
              <p className="text-sm py-4 text-center" style={{ color: 'var(--muted)' }}>
                No transactions
              </p>
            )}
          </section>
        </motion.div>
      ) : (
        <motion.div
          key="overview-view"
          initial={{ opacity: 0, x: -18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 24 }}
          transition={{ duration: 0.24, ease: softEase }}
          className="flex flex-col gap-5"
        >
          {/* Monthly Summary */}
          <section className="soft-card p-5 overflow-hidden">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => stepMonth(-1)}
                  aria-label="Previous month"
                  className="grid h-8 w-8 place-items-center rounded-xl border cursor-pointer"
                  style={{
                    borderColor: 'var(--border)',
                    background: 'var(--surface-2)',
                    color: 'var(--text)',
                  }}
                >
                  <ChevronLeft className="h-4 w-4" />
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => stepMonth(1)}
                  aria-label="Next month"
                  className="grid h-8 w-8 place-items-center rounded-xl border cursor-pointer"
                  style={{
                    borderColor: 'var(--border)',
                    background: 'var(--surface-2)',
                    color: 'var(--text)',
                  }}
                >
                  <ChevronRight className="h-4 w-4" />
                </motion.button>
                <h2
                  className="md:hidden font-display text-sm font-bold tracking-tight ml-1"
                  style={{ color: 'var(--text)' }}
                >
                  {monthLabel(ym)}
                </h2>
              </div>
              <span className="hidden md:inline section-label">Monthly summary</span>
            </div>

            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={ym}
                custom={direction}
                initial={{ opacity: 0, x: direction * 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction * -20 }}
                transition={{ duration: 0.22, ease: softEase }}
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl p-4" style={{ background: 'var(--surface-2)' }}>
                    <div className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                      Income
                    </div>
                    <div
                      className="font-mono-num text-xl font-bold mt-1"
                      style={{ color: 'var(--good)' }}
                    >
                      +{fmtCurrency(totals.income, currency)}
                    </div>
                  </div>
                  <div className="rounded-xl p-4" style={{ background: 'var(--surface-2)' }}>
                    <div className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                      Expense (your share)
                    </div>
                    <div
                      className="font-mono-num text-xl font-bold mt-1"
                      style={{ color: 'var(--bad)' }}
                    >
                      −{fmtCurrency(totals.expense, currency)}
                    </div>
                  </div>
                  <div className="rounded-xl p-4" style={{ background: 'var(--surface-2)' }}>
                    <div className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                      Net
                    </div>
                    <div
                      className="font-mono-num text-xl font-bold mt-1"
                      style={{ color: totals.net >= 0 ? 'var(--good)' : 'var(--bad)' }}
                    >
                      {fmtCurrency(totals.net, currency, { signed: 'always' })}
                    </div>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed font-mono-num" style={{ color: 'var(--muted)' }}>
                  Investment {fmtCurrency(totals.investment, currency)} · Loan given{' '}
                  {fmtCurrency(totals.loanGiven, currency)} · Loan taken{' '}
                  {fmtCurrency(totals.loanTaken, currency)} · Transfers{' '}
                  {fmtCurrency(totals.transfer, currency)}
                </p>
              </motion.div>
            </AnimatePresence>
          </section>

          {/* Radial Concentric Wedge Wheel: Expenses / Income / Investments */}
          <FinanceRadialWheel
            monthEntries={monthEntries}
            categories={state.categories}
            ym={ym}
            currency={currency}
            onAddEntry={openFinanceModal}
          />

          {/* Monthly spending budget caps */}
          <MonthlyBudgetsCard
            monthEntries={monthEntries}
            expenseCategories={state.categories.expense}
            budgets={state.budgets || {}}
            ym={ym}
            currency={currency}
            onSetBudget={setBudget}
          />

          {/* Accounts */}
          <section className="soft-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="section-label">Accounts</h2>
              <span className="text-xs font-mono-num" style={{ color: 'var(--muted)' }}>
                Total:{' '}
                <strong style={{ color: 'var(--text)' }}>
                  {fmtCurrency(totalBalance, currency)}
                </strong>
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {accts.map((a) => (
                <div key={a.id} className="rounded-xl p-3.5" style={{ background: 'var(--surface-2)' }}>
                  <div className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                    {a.name}
                  </div>
                  <div
                    className="font-mono-num text-lg font-bold mt-1"
                    style={{ color: 'var(--text)' }}
                  >
                    {fmtCurrency(a.balance, currency)}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Receivables & Payables */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <section className="soft-card p-5">
              <h2 className="section-label mb-2">Receivables · you're owed</h2>
              {recs.length > 0 ? (
                recs.map((r, i) => (
                  <div
                    key={`${r.person}-${r.date}-${i}`}
                    className="flex items-center justify-between py-2.5 border-b last:border-b-0"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="text-sm min-w-0 truncate" style={{ color: 'var(--text)' }}>
                      {r.person}{' '}
                      <span className="text-xs" style={{ color: 'var(--muted)' }}>
                        · {r.from}
                      </span>
                    </div>
                    <span
                      className="font-mono-num text-xs font-semibold"
                      style={{ color: 'var(--good)' }}
                    >
                      {fmtCurrency(r.amount, currency)}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-sm py-2" style={{ color: 'var(--muted)' }}>
                  None
                </p>
              )}
            </section>

            <section className="soft-card p-5">
              <h2 className="section-label mb-2">Payables · you owe</h2>
              {pays.length > 0 ? (
                pays.map((r, i) => (
                  <div
                    key={`${r.person}-${r.date}-${i}`}
                    className="flex items-center justify-between py-2.5 border-b last:border-b-0"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <span className="text-sm min-w-0 truncate" style={{ color: 'var(--text)' }}>
                      {r.person}
                    </span>
                    <span
                      className="font-mono-num text-xs font-semibold"
                      style={{ color: 'var(--bad)' }}
                    >
                      {fmtCurrency(r.amount, currency)}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-sm py-2" style={{ color: 'var(--muted)' }}>
                  None
                </p>
              )}
            </section>
          </div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
};
