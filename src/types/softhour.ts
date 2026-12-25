export type ThemeId = 'light' | 'dark' | 'sage' | 'peach' | 'midnight';

export type HeroSceneId =
  | 'mountains'
  | 'sunrise'
  | 'sunset'
  | 'sky'
  | 'village'
  | 'city'
  | 'lake'
  | 'rivers'
  | 'beaches'
  | 'homes';

export type HeroSkyMode = 'auto' | 'sunrise' | 'day' | 'sunset' | 'night';

export interface HeroSkyModeDef {
  id: HeroSkyMode;
  label: string;
}

export const HERO_SKY_MODES: HeroSkyModeDef[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'sunrise', label: 'Sunrise' },
  { id: 'day', label: 'Day' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'night', label: 'Night' },
];

export type SleepCompanionId =
  | 'moon'
  | 'cat'
  | 'fox'
  | 'owl'
  | 'bear'
  | 'astronaut'
  | 'camper'
  | 'robot';

export interface SleepCompanionDef {
  id: SleepCompanionId;
  name: string;
  group: 'classic' | 'animals' | 'characters';
}

export const SLEEP_COMPANIONS: SleepCompanionDef[] = [
  { id: 'moon', name: 'Moon', group: 'classic' },
  { id: 'cat', name: 'Cat', group: 'animals' },
  { id: 'fox', name: 'Fox', group: 'animals' },
  { id: 'owl', name: 'Owl', group: 'animals' },
  { id: 'bear', name: 'Bear', group: 'animals' },
  { id: 'astronaut', name: 'Astronaut', group: 'characters' },
  { id: 'camper', name: 'Camper', group: 'characters' },
  { id: 'robot', name: 'Robot', group: 'characters' },
];

export type Companion3DId = 'cat' | 'fox' | 'owl' | 'bear' | 'robot' | 'astronaut';

export interface Companion3DDef {
  id: Companion3DId;
  name: string;
  tagline: string;
  swatch: string;
  accent: string;
}

export const COMPANION_3D_LIST: Companion3DDef[] = [
  { id: 'cat', name: 'Cat', tagline: 'Warm calico ear flicks', swatch: '#f3d2b3', accent: '#d97757' },
  { id: 'fox', name: 'Fox', tagline: 'Curious russet tuft', swatch: '#df7b48', accent: '#fff4e6' },
  { id: 'owl', name: 'Owl', tagline: 'Calm evening guardian', swatch: '#8b7765', accent: '#f3d08a' },
  { id: 'bear', name: 'Bear', tagline: 'Cozy round silhouette', swatch: '#8e6b53', accent: '#e8c8a8' },
  { id: 'robot', name: 'Robot', tagline: 'Brushed steel helper', swatch: '#cbd5e1', accent: '#38bdf8' },
  { id: 'astronaut', name: 'Astronaut', tagline: 'Visored orbital friend', swatch: '#f1f5f9', accent: '#f59e0b' },
];

export type CompanionReaction =
  | 'idle'
  | 'thirsty'
  | 'happy'
  | 'celebrate'
  | 'sleepy'
  | 'disappointed'
  | 'alert';

export type ReminderNotificationKind = 'water' | 'sleep' | 'wake' | 'event' | 'task';

export interface ReminderSettings {
  enabled: boolean;
  companion3D: Companion3DId;
  browserNotifications: boolean;
  sound: boolean;
  waterEnabled: boolean;
  waterIntervalMin: number;
  waterStartTime: string; // HH:MM
  waterEndTime: string; // HH:MM
  waterDailyGoal: number;
  sleepEnabled: boolean;
  bedtime: string; // HH:MM
  wakeEnabled: boolean;
  wakeTime: string; // HH:MM
  eventsEnabled: boolean;
  tasksEnabled: boolean;
  leadMinutes: number;
}

export interface ReminderRuntime {
  firedKeys: Record<string, string>; // key -> YYYY-MM-DD
  snoozedUntil: Record<string, number>; // key -> unix ms
  lastWaterPromptAt: number;
  lastWaterDrinkAt: number;
}

