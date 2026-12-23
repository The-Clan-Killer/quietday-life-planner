import type {
  CurrencyCode,
  CurrencyMeta,
  FinanceAccount,
  FinanceCategory,
  FinanceEntry,
  FinanceType,
  Habit,
  HeroSceneId,
  HeroSkyMode,
  JournalFontId,
  SoftHourState,
  Task,
  TaskQuadrant,
} from '../types/softhour';
import {
  CURRENCIES,
  FINANCE_CATEGORIES,
  HERO_SCENES,
  HERO_SKY_MODES,
  JOURNAL_FONTS,
  OLD_POS_MAP,
  POSITION_IDS,
} from '../types/softhour';

export const uid = (): string => Math.random().toString(36).slice(2, 10);

export const pad = (n: number): string => String(n).padStart(2, '0');

export const dateKey = (d: Date | number | string): string => {
  const x = new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};

export const todayKey = (): string => dateKey(new Date());

export const VALID_TASK_QUADRANTS: readonly TaskQuadrant[] = [
  'do_first',
  'schedule',
  'delegate',
  'later',
];

export function inferTaskQuadrant(
  task: Pick<Task, 'status' | 'deadlineDate' | 'quadrant'>
): TaskQuadrant {
  if (task.quadrant && VALID_TASK_QUADRANTS.includes(task.quadrant)) {
    return task.quadrant;
  }
  if (task.status === 'pending') {
    return task.deadlineDate ? 'delegate' : 'later';
  }
  if (task.deadlineDate && task.deadlineDate > todayKey()) {
    return 'schedule';
  }
  return 'do_first';
}

export const fmtLong = (d: Date | number | string): string =>
  new Date(d).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

export const DEFAULT_CURRENCY: CurrencyCode = 'USD';

export const getCurrencyMeta = (code?: CurrencyCode | string): CurrencyMeta =>
  CURRENCIES.find((c) => c.code === code) || CURRENCIES[0];

export const currencyPrefix = (code?: CurrencyCode): string => {
  const meta = getCurrencyMeta(code);
  return meta.spaced ? `${meta.symbol} ` : meta.symbol;
};

export const fmtMoney = (n: number, currency?: CurrencyCode): string => {
  const meta = getCurrencyMeta(currency);
  const val = Number(n) || 0;
  const s = Math.abs(val).toLocaleString(meta.locale, {
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  });
  return val < 0 ? `-${s}` : s;
};

export const fmtCurrency = (
  n: number,
  currency?: CurrencyCode,
  opts?: { signed?: 'always' | 'minus'; round?: boolean }
): string => {
  const meta = getCurrencyMeta(currency);
  const val = Number(n) || 0;
  const digits = opts?.round ? 0 : meta.decimals;
  const absNum = opts?.round ? Math.round(Math.abs(val)) : Math.abs(val);
  const formatted = absNum.toLocaleString(meta.locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  const prefix = meta.spaced ? `${meta.symbol} ` : meta.symbol;
  if (opts?.signed === 'always') {
    const sign = val < 0 ? '−' : '+';
    return `${sign}${prefix}${formatted}`;
  }
  return val < 0 ? `−${prefix}${formatted}` : `${prefix}${formatted}`;
};

export const monthKeyOf = (d?: string): string => (d || '').slice(0, 7);

export const monthLabel = (ym: string): string => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
};

export const shiftMonth = (ym: string, delta: number): string => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};

export const levelFromXP = (xp: number): number => 1 + Math.floor(Math.max(0, xp) / 100);

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function catName(
  type: 'income' | 'expense',
  id?: string,
  customCategories?: Record<'income' | 'expense', FinanceCategory[]>
): string {
  const list = customCategories?.[type] || FINANCE_CATEGORIES[type];
  const c = list?.find((x) => x.id === id) || FINANCE_CATEGORIES[type]?.find((x) => x.id === id);
  return c ? c.name : id || 'Other';
}

export function acctName(accounts: FinanceAccount[], id?: string): string {
  const a = accounts.find((x) => x.id === id);
  return a ? a.name : id || '—';
}

