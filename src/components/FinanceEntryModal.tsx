import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Trash2, X } from 'lucide-react';
import type { FinanceType } from '../types/softhour';
import { FIN_TYPES } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import { entryTypeLabel, getCurrencyMeta, todayKey } from '../utils/helpers';
import { calmSpring, softEase } from './MotionPrimitives';
import { SearchableSelect } from './SearchableSelect';
import type { SelectOption } from './SearchableSelect';

interface SplitDraft {
  id: string;
  person: string;
  amount: string;
}

export const FinanceEntryModal: React.FC = () => {
  const {
    state,
    isFinanceModalOpen,
    closeFinanceModal,
    addFinance,
    addAccount,
    addCategory,
    toast,
  } = useSoftHour();

  const currencyMeta = getCurrencyMeta(state.currency);
  const [type, setType] = useState<FinanceType>('expense');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayKey());
  const [account, setAccount] = useState(() => state.accounts[0]?.id || 'cash');
  const [toAccount, setToAccount] = useState(() => state.accounts[1]?.id || state.accounts[0]?.id || 'bank');
  const [investmentTarget, setInvestmentTarget] = useState('');
  const [category, setCategory] = useState(() => state.categories.expense[0]?.id || 'food');
  const [person, setPerson] = useState('');
  const [narration, setNarration] = useState('');
  const [splits, setSplits] = useState<SplitDraft[]>([]);
  const [customPeople, setCustomPeople] = useState<string[]>([]);
  const [customInvestments, setCustomInvestments] = useState<string[]>([]);

  // Reset form defaults cleanly whenever the modal opens
  useEffect(() => {
    if (!isFinanceModalOpen) return;
    setDate(todayKey());
    if (!state.accounts.some((a) => a.id === account)) {
      setAccount(state.accounts[0]?.id || '');
    }
    if (!state.accounts.some((a) => a.id === toAccount)) {
      setToAccount(state.accounts[1]?.id || state.accounts[0]?.id || '');
    }
  }, [isFinanceModalOpen, state.accounts, account, toAccount]);

  // Keep category synced with current type's valid category list
  useEffect(() => {
    if (type !== 'expense' && type !== 'income') return;
    const list = state.categories[type];
    if (!list.some((c) => c.id === category)) {
      setCategory(list[0]?.id || '');
    }
  }, [type, state.categories, category]);

  // Escape closes the modal (dropdowns stopPropagation first)
  useEffect(() => {
    if (!isFinanceModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        closeFinanceModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFinanceModalOpen, closeFinanceModal]);

  const accountOptions = useMemo<SelectOption[]>(
    () => state.accounts.map((a) => ({ value: a.id, label: a.name })),
    [state.accounts]
  );

  const categoryOptions = useMemo<SelectOption[]>(() => {
    if (type !== 'expense' && type !== 'income') return [];
    return state.categories[type].map((c) => ({ value: c.id, label: c.name }));
  }, [state.categories, type]);

  const peopleOptions = useMemo<SelectOption[]>(() => {
    const names = new Set<string>(customPeople);
    for (const f of state.finances) {
      if (f.person?.trim()) names.add(f.person.trim());
      if (f.splits?.length) {
        for (const s of f.splits) {
          if (s.person?.trim()) names.add(s.person.trim());
        }
      }
    }
    return Array.from(names)
      .sort((a, b) => a.localeCompare(b))
      .map((name) => ({ value: name, label: name }));
  }, [state.finances, customPeople]);

  const investmentOptions = useMemo<SelectOption[]>(() => {
    const names = new Set<string>(customInvestments);
    for (const f of state.finances) {
      if (f.type === 'investment' && f.toAccount?.trim()) names.add(f.toAccount.trim());
    }
    return Array.from(names)
      .sort((a, b) => a.localeCompare(b))
      .map((name) => ({ value: name, label: name }));
  }, [state.finances, customInvestments]);

  const handleTypeChange = (next: FinanceType) => {
    setType(next);
    if (next === 'income') setCategory(state.categories.income[0]?.id || '');
    if (next === 'expense') setCategory(state.categories.expense[0]?.id || '');
  };

  const resetFields = () => {
    setAmount('');
    setNarration('');
    setPerson('');
    setInvestmentTarget('');
    setSplits([]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(amount);
    if (!num || num <= 0) {
      toast('Enter an amount', 'warn');
      return;
    }

    if (type === 'transfer' && account === toAccount) {
      toast('Choose different accounts', 'warn');
      return;
    }

    if (type === 'expense') {
      const cleanSplits = splits
        .filter((s) => s.person.trim() && Number(s.amount) > 0)
        .map((s) => ({ person: s.person.trim(), amount: Number(s.amount) }));
      const splitTotal = cleanSplits.reduce((s, x) => s + x.amount, 0);
      if (splitTotal > num) {
        toast('Splits exceed amount', 'warn');
        return;
      }
      addFinance({
        type,
        amount: num,
        date: date || todayKey(),
        narration: narration.trim(),
        account: account || state.accounts[0]?.id || 'cash',
        category: category || state.categories.expense[0]?.id || 'other_ex',
        splits: cleanSplits,
      });
    } else if (type === 'income') {
      addFinance({
        type,
        amount: num,
        date: date || todayKey(),
        narration: narration.trim(),
        account: account || state.accounts[0]?.id || 'cash',
        category: category || state.categories.income[0]?.id || 'other_in',
      });
    } else if (type === 'transfer') {
      addFinance({
        type,
        amount: num,
        date: date || todayKey(),
        narration: narration.trim(),
        account,
        toAccount,
      });
    } else if (type === 'investment') {
      addFinance({
        type,
        amount: num,
        date: date || todayKey(),
        narration: narration.trim(),
        account,
        toAccount: investmentTarget.trim() || 'Investment',
      });
    } else {
      addFinance({
        type,
        amount: num,
        date: date || todayKey(),
        narration: narration.trim(),
        account,
        person: person.trim() || 'Someone',
      });
    }

    resetFields();
    toast(`Saved ${entryTypeLabel(type)}`, 'good');
    closeFinanceModal();
  };

  return (
    <AnimatePresence>
      {isFinanceModalOpen && (
        <motion.div
          className="fixed inset-0 z-[115] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="finance-modal-title"
        >
          {/* Backdrop */}
          <motion.div
            className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            onClick={closeFinanceModal}
          />

          {/* Centered animated modal panel */}
          <motion.form
            onSubmit={handleSubmit}
            className="relative z-10 w-full max-w-xl soft-card p-5 sm:p-6 max-h-[90vh] overflow-y-auto"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={calmSpring}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2
                  id="finance-modal-title"
                  className="font-display text-lg font-bold tracking-tight"
                  style={{ color: 'var(--text)' }}
                >
                  Add Finance Entry
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                  Search any dropdown or type a new name to create it inline.
                </p>
              </div>
              <button
                type="button"
                onClick={closeFinanceModal}
                aria-label="Close Finance modal"
                className="grid h-8.5 w-8.5 place-items-center rounded-xl transition-colors cursor-pointer shrink-0"
                style={{ color: 'var(--muted)', background: 'var(--surface-2)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Entry type segmented tabs */}
            <div
              className="flex flex-wrap gap-1 p-1 rounded-xl mb-4"
              style={{ background: 'var(--surface-2)' }}
              role="tablist"
              aria-label="Entry type"
            >
              {FIN_TYPES.map((t) => {
                const active = type === t;
                return (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleTypeChange(t)}
                    className="relative px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
                    style={{ color: active ? '#ffffff' : 'var(--text)' }}
                  >
                    {active && (
                      <motion.span
                        layoutId="finance-modal-type-pill"
                        className="absolute inset-0 rounded-lg"
                        style={{ background: 'var(--accent)' }}
                        transition={calmSpring}
                      />
                    )}
                    <span className="relative z-10">{entryTypeLabel(t)}</span>
                  </button>
                );
              })}
            </div>

            {/* Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                  Amount ({currencyMeta.code})
                </label>
                <div className="relative">
                  <span
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono-num pointer-events-none"
                    style={{ color: 'var(--muted)' }}
                  >
                    {currencyMeta.symbol}
                  </span>
                  <input
                    type="number"
                    step={currencyMeta.decimals === 0 ? '1' : '0.01'}
                    min="0"
                    placeholder={currencyMeta.decimals === 0 ? '0' : '0.00'}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className={`soft-input w-full font-mono-num ${
                      currencyMeta.symbol.length >= 3
                        ? '!pl-12'
                        : currencyMeta.symbol.length === 2
                        ? '!pl-9'
                        : '!pl-7'
                    }`}
                    autoFocus
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                  Date
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="soft-input w-full font-mono-num"
                />
              </div>

              {(type === 'expense' || type === 'income') && (
                <>
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                      Account
                    </label>
                    <SearchableSelect
                      options={accountOptions}
                      value={account}
                      onChange={setAccount}
                      placeholder="Select account"
                      searchPlaceholder="Search or create account…"
                      createLabel={(q) => `Create account "${q}"`}
                      ariaLabel="Account"
                      onCreateOption={(label) => {
                        const created = addAccount(label, 0);
                        return created?.id;
                      }}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                      Category
                    </label>
                    <SearchableSelect
                      options={categoryOptions}
                      value={category}
                      onChange={setCategory}
                      placeholder="Select category"
                      searchPlaceholder="Search or create category…"
                      createLabel={(q) => `Create category "${q}"`}
                      ariaLabel="Category"
                      onCreateOption={(label) => {
                        const created = addCategory(type, label);
                        return created?.id;
                      }}
                    />
                  </div>
                </>
              )}

              {type === 'transfer' && (
                <>
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                      From Account
                    </label>
                    <SearchableSelect
                      options={accountOptions}
                      value={account}
                      onChange={setAccount}
                      placeholder="From account"
                      searchPlaceholder="Search or create account…"
                      createLabel={(q) => `Create account "${q}"`}
                      ariaLabel="From account"
                      onCreateOption={(label) => {
                        const created = addAccount(label, 0);
                        return created?.id;
                      }}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                      To Account
                    </label>
                    <SearchableSelect
                      options={accountOptions}
                      value={toAccount}
                      onChange={setToAccount}
                      placeholder="To account"
                      searchPlaceholder="Search or create account…"
                      createLabel={(q) => `Create account "${q}"`}
                      ariaLabel="To account"
                      onCreateOption={(label) => {
                        const created = addAccount(label, 0);
                        return created?.id;
                      }}
                    />
                  </div>
                </>
              )}

              {type === 'investment' && (
                <>
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                      From Account
                    </label>
                    <SearchableSelect
                      options={accountOptions}
                      value={account}
                      onChange={setAccount}
                      placeholder="Select account"
                      searchPlaceholder="Search or create account…"
                      createLabel={(q) => `Create account "${q}"`}
                      ariaLabel="From account"
                      onCreateOption={(label) => {
                        const created = addAccount(label, 0);
                        return created?.id;
                      }}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                      Investment
                    </label>
                    <SearchableSelect
                      options={investmentOptions}
                      value={investmentTarget}
                      onChange={setInvestmentTarget}
                      placeholder="Select or create investment"
                      searchPlaceholder="e.g. Index Fund…"
                      createLabel={(q) => `Create "${q}"`}
                      ariaLabel="Investment target"
                      onCreateOption={(label) => {
                        setCustomInvestments((prev) =>
                          prev.includes(label) ? prev : [...prev, label]
                        );
                        return label;
                      }}
                    />
                  </div>
                </>
              )}

              {(type === 'loan_given' || type === 'loan_taken') && (
                <>
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                      {type === 'loan_given' ? 'From Account' : 'To Account'}
                    </label>
                    <SearchableSelect
                      options={accountOptions}
                      value={account}
                      onChange={setAccount}
                      placeholder="Select account"
                      searchPlaceholder="Search or create account…"
                      createLabel={(q) => `Create account "${q}"`}
                      ariaLabel="Account"
                      onCreateOption={(label) => {
                        const created = addAccount(label, 0);
                        return created?.id;
                      }}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                      Person
                    </label>
                    <SearchableSelect
                      options={peopleOptions}
                      value={person}
                      onChange={setPerson}
                      placeholder="Select or add person"
                      searchPlaceholder="Search or type a name…"
                      createLabel={(q) => `Create "${q}"`}
                      ariaLabel="Person"
                      onCreateOption={(label) => {
                        setCustomPeople((prev) =>
                          prev.includes(label) ? prev : [...prev, label]
                        );
                        return label;
                      }}
                    />
                  </div>
                </>
              )}

              <div className="flex flex-col gap-1 sm:col-span-2">
                <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                  Narration / note
                </label>
                <input
                  placeholder="Optional note about this entry"
                  value={narration}
                  onChange={(e) => setNarration(e.target.value)}
                  className="soft-input w-full"
                />
              </div>
            </div>

            {/* Expense splits */}
            <AnimatePresence initial={false}>
              {type === 'expense' && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.22, ease: softEase }}
                  className="mt-4"
                >
                  <div className="rounded-xl p-3" style={{ background: 'var(--surface-2)' }}>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                        Split with people (optional)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSplits((prev) => [
                            ...prev,
                            { id: Math.random().toString(36).slice(2, 8), person: '', amount: '' },
                          ])
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer"
                        style={{ color: 'var(--accent)' }}
                      >
                        <Plus className="h-3.5 w-3.5" /> Add person
                      </button>
                    </div>
                    <AnimatePresence initial={false}>
                      {splits.map((s) => (
                        <motion.div
                          key={s.id}
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.16 }}
                          className="flex items-center gap-2 mt-2"
                        >
                          <div className="flex-1 min-w-0">
                            <SearchableSelect
                              compact
                              options={peopleOptions}
                              value={s.person}
                              onChange={(val) =>
                                setSplits((prev) =>
                                  prev.map((x) => (x.id === s.id ? { ...x, person: val } : x))
                                )
                              }
                              placeholder="Person"
                              searchPlaceholder="Search or add person…"
                              createLabel={(q) => `Create "${q}"`}
                              ariaLabel="Split person"
                              onCreateOption={(label) => {
                                setCustomPeople((prev) =>
                                  prev.includes(label) ? prev : [...prev, label]
                                );
                                return label;
                              }}
                            />
                          </div>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="Amount"
                            value={s.amount}
                            onChange={(e) =>
                              setSplits((prev) =>
                                prev.map((x) =>
                                  x.id === s.id ? { ...x, amount: e.target.value } : x
                                )
                              )
                            }
                            className="soft-input w-28 font-mono-num !py-2"
                            style={{ background: 'var(--card)' }}
                          />
                          <button
                            type="button"
                            onClick={() => setSplits((prev) => prev.filter((x) => x.id !== s.id))}
                            aria-label="Remove split row"
                            className="soft-btn-ghost soft-btn-danger !p-2"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Footer actions */}
            <div className="mt-6 flex items-center justify-end gap-2">
              <button type="button" onClick={closeFinanceModal} className="soft-btn-ghost">
                Cancel
              </button>
              <button type="submit" className="soft-btn-primary">
                Save {entryTypeLabel(type)}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