export interface ActiveReminder {
  id: string;
  key: string;
  kind: ReminderNotificationKind;
  title: string;
  subtitle: string;
  reaction: CompanionReaction;
  createdAt: number;
  targetId?: string;
  date?: string;
  dismissing?: boolean;
  autoCloseAt?: number;
}

export interface HeroSceneDef {
  id: HeroSceneId;
  name: string;
  subtitle: string;
}

export const HERO_SCENES: HeroSceneDef[] = [
  { id: 'mountains', name: 'Mountains', subtitle: 'Alpine peaks & mist' },
  { id: 'sunrise', name: 'Sunrise', subtitle: 'First light & warm rays' },
  { id: 'sunset', name: 'Sunset', subtitle: 'Golden horizon & dusk' },
  { id: 'sky', name: 'Sun & Moon', subtitle: 'Open sky & drifting clouds' },
  { id: 'village', name: 'Village', subtitle: 'Hills, cottages & smoke' },
  { id: 'city', name: 'City', subtitle: 'Twilight skyline & lights' },
  { id: 'lake', name: 'Lake', subtitle: 'Calm basin & reflections' },
  { id: 'rivers', name: 'Rivers', subtitle: 'Winding current & valley' },
  { id: 'beaches', name: 'Beaches', subtitle: 'Surf waves & coastal breeze' },
  { id: 'homes', name: 'Homes', subtitle: 'Cozy roofs & warm windows' },
];

export type TabId =
  | 'today'
  | 'habits'
  | 'tasks'
  | 'calendar'
  | 'finance'
  | 'journal'
  | 'wellness'
  | 'books'
  | 'vision'
  | 'profile'
  | 'settings';

export type HabitIconMode = 'icon' | 'emoji';

export type HabitPositionId =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'center'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export interface Habit {
  id: string;
  name: string;
  iconType: HabitIconMode;
  icon?: string;
  emoji?: string;
  iconPos: HabitPositionId;
  streak: number;
  banked: number;
  lastDone: string | null;
  history?: string[];
  svg: string;
}

export type TaskStatus = 'ongoing' | 'pending';

export type TaskQuadrant = 'do_first' | 'schedule' | 'delegate' | 'later';

export interface TaskQuadrantDef {
  id: TaskQuadrant;
  label: string;
  cue: string;
  shortTag: string;
  accentVar: string;
}

export const TASK_QUADRANTS: TaskQuadrantDef[] = [
  {
    id: 'do_first',
    label: 'Do First',
    cue: 'Urgent · Important',
    shortTag: 'Q1',
    accentVar: 'var(--bad)',
  },
  {
    id: 'schedule',
    label: 'Schedule',
    cue: 'Important · Not urgent',
    shortTag: 'Q2',
    accentVar: 'var(--accent)',
  },
  {
    id: 'delegate',
    label: 'Delegate',
    cue: 'Urgent · Not important',
    shortTag: 'Q3',
    accentVar: 'var(--warn)',
  },
  {
    id: 'later',
    label: 'Later',
    cue: 'Low priority · Someday',
    shortTag: 'Q4',
    accentVar: 'var(--good)',
  },
];

export interface Task {
  id: string;
  text: string;
  done: boolean;
  createdAt: number;
  completedAt?: string; // YYYY-MM-DD
  status?: TaskStatus;
  quadrant?: TaskQuadrant;
  deadlineDate?: string; // YYYY-MM-DD
  deadlineTime?: string; // HH:MM
  postponedCount?: number;
}

export type CalendarLabelId =
  | 'personal'
  | 'work'
  | 'health'
  | 'social'
  | 'focus'
  | 'errands';

export type CalendarRepeatRule = 'none' | 'daily' | 'weekly' | 'monthly';

export interface CalendarLabelDef {
  id: CalendarLabelId;
  name: string;
  color: string;
}

export const CALENDAR_LABELS: CalendarLabelDef[] = [
  { id: 'personal', name: 'Personal', color: '#4d7c6f' },
  { id: 'work', name: 'Work', color: '#4b6b94' },
  { id: 'health', name: 'Health', color: '#6b8e5a' },
  { id: 'social', name: 'Social', color: '#b56e58' },
  { id: 'focus', name: 'Focus', color: '#7a6394' },
  { id: 'errands', name: 'Errands', color: '#a88246' },
];