export function entryTypeLabel(type: FinanceType): string {
  return (
    {
      income: 'Income',
      expense: 'Expense',
      transfer: 'Transfer',
      investment: 'Investment',
      loan_given: 'Loan Given',
      loan_taken: 'Loan Taken',
    }[type] || type
  );
}

export function entryYourExpense(f: FinanceEntry): number {
  if (f.type !== 'expense') return 0;
  const splitSum = (f.splits || []).reduce((s, x) => s + (Number(x.amount) || 0), 0);
  return Math.max(0, (Number(f.amount) || 0) - splitSum);
}

export function entriesForMonth(finances: FinanceEntry[], ym: string): FinanceEntry[] {
  return finances.filter((f) => monthKeyOf(f.date) === ym);
}

export interface MonthTotals {
  income: number;
  expense: number;
  net: number;
  transfer: number;
  investment: number;
  loanGiven: number;
  loanTaken: number;
}

export function totalsForMonth(finances: FinanceEntry[], ym: string): MonthTotals {
  let income = 0;
  let expense = 0;
  let transfer = 0;
  let investment = 0;
  let loanGiven = 0;
  let loanTaken = 0;

  for (const f of entriesForMonth(finances, ym)) {
    const a = Number(f.amount) || 0;
    if (f.type === 'income') income += a;
    else if (f.type === 'expense') expense += entryYourExpense(f);
    else if (f.type === 'transfer') transfer += a;
    else if (f.type === 'investment') investment += a;
    else if (f.type === 'loan_given') loanGiven += a;
    else if (f.type === 'loan_taken') loanTaken += a;
  }

  return { income, expense, net: income - expense, transfer, investment, loanGiven, loanTaken };
}

export function accountBalance(
  accounts: FinanceAccount[],
  finances: FinanceEntry[],
  acctId: string
): number {
  const a = accounts.find((x) => x.id === acctId);
  let bal = a ? Number(a.initial) || 0 : 0;
  for (const f of finances) {
    const amt = Number(f.amount) || 0;
    if (f.type === 'income' && f.account === acctId) bal += amt;
    else if (f.type === 'expense' && f.account === acctId) bal -= amt;
    else if (f.type === 'transfer') {
      if (f.account === acctId) bal -= amt;
      if (f.toAccount === acctId) bal += amt;
    } else if (f.type === 'investment' && f.account === acctId) bal -= amt;
    else if (f.type === 'loan_given' && f.account === acctId) bal -= amt;
    else if (f.type === 'loan_taken' && f.account === acctId) bal += amt;
  }
  return bal;
}

export interface ReceivableItem {
  person: string;
  amount: number;
  date: string;
  from: 'Split' | 'Loan given';
}

export function receivables(finances: FinanceEntry[]): ReceivableItem[] {
  const list: ReceivableItem[] = [];
  for (const f of finances) {
    if (f.type === 'expense' && f.splits?.length) {
      for (const s of f.splits) {
        if (s.person && Number(s.amount) > 0) {
          list.push({ person: s.person, amount: Number(s.amount), date: f.date, from: 'Split' });
        }
      }
    }
    if (f.type === 'loan_given' && f.person) {
      list.push({ person: f.person, amount: Number(f.amount), date: f.date, from: 'Loan given' });
    }
  }
  return list;
}

export interface PayableItem {
  person: string;
  amount: number;
  date: string;
}

export function payables(finances: FinanceEntry[]): PayableItem[] {
  return finances
    .filter((f) => f.type === 'loan_taken' && f.person)
    .map((f) => ({ person: f.person!, amount: Number(f.amount), date: f.date }));
}

export type QuickAddResult =
  | { kind: 'expense'; amount: number; narration: string }
  | { kind: 'habit'; habitId: string }
  | { kind: 'event'; text: string; date: string; time: string | null }
  | { kind: 'task'; text: string }
  | { kind: 'noop' };

