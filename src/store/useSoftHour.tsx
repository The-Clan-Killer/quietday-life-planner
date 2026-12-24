import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type {
  ActiveReminder,
  Book,
  BookChapter,
  CalendarEvent,
  Companion3DId,
  CurrencyCode,
  FinanceAccount,
  FinanceCategory,
  FinanceEntry,
  Habit,
  HeroSceneId,
  HeroSkyMode,
  JournalBlankPage,
  JournalFontId,
  ReminderSettings,
  SleepCompanionId,
  SoftHourState,
  TabId,
  TaskQuadrant,
  TaskStatus,
  ThemeId,
  UserProfile,
  VisionCenter,
  VisionGoal,
} from '../types/softhour';
import { CURRENCIES, TASK_QUADRANTS, THEMES, TROPHIES } from '../types/softhour';
import { meditationAudio } from '../utils/mediaUtils';
import {
  buildTestReminder,
  evaluateDueReminders,
  sendBrowserNotification,
} from '../utils/reminderUtils';
import {
  ACTION_ID_DRINK,
  ACTION_ID_LOG_SLEEP,
  ACTION_ID_MARK_DONE,
  ACTION_ID_OPEN,
  ACTION_ID_SNOOZE_10,
  ACTION_ID_SNOOZE_15,
  attachNativeNotificationListener,
  clearAllNativeScheduledReminders,
  syncNativeScheduledReminders,
  type NativeActionEvent,
} from '../utils/nativeReminders';
import { registerRecoverySnapshotGetter } from '../utils/recoverySnapshot';
import {
  MAX_BACKUP_FILE_BYTES,
  createDefaultState,
  dateKey,
  fmtCurrency,
  getCurrencyMeta,
  inferTaskQuadrant,
  isPlainObject,
  migrateState,
  parseQuickAdd,
  sanitizeImageUrl,
  todayKey,
  uid,
} from '../utils/helpers';
import { buildDemo2026State } from '../data/demo2026';
import {
  LOCK_PBKDF2_ITERATIONS,
  MAX_LOCK_HINT_LENGTH,
  MAX_LOCK_PASSWORD_LENGTH,
  MIN_NEW_LOCK_PASSWORD_LENGTH,
  createLockCredential,
  isWebCryptoAvailable,
  verifyAndDeriveLockKey,
} from '../utils/lockCrypto';
import type { DecryptedPdfRecord } from '../utils/pdfStorage';
import {
  clearAllPdfBlobs,
  deletePdfBlob,
  getPdfBlob,
  rekeyAllPdfBlobs,
  savePdfBlob,
} from '../utils/pdfStorage';
import type { EncryptedPlannerRecord } from '../utils/appStorage';
import {
  clearBootLockHint,
  clearLegacyLocalStorage,
  clearLockGuard,
  clearPlannerStateFromIDB,
  decryptPlannerRecord,
  loadLockGuard,
  loadPlannerEnvelopeFromIDB,
  readBootLockHint,
  readLegacyLocalStorage,
  readLockGuardSync,
  saveLockGuard,
  savePlannerStateToIDB,
  writeBootLockHint,
  writeLegacyLocalStorageFallback,
} from '../utils/appStorage';

export interface ToastAction {
  label: string;
  onAction: () => void;
  durationMs?: number;
}

export interface ToastMessage {
  id: string;
  message: string;
  tone?: 'default' | 'trophy' | 'good' | 'warn';
  actionLabel?: string;
  onAction?: () => void;
}

export interface XpBurst {
  id: string;
  amount: number;
}

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}

export type FocusSessionMode = 'focus' | 'break';

export interface FocusTimerState {
  active: boolean;
  modalOpen: boolean;
  activeTaskId: string | null;
  mode: FocusSessionMode;
  durationMin: number;
  remainingSec: number;
  running: boolean;
  completedPrompt: {
    mode: FocusSessionMode;
    minutes: number;
    taskId: string | null;
  } | null;
}

export interface NavigationTarget {
  id: string;
  tab: TabId;
  kind: 'task' | 'event' | 'book' | 'journal' | 'finance' | 'vision' | 'wellness' | 'settings';
  itemId?: string;
  date?: string;
  query?: string;
}