export interface CalendarEvent {
  id: string;
  text: string;
  date: string; // YYYY-MM-DD (start date for recurring series)
  time: string | null; // HH:MM (null = all-day)
  label?: CalendarLabelId;
  durationMinutes?: number; // default 60 for timed events
  location?: string;
  notes?: string;
  repeat?: CalendarRepeatRule;
  repeatUntil?: string; // optional YYYY-MM-DD inclusive end date
  excludedDates?: string[]; // skipped occurrences YYYY-MM-DD
  completedDates?: string[]; // completed occurrences YYYY-MM-DD
}

export interface JournalEntry {
  id: string;
  text: string;
  date: string;
  font?: JournalFontId;
}

export type JournalFontId =
  | 'dm'
  | 'sans-forgetica'
  | 'verdana'
  | 'arial'
  | 'caveat'
  | 'patrick'
  | 'kalam';

export interface JournalFontDef {
  id: JournalFontId;
  label: string;
  family: string;
  scale?: number; // slight readability boost for handwritten fonts
  note?: string;
}

export const JOURNAL_FONTS: JournalFontDef[] = [
  { id: 'dm', label: 'DM Sans', family: "'DM Sans', system-ui, sans-serif", note: 'Default' },
  { id: 'sans-forgetica', label: 'Sans Forgetica', family: "'Sans Forgetica', 'DM Sans', sans-serif", note: 'Memory' },
  { id: 'verdana', label: 'Verdana', family: "Verdana, Geneva, sans-serif" },
  { id: 'arial', label: 'Arial', family: "Arial, Helvetica, sans-serif" },
  { id: 'caveat', label: 'Caveat', family: "'Caveat', cursive", scale: 1.24, note: 'Handwritten' },
  { id: 'patrick', label: 'Patrick Hand', family: "'Patrick Hand', cursive", scale: 1.14, note: 'Handwritten' },
  { id: 'kalam', label: 'Kalam', family: "'Kalam', cursive", scale: 1.08, note: 'Handwritten' },
];

export interface JournalBlankPage {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  font?: JournalFontId;
}

export interface BookChapter {
  id: string;
  title: string;
  content: string;
  font?: JournalFontId;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  pages: number;
  read: number;
  coverData?: string;
  summary?: string;
  summaryFont?: JournalFontId;
  chapters?: BookChapter[];
  lastChapterId?: string;
  lastSpread?: number;
  source?: 'custom' | 'pdf';
  pdfFileName?: string;
  pdfSizeBytes?: number;
}

export interface VisionItem {
  id: string;
  url: string;
  caption: string;
  parentId?: string | null;
  imageData?: string;
  linkedGoalId?: string;
}

export interface VisionCenter {
  name: string;
  imageData: string;
}

export type VisionGoalCategory =
  | 'mind'
  | 'growth'
  | 'work'
  | 'money'
  | 'health'
  | 'life';

export type VisionGoalMode = 'numeric' | 'checklist' | 'streak' | 'steps';

export type VisionGoalAutoSource =
  | 'none'
  | 'meditation'
  | 'books_finished'
  | 'journal_entries'
  | 'habit_streak';

export interface VisionGoalItem {
  id: string;
  text: string;
  done: boolean;
}

export interface VisionGoal {
  id: string;
  title: string;
  quote?: string;
  category: VisionGoalCategory;
  targetDate?: string; // YYYY-MM or YYYY-MM-DD
  mode: VisionGoalMode;
  achieved?: boolean;
  // Numeric tracking
  current?: number;
  target?: number;
  unit?: string;
  step?: number;
  // Checklist & Steps tracking
  items?: VisionGoalItem[];
  // Streak tracking
  streak?: number;
  targetStreak?: number;
  lastCheckIn?: string | null;
  // Optional auto-sync from SoftHour data
  autoSource?: VisionGoalAutoSource;
  linkedHabitId?: string;
}