export function parseQuickAdd(raw: string, habits: Habit[]): QuickAddResult {
  const t = raw.trim();
  if (!t) return { kind: 'noop' };
  const lower = t.toLowerCase();

  if (/\b(spent|paid|cost|bought|expense)\b/.test(lower) || /^\$/.test(t)) {
    const m = t.match(/\$?\s*(\d+(?:\.\d{1,2})?)/);
    const amount = m ? parseFloat(m[1]) : 0;
    if (amount > 0) {
      return { kind: 'expense', amount, narration: t };
    }
  }

  const matchedHabit = habits.find((x) => lower.includes(x.name.toLowerCase()));
  if (matchedHabit && /\b(done|did|completed?|finished)\b/.test(lower)) {
    return { kind: 'habit', habitId: matchedHabit.id };
  }

  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  let date: string | null = null;
  const dm = lower.match(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/);
  if (dm) {
    const i = days.findIndex((d) => d.startsWith(dm[1]));
    if (i >= 0) {
      const now = new Date();
      let diff = (i - now.getDay() + 7) % 7;
      if (diff === 0) diff = 7;
      const d = new Date(now);
      d.setDate(now.getDate() + diff);
      date = dateKey(d);
    }
  } else if (/\btomorrow\b/.test(lower)) {
    date = dateKey(Date.now() + 864e5);
  } else if (/\btoday\b/.test(lower)) {
    date = todayKey();
  }

  const tm = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
  let time: string | null = null;
  if (tm) {
    let hh = parseInt(tm[1], 10);
    const mm = tm[2] || '00';
    if (tm[3] === 'pm' && hh < 12) hh += 12;
    if (tm[3] === 'am' && hh === 12) hh = 0;
    time = `${pad(hh)}:${mm}`;
  }

  if (date || time) {
    let title = t
      .replace(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/gi, '')
      .replace(/\b(tomorrow|today)\b/gi, '')
      .replace(/\b\d{1,2}(:\d{2})?\s*(am|pm)\b/gi, '')
      .replace(/\bat\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!title) title = t;
    return { kind: 'event', text: title, date: date || todayKey(), time };
  }

  return { kind: 'task', text: t };
}

export function createDefaultState(): SoftHourState {
  return {
    xp: 0,
    habits: [
      {
        id: uid(),
        name: 'Drink water',
        iconType: 'icon',
        icon: 'droplet',
        iconPos: 'center',
        streak: 0,
        banked: 0,
        lastDone: null,
        svg: 'ocean',
      },
      {
        id: uid(),
        name: 'Read 10 pages',
        iconType: 'icon',
        icon: 'book',
        iconPos: 'center',
        streak: 0,
        banked: 0,
        lastDone: null,
        svg: 'forest',
      },
      {
        id: uid(),
        name: 'Move your body',
        iconType: 'icon',
        icon: 'run',
        iconPos: 'center',
        streak: 0,
        banked: 0,
        lastDone: null,
        svg: 'sunrise',
      },
    ],
    tasks: [],
    events: [],
    journal: [],
    journalFont: 'dm',
    journalSummary: '',
    journalLearnings: {},
    journalBlankPages: [
      { id: uid(), title: 'Freeform Notes', content: '', createdAt: Date.now() },
    ],
    money: [],
    books: [],
    vision: [],
    visionGoals: [],
    visionCenter: { name: 'My Life', imageData: '' },
    meditation: { sessions: 0, totalMinutes: 0 },
    finances: [],
    budgets: {},
    currency: DEFAULT_CURRENCY,
    accounts: [
      { id: 'cash', name: 'Cash', initial: 0 },
      { id: 'bank', name: 'Bank', initial: 0 },
      { id: 'card', name: 'Card', initial: 0 },
      { id: 'wallet', name: 'Wallet', initial: 0 },
    ],
    categories: {
      income: FINANCE_CATEGORIES.income.map((c) => ({ ...c })),
      expense: FINANCE_CATEGORIES.expense.map((c) => ({ ...c })),
    },
    readingLog: {},
    water: {},
    mood: {},
    sleep: {},
    theme: 'light',
    heroScene: 'mountains',
    heroSkyMode: 'auto',
    trophies: [],
    profile: { name: '', avatar: '', bio: '', motto: '' },
    collapsed: false,
    appLock: { enabled: false, salt: '', hash: '', iterations: 120000, hint: '' },
  };
}

