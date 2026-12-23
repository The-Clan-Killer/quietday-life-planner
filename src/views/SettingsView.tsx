import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronRight,
  Database,
  Download,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Tag,
  Trash2,
  Upload,
  User,
  Wallet,
  X,
} from 'lucide-react';
import type { CurrencyCode } from '../types/softhour';
import { CURRENCIES, HERO_SCENES, HERO_SKY_MODES, THEMES } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import { fmtCurrency, isSafeImageUrl, resolveHeroSky } from '../utils/helpers';
import { HeroSceneArt } from '../components/HeroSceneArt';
import { AnimatedModal, snappySpring, softEase } from '../components/MotionPrimitives';
import { HeaderSubtitle } from '../components/HeaderSlot';
import { PWAInstallButton } from '../components/PWAControls';

const ProfileShortcutCard: React.FC<{ onOpenProfile: () => void }> = ({ onOpenProfile }) => {
  const { state } = useSoftHour();
  const [avatarFailed, setAvatarFailed] = useState(false);

  const savedName = (state.profile?.name || '').trim();
  const savedAvatar = (state.profile?.avatar || '').trim();
  const savedMotto = (state.profile?.motto || '').trim();
  const hasValidAvatar = Boolean(savedAvatar) && isSafeImageUrl(savedAvatar) && !avatarFailed;

  useEffect(() => {
    setAvatarFailed(false);
  }, [savedAvatar]);

  const initials = useMemo(() => {
    if (!savedName) return '';
    return savedName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
  }, [savedName]);

  return (
    <section className="soft-card p-5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className="h-12 w-12 shrink-0 rounded-full overflow-hidden border grid place-items-center"
            style={{
              borderColor: 'var(--border)',
              background: 'var(--surface-2)',
              color: 'var(--text)',
            }}
          >
            {hasValidAvatar ? (
              <img
                src={savedAvatar}
                alt={savedName || 'Profile picture'}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : initials ? (
              <span className="font-display text-base font-bold">{initials}</span>
            ) : (
              <User className="h-5 w-5" style={{ color: 'var(--muted)' }} />
            )}
          </div>
          <div className="min-w-0">
            <h2
              className="font-display text-base font-bold tracking-tight truncate"
              style={{ color: 'var(--text)' }}
            >
              {savedName || 'Your profile'}
            </h2>
            <p className="text-xs truncate" style={{ color: 'var(--muted)' }}>
              {savedMotto || 'Photo, name, bio, motto, stats & trophies'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenProfile}
          className="soft-btn-ghost border inline-flex items-center gap-1 text-xs font-semibold shrink-0"
          style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          <span>Open profile</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </section>
  );
};

const FinanceManagerSection: React.FC = () => {
  const {
    state,
    addAccount,
    updateAccount,
    deleteAccount,
    addCategory,
    renameCategory,
    deleteCategory,
    setCurrency,
    requestConfirm,
  } = useSoftHour();
  const currency = state.currency || 'USD';

  const [panel, setPanel] = useState<'none' | 'accounts' | 'categories'>('none');
  const [catTab, setCatTab] = useState<'expense' | 'income'>('expense');

  // Inline edit states for clean icon-based Edit / Delete UX
  const [editingAcctId, setEditingAcctId] = useState<string | null>(null);
  const [acctNameDraft, setAcctNameDraft] = useState('');
  const [acctInitDraft, setAcctInitDraft] = useState('');

  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catNameDraft, setCatNameDraft] = useState('');

  const [newAcctName, setNewAcctName] = useState('');
  const [newAcctInitial, setNewAcctInitial] = useState('');
  const [newCatName, setNewCatName] = useState('');

  const togglePanel = (next: 'accounts' | 'categories') => {
    setPanel((prev) => (prev === next ? 'none' : next));
    setEditingAcctId(null);
    setEditingCatId(null);
  };

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAcctName.trim()) return;
    addAccount(newAcctName, parseFloat(newAcctInitial) || 0);
    setNewAcctName('');
    setNewAcctInitial('');
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    addCategory(catTab, newCatName);
    setNewCatName('');
  };

  return (
    <section className="soft-card p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="section-label">Finance accounts & categories</h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => togglePanel('accounts')}
            className="soft-btn-ghost border inline-flex items-center gap-1.5 text-xs font-semibold"
            style={{
              borderColor: panel === 'accounts' ? 'var(--accent)' : 'var(--border)',
              background: panel === 'accounts' ? 'var(--accent-soft)' : 'transparent',
              color: panel === 'accounts' ? 'var(--accent)' : 'var(--text)',
            }}
          >
            <Wallet className="h-3.5 w-3.5" />
            <span>Accounts ({state.accounts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => togglePanel('categories')}
            className="soft-btn-ghost border inline-flex items-center gap-1.5 text-xs font-semibold"
            style={{
              borderColor: panel === 'categories' ? 'var(--accent)' : 'var(--border)',
              background: panel === 'categories' ? 'var(--accent-soft)' : 'transparent',
              color: panel === 'categories' ? 'var(--accent)' : 'var(--text)',
            }}
          >
            <Tag className="h-3.5 w-3.5" />
            <span>Categories</span>
          </button>
        </div>
      </div>

      <div
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl px-4 py-3 border"
        style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
      >
        <div className="min-w-0">
          <div className="text-sm font-medium" style={{ color: 'var(--text)' }}>
            Currency
          </div>
          <div className="text-xs font-mono-num" style={{ color: 'var(--muted)' }}>
            Format only · preview {fmtCurrency(1250, currency)}
          </div>
        </div>
        <select
          aria-label="Preferred currency"
          value={currency}
          onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
          className="soft-input w-full sm:w-auto sm:min-w-[210px] !py-2 text-sm cursor-pointer"
        >
          {CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.symbol} {c.code} — {c.name}
            </option>
          ))}
        </select>
      </div>

      <AnimatePresence initial={false} mode="wait">
        {panel === 'accounts' && (
          <motion.div
            key="accounts-list"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: softEase }}
            className="overflow-hidden flex flex-col gap-3 pt-2 border-t"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex flex-col">
              {state.accounts.map((a) => {
                const isEditing = editingAcctId === a.id;
                return (
                  <div
                    key={a.id}
                    className="flex items-center gap-2 py-2.5 border-b last:border-b-0"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    {isEditing ? (
                      <>
                        <input
                          value={acctNameDraft}
                          onChange={(e) => setAcctNameDraft(e.target.value)}
                          className="soft-input flex-1 min-w-0 !py-1.5 text-sm"
                          autoFocus
                        />
                        <input
                          type="number"
                          step="0.01"
                          value={acctInitDraft}
                          onChange={(e) => setAcctInitDraft(e.target.value)}
                          className="soft-input w-24 font-mono-num !py-1.5 text-sm"
                        />
                        <button
                          type="button"
                          aria-label="Save account"
                          onClick={() => {
                            updateAccount(a.id, {
                              name: acctNameDraft,
                              initial: parseFloat(acctInitDraft) || 0,
                            });
                            setEditingAcctId(null);
                          }}
                          className="soft-btn-ghost !p-1.5"
                          style={{ color: 'var(--good)' }}
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel edit"
                          onClick={() => setEditingAcctId(null)}
                          className="soft-btn-ghost !p-1.5"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="flex-1 min-w-0">
                          <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                            {a.name}
                          </span>
                          <span
                            className="ml-2 text-xs font-mono-num"
                            style={{ color: 'var(--muted)' }}
                          >
                            start {fmtCurrency(Number(a.initial || 0), currency)}
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label={`Edit account ${a.name}`}
                          onClick={() => {
                            setEditingAcctId(a.id);
                            setAcctNameDraft(a.name);
                            setAcctInitDraft(String(a.initial || 0));
                          }}
                          className="soft-btn-ghost !p-1.5"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete account ${a.name}`}
                          onClick={() =>
                            requestConfirm({
                              title: 'Delete account?',
                              message: `Remove "${a.name}" from your account list? Existing entries remain saved.`,
                              confirmLabel: 'Delete',
                              destructive: true,
                              onConfirm: () => deleteAccount(a.id),
                            })
                          }
                          className="soft-btn-ghost soft-btn-danger !p-1.5"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddAccount} className="flex flex-wrap sm:flex-nowrap gap-2">
              <input
                value={newAcctName}
                onChange={(e) => setNewAcctName(e.target.value)}
                placeholder="New account name"
                className="soft-input flex-1 min-w-[140px] !py-2"
              />
              <input
                type="number"
                step="0.01"
                value={newAcctInitial}
                onChange={(e) => setNewAcctInitial(e.target.value)}
                placeholder="Start $"
                className="soft-input w-24 font-mono-num !py-2"
              />
              <button type="submit" className="soft-btn-primary inline-flex items-center gap-1 !py-2">
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </form>
          </motion.div>
        )}

        {panel === 'categories' && (
          <motion.div
            key="categories-list"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: softEase }}
            className="overflow-hidden flex flex-col gap-3 pt-2 border-t"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-1 p-1 rounded-xl w-fit" style={{ background: 'var(--surface-2)' }}>
              {(['expense', 'income'] as const).map((tab) => {
                const active = catTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setCatTab(tab);
                      setEditingCatId(null);
                    }}
                    className="px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-colors"
                    style={{
                      background: active ? 'var(--accent)' : 'transparent',
                      color: active ? '#fff' : 'var(--text)',
                    }}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col max-h-60 overflow-y-auto pr-1">
              {state.categories[catTab].map((c) => {
                const isEditing = editingCatId === c.id;
                return (
                  <div
                    key={c.id}
                    className="flex items-center gap-2 py-2 border-b last:border-b-0"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    {isEditing ? (
                      <>
                        <input
                          value={catNameDraft}
                          onChange={(e) => setCatNameDraft(e.target.value)}
                          className="soft-input flex-1 min-w-0 !py-1.5 text-sm"
                          autoFocus
                        />
                        <button
                          type="button"
                          aria-label="Save category"
                          onClick={() => {
                            renameCategory(catTab, c.id, catNameDraft);
                            setEditingCatId(null);
                          }}
                          className="soft-btn-ghost !p-1.5"
                          style={{ color: 'var(--good)' }}
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel edit"
                          onClick={() => setEditingCatId(null)}
                          className="soft-btn-ghost !p-1.5"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="flex-1 min-w-0 text-sm truncate" style={{ color: 'var(--text)' }}>
                          {c.name}
                        </span>
                        <button
                          type="button"
                          aria-label={`Edit category ${c.name}`}
                          onClick={() => {
                            setEditingCatId(c.id);
                            setCatNameDraft(c.name);
                          }}
                          className="soft-btn-ghost !p-1.5"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete category ${c.name}`}
                          onClick={() =>
                            requestConfirm({
                              title: 'Delete category?',
                              message: `Remove "${c.name}" from ${catTab} categories?`,
                              confirmLabel: 'Delete',
                              destructive: true,
                              onConfirm: () => deleteCategory(catTab, c.id),
                            })
                          }
                          className="soft-btn-ghost soft-btn-danger !p-1.5"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddCategory} className="flex gap-2">
              <input
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder={`New ${catTab} category`}
                className="soft-input flex-1 min-w-0 !py-2"
              />
              <button type="submit" className="soft-btn-primary inline-flex items-center gap-1 !py-2">
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

const AppLockSection: React.FC = () => {
  const {
    state,
    lockApp,
    setAppPassword,
    changeAppPassword,
    removeAppPassword,
  } = useSoftHour();

  const [modalMode, setModalMode] = useState<'none' | 'set' | 'change' | 'remove'>('none');
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [hint, setHint] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const enabled = Boolean(state.appLock?.enabled);

  const openModal = (mode: 'set' | 'change' | 'remove') => {
    setCurrentPw('');
    setNewPw('');
    setConfirmPw('');
    setHint(mode === 'change' ? state.appLock?.hint || '' : '');
    setShowPw(false);
    setError('');
    setModalMode(mode);
  };

  const closeModal = () => {
    if (busy) return;
    setModalMode('none');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');

    if (modalMode === 'set' || modalMode === 'change') {
      if (newPw.length < 4) {
        setError('Use at least 4 characters for your password.');
        return;
      }
      if (newPw !== confirmPw) {
        setError('Passwords do not match.');
        return;
      }
    }

    setBusy(true);
    let res: { ok: boolean; error?: string } = { ok: false };
    if (modalMode === 'set') {
      res = await setAppPassword(newPw, hint);
    } else if (modalMode === 'change') {
      res = await changeAppPassword(currentPw, newPw, hint);
    } else if (modalMode === 'remove') {
      res = await removeAppPassword(currentPw);
    }
    setBusy(false);

    if (!res.ok) {
      setError(res.error || 'Something went wrong. Please try again.');
      return;
    }
    setModalMode('none');
  };

  const inputType = showPw ? 'text' : 'password';

  return (
    <section className="soft-card p-5 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="section-label">App lock</h2>
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
            style={{
              background: enabled ? 'color-mix(in srgb, var(--good) 14%, transparent)' : 'var(--surface-2)',
              color: enabled ? 'var(--good)' : 'var(--muted)',
            }}
          >
            {enabled ? <ShieldCheck className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
            {enabled ? 'Enabled' : 'Off'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!enabled ? (
            <button
              type="button"
              onClick={() => openModal('set')}
              className="soft-btn-primary inline-flex items-center gap-1.5 text-xs font-semibold"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Set password</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={lockApp}
                className="soft-btn-primary inline-flex items-center gap-1.5 text-xs font-semibold"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Lock now</span>
              </button>
              <button
                type="button"
                onClick={() => openModal('change')}
                className="soft-btn-ghost border text-xs font-semibold"
                style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                Change password
              </button>
              <button
                type="button"
                onClick={() => openModal('remove')}
                className="soft-btn-ghost soft-btn-danger text-xs font-semibold"
              >
                Remove
              </button>
            </>
          )}
        </div>
      </div>

      <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
        {enabled
          ? `QuietDay locks whenever you reload or tap Lock${
              state.appLock?.hint ? ' · Recovery hint saved.' : '.'
            } Only a salted hash is stored locally.`
          : 'Protect your planner on shared devices. Locks on page reload and with the Lock button in the header.'}
      </p>

      <AnimatedModal
        open={modalMode !== 'none'}
        onClose={closeModal}
        title={
          modalMode === 'set'
            ? 'Set app password'
            : modalMode === 'change'
            ? 'Change app password'
            : 'Remove app password'
        }
        subtitle={
          modalMode === 'remove'
            ? 'Confirm your current password to turn off app lock.'
            : 'Stored locally as a salted hash. Avoid sharing backups containing sensitive data.'
        }
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {(modalMode === 'change' || modalMode === 'remove') && (
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                Current password
              </label>
              <div className="relative">
                <input
                  type={inputType}
                  value={currentPw}
                  onChange={(e) => {
                    setCurrentPw(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Enter current password"
                  autoComplete="current-password"
                  className="soft-input w-full !pr-10"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Hide passwords' : 'Show passwords'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 cursor-pointer"
                  style={{ color: 'var(--muted)' }}
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          {(modalMode === 'set' || modalMode === 'change') && (
            <>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                  {modalMode === 'change' ? 'New password' : 'Password'}
                </label>
                <div className="relative">
                  <input
                    type={inputType}
                    value={newPw}
                    onChange={(e) => {
                      setNewPw(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="At least 4 characters"
                    autoComplete="new-password"
                    className="soft-input w-full !pr-10"
                    autoFocus={modalMode === 'set'}
                  />
                  {modalMode === 'set' && (
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? 'Hide passwords' : 'Show passwords'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 cursor-pointer"
                      style={{ color: 'var(--muted)' }}
                    >
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                  Confirm password
                </label>
                <input
                  type={inputType}
                  value={confirmPw}
                  onChange={(e) => {
                    setConfirmPw(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  className="soft-input w-full"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                  Optional hint
                </label>
                <input
                  type="text"
                  value={hint}
                  onChange={(e) => setHint(e.target.value)}
                  placeholder="A gentle clue if you forget"
                  maxLength={80}
                  className="soft-input w-full"
                />
              </div>
            </>
          )}

          {error && (
            <p className="text-xs font-medium" style={{ color: 'var(--bad)' }}>
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 mt-2">
            <button
              type="button"
              onClick={closeModal}
              className="soft-btn-ghost"
              disabled={busy}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className={
                modalMode === 'remove'
                  ? 'rounded-xl px-4 py-2 text-sm font-semibold text-white cursor-pointer'
                  : 'soft-btn-primary'
              }
              style={modalMode === 'remove' ? { background: 'var(--bad)' } : undefined}
            >
              {busy
                ? 'Saving…'
                : modalMode === 'set'
                ? 'Enable lock'
                : modalMode === 'change'
                ? 'Save password'
                : 'Remove lock'}
            </button>
          </div>
        </form>
      </AnimatedModal>
    </section>
  );
};

export const SettingsView: React.FC<{ onOpenProfile: () => void }> = ({ onOpenProfile }) => {
  const {
    state,
    setTheme,
    setHeroScene,
    setHeroSkyMode,
    exportJson,
    importJson,
    loadDemo2026,
    resetAll,
    requestConfirm,
  } = useSoftHour();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const skyMode = state.heroSkyMode || 'auto';
  const nowRef = useMemo(() => new Date(), []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      importJson(String(reader.result || ''));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="flex flex-col gap-5">
      <HeaderSubtitle text="Appearance & preferences" />
      {/* Profile shortcut */}
      <ProfileShortcutCard onOpenProfile={onOpenProfile} />

      {/* Themes */}
      <section className="soft-card p-5">
        <h2 className="section-label mb-3.5">Theme</h2>
        <div className="flex flex-wrap gap-3">
          {THEMES.map((t) => {
            const active = state.theme === t.id;
            return (
              <motion.button
                key={t.id}
                type="button"
                whileHover={{ y: -2, scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                transition={snappySpring}
                onClick={() => setTheme(t.id)}
                className="relative flex flex-col justify-between h-20 w-28 rounded-2xl p-3 border-2 text-left cursor-pointer transition-shadow"
                style={{
                  background: t.bg,
                  color: t.text,
                  borderColor: active ? t.accent : 'var(--border)',
                  boxShadow: active
                    ? `0 0 0 3px color-mix(in srgb, ${t.accent} 24%, transparent)`
                    : 'none',
                }}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="h-3.5 w-3.5 rounded-full" style={{ background: t.accent }} />
                  {active && (
                    <span
                      className="grid h-4.5 w-4.5 place-items-center rounded-full text-white"
                      style={{ background: t.accent }}
                    >
                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    </span>
                  )}
                </div>
                <span className="font-display text-xs font-bold">{t.name}</span>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Hero Scene */}
      <section className="soft-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="section-label">Hero scene</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
              Choose one of 10 animated environments and its sky lighting mood
            </p>
          </div>
          <div
            role="radiogroup"
            aria-label="Sky mood"
            className="inline-flex items-center gap-0.5 rounded-xl p-1 w-fit max-w-full overflow-x-auto no-scrollbar"
            style={{ background: 'var(--surface-2)' }}
          >
            {HERO_SKY_MODES.map((m) => {
              const active = skyMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setHeroSkyMode(m.id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  style={{
                    background: active ? 'var(--accent)' : 'transparent',
                    color: active ? '#fff' : 'var(--text)',
                  }}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {HERO_SCENES.map((s) => {
            const active = (state.heroScene || 'mountains') === s.id;
            const thumbSky = resolveHeroSky(nowRef, skyMode, s.id);
            return (
              <motion.button
                key={s.id}
                type="button"
                whileHover={{ y: -2, scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={snappySpring}
                onClick={() => setHeroScene(s.id)}
                className="relative flex flex-col overflow-hidden rounded-2xl border-2 text-left cursor-pointer transition-shadow"
                style={{
                  background: 'var(--card)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  boxShadow: active
                    ? '0 0 0 3px color-mix(in srgb, var(--accent) 22%, transparent)'
                    : 'none',
                }}
              >
                <div className={`sky-${thumbSky.phase} relative h-20 w-full overflow-hidden`}>
                  <span
                    className={`pointer-events-none absolute z-[1] h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                      thumbSky.pos.isSun ? 'hero-orb-sun' : 'hero-orb-moon'
                    }`}
                    style={{
                      left: `${thumbSky.pos.x}%`,
                      top: `${Math.min(54, thumbSky.pos.y)}%`,
                    }}
                  />
                  <HeroSceneArt
                    scene={s.id}
                    phase={thumbSky.phase}
                    isSun={thumbSky.pos.isSun}
                    sunX={thumbSky.pos.x}
                    mini
                  />
                  {active && (
                    <span
                      className="absolute top-2 right-2 z-10 grid h-5 w-5 place-items-center rounded-full text-white shadow-sm"
                      style={{ background: 'var(--accent)' }}
                    >
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                  )}
                </div>
                <div className="p-2.5 flex flex-col gap-0.5">
                  <span className="font-display text-xs font-bold" style={{ color: 'var(--text)' }}>
                    {s.name}
                  </span>
                  <span className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                    {s.subtitle}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* App Lock */}
      <AppLockSection />

      {/* Minimal collapsible Finance Accounts & Categories Manager */}
      <FinanceManagerSection />

      {/* Local Data Backup */}
      <section className="soft-card p-5">
        <h2 className="section-label mb-3">Data & offline</h2>
        <div className="flex flex-wrap items-center gap-2.5">
          <PWAInstallButton />
          <button
            type="button"
            onClick={exportJson}
            className="soft-btn-primary inline-flex items-center gap-2"
          >
            <Download className="h-4 w-4" /> Export JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="soft-btn-ghost border inline-flex items-center gap-2"
            style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <Upload className="h-4 w-4" /> Import
          </button>
          <button
            type="button"
            onClick={() =>
              requestConfirm({
                title: 'Load 2026 demo data?',
                message:
                  'Replaces your current entries with full-year Jan–Dec 2026 sample data for checking and development. Your App Lock settings and theme stay intact, and you can reset anytime.',
                confirmLabel: 'Load demo data',
                onConfirm: loadDemo2026,
              })
            }
            className="soft-btn-ghost border inline-flex items-center gap-2"
            style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <Database className="h-4 w-4" style={{ color: 'var(--accent)' }} /> Load 2026 demo data
          </button>
          <button
            type="button"
            onClick={() =>
              requestConfirm({
                title: 'Erase all data?',
                message:
                  'This clears all habits, tasks, finances, journal entries, books, and vision items stored in this browser.',
                confirmLabel: 'Reset everything',
                destructive: true,
                onConfirm: resetAll,
              })
            }
            className="soft-btn-ghost soft-btn-danger inline-flex items-center gap-2"
          >
            <RotateCcw className="h-4 w-4" /> Reset all
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          onChange={handleFileChange}
          hidden
        />
        <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
          Everything is stored locally in IndexedDB inside your browser so QuietDay works offline with generous storage. Use JSON export anytime for extra backups, or Reset all to start fresh.
        </p>
      </section>
    </div>
  );
};