export interface VisionGoalCategoryDef {
  id: VisionGoalCategory;
  label: string;
  accent: string;
}

export const VISION_GOAL_CATEGORIES: VisionGoalCategoryDef[] = [
  { id: 'mind', label: 'Mind', accent: '#8b72be' },
  { id: 'growth', label: 'Growth', accent: '#3f9a8f' },
  { id: 'work', label: 'Work & Study', accent: '#5381b2' },
  { id: 'money', label: 'Money', accent: '#6f9960' },
  { id: 'health', label: 'Health', accent: '#c96f5b' },
  { id: 'life', label: 'Life', accent: '#b98a45' },
];

export interface MeditationStats {
  sessions: number;
  totalMinutes: number;
  lastSession?: string;
}

export type FinanceType =
  | 'expense'
  | 'income'
  | 'transfer'
  | 'investment'
  | 'loan_given'
  | 'loan_taken';

export interface FinanceSplit {
  person: string;
  amount: number;
}

export interface FinanceEntry {
  id: string;
  type: FinanceType;
  amount: number;
  date: string;
  narration: string;
  account: string;
  toAccount?: string;
  category?: string;
  person?: string;
  splits?: FinanceSplit[];
}

export interface FinanceAccount {
  id: string;
  name: string;
  initial: number;
}

export interface FinanceCategory {
  id: string;
  name: string;
}

export type CurrencyCode =
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'INR'
  | 'PKR'
  | 'AED'
  | 'SAR'
  | 'QAR'
  | 'CAD'
  | 'AUD'
  | 'NZD'
  | 'CHF'
  | 'JPY'
  | 'CNY'
  | 'KRW'
  | 'SGD'
  | 'MYR'
  | 'BDT'
  | 'IDR'
  | 'PHP'
  | 'TRY'
  | 'ZAR'
  | 'BRL'
  | 'MXN';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  name: string;
  locale: string;
  decimals: number;
  spaced?: boolean;
}

export const CURRENCIES: CurrencyMeta[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US', decimals: 2 },
  { code: 'EUR', symbol: '€', name: 'Euro', locale: 'en-IE', decimals: 2 },
  { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB', decimals: 2 },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', locale: 'en-IN', decimals: 2 },
  { code: 'PKR', symbol: 'Rs', name: 'Pakistani Rupee', locale: 'en-PK', decimals: 2, spaced: true },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham', locale: 'en-AE', decimals: 2, spaced: true },
  { code: 'SAR', symbol: 'SAR', name: 'Saudi Riyal', locale: 'en-SA', decimals: 2, spaced: true },
  { code: 'QAR', symbol: 'QAR', name: 'Qatari Riyal', locale: 'en-QA', decimals: 2, spaced: true },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', locale: 'en-CA', decimals: 2 },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', locale: 'en-AU', decimals: 2 },
  { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar', locale: 'en-NZ', decimals: 2 },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', locale: 'de-CH', decimals: 2, spaced: true },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', locale: 'ja-JP', decimals: 0 },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', locale: 'zh-CN', decimals: 2 },
  { code: 'KRW', symbol: '₩', name: 'South Korean Won', locale: 'ko-KR', decimals: 0 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', locale: 'en-SG', decimals: 2 },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', locale: 'en-MY', decimals: 2, spaced: true },
  { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka', locale: 'en-BD', decimals: 2 },
  { code: 'IDR', symbol: 'Rp', name: 'Indonesian Rupiah', locale: 'id-ID', decimals: 0, spaced: true },
  { code: 'PHP', symbol: '₱', name: 'Philippine Peso', locale: 'en-PH', decimals: 2 },
  { code: 'TRY', symbol: '₺', name: 'Turkish Lira', locale: 'tr-TR', decimals: 2 },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand', locale: 'en-ZA', decimals: 2, spaced: true },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', locale: 'pt-BR', decimals: 2, spaced: true },
  { code: 'MXN', symbol: 'MX$', name: 'Mexican Peso', locale: 'es-MX', decimals: 2 },
];

export interface UserProfile {
  name: string;
  avatar: string;
  bio: string;
  motto: string;
}