interface SoftHourContextValue {
  state: SoftHourState;
  toasts: ToastMessage[];
  xpBursts: XpBurst[];
  confirmRequest: ConfirmRequest | null;
  toast: (message: string, tone?: ToastMessage['tone'], action?: ToastAction) => void;
  dismissToast: (id: string) => void;
  requestConfirm: (req: ConfirmRequest) => void;
  closeConfirm: () => void;
  toggleCollapsed: () => void;
  setTheme: (theme: ThemeId) => void;
  setHeroScene: (heroScene: HeroSceneId) => void;
  setHeroSkyMode: (heroSkyMode: HeroSkyMode) => void;
  setSleepCompanion: (sleepCompanion: SleepCompanionId) => void;
  setCompanion3D: (companion3D: Companion3DId) => void;
  updateReminderSettings: (patch: Partial<ReminderSettings>) => void;
  activeReminders: ActiveReminder[];
  snoozeReminder: (id: string, minutes?: number) => void;
  dismissReminder: (id: string, opts?: { showDisappointed?: boolean }) => void;
  drinkFromReminder: (id: string) => void;
  triggerTestReminder: (kind: 'water' | 'sleep') => void;
  scheduledRemindersCount: number;
  syncNativeReminders: () => Promise<number>;
  setCurrency: (currency: CurrencyCode) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  quickAdd: (raw: string) => boolean;
  checkInHabit: (id: string) => void;
  toggleHabitDate: (id: string, dateStr: string) => void;
  addHabit: (h: Omit<Habit, 'id' | 'streak' | 'banked' | 'lastDone'>) => void;
  deleteHabit: (id: string) => void;
  addTask: (
    text: string,
    opts?: {
      status?: TaskStatus;
      quadrant?: TaskQuadrant;
      deadlineDate?: string;
      deadlineTime?: string;
    }
  ) => void;
  toggleTask: (id: string) => void;
  setTaskStatus: (id: string, status: TaskStatus) => void;
  setTaskQuadrant: (id: string, quadrant: TaskQuadrant) => void;
  postponeTask: (id: string, deadlineDate: string, deadlineTime: string) => void;
  deleteTask: (id: string) => void;
  addEvent: (ev: Omit<CalendarEvent, 'id'>) => void;
  updateEvent: (id: string, patch: Partial<Omit<CalendarEvent, 'id'>>) => void;
  excludeEventDate: (id: string, date: string) => void;
  toggleEventOccurrenceDone: (id: string, date: string) => void;
  deleteEvent: (id: string) => void;
  addFinance: (entry: Omit<FinanceEntry, 'id'>) => void;
  deleteFinance: (id: string) => void;
  setBudget: (categoryId: string, limit: number) => void;
  addAccount: (name: string, initial?: number) => FinanceAccount | null;
  updateAccount: (id: string, patch: { name?: string; initial?: number }) => void;
  deleteAccount: (id: string) => void;
  addCategory: (type: 'income' | 'expense', name: string) => FinanceCategory | null;
  renameCategory: (type: 'income' | 'expense', id: string, name: string) => void;
  deleteCategory: (type: 'income' | 'expense', id: string) => void;
  isFinanceModalOpen: boolean;
  openFinanceModal: () => void;
  closeFinanceModal: () => void;
  isWeeklyReviewOpen: boolean;
  openWeeklyReview: () => void;
  closeWeeklyReview: () => void;
  setWaterDelta: (delta: number) => void;
  setMood: (value: number) => void;
  setSleep: (hours: number) => void;
  logMeditation: (minutes: number) => void;
  addJournal: (
    text: string,
    xpBonus?: number,
    dateOverride?: string,
    font?: JournalFontId
  ) => void;
  updateJournalEntry: (id: string, text: string, font?: JournalFontId | null) => void;
  updateJournalEntryFont: (id: string, font?: JournalFontId) => void;
  deleteJournalEntry: (id: string) => void;
  setJournalFont: (font: JournalFontId) => void;
  updateJournalSummary: (text: string) => void;
  updateJournalSummaryFont: (font?: JournalFontId) => void;
  updateJournalLearnings: (year: string, text: string) => void;
  updateJournalLearningsFont: (year: string, font?: JournalFontId) => void;
  addJournalBlankPage: (title?: string, font?: JournalFontId) => JournalBlankPage;
  updateJournalBlankPage: (
    id: string,
    patch: Partial<Pick<JournalBlankPage, 'title' | 'content' | 'font'>>
  ) => void;
  deleteJournalBlankPage: (id: string) => void;
  addBook: (b: Omit<Book, 'id' | 'read'>) => Book;
  updateBookRead: (id: string, pages: number) => void;
  updateBookMeta: (id: string, patch: Partial<Omit<Book, 'id'>>) => void;
  addBookChapter: (bookId: string, title?: string) => BookChapter | null;
  updateBookChapter: (bookId: string, chapterId: string, patch: Partial<Omit<BookChapter, 'id'>>) => void;
  deleteBookChapter: (bookId: string, chapterId: string) => void;
  deleteBook: (id: string) => void;
  addVision: (
    url: string,
    caption: string,
    opts?: { parentId?: string | null; imageData?: string; linkedGoalId?: string }
  ) => void;
  updateVision: (
    id: string,
    patch: { caption?: string; url?: string; imageData?: string; linkedGoalId?: string }
  ) => void;
  updateVisionCenter: (patch: Partial<VisionCenter>) => void;
  deleteVision: (id: string) => void;
  addVisionGoal: (goal: Omit<VisionGoal, 'id'>) => void;
  updateVisionGoal: (id: string, patch: Partial<Omit<VisionGoal, 'id'>>) => void;
  deleteVisionGoal: (id: string) => void;
  adjustVisionGoalValue: (id: string, delta: number) => void;
  toggleVisionGoalItem: (goalId: string, itemId: string) => void;
  addVisionGoalItem: (goalId: string, text: string) => void;
  checkInVisionGoalStreak: (goalId: string) => void;
  isLocked: boolean;
  lockCooldownSec: number;
  lockApp: () => void;
  unlockApp: (password: string) => Promise<{ ok: boolean; error?: string; retryAfterSec?: number }>;
  setAppPassword: (password: string, hint?: string) => Promise<{ ok: boolean; error?: string }>;
  changeAppPassword: (
    currentPassword: string,
    nextPassword: string,
    hint?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  removeAppPassword: (currentPassword: string) => Promise<{ ok: boolean; error?: string }>;
  saveBookPdf: (id: string, file: Blob, name: string) => Promise<void>;
  loadBookPdf: (id: string) => Promise<DecryptedPdfRecord | null>;
  focusTimer: FocusTimerState;
  startFocusSession: (opts?: {
    taskId?: string | null;
    minutes?: number;
    mode?: FocusSessionMode;
    openModal?: boolean;
  }) => void;
  toggleFocusPause: () => void;
  setFocusPreset: (minutes: number, mode?: FocusSessionMode) => void;
  linkFocusTask: (taskId: string | null) => void;
  completeFocusEarly: () => void;
  stopFocusSession: () => void;
  openFocusModal: () => void;
  closeFocusModal: () => void;
  dismissFocusComplete: () => void;
  navigationTarget: NavigationTarget | null;
  setNavigationTarget: (target: Omit<NavigationTarget, 'id'>) => void;
  clearNavigationTarget: (id: string) => void;
  importJson: (jsonText: string) => boolean;
  exportJson: () => void;
  loadDemo2026: () => void;
  resetAll: () => void;
}

const SoftHourContext = createContext<SoftHourContextValue | null>(null);

function makeLockedShellState(theme: ThemeId, appLock: SoftHourState['appLock']): SoftHourState {
  const base = createDefaultState();
  return {
    ...base,
    theme,
    appLock,
  };
}

function computeInitialBoot(): {
  initialState: SoftHourState;
  initiallyLocked: boolean;
  initialCooldownSec: number;
} {
  const guard = readLockGuardSync();
  const initialCooldownSec =
    guard.blockedUntil > Date.now()
      ? Math.max(1, Math.ceil((guard.blockedUntil - Date.now()) / 1000))
      : 0;
  const bootHint = readBootLockHint();
  if (bootHint?.enabled) {
    return {
      initialState: makeLockedShellState(bootHint.theme, {
        enabled: true,
        salt: '',
        hash: '',
        iterations: LOCK_PBKDF2_ITERATIONS,
        hint: bootHint.hint,
      }),
      initiallyLocked: true,
      initialCooldownSec,
    };
  }
  const legacy = readLegacyLocalStorage();
  if (!legacy) {
    return {
      initialState: createDefaultState(),
      initiallyLocked: false,
      initialCooldownSec,
    };
  }
  try {
    const migrated = migrateState(legacy);
    if (migrated.appLock?.enabled) {
      return {
        initialState: makeLockedShellState(migrated.theme, migrated.appLock),
        initiallyLocked: true,
        initialCooldownSec,
      };
    }
    return {
      initialState: migrated,
      initiallyLocked: false,
      initialCooldownSec,
    };
  } catch {
    return {
      initialState: createDefaultState(),
      initiallyLocked: false,
      initialCooldownSec,
    };
  }
}

export const SoftHourProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const bootRef = useRef<ReturnType<typeof computeInitialBoot> | null>(null);
  if (!bootRef.current) {
    bootRef.current = computeInitialBoot();
  }
  const [state, setState] = useState<SoftHourState>(() => bootRef.current!.initialState);
  const [isLocked, setIsLocked] = useState<boolean>(() => bootRef.current!.initiallyLocked);
  const [lockCooldownSec, setLockCooldownSec] = useState<number>(
    () => bootRef.current!.initialCooldownSec
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [xpBursts, setXpBursts] = useState<XpBurst[]>([]);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const [isFinanceModalOpen, setIsFinanceModalOpen] = useState(false);
  const [isWeeklyReviewOpen, setIsWeeklyReviewOpen] = useState(false);
  const [activeReminders, setActiveReminders] = useState<ActiveReminder[]>([]);
  const [scheduledRemindersCount, setScheduledRemindersCount] = useState(0);
  const [idbHydrated, setIdbHydrated] = useState(false);
  const activeRemindersRef = useRef<ActiveReminder[]>(activeReminders);
  activeRemindersRef.current = activeReminders;
  const reminderCloseTimersRef = useRef<Map<string, number>>(new Map());
  const pendingNativeActionsRef = useRef<NativeActionEvent[]>([]);
  const [navigationTarget, setNavigationTargetState] = useState<NavigationTarget | null>(null);
  const [focusTimer, setFocusTimer] = useState<FocusTimerState>({
    active: false,
    modalOpen: false,
    activeTaskId: null,
    mode: 'focus',
    durationMin: 25,
    remainingSec: 25 * 60,
    running: false,
    completedPrompt: null,
  });
  const focusEndAtRef = useRef<number | null>(null);
  const focusTimerRef = useRef<FocusTimerState>(focusTimer);
  focusTimerRef.current = focusTimer;
  const toastTimers = useRef<Map<string, number>>(new Map());
  const idbReadyRef = useRef(false);
  const dirtyDuringHydrateRef = useRef(false);
  const latestStateRef = useRef<SoftHourState>(state);
  const isLockedRef = useRef<boolean>(isLocked);
  const saveTimerRef = useRef<number | null>(null);
  const encryptionKeyRef = useRef<CryptoKey | null>(null);
  const lockedEnvelopeRef = useRef<EncryptedPlannerRecord | null>(null);
  const lockedLegacyPlaintextRef = useRef<SoftHourState | null>(null);
  const pendingLockSaveRef = useRef<Promise<unknown> | null>(null);
  const unlockFailuresRef = useRef(readLockGuardSync().failures);
  const unlockBlockedUntilRef = useRef(readLockGuardSync().blockedUntil);

  latestStateRef.current = state;
  isLockedRef.current = isLocked;

  // Expose a lock-aware snapshot getter so the global ErrorBoundary can export a recovery backup
  useEffect(() => {
    registerRecoverySnapshotGetter(() => {
      if (isLockedRef.current) return { kind: 'locked' };
      const { appLock: _excluded, ...portable } = latestStateRef.current;
      void _excluded;
      return {
        kind: 'ready',
        json: JSON.stringify(portable, null, 2),
        filename: `quietday-recovery-${todayKey()}.json`,
      };
    });
    return () => registerRecoverySnapshotGetter(null);
  }, []);

  // Hydrate primary state from IndexedDB, supporting encrypted vaults & persisted lock cooldown
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [guard, envelope] = await Promise.all([
        loadLockGuard(),
        loadPlannerEnvelopeFromIDB(),
      ]);
      if (cancelled) return;

      unlockFailuresRef.current = guard.failures;
      unlockBlockedUntilRef.current = guard.blockedUntil;
      if (guard.blockedUntil > Date.now()) {
        setLockCooldownSec(Math.max(1, Math.ceil((guard.blockedUntil - Date.now()) / 1000)));
      }

      if (envelope?.kind === 'encrypted') {
        lockedEnvelopeRef.current = envelope.record;
        lockedLegacyPlaintextRef.current = null;
        encryptionKeyRef.current = null;
        clearLegacyLocalStorage();
        writeBootLockHint({
          enabled: true,
          theme: envelope.record.theme,
          hint: envelope.record.appLock.hint || '',
        });
        setState(makeLockedShellState(envelope.record.theme, envelope.record.appLock));
        setIsLocked(true);
      } else if (envelope?.kind === 'plain') {
        const migrated = migrateState(envelope.state);
        if (migrated.appLock?.enabled) {
          lockedLegacyPlaintextRef.current = migrated;
          lockedEnvelopeRef.current = null;
          encryptionKeyRef.current = null;
          clearLegacyLocalStorage();
          writeBootLockHint({
            enabled: true,
            theme: migrated.theme,
            hint: migrated.appLock.hint || '',
          });
          setState(makeLockedShellState(migrated.theme, migrated.appLock));
          setIsLocked(true);
        } else if (!dirtyDuringHydrateRef.current) {
          clearBootLockHint();
          setState(migrated);
          setIsLocked(false);
        }
      } else {
        const legacy = readLegacyLocalStorage();
        const seed = legacy ? migrateState(legacy) : latestStateRef.current;
        if (seed.appLock?.enabled) {
          lockedLegacyPlaintextRef.current = seed;
          clearLegacyLocalStorage();
          writeBootLockHint({
            enabled: true,
            theme: seed.theme,
            hint: seed.appLock.hint || '',
          });
          setState(makeLockedShellState(seed.theme, seed.appLock));
          setIsLocked(true);
        } else {
          await savePlannerStateToIDB(seed, null);
        }
      }
      idbReadyRef.current = true;
      setIdbHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced persist to IndexedDB (encrypted when App Lock is active)
  const isInitialSaveRunRef = useRef(true);
  useEffect(() => {
    if (isInitialSaveRunRef.current) {
      isInitialSaveRunRef.current = false;
      return;
    }
    if (!idbReadyRef.current) {
      dirtyDuringHydrateRef.current = true;
      return;
    }
    if (isLockedRef.current) {
      return;
    }
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      const snapshot = latestStateRef.current;
      const key = encryptionKeyRef.current;
      if (snapshot.appLock?.enabled) {
        clearLegacyLocalStorage();
        if (!key) return;
        void savePlannerStateToIDB(snapshot, key);
      } else {
        void savePlannerStateToIDB(snapshot, null).then((ok) => {
          if (!ok) writeLegacyLocalStorageFallback(snapshot);
        });
      }
    }, 180);
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [state]);

  // Flush pending writes when the tab hides or closes
  useEffect(() => {
    const flush = () => {
      if (!idbReadyRef.current || isLockedRef.current) return;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const snapshot = latestStateRef.current;
      const key = encryptionKeyRef.current;
      if (snapshot.appLock?.enabled && !key) return;
      void savePlannerStateToIDB(snapshot, key);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Apply theme attribute & meta theme-color
  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    const themeMeta = THEMES.find((t) => t.id === state.theme);
    if (meta && themeMeta) meta.setAttribute('content', themeMeta.metaColor);
  }, [state.theme]);

  // Clean up toast timers on unmount
  useEffect(() => {
    const timers = toastTimers.current;
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      timers.clear();
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = toastTimers.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      toastTimers.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (message: string, tone: ToastMessage['tone'] = 'default', action?: ToastAction) => {
      const id = uid();
      setToasts((prev) => [
        ...prev.slice(-2),
        {
          id,
          message,
          tone,
          actionLabel: action?.label,
          onAction: action?.onAction,
        },
      ]);
      const delay = action?.durationMs ?? (action ? 4600 : tone === 'trophy' ? 3200 : 2400);
      const timer = window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
        toastTimers.current.delete(id);
      }, delay);
      toastTimers.current.set(id, timer);
    },
    []
  );

  const pushXpBurst = useCallback((amount: number) => {
    if (amount <= 0) return;
    const id = uid();
    setXpBursts((prev) => [...prev.slice(-3), { id, amount }]);
    window.setTimeout(() => {
      setXpBursts((prev) => prev.filter((b) => b.id !== id));
    }, 1100);
  }, []);

  const applyWithXP = useCallback(
    (updater: (prev: SoftHourState) => SoftHourState, xpDelta: number, burst = true) => {
      const unlocked: string[] = [];
      setState((prev) => {
        const next = updater(prev);
        const withXp: SoftHourState = {
          ...next,
          xp: Math.max(0, next.xp + xpDelta),
        };
        const trophies = [...withXp.trophies];
        for (const tr of TROPHIES) {
          if (!trophies.includes(tr.id) && tr.test(withXp)) {
            trophies.push(tr.id);
            unlocked.push(tr.name);
          }
        }
        return trophies.length !== withXp.trophies.length ? { ...withXp, trophies } : withXp;
      });
      if (burst && xpDelta > 0) pushXpBurst(xpDelta);
      if (unlocked.length) {
        unlocked.forEach((name, idx) => {
          window.setTimeout(() => {
            toast(`Trophy unlocked: ${name}`, 'trophy');
          }, idx * 450 + 180);
        });
      }
    },
    [pushXpBurst, toast]
  );

  const requestConfirm = useCallback((req: ConfirmRequest) => {
    setConfirmRequest(req);
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmRequest(null);
  }, []);

  const toggleCollapsed = useCallback(() => {
    setState((prev) => ({ ...prev, collapsed: !prev.collapsed }));
  }, []);