export function migrateState(raw: unknown): SoftHourState {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  const parsed = raw as Partial<SoftHourState>;
  const merged: SoftHourState = {
    ...base,
    ...parsed,
    xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? parsed.xp : 0,
    profile:
      parsed.profile && typeof parsed.profile === 'object'
        ? {
            name:
              typeof parsed.profile.name === 'string'
                ? parsed.profile.name.slice(0, 60)
                : '',
            avatar:
              typeof parsed.profile.avatar === 'string' && isSafeImageUrl(parsed.profile.avatar)
                ? parsed.profile.avatar
                : '',
            bio:
              typeof parsed.profile.bio === 'string'
                ? parsed.profile.bio.slice(0, 280)
                : '',
            motto:
              typeof parsed.profile.motto === 'string'
                ? parsed.profile.motto.slice(0, 120)
                : '',
          }
        : base.profile,
    habits: Array.isArray(parsed.habits)
      ? parsed.habits.map((h) => {
          const iconType =
            h.iconType === 'icon' || h.iconType === 'emoji'
              ? h.iconType
              : h.icon
              ? 'icon'
              : h.emoji
              ? 'emoji'
              : 'icon';
          const mappedPos = OLD_POS_MAP[h.iconPos] || h.iconPos;
          const iconPos = POSITION_IDS.includes(mappedPos) ? mappedPos : 'center';
          return {
            ...h,
            iconType,
            iconPos,
            streak: Number(h.streak) || 0,
            banked: Math.min(3, Math.max(0, Number(h.banked) || 0)),
            history: Array.isArray(h.history)
              ? Array.from(new Set(h.history.filter((d) => typeof d === 'string')))
              : h.lastDone
              ? [h.lastDone]
              : [],
          };
        })
      : base.habits,
    tasks: Array.isArray(parsed.tasks)
      ? parsed.tasks.map((t) => {
          const status = t.status === 'pending' || t.status === 'ongoing' ? t.status : 'ongoing';
          return {
            ...t,
            status,
            quadrant: inferTaskQuadrant({ ...t, status }),
          };
        })
      : [],
    events: Array.isArray(parsed.events)
      ? parsed.events
          .filter((e) => e && typeof e.id === 'string' && typeof e.text === 'string' && typeof e.date === 'string')
          .map((e) => ({
            ...e,
            time: typeof e.time === 'string' && e.time.trim() ? e.time : null,
            label:
              e.label && ['personal', 'work', 'health', 'social', 'focus', 'errands'].includes(e.label)
                ? e.label
                : 'personal',
            durationMinutes:
              typeof e.durationMinutes === 'number' && Number.isFinite(e.durationMinutes)
                ? Math.max(15, Math.min(720, Math.round(e.durationMinutes)))
                : 60,
            location: typeof e.location === 'string' ? e.location : '',
            notes: typeof e.notes === 'string' ? e.notes : '',
            repeat:
              e.repeat && ['none', 'daily', 'weekly', 'monthly'].includes(e.repeat)
                ? e.repeat
                : 'none',
            repeatUntil: typeof e.repeatUntil === 'string' && e.repeatUntil.trim() ? e.repeatUntil : undefined,
            excludedDates: Array.isArray(e.excludedDates)
              ? e.excludedDates.filter((d) => typeof d === 'string')
              : [],
            completedDates: Array.isArray(e.completedDates)
              ? Array.from(new Set(e.completedDates.filter((d) => typeof d === 'string')))
              : [],
          }))
      : [],
    journal: Array.isArray(parsed.journal) ? parsed.journal : [],
    journalFont:
      parsed.journalFont &&
      JOURNAL_FONTS.some((f) => f.id === (parsed.journalFont as JournalFontId))
        ? parsed.journalFont
        : 'dm',
    journalSummary:
      typeof parsed.journalSummary === 'string' ? parsed.journalSummary : '',
    journalLearnings:
      parsed.journalLearnings && typeof parsed.journalLearnings === 'object'
        ? parsed.journalLearnings
        : {},
    journalBlankPages:
      Array.isArray(parsed.journalBlankPages) && parsed.journalBlankPages.length > 0
        ? parsed.journalBlankPages.filter(
            (p) => p && typeof p.id === 'string' && typeof p.title === 'string' && typeof p.content === 'string'
          )
        : base.journalBlankPages,
    books: Array.isArray(parsed.books)
      ? parsed.books.map((b) => ({
          ...b,
          chapters: Array.isArray(b.chapters) ? b.chapters : [],
        }))
      : [],
    vision: Array.isArray(parsed.vision)
      ? parsed.vision.map((v) => ({
          ...v,
          parentId: v.parentId ?? null,
          linkedGoalId:
            typeof v.linkedGoalId === 'string' && v.linkedGoalId.trim()
              ? v.linkedGoalId.trim()
              : undefined,
        }))
      : [],
    visionGoals: Array.isArray(parsed.visionGoals)
      ? parsed.visionGoals.filter(
          (g) => g && typeof g.id === 'string' && typeof g.title === 'string'
        )
      : [],
    visionCenter:
      parsed.visionCenter && typeof parsed.visionCenter === 'object'
        ? {
            name: typeof parsed.visionCenter.name === 'string' && parsed.visionCenter.name.trim()
              ? parsed.visionCenter.name
              : 'My Life',
            imageData: typeof parsed.visionCenter.imageData === 'string' ? parsed.visionCenter.imageData : '',
          }
        : base.visionCenter,
    meditation:
      parsed.meditation && typeof parsed.meditation === 'object'
        ? {
            sessions: Number(parsed.meditation.sessions) || 0,
            totalMinutes: Number(parsed.meditation.totalMinutes) || 0,
            lastSession: parsed.meditation.lastSession,
          }
        : base.meditation,
    finances: Array.isArray(parsed.finances) ? parsed.finances : [],
    budgets:
      parsed.budgets && typeof parsed.budgets === 'object'
        ? Object.fromEntries(
            Object.entries(parsed.budgets).filter(
              ([, v]) => typeof v === 'number' && Number.isFinite(v) && v > 0
            )
          )
        : {},
    accounts: Array.isArray(parsed.accounts) && parsed.accounts.length ? parsed.accounts : base.accounts,
    categories: {
      income:
        parsed.categories && Array.isArray(parsed.categories.income) && parsed.categories.income.length
          ? parsed.categories.income.filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string')
          : base.categories.income,
      expense:
        parsed.categories && Array.isArray(parsed.categories.expense) && parsed.categories.expense.length
          ? parsed.categories.expense.filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string')
          : base.categories.expense,
    },
    readingLog:
      parsed.readingLog && typeof parsed.readingLog === 'object'
        ? Object.fromEntries(
            Object.entries(parsed.readingLog).filter(
              ([, v]) => typeof v === 'number' && Number.isFinite(v) && v >= 0
            )
          )
        : {},
    water: parsed.water && typeof parsed.water === 'object' ? parsed.water : {},
    mood: parsed.mood && typeof parsed.mood === 'object' ? parsed.mood : {},
    sleep: parsed.sleep && typeof parsed.sleep === 'object' ? parsed.sleep : {},
    trophies: Array.isArray(parsed.trophies) ? parsed.trophies : [],
    theme:
      parsed.theme && ['light', 'dark', 'sage', 'peach', 'midnight'].includes(parsed.theme)
        ? parsed.theme
        : 'light',
    heroScene:
      parsed.heroScene && HERO_SCENES.some((s) => s.id === parsed.heroScene)
        ? parsed.heroScene
        : 'mountains',
    currency:
      typeof parsed.currency === 'string' && CURRENCIES.some((c) => c.code === parsed.currency)
        ? (parsed.currency as CurrencyCode)
        : DEFAULT_CURRENCY,
    heroSkyMode:
      parsed.heroSkyMode && HERO_SKY_MODES.some((m) => m.id === parsed.heroSkyMode)
        ? parsed.heroSkyMode
        : 'auto',
    collapsed: Boolean(parsed.collapsed),
    appLock:
      parsed.appLock &&
      typeof parsed.appLock === 'object' &&
      parsed.appLock.enabled &&
      typeof parsed.appLock.salt === 'string' &&
      parsed.appLock.salt.length > 0 &&
      typeof parsed.appLock.hash === 'string' &&
      parsed.appLock.hash.length > 0
        ? {
            enabled: true,
            salt: parsed.appLock.salt,
            hash: parsed.appLock.hash,
            iterations:
              typeof parsed.appLock.iterations === 'number' && parsed.appLock.iterations >= 10000
                ? parsed.appLock.iterations
                : 120000,
            hint: typeof parsed.appLock.hint === 'string' ? parsed.appLock.hint : '',
          }
        : base.appLock,
  };
  return merged;
}