export interface AppLockConfig {
  enabled: boolean;
  salt: string;
  hash: string;
  iterations: number;
  hint: string;
}

export interface SoftHourState {
  xp: number;
  profile: UserProfile;
  habits: Habit[];
  tasks: Task[];
  events: CalendarEvent[];
  journal: JournalEntry[];
  journalFont: JournalFontId;
  journalSummary: string;
  journalSummaryFont?: JournalFontId;
  journalLearnings: Record<string, string>;
  journalLearningsFont?: Record<string, JournalFontId>;
  journalBlankPages: JournalBlankPage[];
  money: unknown[];
  books: Book[];
  vision: VisionItem[];
  visionGoals: VisionGoal[];
  visionCenter: VisionCenter;
  meditation: MeditationStats;
  finances: FinanceEntry[];
  budgets: Record<string, number>;
  currency: CurrencyCode;
  accounts: FinanceAccount[];
  categories: Record<'income' | 'expense', FinanceCategory[]>;
  readingLog: Record<string, number>;
  focusLog: Record<string, number>;
  water: Record<string, number>;
  mood: Record<string, number>;
  sleep: Record<string, number>;
  sleepCompanion?: SleepCompanionId;
  reminders: ReminderSettings;
  reminderRuntime: ReminderRuntime;
  theme: ThemeId;
  heroScene: HeroSceneId;
  heroSkyMode: HeroSkyMode;
  trophies: string[];
  collapsed: boolean;
  appLock: AppLockConfig;
}

export interface PositionOption {
  id: HabitPositionId;
  x: string;
  y: string;
  label: string;
}

export const POSITIONS: PositionOption[] = [
  { id: 'top-left', x: '22%', y: '28%', label: 'Top Left' },
  { id: 'top-center', x: '50%', y: '28%', label: 'Top Center' },
  { id: 'top-right', x: '78%', y: '28%', label: 'Top Right' },
  { id: 'middle-left', x: '22%', y: '50%', label: 'Middle Left' },
  { id: 'center', x: '50%', y: '50%', label: 'Center' },
  { id: 'middle-right', x: '78%', y: '50%', label: 'Middle Right' },
  { id: 'bottom-left', x: '22%', y: '72%', label: 'Bottom Left' },
  { id: 'bottom-center', x: '50%', y: '72%', label: 'Bottom Center' },
  { id: 'bottom-right', x: '78%', y: '72%', label: 'Bottom Right' },
];

export const POSITION_IDS: HabitPositionId[] = POSITIONS.map((p) => p.id);

export const OLD_POS_MAP: Record<string, HabitPositionId> = {
  top: 'top-center',
  upper: 'top-center',
  center: 'center',
  lower: 'bottom-center',
  bottom: 'bottom-center',
};

export const FIN_TYPES: FinanceType[] = [
  'expense',
  'income',
  'transfer',
  'investment',
  'loan_given',
  'loan_taken',
];

export const FINANCE_CATEGORIES: Record<'income' | 'expense', FinanceCategory[]> = {
  income: [
    { id: 'salary', name: 'Salary' },
    { id: 'freelance', name: 'Freelance' },
    { id: 'business', name: 'Business' },
    { id: 'gift_in', name: 'Gift' },
    { id: 'interest', name: 'Interest' },
    { id: 'other_in', name: 'Other' },
  ],
  expense: [
    { id: 'food', name: 'Food & Dining' },
    { id: 'groceries', name: 'Groceries' },
    { id: 'transport', name: 'Transport' },
    { id: 'bills', name: 'Bills & Utilities' },
    { id: 'rent', name: 'Rent' },
    { id: 'health', name: 'Health' },
    { id: 'entertainment', name: 'Entertainment' },
    { id: 'shopping', name: 'Shopping' },
    { id: 'education', name: 'Education' },
    { id: 'travel', name: 'Travel' },
    { id: 'other_ex', name: 'Other' },
  ],
};

export interface BreathPhase {
  label: 'Inhale' | 'Hold' | 'Exhale' | 'Rest';
  sec: number;
  scale: number;
}