  const setTheme = useCallback((theme: ThemeId) => {
    setState((prev) => ({ ...prev, theme }));
  }, []);

  const setHeroScene = useCallback((heroScene: HeroSceneId) => {
    setState((prev) => ({ ...prev, heroScene }));
  }, []);

  const setHeroSkyMode = useCallback((heroSkyMode: HeroSkyMode) => {
    setState((prev) => ({ ...prev, heroSkyMode }));
  }, []);

  const setSleepCompanion = useCallback((sleepCompanion: SleepCompanionId) => {
    setState((prev) => ({
      ...prev,
      sleepCompanion,
      reminders:
        sleepCompanion === 'cat' ||
        sleepCompanion === 'fox' ||
        sleepCompanion === 'owl' ||
        sleepCompanion === 'bear' ||
        sleepCompanion === 'robot' ||
        sleepCompanion === 'astronaut'
          ? { ...prev.reminders, companion3D: sleepCompanion }
          : prev.reminders,
    }));
  }, []);

  const setCompanion3D = useCallback((companion3D: Companion3DId) => {
    setState((prev) => ({
      ...prev,
      sleepCompanion: companion3D,
      reminders: { ...prev.reminders, companion3D },
    }));
  }, []);

  const updateReminderSettings = useCallback((patch: Partial<ReminderSettings>) => {
    setState((prev) => ({
      ...prev,
      reminders: { ...prev.reminders, ...patch },
    }));
  }, []);

  const clearReminderCloseTimer = useCallback((id: string) => {
    const existing = reminderCloseTimersRef.current.get(id);
    if (existing !== undefined) {
      window.clearTimeout(existing);
      reminderCloseTimersRef.current.delete(id);
    }
  }, []);

  const scheduleReminderClose = useCallback(
    (id: string, delayMs: number) => {
      clearReminderCloseTimer(id);
      const tid = window.setTimeout(() => {
        reminderCloseTimersRef.current.delete(id);
        setActiveReminders((prev) => prev.filter((item) => item.id !== id));
      }, delayMs);
      reminderCloseTimersRef.current.set(id, tid);
    },
    [clearReminderCloseTimer]
  );

