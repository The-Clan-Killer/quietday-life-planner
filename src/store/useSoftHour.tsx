import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type {
  Book,
  BookChapter,
  CalendarEvent,
  CurrencyCode,
  FinanceAccount,
  FinanceCategory,
  FinanceEntry,
  Habit,
  HeroSceneId,
  HeroSkyMode,
  JournalBlankPage,
  JournalFontId,
  SleepCompanionId,
  SoftHourState,
  TaskQuadrant,
  TaskStatus,
  ThemeId,
  UserProfile,
  VisionCenter,
  VisionGoal,
} from '../types/softhour';
import { CURRENCIES, STORAGE_KEY, TASK_QUADRANTS, THEMES, TROPHIES } from '../types/softhour';
import {
  createDefaultState,
  dateKey,
  fmtCurrency,
  getCurrencyMeta,
  inferTaskQuadrant,
  migrateState,
  parseQuickAdd,
  todayKey,
  uid,
} from '../utils/helpers';
import { buildDemo2026State } from '../data/demo2026';
import {
  createLockCredential,
  isWebCryptoAvailable,
  verifyLockPassword,
} from '../utils/lockCrypto';
import { deletePdfBlob } from '../utils/pdfStorage';
import {
  clearPlannerStateFromIDB,
  loadPlannerStateFromIDB,
  readLegacyLocalStorage,
  savePlannerStateToIDB,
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
  setWaterDelta: (delta: number) => void;
  setMood: (value: number) => void;
  setSleep: (hours: number) => void;
  logMeditation: (minutes: number) => void;
  addJournal: (text: string, xpBonus?: number, dateOverride?: string) => void;
  updateJournalEntry: (id: string, text: string) => void;
  deleteJournalEntry: (id: string) => void;
  setJournalFont: (font: JournalFontId) => void;
  updateJournalSummary: (text: string) => void;
  updateJournalLearnings: (year: string, text: string) => void;
  addJournalBlankPage: (title?: string) => JournalBlankPage;
  updateJournalBlankPage: (id: string, patch: Partial<Pick<JournalBlankPage, 'title' | 'content'>>) => void;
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
  lockApp: () => void;
  unlockApp: (password: string) => Promise<{ ok: boolean; error?: string }>;
  setAppPassword: (password: string, hint?: string) => Promise<{ ok: boolean; error?: string }>;
  changeAppPassword: (
    currentPassword: string,
    nextPassword: string,
    hint?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  removeAppPassword: (currentPassword: string) => Promise<{ ok: boolean; error?: string }>;
  importJson: (jsonText: string) => boolean;
  exportJson: () => void;
  loadDemo2026: () => void;
  resetAll: () => void;
}

const SoftHourContext = createContext<SoftHourContextValue | null>(null);

function loadInitialState(): SoftHourState {
  const legacy = readLegacyLocalStorage();
  if (!legacy) return createDefaultState();
  try {
    return migrateState(legacy);
  } catch {
    return createDefaultState();
  }
}

export const SoftHourProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<SoftHourState>(loadInitialState);
  const [isLocked, setIsLocked] = useState<boolean>(() => Boolean(loadInitialState().appLock?.enabled));
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [xpBursts, setXpBursts] = useState<XpBurst[]>([]);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const [isFinanceModalOpen, setIsFinanceModalOpen] = useState(false);
  const toastTimers = useRef<Map<string, number>>(new Map());
  const idbReadyRef = useRef(false);
  const dirtyDuringHydrateRef = useRef(false);
  const latestStateRef = useRef<SoftHourState>(state);
  const saveTimerRef = useRef<number | null>(null);

  latestStateRef.current = state;

  // Hydrate primary state from IndexedDB, auto-migrating legacy localStorage once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const fromIdb = await loadPlannerStateFromIDB();
      if (cancelled) return;
      if (fromIdb) {
        if (!dirtyDuringHydrateRef.current) {
          const migrated = migrateState(fromIdb);
          setState(migrated);
          setIsLocked(Boolean(migrated.appLock?.enabled));
        }
      } else {
        const legacy = readLegacyLocalStorage();
        const seed = legacy ? migrateState(legacy) : latestStateRef.current;
        await savePlannerStateToIDB(seed);
      }
      idbReadyRef.current = true;
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced persist to IndexedDB with safe localStorage fallback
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
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      const snapshot = latestStateRef.current;
      void savePlannerStateToIDB(snapshot).then((ok) => {
        if (!ok) writeLegacyLocalStorageFallback(snapshot);
      });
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
      if (!idbReadyRef.current) return;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      void savePlannerStateToIDB(latestStateRef.current);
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
    setState((prev) => ({ ...prev, sleepCompanion }));
  }, []);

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
      applyWithXP(
        (prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === id ? { ...t, done: nextDone } : t)),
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
      applyWithXP(
        (prev) => ({
          ...prev,
          water: { ...prev.water, [k]: Math.max(0, (prev.water[k] || 0) + delta) },
        }),
        delta > 0 ? 1 : 0,
        delta > 0
      );
    },
    [applyWithXP]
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
    (text: string, xpBonus = 5, dateOverride?: string) => {
      const clean = text.trim();
      if (!clean) return;
      applyWithXP(
        (prev) => ({
          ...prev,
          journal: [{ id: uid(), text: clean, date: dateOverride || todayKey() }, ...prev.journal],
        }),
        xpBonus
      );
      toast(xpBonus >= 15 ? 'Sunday Reset complete' : 'Reflection saved', 'good');
    },
    [applyWithXP, toast]
  );

  const updateJournalEntry = useCallback(
    (id: string, text: string) => {
      const clean = text.trim();
      if (!clean) return;
      setState((prev) => ({
        ...prev,
        journal: prev.journal.map((j) => (j.id === id ? { ...j, text: clean } : j)),
      }));
      toast('Journal updated', 'good');
    },
    [toast]
  );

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

  const updateJournalLearnings = useCallback((year: string, text: string) => {
    setState((prev) => ({
      ...prev,
      journalLearnings: { ...(prev.journalLearnings || {}), [year]: text },
    }));
  }, []);

  const addJournalBlankPage = useCallback((title?: string): JournalBlankPage => {
    const created: JournalBlankPage = {
      id: uid(),
      title: title?.trim() || 'Blank Page',
      content: '',
      createdAt: Date.now(),
    };
    setState((prev) => ({
      ...prev,
      journalBlankPages: [...(prev.journalBlankPages || []), created],
    }));
    toast('Blank page added', 'good');
    return created;
  }, [toast]);

  const updateJournalBlankPage = useCallback(
    (id: string, patch: Partial<Pick<JournalBlankPage, 'title' | 'content'>>) => {
      setState((prev) => ({
        ...prev,
        journalBlankPages: (prev.journalBlankPages || []).map((p) =>
          p.id === id ? { ...p, ...patch } : p
        ),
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
      const created: Book = {
        ...b,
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
    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) => (b.id === id ? { ...b, ...patch } : b)),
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
              url: url.trim(),
              caption: caption.trim(),
              parentId: opts?.parentId ?? null,
              imageData: opts?.imageData || '',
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
        visionCenter: { ...prev.visionCenter, ...patch },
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
    if (!state.appLock?.enabled) return;
    setIsFinanceModalOpen(false);
    setConfirmRequest(null);
    setIsLocked(true);
  }, [state.appLock?.enabled]);

  const unlockApp = useCallback(
    async (password: string): Promise<{ ok: boolean; error?: string }> => {
      if (!state.appLock?.enabled) {
        setIsLocked(false);
        return { ok: true };
      }
      if (!password) {
        return { ok: false, error: 'Enter your password to unlock.' };
      }
      if (!isWebCryptoAvailable()) {
        return { ok: false, error: 'Secure password checking is unavailable in this browser.' };
      }
      const match = await verifyLockPassword(
        password,
        state.appLock.salt,
        state.appLock.hash,
        state.appLock.iterations
      );
      if (!match) {
        return { ok: false, error: 'Incorrect password. Please try again.' };
      }
      setIsLocked(false);
      return { ok: true };
    },
    [state.appLock]
  );

  const setAppPassword = useCallback(
    async (password: string, hint = ''): Promise<{ ok: boolean; error?: string }> => {
      if (password.length < 4) {
        return { ok: false, error: 'Use at least 4 characters for your password.' };
      }
      if (!isWebCryptoAvailable()) {
        return { ok: false, error: 'Secure password hashing is unavailable in this browser.' };
      }
      try {
        const cred = await createLockCredential(password);
        setState((prev) => ({
          ...prev,
          appLock: {
            enabled: true,
            salt: cred.salt,
            hash: cred.hash,
            iterations: cred.iterations,
            hint: hint.trim(),
          },
        }));
        setIsLocked(false);
        toast('App lock enabled', 'good');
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
      if (!state.appLock?.enabled) {
        return setAppPassword(nextPassword, hint);
      }
      if (!currentPassword) {
        return { ok: false, error: 'Enter your current password.' };
      }
      if (nextPassword.length < 4) {
        return { ok: false, error: 'New password must be at least 4 characters.' };
      }
      if (!isWebCryptoAvailable()) {
        return { ok: false, error: 'Secure password hashing is unavailable in this browser.' };
      }
      const match = await verifyLockPassword(
        currentPassword,
        state.appLock.salt,
        state.appLock.hash,
        state.appLock.iterations
      );
      if (!match) {
        return { ok: false, error: 'Current password is incorrect.' };
      }
      try {
        const cred = await createLockCredential(nextPassword);
        setState((prev) => ({
          ...prev,
          appLock: {
            enabled: true,
            salt: cred.salt,
            hash: cred.hash,
            iterations: cred.iterations,
            hint: hint !== undefined ? hint.trim() : prev.appLock.hint,
          },
        }));
        toast('Password updated', 'good');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not update password. Try again.' };
      }
    },
    [setAppPassword, state.appLock, toast]
  );

  const removeAppPassword = useCallback(
    async (currentPassword: string): Promise<{ ok: boolean; error?: string }> => {
      if (!state.appLock?.enabled) return { ok: true };
      if (!currentPassword) {
        return { ok: false, error: 'Enter your current password to remove lock.' };
      }
      const match = await verifyLockPassword(
        currentPassword,
        state.appLock.salt,
        state.appLock.hash,
        state.appLock.iterations
      );
      if (!match) {
        return { ok: false, error: 'Current password is incorrect.' };
      }
      setState((prev) => ({
        ...prev,
        appLock: { enabled: false, salt: '', hash: '', iterations: 120000, hint: '' },
      }));
      setIsLocked(false);
      toast('App lock removed');
      return { ok: true };
    },
    [state.appLock, toast]
  );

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
              ? patch.avatar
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
      try {
        const parsed = JSON.parse(jsonText);
        if (!parsed || typeof parsed !== 'object') {
          toast('Invalid backup file', 'warn');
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
        currency: prev.currency || 'USD',
        collapsed: prev.collapsed,
        appLock: prev.appLock,
      };
    });
    toast('2026 demo data loaded', 'good');
  }, [toast]);

  const resetAll = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    void clearPlannerStateFromIDB();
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
        setWaterDelta,
        setMood,
        setSleep,
        logMeditation,
        addJournal,
        updateJournalEntry,
        deleteJournalEntry,
        setJournalFont,
        updateJournalSummary,
        updateJournalLearnings,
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
        lockApp,
        unlockApp,
        setAppPassword,
        changeAppPassword,
        removeAppPassword,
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