export interface BreathPattern {
  id: string;
  name: string;
  desc: string;
  phases: BreathPhase[];
}

const bp = (label: BreathPhase['label'], sec: number, scale: number): BreathPhase => ({
  label,
  sec,
  scale,
});

export const BREATH_PATTERNS: BreathPattern[] = [
  {
    id: 'box',
    name: 'Box',
    desc: '4 · 4 · 4 · 4',
    phases: [bp('Inhale', 4, 1.35), bp('Hold', 4, 1.35), bp('Exhale', 4, 0.78), bp('Hold', 4, 0.78)],
  },
  {
    id: '478',
    name: '4-7-8',
    desc: '4 · 7 · 8',
    phases: [bp('Inhale', 4, 1.35), bp('Hold', 7, 1.35), bp('Exhale', 8, 0.78)],
  },
  {
    id: 'coherent',
    name: 'Coherent',
    desc: '5 · 5',
    phases: [bp('Inhale', 5, 1.35), bp('Exhale', 5, 0.78)],
  },
  {
    id: 'deep',
    name: 'Deep Calm',
    desc: '4 · 6',
    phases: [bp('Inhale', 4, 1.35), bp('Exhale', 6, 0.78)],
  },
  {
    id: 'triangle',
    name: 'Triangle',
    desc: '4 · 4 · 4',
    phases: [bp('Inhale', 4, 1.35), bp('Hold', 4, 1.35), bp('Exhale', 4, 0.78)],
  },
  {
    id: 'energize',
    name: 'Energize',
    desc: '4 · 2 · 4',
    phases: [bp('Inhale', 4, 1.35), bp('Hold', 2, 1.35), bp('Exhale', 4, 0.78)],
  },
  {
    id: 'sleep',
    name: 'Sleep',
    desc: '4 · 7 · 8 · 2',
    phases: [bp('Inhale', 4, 1.35), bp('Hold', 7, 1.35), bp('Exhale', 8, 0.78), bp('Rest', 2, 0.78)],
  },
];

function extractTagCounts(journal: JournalEntry[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const j of journal) {
    const matches = (j.text || '').match(/#[a-zA-Z0-9_]+/g) || [];
    const seenInEntry = new Set<string>();
    for (const m of matches) {
      const tag = m.slice(1).toLowerCase();
      if (!seenInEntry.has(tag)) {
        seenInEntry.add(tag);
        counts[tag] = (counts[tag] || 0) + 1;
      }
    }
  }
  return counts;
}

export interface TrophyDef {
  id: string;
  icon: string;
  name: string;
  desc: string;
  test: (s: SoftHourState) => boolean;
}

export const TROPHIES: TrophyDef[] = [
  { id: 'first', icon: '🌱', name: 'First Steps', desc: 'Complete a task', test: (s) => s.tasks.some((t) => t.done) },
  { id: 'habit7', icon: '🔥', name: 'Week Warrior', desc: '7-day habit streak', test: (s) => s.habits.some((h) => h.streak >= 7) },
  { id: 'water', icon: '💧', name: 'Hydrated', desc: '8 glasses in a day', test: (s) => Object.values(s.water).some((v) => v >= 8) },
  { id: 'reflect', icon: '📓', name: 'Reflector', desc: '3 journal entries', test: (s) => s.journal.length >= 3 },
  { id: 'reader', icon: '📚', name: 'Bookworm', desc: 'Finish a book', test: (s) => s.books.some((b) => b.pages > 0 && b.read >= b.pages) },
  { id: 'level5', icon: '⭐', name: 'Rising Star', desc: 'Reach level 5', test: (s) => s.xp >= 400 },
  { id: 'fin_first', icon: '💵', name: 'Money Minded', desc: 'Log your first finance entry', test: (s) => s.finances.length >= 1 },
  { id: 'planner', icon: '🗓️', name: 'Planner', desc: 'Schedule a task with a deadline', test: (s) => s.tasks.some((t) => Boolean(t.deadlineDate)) },
  { id: 'stargazer', icon: '✨', name: 'Stargazer', desc: 'Use 3 unique #hashtags in journal', test: (s) => Object.keys(extractTagCounts(s.journal)).length >= 3 },
  { id: 'constellation', icon: '🌌', name: 'Constellation', desc: 'Reuse a #hashtag 3 or more times', test: (s) => Object.values(extractTagCounts(s.journal)).some((c) => c >= 3) },
  { id: 'med_first', icon: '🧘', name: 'Deep Breath', desc: 'Complete a meditation session', test: (s) => (s.meditation?.sessions || 0) >= 1 },
  { id: 'still_mind', icon: '🕊️', name: 'Still Mind', desc: 'Reach 15 mindful meditation minutes', test: (s) => (s.meditation?.totalMinutes || 0) >= 15 },
  { id: 'author', icon: '✍️', name: 'Author', desc: 'Write a chapter inside your own book', test: (s) => s.books.some((b) => (b.chapters || []).some((ch) => ch.content.trim().length > 0)) },
  { id: 'time_traveler', icon: '🕰️', name: 'Time Traveler', desc: 'Write 10+ journal reflections', test: (s) => s.journal.length >= 10 },
  { id: 'visionary', icon: '🧭', name: 'Visionary', desc: 'Add 3 or more vision nodes', test: (s) => s.vision.length >= 3 },
  { id: 'level10', icon: '👑', name: 'Steady Orbit', desc: 'Reach level 10', test: (s) => s.xp >= 900 },
];

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  bg: string;
  card: string;
  accent: string;
  text: string;
  metaColor: string;
}