  const dismissReminder = useCallback(
    (id: string, opts?: { showDisappointed?: boolean }) => {
      const target = activeRemindersRef.current.find((r) => r.id === id);
      if (!target) return;
      if (!target.key.startsWith('test-')) {
        const today = todayKey();
        setState((prev) => ({
          ...prev,
          reminderRuntime: {
            ...prev.reminderRuntime,
            firedKeys:
              target.kind === 'water'
                ? prev.reminderRuntime.firedKeys
                : { ...prev.reminderRuntime.firedKeys, [target.key]: today },
            lastWaterPromptAt:
              target.kind === 'water'
                ? Date.now()
                : prev.reminderRuntime.lastWaterPromptAt,
          },
        }));
      }
      if (opts?.showDisappointed && target.kind === 'water') {
        setActiveReminders((prev) =>
          prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  reaction: 'disappointed',
                  title: 'Maybe in a little while',
                  subtitle: 'Stay hydrated when you can',
                  dismissing: true,
                }
              : item
          )
        );
        scheduleReminderClose(id, 1700);
        return;
      }
      clearReminderCloseTimer(id);
      setActiveReminders((prev) => prev.filter((item) => item.id !== id));
    },
    [clearReminderCloseTimer, scheduleReminderClose]
  );

  const snoozeReminder = useCallback(
    (id: string, minutes = 15) => {
      const target = activeRemindersRef.current.find((r) => r.id === id);
      if (!target) return;
      const until = Date.now() + Math.max(1, minutes) * 60 * 1000;
      if (!target.key.startsWith('test-')) {
        setState((prev) => ({
          ...prev,
          reminderRuntime: {
            ...prev.reminderRuntime,
            snoozedUntil: {
              ...prev.reminderRuntime.snoozedUntil,
              [target.key]: until,
            },
          },
        }));
      }
      clearReminderCloseTimer(id);
      setActiveReminders((prev) => prev.filter((item) => item.id !== id));
      toast(`Snoozed for ${minutes}m`);
    },
    [clearReminderCloseTimer, toast]
  );

  const enqueueReminders = useCallback(
    (incoming: ActiveReminder[]) => {
      if (!incoming.length) return;
      const snap = latestStateRef.current;
      setActiveReminders((prev) => {
        const existingKeys = new Set(prev.map((p) => p.key));
        const fresh = incoming.filter((item) => !existingKeys.has(item.key));
        if (!fresh.length) return prev;
        return [...prev, ...fresh].slice(-4);
      });
      if (snap.reminders.sound) {
        try {
          meditationAudio.playBell();
        } catch {
          // ignore audio unlock errors before user gesture
        }
      }
      if (snap.reminders.browserNotifications) {
        for (const item of incoming) {
          sendBrowserNotification(item.title, item.subtitle, item.key);
        }
      }
    },
    []
  );

  const triggerTestReminder = useCallback(
    (kind: 'water' | 'sleep') => {
      const sample = buildTestReminder(kind, latestStateRef.current);
      enqueueReminders([sample]);
    },
    [enqueueReminders]
  );

  useEffect(() => {
    const timers = reminderCloseTimersRef.current;
    return () => {
      timers.forEach((tid) => window.clearTimeout(tid));
      timers.clear();
    };
  }, []);

  useEffect(() => {
    if (isLocked) return;
    const runCheck = () => {
      if (isLockedRef.current) return;
      const snap = latestStateRef.current;
      const existingKeys = new Set(activeRemindersRef.current.map((r) => r.key));
      const { reminders: due, waterPrompted } = evaluateDueReminders(
        snap,
        Date.now(),
        existingKeys
      );
      if (!due.length) return;
      const today = todayKey();
      setState((prev) => {
        const nextFired = { ...prev.reminderRuntime.firedKeys };
        for (const item of due) {
          if (item.kind !== 'water') {
            nextFired[item.key] = today;
          }
        }
        // Keep firedKeys compact across days
        for (const [k, d] of Object.entries(nextFired)) {
          if (d !== today) delete nextFired[k];
        }
        return {
          ...prev,
          reminderRuntime: {
            ...prev.reminderRuntime,
            firedKeys: nextFired,
            lastWaterPromptAt: waterPrompted
              ? Date.now()
              : prev.reminderRuntime.lastWaterPromptAt,
          },
        };
      });
      enqueueReminders(due);
    };

    const bootId = window.setTimeout(runCheck, 4500);
    const intervalId = window.setInterval(runCheck, 20000);
    return () => {
      window.clearTimeout(bootId);
      window.clearInterval(intervalId);
    };
  }, [enqueueReminders, isLocked]);

  const syncNativeReminders = useCallback(async (): Promise<number> => {
    const res = await syncNativeScheduledReminders(latestStateRef.current, {
      privacyMask: isLockedRef.current || Boolean(latestStateRef.current.appLock?.enabled),
    });
    setScheduledRemindersCount(res.scheduledCount);
    return res.scheduledCount;
  }, []);

  // Debounced background local notification sync (never overwrites locked-state mask while locked)
  useEffect(() => {
    if (!idbHydrated || isLocked) return;
    const tid = window.setTimeout(() => {
      void syncNativeScheduledReminders(latestStateRef.current, {
        privacyMask: Boolean(latestStateRef.current.appLock?.enabled),
      }).then((res) => {
        setScheduledRemindersCount(res.scheduledCount);
      });
    }, 1200);
    return () => window.clearTimeout(tid);
  }, [
    idbHydrated,
    isLocked,
    state.reminders,
    state.water,
    state.events,
    state.tasks,
    state.reminderRuntime.snoozedUntil,
    state.reminderRuntime.lastWaterDrinkAt,
    state.appLock?.enabled,
  ]);

  const setCurrency = useCallback(
    (currency: CurrencyCode) => {
      if (!CURRENCIES.some((c) => c.code === currency)) return;
      const meta = getCurrencyMeta(currency);
      setState((prev) => (prev.currency === currency ? prev : { ...prev, currency }));
      toast(`Currency set to ${meta.code} (${meta.symbol})`);
    },
    [toast]
  );

  const checkInHabit = useCallback(
    (id: string) => {
      const target = state.habits.find((x) => x.id === id);
      if (!target) return;
      const today = todayKey();
      if (target.lastDone === today) {
        toast('Already checked in today');
        return;
      }
      const yest = dateKey(Date.now() - 864e5);
      const gap = target.lastDone
        ? Math.round((new Date(today).getTime() - new Date(target.lastDone).getTime()) / 864e5)
        : null;

      let nextStreak = 1;
      let nextBanked = target.banked;
      let bankedMessage: string | null = null;
      let earnedBank = false;

      if (target.lastDone === yest) {
        nextStreak = target.streak + 1;
      } else if (target.lastDone && gap !== null && gap > 1) {
        const need = gap - 1;
        if (target.banked >= need) {
          nextBanked -= need;
          nextStreak = target.streak + 1;
          bankedMessage = `Used ${need} banked day${need > 1 ? 's' : ''} — streak preserved`;
        } else {
          nextStreak = 1;
        }
      } else {
        nextStreak = 1;
      }

      if (nextStreak > 0 && nextStreak % 7 === 0) {
        const updated = Math.min(3, nextBanked + 1);
        if (updated > nextBanked) earnedBank = true;
        nextBanked = updated;
      }

      applyWithXP(
        (prev) => ({
          ...prev,
          habits: prev.habits.map((h) => {
            if (h.id !== id) return h;
            const prevHist = Array.isArray(h.history) ? h.history : h.lastDone ? [h.lastDone] : [];
            const nextHist = prevHist.includes(today) ? prevHist : [...prevHist, today];
            return { ...h, streak: nextStreak, banked: nextBanked, lastDone: today, history: nextHist };
          }),
        }),
        5
      );

      if (bankedMessage) toast(bankedMessage, 'good');
      if (earnedBank) toast('Streak bank +1 day off earned', 'good');
    },
    [applyWithXP, state.habits, toast]
  );

  const toggleHabitDate = useCallback(
    (id: string, dateStr: string) => {
      const today = todayKey();
      if (!dateStr || dateStr > today) return;
      const target = state.habits.find((x) => x.id === id);
      if (!target) return;

      const prevHistory = Array.from(
        new Set(Array.isArray(target.history) ? target.history : target.lastDone ? [target.lastDone] : [])
      ).sort();
      const prevSnapshot = {
        history: prevHistory,
        lastDone: target.lastDone,
        streak: target.streak,
      };

      const wasDone = prevHistory.includes(dateStr);
      const nextHistory = wasDone
        ? prevHistory.filter((d) => d !== dateStr)
        : [...prevHistory, dateStr].sort();

      const nextLastDone = nextHistory.length > 0 ? nextHistory[nextHistory.length - 1] : null;
      const historySet = new Set(nextHistory);

      const computeStreak = () => {
        const start = new Date();
        start.setHours(12, 0, 0, 0);
        if (!historySet.has(today)) {
          start.setDate(start.getDate() - 1);
          if (!historySet.has(dateKey(start))) return 0;
        }
        let count = 0;
        while (historySet.has(dateKey(start))) {
          count += 1;
          start.setDate(start.getDate() - 1);
        }
        return count;
      };

      const nextStreak = computeStreak();

      if (!wasDone) {
        applyWithXP(
          (prev) => ({
            ...prev,
            habits: prev.habits.map((h) =>
              h.id === id
                ? { ...h, history: nextHistory, lastDone: nextLastDone, streak: nextStreak }
                : h
            ),
          }),
          dateStr === today ? 5 : 2
        );
      } else {
        setState((prev) => ({
          ...prev,
          habits: prev.habits.map((h) =>
            h.id === id
              ? { ...h, history: nextHistory, lastDone: nextLastDone, streak: nextStreak }
              : h
          ),
        }));
      }

      const [y, m, d] = dateStr.split('-').map(Number);
      const niceDate = new Date(y, (m || 1) - 1, d || 1).toLocaleDateString(undefined, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });

      toast(
        `${target.name} · ${niceDate} ${wasDone ? 'unchecked' : 'marked done'}`,
        wasDone ? 'default' : 'good',
        {
          label: 'Undo',
          onAction: () => {
            setState((prev) => ({
              ...prev,
              habits: prev.habits.map((h) =>
                h.id === id
                  ? {
                      ...h,
                      history: prevSnapshot.history,
                      lastDone: prevSnapshot.lastDone,
                      streak: prevSnapshot.streak,
                    }
                  : h
              ),
            }));
          },
        }
      );
    },
    [applyWithXP, state.habits, toast]
  );

  const addHabit = useCallback(
    (h: Omit<Habit, 'id' | 'streak' | 'banked' | 'lastDone'>) => {
      const nextHabit: Habit = {
        ...h,
        id: uid(),
        streak: 0,
        banked: 0,
        lastDone: null,
      };
      applyWithXP((prev) => ({ ...prev, habits: [...prev.habits, nextHabit] }), 2);
      toast(`Created "${nextHabit.name}"`, 'good');
    },
    [applyWithXP, toast]
  );

  const deleteHabit = useCallback((id: string) => {
    setState((prev) => ({ ...prev, habits: prev.habits.filter((h) => h.id !== id) }));
    toast('Habit deleted');
  }, [toast]);

  const addTask = useCallback(
    (
      text: string,
      opts?: {
        status?: TaskStatus;
        quadrant?: TaskQuadrant;
        deadlineDate?: string;
        deadlineTime?: string;
      }
    ) => {
      const clean = text.trim();
      if (!clean) return;
      const quadrant =
        opts?.quadrant ||
        inferTaskQuadrant({
          status: opts?.status,
          deadlineDate: opts?.deadlineDate,
        });
      const derivedStatus: TaskStatus =
        opts?.status ||
        (quadrant === 'delegate' || quadrant === 'later' ? 'pending' : 'ongoing');
      applyWithXP(
        (prev) => ({
          ...prev,
          tasks: [
            {
              id: uid(),
              text: clean,
              done: false,
              createdAt: Date.now(),
              status: derivedStatus,
              quadrant,
              deadlineDate: opts?.deadlineDate || undefined,
              deadlineTime: opts?.deadlineTime || undefined,
              postponedCount: 0,
            },
            ...prev.tasks,
          ],
        }),
        2
      );
    },
    [applyWithXP]
  );

  const toggleTask = useCallback(
    (id: string) => {
      const target = state.tasks.find((t) => t.id === id);
      if (!target) return;
      const nextDone = !target.done;
      const today = todayKey();
      applyWithXP(
        (prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === id
              ? { ...t, done: nextDone, completedAt: nextDone ? today : undefined }
              : t
          ),
        }),
        nextDone ? 10 : -10,
        nextDone
      );
    },
    [applyWithXP, state.tasks]
  );

  const setTaskStatus = useCallback(
    (id: string, status: TaskStatus) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, status, done: false } : t)),
      }));
      toast(`Moved to ${status === 'ongoing' ? 'Ongoing' : 'Pending'}`);
    },
    [toast]
  );

  const setTaskQuadrant = useCallback(
    (id: string, quadrant: TaskQuadrant) => {
      const meta = TASK_QUADRANTS.find((q) => q.id === quadrant);
      const nextStatus: TaskStatus =
        quadrant === 'delegate' || quadrant === 'later' ? 'pending' : 'ongoing';
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id ? { ...t, quadrant, status: nextStatus } : t
        ),
      }));
      toast(`Moved to ${meta?.label || quadrant}`);
    },
    [toast]
  );

  const postponeTask = useCallback(
    (id: string, deadlineDate: string, deadlineTime: string) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id
            ? {
                ...t,
                deadlineDate: deadlineDate || undefined,
                deadlineTime: deadlineTime || undefined,
                status: 'pending',
                postponedCount: (t.postponedCount || 0) + 1,
              }
            : t
        ),
      }));
      toast('Task postponed to ' + (deadlineDate || 'new deadline'), 'good');
    },
    [toast]
  );

  const deleteTask = useCallback((id: string) => {
    setState((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
  }, []);

  const addEvent = useCallback(
    (ev: Omit<CalendarEvent, 'id'>) => {
      applyWithXP((prev) => ({ ...prev, events: [...prev.events, { ...ev, id: uid() }] }), 3);
      toast('Added to calendar', 'good');
    },
    [applyWithXP, toast]
  );

  const updateEvent = useCallback(
    (id: string, patch: Partial<Omit<CalendarEvent, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      }));
    },
    []
  );

  const excludeEventDate = useCallback(
    (id: string, date: string) => {
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) => {
          if (e.id !== id) return e;
          const prevEx = Array.isArray(e.excludedDates) ? e.excludedDates : [];
          if (prevEx.includes(date)) return e;
          return { ...e, excludedDates: [...prevEx, date] };
        }),
      }));
      toast('Removed single occurrence');
    },
    [toast]
  );

  const toggleEventOccurrenceDone = useCallback(
    (id: string, date: string) => {
      let markedDone = false;
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) => {
          if (e.id !== id) return e;
          const prevDone = Array.isArray(e.completedDates) ? e.completedDates : [];
          const wasDone = prevDone.includes(date);
          markedDone = !wasDone;
          const nextDone = wasDone
            ? prevDone.filter((d) => d !== date)
            : [...prevDone, date];
          return { ...e, completedDates: nextDone };
        }),
      }));
      toast(markedDone ? 'Event marked complete' : 'Event marked incomplete');
    },
    [toast]
  );

  const deleteEvent = useCallback((id: string) => {
    setState((prev) => ({ ...prev, events: prev.events.filter((e) => e.id !== id) }));
  }, []);

  const addFinance = useCallback(
    (entry: Omit<FinanceEntry, 'id'>) => {
      applyWithXP(
        (prev) => ({ ...prev, finances: [{ ...entry, id: uid() }, ...prev.finances] }),
        2
      );
    },
    [applyWithXP]
  );

  const deleteFinance = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, finances: prev.finances.filter((f) => f.id !== id) }));
      toast('Entry deleted');
    },
    [toast]
  );

  const openFinanceModal = useCallback(() => setIsFinanceModalOpen(true), []);
  const closeFinanceModal = useCallback(() => setIsFinanceModalOpen(false), []);
  const openWeeklyReview = useCallback(() => setIsWeeklyReviewOpen(true), []);
  const closeWeeklyReview = useCallback(() => setIsWeeklyReviewOpen(false), []);

  const addAccount = useCallback(
    (rawName: string, initial = 0): FinanceAccount | null => {
      const clean = rawName.trim();
      if (!clean) return null;
      const existing = state.accounts.find(
        (a) => a.name.toLowerCase() === clean.toLowerCase()
      );
      if (existing) return existing;
      const created: FinanceAccount = {
        id: `acct_${uid()}`,
        name: clean,
        initial: Number.isFinite(initial) ? initial : 0,
      };
      setState((prev) => ({ ...prev, accounts: [...prev.accounts, created] }));
      toast(`Created account "${clean}"`, 'good');
      return created;
    },
    [state.accounts, toast]
  );

  const updateAccount = useCallback(
    (id: string, patch: { name?: string; initial?: number }) => {
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) => {
          if (a.id !== id) return a;
          return {
            ...a,
            name: patch.name !== undefined ? patch.name.trim() || a.name : a.name,
            initial:
              patch.initial !== undefined && Number.isFinite(patch.initial)
                ? patch.initial
                : a.initial,
          };
        }),
      }));
      toast('Account updated', 'good');
    },
    [toast]
  );

  const deleteAccount = useCallback(
    (id: string) => {
      if (state.accounts.length <= 1) {
        toast('Keep at least one account', 'warn');
        return;
      }
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.filter((a) => a.id !== id),
      }));
      toast('Account removed');
    },
    [state.accounts.length, toast]
  );

  const addCategory = useCallback(
    (type: 'income' | 'expense', rawName: string): FinanceCategory | null => {
      const clean = rawName.trim();
      if (!clean) return null;
      const existing = state.categories[type].find(
        (c) => c.name.toLowerCase() === clean.toLowerCase()
      );
      if (existing) return existing;
      const created: FinanceCategory = {
        id: `cat_${uid()}`,
        name: clean,
      };
      setState((prev) => ({
        ...prev,
        categories: {
          ...prev.categories,
          [type]: [...prev.categories[type], created],
        },
      }));
      toast(`Created category "${clean}"`, 'good');
      return created;
    },
    [state.categories, toast]
  );

  const renameCategory = useCallback(
    (type: 'income' | 'expense', id: string, rawName: string) => {
      const clean = rawName.trim();
      if (!clean) return;
      setState((prev) => ({
        ...prev,
        categories: {
          ...prev.categories,
          [type]: prev.categories[type].map((c) => (c.id === id ? { ...c, name: clean } : c)),
        },
      }));
      toast('Category updated', 'good');
    },
    [toast]
  );

  const deleteCategory = useCallback(
    (type: 'income' | 'expense', id: string) => {
      if (state.categories[type].length <= 1) {
        toast('Keep at least one category', 'warn');
        return;
      }
      setState((prev) => ({
        ...prev,
        categories: {
          ...prev.categories,
          [type]: prev.categories[type].filter((c) => c.id !== id),
        },
      }));
      toast('Category removed');
    },
    [state.categories, toast]
  );

  const setWaterDelta = useCallback(
    (delta: number) => {
      const k = todayKey();
      const nowMs = Date.now();
      const prevCount = latestStateRef.current.water?.[k] || 0;
      const nextCount = Math.max(0, prevCount + delta);
      const goal = latestStateRef.current.reminders?.waterDailyGoal || 8;
      applyWithXP(
        (prev) => ({
          ...prev,
          water: { ...prev.water, [k]: Math.max(0, (prev.water[k] || 0) + delta) },
          reminderRuntime:
            delta > 0
              ? {
                  ...prev.reminderRuntime,
                  lastWaterDrinkAt: nowMs,
                  snoozedUntil: Object.fromEntries(
                    Object.entries(prev.reminderRuntime.snoozedUntil).filter(([key]) => key !== 'water')
                  ),
                }
              : prev.reminderRuntime,
        }),
        delta > 0 ? 1 : 0,
        delta > 0
      );
      if (delta > 0) {
        const hitGoal = nextCount >= goal;
        setActiveReminders((prev) =>
          prev.map((item) => {
            if (item.kind !== 'water') return item;
            scheduleReminderClose(item.id, hitGoal ? 3200 : 2500);
            return {
              ...item,
              reaction: hitGoal ? 'celebrate' : 'happy',
              title: hitGoal ? 'Daily water goal reached!' : 'Nice — staying hydrated',
              subtitle: `${nextCount} / ${goal} glasses today`,
              dismissing: true,
            };
          })
        );
      }
    },
    [applyWithXP, scheduleReminderClose]
  );

  const drinkFromReminder = useCallback(
    (id: string) => {
      const k = todayKey();
      const prevCount = latestStateRef.current.water?.[k] || 0;
      const nextCount = prevCount + 1;
      const goal = latestStateRef.current.reminders?.waterDailyGoal || 8;
      setWaterDelta(1);
      const hitGoal = nextCount >= goal;
      setActiveReminders((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                reaction: hitGoal ? 'celebrate' : 'happy',
                title: hitGoal ? 'Daily water goal reached!' : 'Nice — staying hydrated',
                subtitle: `${nextCount} / ${goal} glasses today`,
                dismissing: true,
              }
            : item
        )
      );
      scheduleReminderClose(id, hitGoal ? 3200 : 2500);
    },
    [scheduleReminderClose, setWaterDelta]
  );

  const setMood = useCallback(
    (value: number) => {
      const k = todayKey();
      applyWithXP(
        (prev) => ({ ...prev, mood: { ...prev.mood, [k]: value } }),
        1
      );
    },
    [applyWithXP]
  );

  const setSleep = useCallback(
    (hours: number) => {
      const k = todayKey();
      const clamped = Math.max(0, Math.min(24, Number.isFinite(hours) ? hours : 0));
      applyWithXP(
        (prev) => ({ ...prev, sleep: { ...prev.sleep, [k]: clamped } }),
        2
      );
      setActiveReminders((prev) =>
        prev.filter((item) => item.kind !== 'sleep' && item.kind !== 'wake')
      );
      toast('Sleep saved', 'good');
    },
    [applyWithXP, toast]
  );

  const logMeditation = useCallback(
    (minutes: number) => {
      const mins = Math.max(1, Math.round(minutes));
      applyWithXP(
        (prev) => ({
          ...prev,
          meditation: {
            sessions: (prev.meditation?.sessions || 0) + 1,
            totalMinutes: (prev.meditation?.totalMinutes || 0) + mins,
            lastSession: todayKey(),
          },
        }),
        Math.min(20, mins * 2)
      );
      toast(`Meditation complete (${mins} min)`, 'good');
    },
    [applyWithXP, toast]
  );

  const addJournal = useCallback(
    (text: string, xpBonus = 5, dateOverride?: string, font?: JournalFontId) => {
      const clean = text.trim();
      if (!clean) return;
      applyWithXP(
        (prev) => ({
          ...prev,
          journal: [
            {
              id: uid(),
              text: clean,
              date: dateOverride || todayKey(),
              ...(font ? { font } : {}),
            },
            ...prev.journal,
          ],
        }),
        xpBonus
      );
      toast(xpBonus >= 15 ? 'Sunday Reset complete' : 'Reflection saved', 'good');
    },
    [applyWithXP, toast]
  );

  const updateJournalEntry = useCallback(
    (id: string, text: string, font?: JournalFontId | null) => {
      const clean = text.trim();
      if (!clean) return;
      setState((prev) => ({
        ...prev,
        journal: prev.journal.map((j) => {
          if (j.id !== id) return j;
          if (font === undefined) return { ...j, text: clean };
          if (font === null) {
            const { font: _removed, ...rest } = j;
            void _removed;
            return { ...rest, text: clean };
          }
          return { ...j, text: clean, font };
        }),
      }));
      toast('Journal updated', 'good');
    },
    [toast]
  );

  const updateJournalEntryFont = useCallback((id: string, font?: JournalFontId) => {
    setState((prev) => ({
      ...prev,
      journal: prev.journal.map((j) => {
        if (j.id !== id) return j;
        if (!font) {
          const { font: _removed, ...rest } = j;
          void _removed;
          return rest;
        }
        return { ...j, font };
      }),
    }));
  }, []);

  const deleteJournalEntry = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        journal: prev.journal.filter((j) => j.id !== id),
      }));
      toast('Journal entry deleted');
    },
    [toast]
  );

  const setJournalFont = useCallback((font: JournalFontId) => {
    setState((prev) => ({ ...prev, journalFont: font }));
  }, []);

  const updateJournalSummary = useCallback((text: string) => {
    setState((prev) => ({ ...prev, journalSummary: text }));
  }, []);

  const updateJournalSummaryFont = useCallback((font?: JournalFontId) => {
    setState((prev) => ({ ...prev, journalSummaryFont: font }));
  }, []);

  const updateJournalLearnings = useCallback((year: string, text: string) => {
    setState((prev) => ({
      ...prev,
      journalLearnings: { ...(prev.journalLearnings || {}), [year]: text },
    }));
  }, []);

  const updateJournalLearningsFont = useCallback((year: string, font?: JournalFontId) => {
    setState((prev) => {
      const next = { ...(prev.journalLearningsFont || {}) };
      if (font) next[year] = font;
      else delete next[year];
      return { ...prev, journalLearningsFont: next };
    });
  }, []);

  const addJournalBlankPage = useCallback(
    (title?: string, font?: JournalFontId): JournalBlankPage => {
      const created: JournalBlankPage = {
        id: uid(),
        title: title?.trim() || 'Blank Page',
        content: '',
        createdAt: Date.now(),
        ...(font ? { font } : {}),
      };
      setState((prev) => ({
        ...prev,
        journalBlankPages: [...(prev.journalBlankPages || []), created],
      }));
      toast('Blank page added', 'good');
      return created;
    },
    [toast]
  );

  const updateJournalBlankPage = useCallback(
    (id: string, patch: Partial<Pick<JournalBlankPage, 'title' | 'content' | 'font'>>) => {
      setState((prev) => ({
        ...prev,
        journalBlankPages: (prev.journalBlankPages || []).map((p) => {
          if (p.id !== id) return p;
          const next = { ...p, ...patch };
          if ('font' in patch && !patch.font) {
            delete next.font;
          }
          return next;
        }),
      }));
    },
    []
  );

  const deleteJournalBlankPage = useCallback((id: string) => {
    setState((prev) => {
      const next = (prev.journalBlankPages || []).filter((p) => p.id !== id);
      return {
        ...prev,
        journalBlankPages: next.length
          ? next
          : [{ id: uid(), title: 'Freeform Notes', content: '', createdAt: Date.now() }],
      };
    });
    toast('Page removed');
  }, [toast]);

  const addBook = useCallback(
    (b: Omit<Book, 'id' | 'read'>): Book => {
      const isPdf = b.source === 'pdf';
      const safeCover = sanitizeImageUrl(b.coverData);
      const created: Book = {
        ...b,
        coverData: safeCover || undefined,
        id: uid(),
        read: 0,
        chapters: isPdf
          ? []
          : b.chapters || [
              { id: uid(), title: 'Chapter 1', content: '' },
            ],
      };
      applyWithXP((prev) => ({ ...prev, books: [...prev.books, created] }), 2);
      toast(isPdf ? 'PDF imported to shelf' : 'Book added to shelf', 'good');
      return created;
    },
    [applyWithXP, toast]
  );

  const updateBookRead = useCallback(
    (id: string, pages: number) => {
      const val = Math.max(0, Math.round(pages) || 0);
      const today = todayKey();
      applyWithXP(
        (prev) => {
          const prevBook = prev.books.find((b) => b.id === id);
          const delta = prevBook ? Math.max(0, val - (prevBook.read || 0)) : 0;
          return {
            ...prev,
            books: prev.books.map((b) => (b.id === id ? { ...b, read: val } : b)),
            readingLog:
              delta > 0
                ? {
                    ...(prev.readingLog || {}),
                    [today]: ((prev.readingLog || {})[today] || 0) + delta,
                  }
                : prev.readingLog || {},
          };
        },
        1
      );
    },
    [applyWithXP]
  );

  const updateBookMeta = useCallback((id: string, patch: Partial<Omit<Book, 'id'>>) => {
    const cleanPatch =
      'coverData' in patch
        ? { ...patch, coverData: sanitizeImageUrl(patch.coverData) || undefined }
        : patch;
    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) => (b.id === id ? { ...b, ...cleanPatch } : b)),
    }));
  }, []);

  const addBookChapter = useCallback(
    (bookId: string, title?: string): BookChapter | null => {
      const target = state.books.find((b) => b.id === bookId);
      if (!target) return null;
      const nextNum = (target.chapters?.length || 0) + 1;
      const ch: BookChapter = {
        id: uid(),
        title: title?.trim() || `Chapter ${nextNum}`,
        content: '',
      };
      applyWithXP(
        (prev) => ({
          ...prev,
          books: prev.books.map((b) =>
            b.id === bookId
              ? {
                  ...b,
                  chapters: [...(b.chapters || []), ch],
                  lastChapterId: ch.id,
                  lastSpread: 0,
                }
              : b
          ),
        }),
        2
      );
      return ch;
    },
    [applyWithXP, state.books]
  );

  const updateBookChapter = useCallback(
    (bookId: string, chapterId: string, patch: Partial<Omit<BookChapter, 'id'>>) => {
      applyWithXP(
        (prev) => ({
          ...prev,
          books: prev.books.map((b) =>
            b.id === bookId
              ? {
                  ...b,
                  chapters: (b.chapters || []).map((ch) =>
                    ch.id === chapterId ? { ...ch, ...patch } : ch
                  ),
                }
              : b
          ),
        }),
        0,
        false
      );
    },
    [applyWithXP]
  );

  const deleteBookChapter = useCallback((bookId: string, chapterId: string) => {
    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) => {
        if (b.id !== bookId) return b;
        const remaining = (b.chapters || []).filter((ch) => ch.id !== chapterId);
        return {
          ...b,
          chapters: remaining,
          lastChapterId: b.lastChapterId === chapterId ? remaining[0]?.id : b.lastChapterId,
        };
      }),
    }));
    toast('Chapter removed');
  }, [toast]);

  const deleteBook = useCallback((id: string) => {
    setState((prev) => ({ ...prev, books: prev.books.filter((b) => b.id !== id) }));
    void deletePdfBlob(id);
    toast('Book removed');
  }, [toast]);

  const addVision = useCallback(
    (
      url: string,
      caption: string,
      opts?: { parentId?: string | null; imageData?: string; linkedGoalId?: string }
    ) => {
      const cleanGoalId = opts?.linkedGoalId?.trim() || undefined;
      applyWithXP(
        (prev) => ({
          ...prev,
          vision: [
            ...prev.vision,
            {
              id: uid(),
              url: sanitizeImageUrl(url),
              caption: caption.trim(),
              parentId: opts?.parentId ?? null,
              imageData: sanitizeImageUrl(opts?.imageData),
              linkedGoalId: cleanGoalId,
            },
          ],
        }),
        2
      );
      toast('Added to vision map', 'good');
    },
    [applyWithXP, toast]
  );

  const updateVision = useCallback(
    (
      id: string,
      patch: { caption?: string; url?: string; imageData?: string; linkedGoalId?: string }
    ) => {
      setState((prev) => ({
        ...prev,
        vision: prev.vision.map((v) => {
          if (v.id !== id) return v;
          const next = { ...v, ...patch };
          if ('url' in patch) {
            next.url = sanitizeImageUrl(patch.url);
          }
          if ('imageData' in patch) {
            next.imageData = sanitizeImageUrl(patch.imageData);
          }
          if ('linkedGoalId' in patch) {
            next.linkedGoalId = patch.linkedGoalId?.trim() || undefined;
          }
          return next;
        }),
      }));
      toast('Vision updated', 'good');
    },
    [toast]
  );

  const updateVisionCenter = useCallback(
    (patch: Partial<VisionCenter>) => {
      setState((prev) => ({
        ...prev,
        visionCenter: {
          ...prev.visionCenter,
          ...(patch.name !== undefined ? { name: patch.name.trim().slice(0, 80) || 'My Life' } : {}),
          ...(patch.imageData !== undefined
            ? { imageData: sanitizeImageUrl(patch.imageData) }
            : {}),
        },
      }));
      toast('Center updated', 'good');
    },
    [toast]
  );

  const deleteVision = useCallback((id: string) => {
    setState((prev) => {
      // Remove node and all descendants cleanly
      const toRemove = new Set<string>([id]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const item of prev.vision) {
          if (item.parentId && toRemove.has(item.parentId) && !toRemove.has(item.id)) {
            toRemove.add(item.id);
            changed = true;
          }
        }
      }
      return { ...prev, vision: prev.vision.filter((v) => !toRemove.has(v.id)) };
    });
    toast('Vision removed');
  }, [toast]);

  const addVisionGoal = useCallback(
    (goal: Omit<VisionGoal, 'id'>) => {
      const created: VisionGoal = { ...goal, id: uid() };
      applyWithXP(
        (prev) => ({
          ...prev,
          visionGoals: [created, ...(prev.visionGoals || [])],
        }),
        5
      );
      toast('Goal added', 'good');
    },
    [applyWithXP, toast]
  );

  const updateVisionGoal = useCallback(
    (id: string, patch: Partial<Omit<VisionGoal, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        visionGoals: (prev.visionGoals || []).map((g) =>
          g.id === id ? { ...g, ...patch } : g
        ),
      }));
      toast('Goal updated', 'good');
    },
    [toast]
  );

  const deleteVisionGoal = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        visionGoals: (prev.visionGoals || []).filter((g) => g.id !== id),
        vision: prev.vision.map((v) =>
          v.linkedGoalId === id ? { ...v, linkedGoalId: undefined } : v
        ),
      }));
      toast('Goal deleted');
    },
    [toast]
  );

  const adjustVisionGoalValue = useCallback(
    (id: string, delta: number) => {
      let justHitTarget = false;
      applyWithXP(
        (prev) => ({
          ...prev,
          visionGoals: (prev.visionGoals || []).map((g) => {
            if (g.id !== id) return g;
            const prevVal = Number(g.current) || 0;
            const nextVal = Math.max(0, Math.round((prevVal + delta) * 100) / 100);
            const target = Number(g.target) || 0;
            if (target > 0 && prevVal < target && nextVal >= target) {
              justHitTarget = true;
            }
            return { ...g, current: nextVal };
          }),
        }),
        delta > 0 ? 2 : 0,
        delta > 0
      );
      if (justHitTarget) {
        toast('Goal target reached!', 'trophy');
      }
    },
    [applyWithXP, toast]
  );

  const toggleVisionGoalItem = useCallback(
    (goalId: string, itemId: string) => {
      let justFinished = false;
      let checked = false;
      applyWithXP(
        (prev) => ({
          ...prev,
          visionGoals: (prev.visionGoals || []).map((g) => {
            if (g.id !== goalId) return g;
            const items = (g.items || []).map((it) => {
              if (it.id !== itemId) return it;
              checked = !it.done;
              return { ...it, done: checked };
            });
            const wasDone = (g.items || []).length > 0 && (g.items || []).every((i) => i.done);
            const nowDone = items.length > 0 && items.every((i) => i.done);
            if (!wasDone && nowDone) justFinished = true;
            return { ...g, items };
          }),
        }),
        checked ? 4 : 0,
        checked
      );
      if (justFinished) toast('All steps completed!', 'trophy');
    },
    [applyWithXP, toast]
  );

  const addVisionGoalItem = useCallback(
    (goalId: string, text: string) => {
      const clean = text.trim();
      if (!clean) return;
      setState((prev) => ({
        ...prev,
        visionGoals: (prev.visionGoals || []).map((g) =>
          g.id === goalId
            ? { ...g, items: [...(g.items || []), { id: uid(), text: clean, done: false }] }
            : g
        ),
      }));
    },
    []
  );

  const checkInVisionGoalStreak = useCallback(
    (goalId: string) => {
      const today = todayKey();
      const yest = dateKey(Date.now() - 864e5);
      let alreadyDone = false;
      let hitTarget = false;
      applyWithXP(
        (prev) => ({
          ...prev,
          visionGoals: (prev.visionGoals || []).map((g) => {
            if (g.id !== goalId) return g;
            if (g.lastCheckIn === today) {
              alreadyDone = true;
              return g;
            }
            const nextStreak = g.lastCheckIn === yest ? (g.streak || 0) + 1 : (g.streak || 0) + 1;
            if (g.targetStreak && nextStreak >= g.targetStreak && (g.streak || 0) < g.targetStreak) {
              hitTarget = true;
            }
            return { ...g, streak: nextStreak, lastCheckIn: today };
          }),
        }),
        4
      );
      if (alreadyDone) toast('Already checked in today');
      else if (hitTarget) toast('Streak goal achieved!', 'trophy');
      else toast('Streak checked in', 'good');
    },
    [applyWithXP, toast]
  );

  const quickAdd = useCallback(
    (raw: string): boolean => {
      const res = parseQuickAdd(raw, state.habits);
      if (res.kind === 'noop') return false;
      if (res.kind === 'expense') {
        addFinance({
          type: 'expense',
          amount: res.amount,
          account: state.accounts[0]?.id || 'cash',
          category: 'other_ex',
          date: todayKey(),
          narration: res.narration,
          splits: [],
        });
        toast(`Logged ${fmtCurrency(res.amount, state.currency)} expense`, 'good');
        return true;
      }
      if (res.kind === 'habit') {
        checkInHabit(res.habitId);
        return true;
      }
      if (res.kind === 'event') {
        addEvent({ text: res.text, date: res.date, time: res.time });
        return true;
      }
      addTask(res.text);
      toast('Task added', 'good');
      return true;
    },
    [addEvent, addFinance, addTask, checkInHabit, state.accounts, state.currency, state.habits, toast]
  );

  const lockApp = useCallback(() => {
    const snapshot = latestStateRef.current;
    if (!snapshot.appLock?.enabled) return;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const key = encryptionKeyRef.current;
    encryptionKeyRef.current = null;
    clearLegacyLocalStorage();
    writeBootLockHint({
      enabled: true,
      theme: snapshot.theme,
      hint: snapshot.appLock.hint || '',
    });
    if (key) {
      const savePromise = savePlannerStateToIDB(snapshot, key).then(async () => {
        const env = await loadPlannerEnvelopeFromIDB();
        if (env?.kind === 'encrypted') {
          lockedEnvelopeRef.current = env.record;
        }
      });
      pendingLockSaveRef.current = savePromise;
      void savePromise.finally(() => {
        if (pendingLockSaveRef.current === savePromise) {
          pendingLockSaveRef.current = null;
        }
      });
    }
    focusEndAtRef.current = null;
    setFocusTimer({
      active: false,
      modalOpen: false,
      activeTaskId: null,
      mode: 'focus',
      durationMin: 25,
      remainingSec: 25 * 60,
      running: false,
      completedPrompt: null,
    });
    setNavigationTargetState(null);
    reminderCloseTimersRef.current.forEach((tid) => window.clearTimeout(tid));
    reminderCloseTimersRef.current.clear();
    setActiveReminders([]);
    // Reschedule background notifications with masked event/task copy while locked
    void syncNativeScheduledReminders(snapshot, { privacyMask: true }).then((res) => {
      setScheduledRemindersCount(res.scheduledCount);
    });
    isLockedRef.current = true;
    setIsFinanceModalOpen(false);
    setIsWeeklyReviewOpen(false);
    setConfirmRequest(null);
    setState(makeLockedShellState(snapshot.theme, snapshot.appLock));
    setIsLocked(true);
  }, []);

  const unlockApp = useCallback(
    async (
      password: string
    ): Promise<{ ok: boolean; error?: string; retryAfterSec?: number }> => {
      if (pendingLockSaveRef.current) {
        await pendingLockSaveRef.current;
      }

      const envelope =
        lockedEnvelopeRef.current ||
        (await loadPlannerEnvelopeFromIDB().then((env) =>
          env?.kind === 'encrypted' ? env.record : null
        ));
      const activeAppLock = envelope?.appLock || latestStateRef.current.appLock;

      if (!activeAppLock?.enabled) {
        setIsLocked(false);
        isLockedRef.current = false;
        return { ok: true };
      }

      const persistedGuard = await loadLockGuard();
      unlockFailuresRef.current = Math.max(unlockFailuresRef.current, persistedGuard.failures);
      unlockBlockedUntilRef.current = Math.max(
        unlockBlockedUntilRef.current,
        persistedGuard.blockedUntil
      );

      const now = Date.now();
      if (now < unlockBlockedUntilRef.current) {
        const retryAfterSec = Math.max(1, Math.ceil((unlockBlockedUntilRef.current - now) / 1000));
        setLockCooldownSec(retryAfterSec);
        return {
          ok: false,
          error: `Wait ${retryAfterSec}s before trying again.`,
          retryAfterSec,
        };
      }
      if (!password) {
        return { ok: false, error: 'Enter your password to unlock.' };
      }
      if (password.length > MAX_LOCK_PASSWORD_LENGTH) {
        return { ok: false, error: 'Incorrect password.' };
      }
      if (!isWebCryptoAvailable()) {
        return { ok: false, error: 'Secure password checking is unavailable in this browser.' };
      }

      const verified = await verifyAndDeriveLockKey(
        password,
        activeAppLock.salt,
        activeAppLock.hash,
        activeAppLock.iterations
      );

      if (!verified.ok || !verified.encryptionKey) {
        unlockFailuresRef.current += 1;
        const failures = unlockFailuresRef.current;
        if (failures >= 5) {
          const waitSec = Math.min(30, 5 * 2 ** (failures - 5));
          unlockBlockedUntilRef.current = Date.now() + waitSec * 1000;
          setLockCooldownSec(waitSec);
          await saveLockGuard({
            failures,
            blockedUntil: unlockBlockedUntilRef.current,
          });
          return {
            ok: false,
            error: `Too many attempts. Wait ${waitSec}s.`,
            retryAfterSec: waitSec,
          };
        }
        await saveLockGuard({ failures, blockedUntil: 0 });
        return { ok: false, error: 'Incorrect password. Please try again.' };
      }

      let restored: SoftHourState | null = null;
      if (envelope) {
        try {
          const rawDecrypted = await decryptPlannerRecord(envelope, verified.encryptionKey);
          restored = {
            ...migrateState(rawDecrypted),
            appLock: activeAppLock,
          };
        } catch {
          return { ok: false, error: 'Could not decrypt local vault.' };
        }
      } else if (lockedLegacyPlaintextRef.current) {
        restored = migrateState(lockedLegacyPlaintextRef.current);
        await rekeyAllPdfBlobs(null, verified.encryptionKey);
        await savePlannerStateToIDB(restored, verified.encryptionKey);
        lockedLegacyPlaintextRef.current = null;
      } else {
        const fallbackEnv = await loadPlannerEnvelopeFromIDB();
        if (fallbackEnv?.kind === 'plain') {
          restored = migrateState(fallbackEnv.state);
          await rekeyAllPdfBlobs(null, verified.encryptionKey);
          await savePlannerStateToIDB(restored, verified.encryptionKey);
        }
      }

      unlockFailuresRef.current = 0;
      unlockBlockedUntilRef.current = 0;
      setLockCooldownSec(0);
      await clearLockGuard();
      clearLegacyLocalStorage();

      encryptionKeyRef.current = verified.encryptionKey;
      lockedEnvelopeRef.current = null;
      isLockedRef.current = false;
      if (restored) {
        setState(restored);
      }
      setIsLocked(false);
      return { ok: true };
    },
    []
  );

  const setAppPassword = useCallback(
    async (password: string, hint = ''): Promise<{ ok: boolean; error?: string }> => {
      if (password.length < MIN_NEW_LOCK_PASSWORD_LENGTH) {
        return {
          ok: false,
          error: `Use at least ${MIN_NEW_LOCK_PASSWORD_LENGTH} characters for your password.`,
        };
      }
      if (password.length > MAX_LOCK_PASSWORD_LENGTH) {
        return { ok: false, error: `Use ${MAX_LOCK_PASSWORD_LENGTH} characters or fewer.` };
      }
      if (!isWebCryptoAvailable()) {
        return { ok: false, error: 'Secure password hashing is unavailable in this browser.' };
      }
      try {
        const cred = await createLockCredential(password);
        const nextState: SoftHourState = {
          ...latestStateRef.current,
          appLock: {
            enabled: true,
            salt: cred.salt,
            hash: cred.hash,
            iterations: cred.iterations,
            hint: hint.trim().slice(0, MAX_LOCK_HINT_LENGTH),
          },
        };
        await rekeyAllPdfBlobs(null, cred.encryptionKey);
        const saved = await savePlannerStateToIDB(nextState, cred.encryptionKey);
        if (!saved) {
          await rekeyAllPdfBlobs(cred.encryptionKey, null);
          return { ok: false, error: 'Could not encrypt local storage. Try again.' };
        }
        clearLegacyLocalStorage();
        unlockFailuresRef.current = 0;
        unlockBlockedUntilRef.current = 0;
        setLockCooldownSec(0);
        await clearLockGuard();
        encryptionKeyRef.current = cred.encryptionKey;
        lockedEnvelopeRef.current = null;
        isLockedRef.current = false;
        setState(nextState);
        setIsLocked(false);
        toast('App lock & encryption enabled', 'good');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not enable password lock. Try again.' };
      }
    },
    [toast]
  );

  const changeAppPassword = useCallback(
    async (
      currentPassword: string,
      nextPassword: string,
      hint?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const currentLock = latestStateRef.current.appLock;
      if (!currentLock?.enabled) {
        return setAppPassword(nextPassword, hint);
      }
      if (!currentPassword) {
        return { ok: false, error: 'Enter your current password.' };
      }
      if (nextPassword.length < MIN_NEW_LOCK_PASSWORD_LENGTH) {
        return {
          ok: false,
          error: `New password must be at least ${MIN_NEW_LOCK_PASSWORD_LENGTH} characters.`,
        };
      }
      if (nextPassword.length > MAX_LOCK_PASSWORD_LENGTH) {
        return { ok: false, error: `Use ${MAX_LOCK_PASSWORD_LENGTH} characters or fewer.` };
      }
      if (!isWebCryptoAvailable()) {
        return { ok: false, error: 'Secure password hashing is unavailable in this browser.' };
      }
      const verified = await verifyAndDeriveLockKey(
        currentPassword,
        currentLock.salt,
        currentLock.hash,
        currentLock.iterations
      );
      if (!verified.ok || !verified.encryptionKey) {
        return { ok: false, error: 'Current password is incorrect.' };
      }
      try {
        const cred = await createLockCredential(nextPassword);
        const nextState: SoftHourState = {
          ...latestStateRef.current,
          appLock: {
            enabled: true,
            salt: cred.salt,
            hash: cred.hash,
            iterations: cred.iterations,
            hint:
              hint !== undefined
                ? hint.trim().slice(0, MAX_LOCK_HINT_LENGTH)
                : currentLock.hint,
          },
        };
        await rekeyAllPdfBlobs(verified.encryptionKey, cred.encryptionKey);
        const saved = await savePlannerStateToIDB(nextState, cred.encryptionKey);
        if (!saved) {
          await rekeyAllPdfBlobs(cred.encryptionKey, verified.encryptionKey);
          return { ok: false, error: 'Could not re-encrypt local storage. Try again.' };
        }
        clearLegacyLocalStorage();
        encryptionKeyRef.current = cred.encryptionKey;
        setState(nextState);
        toast('Password & encryption key updated', 'good');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not update password. Try again.' };
      }
    },
    [setAppPassword, toast]
  );

  const removeAppPassword = useCallback(
    async (currentPassword: string): Promise<{ ok: boolean; error?: string }> => {
      const currentLock = latestStateRef.current.appLock;
      if (!currentLock?.enabled) return { ok: true };
      if (!currentPassword) {
        return { ok: false, error: 'Enter your current password to remove lock.' };
      }
      if (!isWebCryptoAvailable()) {
        return { ok: false, error: 'Secure password checking is unavailable in this browser.' };
      }
      const verified = await verifyAndDeriveLockKey(
        currentPassword,
        currentLock.salt,
        currentLock.hash,
        currentLock.iterations
      );
      if (!verified.ok || !verified.encryptionKey) {
        return { ok: false, error: 'Current password is incorrect.' };
      }
      try {
        await rekeyAllPdfBlobs(verified.encryptionKey, null);
        const nextState: SoftHourState = {
          ...latestStateRef.current,
          appLock: {
            enabled: false,
            salt: '',
            hash: '',
            iterations: LOCK_PBKDF2_ITERATIONS,
            hint: '',
          },
        };
        await savePlannerStateToIDB(nextState, null);
        unlockFailuresRef.current = 0;
        unlockBlockedUntilRef.current = 0;
        setLockCooldownSec(0);
        await clearLockGuard();
        clearBootLockHint();
        encryptionKeyRef.current = null;
        lockedEnvelopeRef.current = null;
        isLockedRef.current = false;
        setState(nextState);
        setIsLocked(false);
        toast('App lock removed');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not decrypt stored data. Try again.' };
      }
    },
    [toast]
  );

  const saveBookPdf = useCallback(async (id: string, file: Blob, name: string): Promise<void> => {
    await savePdfBlob(id, file, name, encryptionKeyRef.current);
  }, []);

  const loadBookPdf = useCallback(async (id: string): Promise<DecryptedPdfRecord | null> => {
    return getPdfBlob(id, encryptionKeyRef.current);
  }, []);

  const recordFocusCompletion = useCallback(
    (mode: FocusSessionMode, minutes: number, taskId: string | null) => {
      meditationAudio.playBell();
      if (mode === 'focus' && minutes > 0) {
        const key = todayKey();
        const xpGain = minutes >= 10 ? 15 : 6;
        applyWithXP(
          (prev) => ({
            ...prev,
            focusLog: {
              ...(prev.focusLog || {}),
              [key]: Math.min(1440, (prev.focusLog?.[key] || 0) + minutes),
            },
          }),
          xpGain,
          true
        );
        toast(`Focus sprint complete (+${minutes}m)`, 'good');
      } else {
        toast('Break complete — ready to focus', 'good');
      }
      setFocusTimer((prev) => ({
        ...prev,
        running: false,
        remainingSec: 0,
        modalOpen: true,
        completedPrompt: { mode, minutes, taskId },
      }));
    },
    [applyWithXP, toast]
  );

  useEffect(() => {
    if (!focusTimer.running) return;
    if (focusEndAtRef.current === null) {
      focusEndAtRef.current = Date.now() + focusTimer.remainingSec * 1000;
    }
    const id = window.setInterval(() => {
      const endAt = focusEndAtRef.current;
      if (endAt === null) return;
      const rem = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      if (rem <= 0) {
        focusEndAtRef.current = null;
        window.clearInterval(id);
        const snap = focusTimerRef.current;
        recordFocusCompletion(snap.mode, snap.durationMin, snap.activeTaskId);
      } else {
        setFocusTimer((prev) => (prev.remainingSec === rem ? prev : { ...prev, remainingSec: rem }));
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [focusTimer.running, recordFocusCompletion]);

  const startFocusSession = useCallback(
    (opts?: {
      taskId?: string | null;
      minutes?: number;
      mode?: FocusSessionMode;
      openModal?: boolean;
    }) => {
      const mode: FocusSessionMode = opts?.mode || 'focus';
      const minutes = opts?.minutes ?? (mode === 'break' ? 5 : 25);
      const taskId = opts?.taskId !== undefined ? opts.taskId : focusTimerRef.current.activeTaskId;
      focusEndAtRef.current = Date.now() + minutes * 60 * 1000;
      setFocusTimer({
        active: true,
        modalOpen: opts?.openModal ?? true,
        activeTaskId: taskId || null,
        mode,
        durationMin: minutes,
        remainingSec: minutes * 60,
        running: true,
        completedPrompt: null,
      });
    },
    []
  );

  const toggleFocusPause = useCallback(() => {
    setFocusTimer((prev) => {
      if (!prev.active || prev.completedPrompt) return prev;
      if (prev.running) {
        focusEndAtRef.current = null;
        return { ...prev, running: false };
      }
      const sec = Math.max(1, prev.remainingSec);
      focusEndAtRef.current = Date.now() + sec * 1000;
      return { ...prev, running: true };
    });
  }, []);

  const setFocusPreset = useCallback((minutes: number, mode: FocusSessionMode = 'focus') => {
    focusEndAtRef.current = null;
    setFocusTimer((prev) => ({
      ...prev,
      active: true,
      mode,
      durationMin: minutes,
      remainingSec: minutes * 60,
      running: false,
      completedPrompt: null,
    }));
  }, []);

  const linkFocusTask = useCallback((taskId: string | null) => {
    setFocusTimer((prev) => ({
      ...prev,
      activeTaskId: taskId || null,
    }));
  }, []);

  const completeFocusEarly = useCallback(() => {
    const snap = focusTimerRef.current;
    if (!snap.active) return;
    focusEndAtRef.current = null;
    const elapsedSec = Math.max(0, snap.durationMin * 60 - snap.remainingSec);
    const loggedMinutes = snap.mode === 'focus' ? Math.max(1, Math.round(elapsedSec / 60)) : snap.durationMin;
    recordFocusCompletion(snap.mode, loggedMinutes, snap.activeTaskId);
  }, [recordFocusCompletion]);

  const stopFocusSession = useCallback(() => {
    focusEndAtRef.current = null;
    setFocusTimer({
      active: false,
      modalOpen: false,
      activeTaskId: null,
      mode: 'focus',
      durationMin: 25,
      remainingSec: 25 * 60,
      running: false,
      completedPrompt: null,
    });
  }, []);

  const openFocusModal = useCallback(() => {
    setFocusTimer((prev) => ({ ...prev, active: true, modalOpen: true }));
  }, []);

  const closeFocusModal = useCallback(() => {
    setFocusTimer((prev) => ({ ...prev, modalOpen: false }));
  }, []);

  const dismissFocusComplete = useCallback(() => {
    setFocusTimer((prev) => ({
      ...prev,
      active: false,
      modalOpen: false,
      completedPrompt: null,
      remainingSec: prev.durationMin * 60,
      running: false,
    }));
  }, []);

  const setNavigationTarget = useCallback((target: Omit<NavigationTarget, 'id'>) => {
    setNavigationTargetState({ ...target, id: uid() });
  }, []);

  const clearNavigationTarget = useCallback((id: string) => {
    setNavigationTargetState((prev) => (prev && prev.id === id ? null : prev));
  }, []);

  const handleNativeAction = useCallback(
    (ev: NativeActionEvent) => {
      if (ev.actionId === ACTION_ID_DRINK) {
        setWaterDelta(1);
        toast('Logged 1 glass of water', 'good');
        return;
      }
      if (ev.actionId === ACTION_ID_SNOOZE_15 || ev.actionId === ACTION_ID_SNOOZE_10) {
        const mins = ev.actionId === ACTION_ID_SNOOZE_10 ? 10 : 15;
        const snoozeKey = ev.kind === 'water' ? 'water' : ev.key;
        const until = Date.now() + mins * 60 * 1000;
        setState((prev) => ({
          ...prev,
          reminderRuntime: {
            ...prev.reminderRuntime,
            snoozedUntil: {
              ...prev.reminderRuntime.snoozedUntil,
              [snoozeKey]: until,
            },
          },
        }));
        toast(`Snoozed for ${mins}m`);
        return;
      }
      if (ev.actionId === ACTION_ID_LOG_SLEEP) {
        setNavigationTarget({ tab: 'wellness', kind: 'wellness' });
        return;
      }
      if (ev.actionId === ACTION_ID_MARK_DONE) {
        if (ev.targetId) {
          const target = latestStateRef.current.tasks.find((t) => t.id === ev.targetId);
          if (target && !target.done) {
            toggleTask(ev.targetId);
            toast('Task marked done', 'good');
          }
        }
        return;
      }
      if (ev.actionId === ACTION_ID_OPEN || ev.actionId === 'tap') {
        if (ev.kind === 'event') {
          setNavigationTarget({
            tab: 'calendar',
            kind: 'event',
            itemId: ev.targetId,
            date: ev.date,
          });
        } else if (ev.kind === 'task') {
          setNavigationTarget({
            tab: 'tasks',
            kind: 'task',
            itemId: ev.targetId,
            date: ev.date,
          });
        } else {
          setNavigationTarget({ tab: 'wellness', kind: 'wellness' });
        }
      }
    },
    [setNavigationTarget, setWaterDelta, toast, toggleTask]
  );

  const handleNativeActionRef = useRef(handleNativeAction);
  handleNativeActionRef.current = handleNativeAction;

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    void attachNativeNotificationListener((ev) => {
      if (!idbReadyRef.current || isLockedRef.current) {
        const exists = pendingNativeActionsRef.current.some(
          (p) => p.key === ev.key && p.actionId === ev.actionId
        );
        if (!exists) {
          pendingNativeActionsRef.current.push(ev);
        }
        return;
      }
      handleNativeActionRef.current(ev);
    }).then((dispose) => {
      if (cancelled) dispose();
      else cleanup = dispose;
    });
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, []);

  useEffect(() => {
    if (!idbHydrated || isLocked || pendingNativeActionsRef.current.length === 0) return;
    const queued = pendingNativeActionsRef.current.splice(0, pendingNativeActionsRef.current.length);
    for (const ev of queued) {
      handleNativeActionRef.current(ev);
    }
  }, [idbHydrated, isLocked]);

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      setState((prev) => ({
        ...prev,
        profile: {
          name:
            patch.name !== undefined
              ? patch.name.trim().slice(0, 60)
              : prev.profile?.name || '',
          avatar:
            patch.avatar !== undefined
              ? sanitizeImageUrl(patch.avatar)
              : prev.profile?.avatar || '',
          bio:
            patch.bio !== undefined
              ? patch.bio.trim().slice(0, 280)
              : prev.profile?.bio || '',
          motto:
            patch.motto !== undefined
              ? patch.motto.trim().slice(0, 120)
              : prev.profile?.motto || '',
        },
      }));
    },
    []
  );

  const setBudget = useCallback(
    (categoryId: string, limit: number) => {
      const clean = Math.max(0, Number(limit) || 0);
      setState((prev) => {
        const next = { ...(prev.budgets || {}) };
        if (clean > 0) {
          next[categoryId] = clean;
        } else {
          delete next[categoryId];
        }
        return { ...prev, budgets: next };
      });
    },
    []
  );

  const exportJson = useCallback(() => {
    // Omit local lock credentials from exported backups so backups stay portable and private
    const { appLock: _excluded, ...portable } = state;
    void _excluded;
    const blob = new Blob([JSON.stringify(portable, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quietday-${todayKey()}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Backup downloaded', 'good');
  }, [state, toast]);

  const importJson = useCallback(
    (jsonText: string): boolean => {
      if (typeof jsonText !== 'string' || !jsonText.trim()) {
        toast('Invalid backup file', 'warn');
        return false;
      }
      if (jsonText.length > MAX_BACKUP_FILE_BYTES) {
        toast('Backup file is too large', 'warn');
        return false;
      }
      try {
        const parsed = JSON.parse(jsonText);
        if (!isPlainObject(parsed)) {
          toast('Invalid backup file', 'warn');
          return false;
        }
        const knownKeys = [
          'habits',
          'tasks',
          'events',
          'journal',
          'books',
          'vision',
          'visionGoals',
          'finances',
          'accounts',
          'water',
          'mood',
          'sleep',
          'profile',
        ];
        if (!knownKeys.some((k) => k in parsed)) {
          toast('Unrecognized backup file', 'warn');
          return false;
        }
        const migrated = migrateState(parsed);
        // Preserve this browser's existing lock configuration when importing backups
        setState((prev) => ({ ...migrated, appLock: prev.appLock }));
        toast('Backup imported', 'good');
        return true;
      } catch {
        toast('Invalid JSON file', 'warn');
        return false;
      }
    },
    [toast]
  );

  const loadDemo2026 = useCallback(() => {
    setState((prev) => {
      const demo = buildDemo2026State(prev.theme);
      return {
        ...demo,
        theme: prev.theme,
        heroScene: prev.heroScene,
        heroSkyMode: prev.heroSkyMode,
        sleepCompanion: prev.sleepCompanion,
        reminders: prev.reminders,
        currency: prev.currency || 'USD',
        collapsed: prev.collapsed,
        appLock: prev.appLock,
      };
    });
    toast('2026 demo data loaded', 'good');
  }, [toast]);

  const resetAll = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    clearLegacyLocalStorage();
    clearBootLockHint();
    void clearLockGuard();
    unlockFailuresRef.current = 0;
    unlockBlockedUntilRef.current = 0;
    setLockCooldownSec(0);
    encryptionKeyRef.current = null;
    lockedEnvelopeRef.current = null;
    lockedLegacyPlaintextRef.current = null;
    isLockedRef.current = false;
    void clearPlannerStateFromIDB();
    void clearAllPdfBlobs();
    focusEndAtRef.current = null;
    setFocusTimer({
      active: false,
      modalOpen: false,
      activeTaskId: null,
      mode: 'focus',
      durationMin: 25,
      remainingSec: 25 * 60,
      running: false,
      completedPrompt: null,
    });
    setNavigationTargetState(null);
    reminderCloseTimersRef.current.forEach((tid) => window.clearTimeout(tid));
    reminderCloseTimersRef.current.clear();
    setActiveReminders([]);
    setScheduledRemindersCount(0);
    pendingNativeActionsRef.current = [];
    void clearAllNativeScheduledReminders();
    setIsWeeklyReviewOpen(false);
    setState(createDefaultState());
    setIsLocked(false);
    toast('All data cleared');
  }, [toast]);

  return (
    <SoftHourContext.Provider
      value={{
        state,
        toasts,
        xpBursts,
        confirmRequest,
        toast,
        dismissToast,
        requestConfirm,
        closeConfirm,
        toggleCollapsed,
        setTheme,
        setHeroScene,
        setHeroSkyMode,
        setSleepCompanion,
        setCompanion3D,
        updateReminderSettings,
        activeReminders,
        snoozeReminder,
        dismissReminder,
        drinkFromReminder,
        triggerTestReminder,
        scheduledRemindersCount,
        syncNativeReminders,
        setCurrency,
        updateProfile,
        quickAdd,
        checkInHabit,
        toggleHabitDate,
        addHabit,
        deleteHabit,
        addTask,
        toggleTask,
        setTaskStatus,
        setTaskQuadrant,
        postponeTask,
        deleteTask,
        addEvent,
        updateEvent,
        excludeEventDate,
        toggleEventOccurrenceDone,
        deleteEvent,
        addFinance,
        deleteFinance,
        setBudget,
        addAccount,
        updateAccount,
        deleteAccount,
        addCategory,
        renameCategory,
        deleteCategory,
        isFinanceModalOpen,
        openFinanceModal,
        closeFinanceModal,
        isWeeklyReviewOpen,
        openWeeklyReview,
        closeWeeklyReview,
        setWaterDelta,
        setMood,
        setSleep,
        logMeditation,
        addJournal,
        updateJournalEntry,
        updateJournalEntryFont,
        deleteJournalEntry,
        setJournalFont,
        updateJournalSummary,
        updateJournalSummaryFont,
        updateJournalLearnings,
        updateJournalLearningsFont,
        addJournalBlankPage,
        updateJournalBlankPage,
        deleteJournalBlankPage,
        addBook,
        updateBookRead,
        updateBookMeta,
        addBookChapter,
        updateBookChapter,
        deleteBookChapter,
        deleteBook,
        addVision,
        updateVision,
        updateVisionCenter,
        deleteVision,
        addVisionGoal,
        updateVisionGoal,
        deleteVisionGoal,
        adjustVisionGoalValue,
        toggleVisionGoalItem,
        addVisionGoalItem,
        checkInVisionGoalStreak,
        isLocked,
        lockCooldownSec,
        lockApp,
        unlockApp,
        setAppPassword,
        changeAppPassword,
        removeAppPassword,
        saveBookPdf,
        loadBookPdf,
        focusTimer,
        startFocusSession,
        toggleFocusPause,
        setFocusPreset,
        linkFocusTask,
        completeFocusEarly,
        stopFocusSession,
        openFocusModal,
        closeFocusModal,
        dismissFocusComplete,
        navigationTarget,
        setNavigationTarget,
        clearNavigationTarget,
        importJson,
        exportJson,
        loadDemo2026,
        resetAll,
      }}
    >
      {children}
    </SoftHourContext.Provider>
  );
};

export function useSoftHour(): SoftHourContextValue {
  const ctx = useContext(SoftHourContext);
  if (!ctx) throw new Error('useSoftHour must be used within SoftHourProvider');
  return ctx;
}