export type TimePhase =
  | 'midnight'
  | 'sunrise'
  | 'morning'
  | 'afternoon'
  | 'sunset'
  | 'evening'
  | 'night';

export function getTimePhase(d = new Date()): TimePhase {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h < 5) return 'midnight';
  if (h < 7) return 'sunrise';
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  if (h < 19) return 'sunset';
  if (h < 21) return 'evening';
  return 'night';
}

export function getSunPos(d = new Date()): { x: number; y: number; isSun: boolean } {
  const h = d.getHours() + d.getMinutes() / 60;
  const sr = 5.5;
  const ss = 18.5;
  if (h >= sr && h <= ss) {
    const t = (h - sr) / (ss - sr);
    return { x: 10 + t * 80, y: 65 - Math.sin(t * Math.PI) * 44, isSun: true };
  }
  const t = h >= ss ? (h - ss) / (24 - ss + sr) : (h + 24 - ss) / (24 - ss + sr);
  return { x: 10 + t * 80, y: 65 - Math.sin(t * Math.PI) * 44, isSun: false };
}

export function resolveHeroSky(
  d = new Date(),
  mode: HeroSkyMode = 'auto',
  scene?: HeroSceneId
): { phase: TimePhase; pos: { x: number; y: number; isSun: boolean }; skyOverrideClass?: string } {
  if (mode === 'sunrise') {
    return {
      phase: 'sunrise',
      pos: { x: 24, y: 58, isSun: true },
    };
  }
  if (mode === 'day') {
    return {
      phase: 'morning',
      pos: { x: 54, y: 24, isSun: true },
    };
  }
  if (mode === 'sunset') {
    return {
      phase: 'sunset',
      pos: { x: 74, y: 56, isSun: true },
    };
  }
  if (mode === 'night') {
    return {
      phase: 'night',
      pos: { x: 72, y: 24, isSun: false },
    };
  }

  // Auto mode: live clock, while dedicated Sunrise/Sunset scenes carry their signature golden mood
  if (scene === 'sunrise') {
    return {
      phase: 'sunrise',
      pos: { x: 24, y: 58, isSun: true },
    };
  }
  if (scene === 'sunset') {
    return {
      phase: 'sunset',
      pos: { x: 74, y: 56, isSun: true },
    };
  }
  return {
    phase: getTimePhase(d),
    pos: getSunPos(d),
  };
}

export function greetingForPhase(p: TimePhase): string {
  return (
    {
      midnight: 'Still up?',
      sunrise: 'Good morning',
      morning: 'Good morning',
      afternoon: 'Good afternoon',
      sunset: 'Good evening',
      evening: 'Good evening',
      night: 'Good night',
    }[p] || 'Hello'
  );
}

export function heroSubtitleForPhase(p: TimePhase): string {
  return (
    {
      midnight: 'The world is quiet. Be gentle with yourself.',
      sunrise: 'A fresh start. Set your intention.',
      morning: "You're off to a good start.",
      afternoon: 'Keep the momentum going.',
      sunset: 'Wind down and reflect on today.',
      evening: 'Time to rest your mind.',
      night: 'Almost there. Let tomorrow wait.',
    }[p] || ''
  );
}