export const THEMES: ThemeMeta[] = [
  { id: 'light', name: 'Light', bg: '#f5f6f4', card: '#ffffff', accent: '#4f46e5', text: '#16181d', metaColor: '#f5f6f4' },
  { id: 'dark', name: 'Dark', bg: '#0e1116', card: '#161b22', accent: '#818cf8', text: '#e6edf3', metaColor: '#0e1116' },
  { id: 'sage', name: 'Sage', bg: '#eef2ec', card: '#fbfdf9', accent: '#2f6f4e', text: '#1f2a24', metaColor: '#eef2ec' },
  { id: 'peach', name: 'Peach', bg: '#fdf1ec', card: '#fffaf7', accent: '#d9572b', text: '#2b1d16', metaColor: '#fdf1ec' },
  { id: 'midnight', name: 'Midnight', bg: '#0b1020', card: '#131a2e', accent: '#7c5cff', text: '#e6e9f5', metaColor: '#0b1020' },
];

export interface NavTabDef {
  id: TabId;
  label: string;
}

export const NAV_TABS: NavTabDef[] = [
  { id: 'today', label: 'Today' },
  { id: 'habits', label: 'Habits' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'finance', label: 'Finance' },
  { id: 'journal', label: 'Journal' },
  { id: 'wellness', label: 'Wellness' },
  { id: 'books', label: 'Books' },
  { id: 'vision', label: 'Vision' },
  { id: 'settings', label: 'Settings' },
];

export const STORAGE_KEY = 'softhour.v3';

export type DesktopUpdaterStatus =
  | 'idle'
  | 'checking'
  | 'downloading'
  | 'downloaded'
  | 'up-to-date'
  | 'skipped'
  | 'error'
  | 'dev';

export interface DesktopUpdaterState {
  currentVersion: string;
  status: DesktopUpdaterStatus;
  progress: number;
  availableVersion: string | null;
  skippedVersion: string | null;
  message: string;
}

export interface DesktopUpdaterApi {
  getState: () => Promise<DesktopUpdaterState>;
  checkForUpdates: () => Promise<DesktopUpdaterState>;
  restartAndUpdate: () => Promise<void>;
  clearSkippedVersion: () => Promise<DesktopUpdaterState>;
  onStatus: (callback: (state: DesktopUpdaterState) => void) => () => void;
}

export interface DesktopWindowApi {
  isDesktop: boolean;
  setTitleBarTheme: (opts: { color: string; symbolColor: string }) => Promise<void>;
}

declare global {
  interface Window {
    quietdayDesktop?: DesktopWindowApi;
    quietdayUpdater?: DesktopUpdaterApi;
  }
}
