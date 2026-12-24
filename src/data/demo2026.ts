import type {
  Book,
  CalendarEvent,
  FinanceEntry,
  Habit,
  JournalEntry,
  SoftHourState,
  Task,
  ThemeId,
  VisionGoal,
  VisionItem,
} from '../types/softhour';
import { FINANCE_CATEGORIES, TROPHIES } from '../types/softhour';
import {
  createDefaultReminderRuntime,
  createDefaultReminderSettings,
  dateKey,
  pad,
  todayKey,
} from '../utils/helpers';

/** Deterministic PRNG so the 2026 demo dataset stays reproducible. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildDemo2026State(currentTheme: ThemeId): SoftHourState {
  const rand = mulberry32(20261221);
  const today = todayKey();
  const baseDate = new Date(2026, 11, 21); // Dec 21, 2026 reference anchor
  const anchorToday = today.startsWith('2026-') ? today : '2026-12-21';

  // Generate dates across Jan 1 -> Dec 21, 2026 for habits & wellness
  const allDays2026: string[] = [];
  const cursor = new Date(2026, 0, 1);
  const endCursor = new Date(2026, 11, 21);
  while (cursor <= endCursor) {
    allDays2026.push(dateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  if (!allDays2026.includes(anchorToday) && anchorToday.startsWith('2026-')) {
    allDays2026.push(anchorToday);
  }

  const buildHistory = (rate: number, streakDays: number, doneToday: boolean): { history: string[]; streak: number; lastDone: string | null } => {
    const history: string[] = [];
    allDays2026.forEach((d, idx) => {
      const fromEnd = allDays2026.length - 1 - idx;
      if (fromEnd < streakDays) {
        if (fromEnd === 0 && !doneToday) return;
        history.push(d);
      } else if (rand() < rate) {
        history.push(d);
      }
    });
    const lastDone = history.length ? history[history.length - 1] : null;
    return { history, streak: doneToday ? streakDays : Math.max(0, streakDays - 1), lastDone };
  };

  const hWater = buildHistory(0.84, 18, true);
  const hRead = buildHistory(0.76, 12, true);
  const hWalk = buildHistory(0.72, 9, false);
  const hStretch = buildHistory(0.68, 7, true);
  const hJournal = buildHistory(0.64, 5, false);
  const hScreen = buildHistory(0.58, 4, true);

  const habits: Habit[] = [
    {
      id: 'demo-h-water',
      name: 'Drink 8 glasses',
      iconType: 'icon',
      icon: 'droplet',
      iconPos: 'center',
      streak: hWater.streak,
      banked: 2,
      lastDone: hWater.lastDone,
      history: hWater.history,
      svg: 'ocean',
    },
    {
      id: 'demo-h-read',
      name: 'Read 20 pages',
      iconType: 'icon',
      icon: 'book',
      iconPos: 'center',
      streak: hRead.streak,
      banked: 1,
      lastDone: hRead.lastDone,
      history: hRead.history,
      svg: 'sunrise',
    },
    {
      id: 'demo-h-move',
      name: 'Morning walk',
      iconType: 'icon',
      icon: 'run',
      iconPos: 'center',
      streak: hWalk.streak,
      banked: 1,
      lastDone: hWalk.lastDone,
      history: hWalk.history,
      svg: 'forest',
    },
    {
      id: 'demo-h-stretch',
      name: 'Evening stretch',
      iconType: 'emoji',
      emoji: '🧘',
      iconPos: 'center',
      streak: hStretch.streak,
      banked: 1,
      lastDone: hStretch.lastDone,
      history: hStretch.history,
      svg: 'lavender',
    },
    {
      id: 'demo-h-journal',
      name: 'Night reflection',
      iconType: 'emoji',
      emoji: '📓',
      iconPos: 'center',
      streak: hJournal.streak,
      banked: 0,
      lastDone: hJournal.lastDone,
      history: hJournal.history,
      svg: 'night',
    },
    {
      id: 'demo-h-unplug',
      name: 'No screens after 10pm',
      iconType: 'emoji',
      emoji: '🌙',
      iconPos: 'center',
      streak: hScreen.streak,
      banked: 0,
      lastDone: hScreen.lastDone,
      history: hScreen.history,
      svg: 'aurora',
    },
  ];

  // Tasks spanning 2026 (including today & late December deadlines)
  const tasks: Task[] = [
    { id: 'demo-t1', text: 'Finalize Q4 personal budget review', done: false, createdAt: Date.UTC(2026, 11, 14), status: 'ongoing', quadrant: 'do_first', deadlineDate: anchorToday, deadlineTime: '17:00' },
    { id: 'demo-t2', text: 'Wrap holiday gifts for family', done: false, createdAt: Date.UTC(2026, 11, 16), status: 'ongoing', quadrant: 'do_first', deadlineDate: anchorToday, deadlineTime: '19:30' },
    { id: 'demo-t3', text: 'Book January dental checkup', done: false, createdAt: Date.UTC(2026, 11, 12), status: 'ongoing', quadrant: 'schedule', deadlineDate: '2026-12-23', deadlineTime: '10:00' },
    { id: 'demo-t4', text: 'Draft 2027 top 3 priorities letter', done: false, createdAt: Date.UTC(2026, 11, 18), status: 'ongoing', quadrant: 'schedule', deadlineDate: '2026-12-28', deadlineTime: '15:00' },
    { id: 'demo-t5', text: 'Sort and back up 2026 travel photos', done: false, createdAt: Date.UTC(2026, 11, 10), status: 'pending', quadrant: 'delegate', deadlineDate: '2026-12-30' },
    { id: 'demo-t6', text: 'Renew home library card', done: false, createdAt: Date.UTC(2026, 11, 15), status: 'pending', quadrant: 'later' },
    { id: 'demo-t7', text: 'Organize desk cables and bookshelf lighting', done: true, createdAt: Date.UTC(2026, 0, 12), status: 'ongoing', quadrant: 'later', deadlineDate: '2026-01-18' },
    { id: 'demo-t8', text: 'File 2025 tax return paperwork', done: true, createdAt: Date.UTC(2026, 2, 10), status: 'ongoing', quadrant: 'do_first', deadlineDate: '2026-04-02' },
    { id: 'demo-t9', text: 'Book Kyoto autumn train passes', done: true, createdAt: Date.UTC(2026, 7, 4), status: 'ongoing', quadrant: 'schedule', deadlineDate: '2026-08-19' },
    { id: 'demo-t10', text: 'Complete 5K charity morning run', done: true, createdAt: Date.UTC(2026, 4, 2), status: 'ongoing', quadrant: 'schedule', deadlineDate: '2026-05-16' },
    { id: 'demo-t11', text: 'Deep clean kitchen pantry', done: true, createdAt: Date.UTC(2026, 8, 9), status: 'ongoing', quadrant: 'delegate', deadlineDate: '2026-09-12' },
    { id: 'demo-t12', text: 'Export 2026 backup archive', done: true, createdAt: Date.UTC(2026, 11, 5), status: 'ongoing', quadrant: 'later', deadlineDate: '2026-12-10' },
  ];

  // Calendar events across every month of 2026 (labels, durations, locations, notes & repeats)
  const events: CalendarEvent[] = [
    { id: 'demo-e01', text: 'New Year intention walk', date: '2026-01-01', time: '09:30', label: 'personal', durationMinutes: 90, location: 'Riverfront Trail', notes: 'Set three gentle intentions for 2026.' },
    { id: 'demo-e02', text: 'Book club kickoff', date: '2026-01-19', time: '18:30', label: 'social', durationMinutes: 90, location: 'Linden Café', repeat: 'monthly', repeatUntil: '2026-12-31', notes: 'Monthly discussion & next book vote.' },
    { id: 'demo-e03', text: 'Winter coffee catch-up with Sam', date: '2026-02-08', time: '11:00', label: 'social', durationMinutes: 60, location: 'Roastery on 4th' },
    { id: 'demo-e04', text: 'Dentist cleaning', date: '2026-02-24', time: '14:00', label: 'health', durationMinutes: 60, location: 'Oak Street Dental' },
    { id: 'demo-e05', text: 'Spring garden prep', date: '2026-03-14', time: '10:00', label: 'errands', durationMinutes: 120, location: 'Home patio' },
    { id: 'demo-e06', text: 'Mom birthday dinner', date: '2026-03-27', time: '19:00', label: 'social', durationMinutes: 120, location: 'Trattoria Verde' },
    { id: 'demo-e07', text: 'Quarter 1 reflection afternoon', date: '2026-04-05', time: '15:00', label: 'focus', durationMinutes: 90, notes: 'Review Q1 habits, spending, and reading log.' },
    { id: 'demo-e08', text: 'Botanical conservatory visit', date: '2026-04-18', time: '13:00', label: 'personal', durationMinutes: 120, location: 'City Conservatory' },
    { id: 'demo-e09', text: 'Spring 5K morning run', date: '2026-05-16', time: '08:00', label: 'health', durationMinutes: 60, location: 'Lakeside Park' },
    { id: 'demo-e10', text: 'Potluck picnic at the park', date: '2026-05-25', time: '12:30', label: 'social', durationMinutes: 150, location: 'Meadow Lawn' },
    { id: 'demo-e11', text: 'Coastal weekend trip', date: '2026-06-12', time: null, label: 'personal', durationMinutes: 60, location: 'Half Moon Coast' },
    { id: 'demo-e12', text: 'Mid-year goal check-in', date: '2026-06-28', time: '16:00', label: 'focus', durationMinutes: 90 },
    { id: 'demo-e13', text: 'Summer farmers market', date: '2026-07-11', time: '08:30', label: 'errands', durationMinutes: 90, location: 'Town Square' },
    { id: 'demo-e14', text: 'Photography workshop', date: '2026-07-26', time: '14:00', label: 'personal', durationMinutes: 120, location: 'Studio West' },
    { id: 'demo-e15', text: 'Lake cabin getaway', date: '2026-08-14', time: null, label: 'personal', durationMinutes: 60, location: 'Cedar Lake' },
    { id: 'demo-e16', text: 'Annual physical checkup', date: '2026-08-29', time: '09:15', label: 'health', durationMinutes: 60, location: 'Harbor Clinic' },
    { id: 'demo-e17', text: 'Autumn reading challenge start', date: '2026-09-07', time: '19:00', label: 'personal', durationMinutes: 45 },
    { id: 'demo-e18', text: 'Jazz evening downtown', date: '2026-09-22', time: '20:00', label: 'social', durationMinutes: 120, location: 'Blue Note Lounge' },
    { id: 'demo-e19', text: 'Kyoto trip departure', date: '2026-10-10', time: '07:45', label: 'personal', durationMinutes: 120, location: 'International Terminal' },
    { id: 'demo-e20', text: 'Return & jet-lag rest day', date: '2026-10-19', time: null, label: 'health', durationMinutes: 60 },
    { id: 'demo-e21', text: 'Friend brunch with Priya', date: '2026-11-08', time: '11:00', label: 'social', durationMinutes: 90, location: 'Sunday Bakery' },
    { id: 'demo-e22', text: 'Thanksgiving family dinner', date: '2026-11-26', time: '17:30', label: 'social', durationMinutes: 180, location: 'Family home' },
    { id: 'demo-e23', text: 'December book swap night', date: '2026-12-12', time: '18:00', label: 'social', durationMinutes: 120, location: 'Maya’s apartment' },
    { id: 'demo-e24', text: 'Coffee & year review with Jordan', date: anchorToday, time: '11:00', label: 'social', durationMinutes: 75, location: 'Corner Roasters', notes: 'Bring printed 2026 highlights.' },
    { id: 'demo-e25', text: 'Winter solstice evening walk', date: anchorToday, time: '18:15', label: 'health', durationMinutes: 45, location: 'Park loop' },
    { id: 'demo-e26', text: 'Family holiday dinner', date: '2026-12-25', time: '18:00', label: 'social', durationMinutes: 180, location: 'Family home' },
    { id: 'demo-e27', text: 'New Year Eve quiet countdown', date: '2026-12-31', time: '21:00', label: 'personal', durationMinutes: 180 },
    // Recurring series showcasing Google Calendar-style scheduling
    { id: 'demo-e28', text: 'Deep focus block', date: '2026-12-01', time: '09:00', label: 'focus', durationMinutes: 90, repeat: 'daily', repeatUntil: '2026-12-31', notes: 'Phone in another room — one priority only.' },
    { id: 'demo-e29', text: 'Weekly design sync', date: '2026-12-02', time: '14:00', label: 'work', durationMinutes: 60, location: 'Studio call', repeat: 'weekly', repeatUntil: '2026-12-31' },
    { id: 'demo-e30', text: 'Sunday reset & planning', date: '2026-12-06', time: '16:30', label: 'personal', durationMinutes: 60, repeat: 'weekly', repeatUntil: '2026-12-31', notes: 'Clear tasks, review spending, write Sunday reflection.' },
  ];

  // Accounts & categories
  const accounts = [
    { id: 'cash', name: 'Cash', initial: 240 },
    { id: 'checking', name: 'Checking', initial: 3850 },
    { id: 'savings', name: 'Savings', initial: 12400 },
    { id: 'card', name: 'Credit Card', initial: -420 },
  ];

  const categories = {
    income: FINANCE_CATEGORIES.income.map((c) => ({ ...c })),
    expense: FINANCE_CATEGORIES.expense.map((c) => ({ ...c })),
  };

  // Full 12 months of Finance entries (Jan–Dec 2026)
  const finances: FinanceEntry[] = [];
  let finSeq = 1;
  const pushFin = (entry: Omit<FinanceEntry, 'id'>) => {
    finances.push({ id: `demo-f-${finSeq++}`, ...entry });
  };

  for (let m = 0; m < 12; m++) {
    const ym = `2026-${pad(m + 1)}`;
    const maxDay = m === 11 ? 20 : 28;
    const d = (day: number) => `${ym}-${pad(Math.min(day, maxDay))}`;

    // Income
    pushFin({ type: 'income', amount: 4850, date: d(1), narration: 'Monthly salary', account: 'checking', category: 'salary' });
    if (m % 2 === 1) {
      pushFin({ type: 'income', amount: 620 + (m * 35), date: d(14), narration: 'Freelance design retainer', account: 'checking', category: 'freelance' });
    }
    pushFin({ type: 'income', amount: 42 + (m % 3) * 8, date: d(18), narration: 'Savings interest', account: 'savings', category: 'interest' });

    // Recurring housing, utilities, groceries, transit, subscriptions
    pushFin({ type: 'expense', amount: 1550, date: d(2), narration: 'Apartment rent', account: 'checking', category: 'housing' });
    pushFin({ type: 'expense', amount: Math.round(115 + (m < 2 || m > 9 ? 42 : 12)), date: d(6), narration: 'Electric & fiber internet', account: 'checking', category: 'utilities' });
    pushFin({ type: 'expense', amount: Math.round(188 + (m % 4) * 18), date: d(5), narration: 'Fresh market groceries', account: 'card', category: 'groceries' });
    pushFin({ type: 'expense', amount: Math.round(162 + (m % 3) * 22), date: d(15), narration: 'Weekly groceries restock', account: 'card', category: 'groceries' });
    pushFin({ type: 'expense', amount: Math.round(58 + (m % 5) * 14), date: d(9), narration: 'Transit pass & rides', account: 'card', category: 'transport' });
    pushFin({ type: 'expense', amount: 46, date: d(11), narration: 'Streaming & cloud tools', account: 'card', category: 'subscriptions' });

    // Dining & lifestyle variation
    pushFin({
      type: 'expense',
      amount: Math.round(74 + (m === 11 ? 140 : (m % 3) * 28)),
      date: d(12),
      narration: m === 11 ? 'Holiday dinner & treats' : 'Neighborhood bistro dinner',
      account: 'card',
      category: 'food',
    });
    pushFin({
      type: 'expense',
      amount: Math.round(28 + (m % 4) * 11),
      date: d(17),
      narration: 'Coffee & bakery stop',
      account: 'cash',
      category: 'food',
    });
    pushFin({
      type: 'expense',
      amount: Math.round(32 + (m % 3) * 16),
      date: d(19),
      narration: m === 11 ? 'Hardcover books & gifts' : 'Paperbacks & reading supplies',
      account: 'card',
      category: 'shopping',
    });

    if (m === 5 || m === 9) {
      pushFin({
        type: 'expense',
        amount: m === 9 ? 920 : 340,
        date: d(10),
        narration: m === 9 ? 'Kyoto flights & rail' : 'Coastal weekend stay',
        account: 'card',
        category: 'travel',
      });
    }

    if (m === 11) {
      // Extra December spending to showcase budget states (green / warn / over)
      pushFin({ type: 'expense', amount: 118, date: d(19), narration: 'Winter brunch with friends', account: 'card', category: 'food' });
      pushFin({ type: 'expense', amount: 215, date: d(14), narration: 'Family holiday gifts', account: 'card', category: 'shopping' });
    }

    // Monthly investment & transfer
    pushFin({ type: 'investment', amount: 650, date: d(4), narration: 'Index fund contribution', account: 'checking' });
    pushFin({ type: 'transfer', amount: 400, date: d(7), narration: 'Emergency fund top-up', account: 'checking', toAccount: 'savings' });
  }

  // Split bill + receivable + payable
  pushFin({
    type: 'expense',
    amount: 164,
    date: '2026-12-16',
    narration: 'Book swap dinner (split)',
    account: 'card',
    category: 'food',
    splits: [
      { person: 'Sam', amount: 54 },
      { person: 'Priya', amount: 54 },
    ],
  });
  pushFin({ type: 'loan_given', amount: 180, date: '2026-11-18', narration: 'Shared concert tickets', account: 'checking', person: 'Jordan' });
  pushFin({ type: 'loan_given', amount: 95, date: '2026-12-08', narration: 'Potluck groceries split', account: 'cash', person: 'Sam' });
  pushFin({ type: 'loan_taken', amount: 120, date: '2026-12-03', narration: 'Shared gift contribution', account: 'checking', person: 'Elena' });

  // Monthly budget caps (gives mix of green, amber, and over-budget in Dec 2026!)
  const budgets: Record<string, number> = {
    housing: 1600,
    groceries: 420,
    food: 280,       // Over in Dec to demonstrate over-budget warning
    shopping: 260,   // Close to cap / amber in Dec
    transport: 120,
    utilities: 200,
    subscriptions: 60,
  };

  // Journal entries across Jan–Dec 2026 with rich connected #hashtags
  const journal: JournalEntry[] = [
    { id: 'demo-j01', date: '2026-01-05', text: 'Started the year with quiet morning tea and a fresh notebook. Setting small steady anchors feels lighter than huge resolutions. #mindfulness #focus #gratitude' },
    { id: 'demo-j02', date: '2026-02-14', text: 'Two months into reading every morning. Noticeably calmer commutes and better #focus during deep work blocks. #reading #mindfulness' },
    { id: 'demo-j03', date: '2026-03-22', text: 'First sunny weekend walk through the park in weeks. Grateful for long talks with #family and simple homemade soup. #gratitude #fitness' },
    { id: 'demo-j04', date: '2026-04-19', text: 'Spent an entire afternoon sketching at the conservatory. Making room for #creativity resets my energy completely. #mindfulness #creativity' },
    { id: 'demo-j05', date: '2026-05-16', text: 'Finished the spring 5K with my fastest pace yet! Showing up for those morning walks paid off. #fitness #gratitude' },
    { id: 'demo-j06', date: '2026-06-14', text: 'Coastal trip reminded me how restorative ocean air and offline afternoons are. Zero urgent emails checked. #travel #mindfulness #gratitude' },
    { id: 'demo-j07', date: '2026-07-28', text: 'Halfway through the year and my money habits finally feel calm instead of stressful. Tracking quietly removes guesswork. #focus #gratitude' },
    { id: 'demo-j08', date: '2026-08-18', text: 'Slow evenings by the lake reading three chapters in a row while rain tapped the roof. Pure peace. #travel #reading #mindfulness' },
    { id: 'demo-j09', date: '2026-09-25', text: 'Started sketching notes inside my personal books instead of hoarding highlights I never revisit. #reading #creativity #focus' },
    { id: 'demo-j10', date: '2026-10-15', text: 'Golden maple leaves along Philosopher’s Path in Kyoto. Quiet temples early in the morning felt unforgettable. #travel #gratitude #creativity' },
    { id: 'demo-j11', date: '2026-11-26', text: 'Cooked dinner together and shared stories around the table for hours. So lucky for this circle. #family #gratitude' },
    { id: 'demo-j12', date: '2026-12-10', text: 'Re-read January entries today. Consistency beat intensity every single month this year. #focus #mindfulness #reading' },
    { id: 'demo-j13', date: anchorToday, text: 'Winter solstice morning. Wrapping up Q4 reviews gently, looking forward to slow dinners and a fresh blank calendar for 2027. #gratitude #family #mindfulness' },
  ];

  // Wellness logs across 2026 (sampled earlier + full dense last 30 days)
  const water: Record<string, number> = {};
  const mood: Record<string, number> = {};
  const sleep: Record<string, number> = {};

  allDays2026.forEach((d, idx) => {
    const fromEnd = allDays2026.length - 1 - idx;
    if (fromEnd < 30 || idx % 4 === 0) {
      water[d] = Math.min(10, Math.max(4, Math.round(5.5 + rand() * 4)));
      sleep[d] = Math.round((6 + rand() * 2.5) * 2) / 2;
      mood[d] = Math.min(5, Math.max(2, Math.round(3.1 + rand() * 1.9)));
    }
  });
  // Make the last 7 days look especially crisp & varied
  const last7Water = [6, 8, 7, 9, 8, 6, 7];
  const last7Sleep = [7.0, 8.0, 6.5, 7.5, 8.5, 7.5, 7.5];
  const last7Mood = [4, 5, 3, 4, 5, 4, 4];
  for (let i = 0; i < 7; i++) {
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() - (6 - i));
    const k = dateKey(d);
    water[k] = last7Water[i];
    sleep[k] = last7Sleep[i];
    mood[k] = last7Mood[i];
  }

  // Books with summaries & rich written chapters (for 3D page-turning reader!)
  const books: Book[] = [
    {
      id: 'demo-b1',
      title: 'Slow Mornings',
      author: 'Hana Takahashi',
      pages: 210,
      read: 210,
      summary: 'A gentle field guide to reclaiming the first hour of the day before checking notifications. Key takeaway: small repeatable rituals anchor emotional steadiness far better than rigid 5am schedules.',
      chapters: [
        {
          id: 'demo-b1-c1',
          title: 'The First Quiet Hour',
          content: 'Leaving the phone charging outside the bedroom shifted the entire tone of January. Instead of reacting to headlines within ten seconds of waking, mornings opened with water, daylight, and ten unhurried minutes of reading.\n\nNotice how little time it actually takes for a morning to feel spacious. Fifteen quiet minutes before work often lowers stress for the entire afternoon.',
        },
        {
          id: 'demo-b1-c2',
          title: 'Rituals Over Rules',
          content: 'Rigid schedules snap the first time life gets unpredictable. Rituals bend. On travel days or busy mornings, keeping a miniature version—three slow breaths and a glass of water—preserves momentum without guilt.',
        },
      ],
      lastChapterId: 'demo-b1-c2',
      lastSpread: 0,
    },
    {
      id: 'demo-b2',
      title: 'Calm Finances',
      author: 'David Okafor',
      pages: 280,
      read: 280,
      summary: 'A practical framework for replacing money anxiety with simple visibility. Automate savings on payday, cap only the handful of flexible categories that actually drift, and review once a month over coffee.',
      chapters: [
        {
          id: 'demo-b2-c1',
          title: 'Automation Without Obsession',
          content: 'When savings and investments transfer automatically on the 4th and 7th of each month, daily spending choices become dramatically calmer. You only need to watch the handful of categories where impulse sneaks in—dining out and small shopping runs.',
        },
        {
          id: 'demo-b2-c2',
          title: 'The Monthly Coffee Audit',
          content: 'Checking numbers once a month instead of twice a day keeps perspective intact. Look at the radial breakdown, note one gentle adjustment, and close the laptop.',
        },
      ],
      lastChapterId: 'demo-b2-c1',
      lastSpread: 0,
    },
    {
      id: 'demo-b3',
      title: 'Notes from Kyoto',
      author: 'Maya Lin',
      pages: 160,
      read: 112,
      summary: 'Personal travel sketchbook and reflections gathered across nine crisp autumn days walking side streets, tiny coffee counters, and mossy temple gardens.',
      chapters: [
        {
          id: 'demo-b3-c1',
          title: 'Early Light at Kiyomizu',
          content: 'Arriving before seven meant hearing gravel crunch underfoot instead of crowds. Steam curled above wooden rooftops while vendors rolled up linen curtains along the lane.\n\nSketching for twenty minutes forced my eyes to slow down and notice cedar joinery, moss gradients, and morning shadows.',
        },
        {
          id: 'demo-b3-c2',
          title: 'Afternoon Tea Counters',
          content: 'Every neighborhood hid a six-seat café playing quiet jazz on vinyl. A warm cup of hojicha and a blank journal page turned rainy afternoons into my favorite hours of the trip.',
        },
      ],
      lastChapterId: 'demo-b3-c2',
      lastSpread: 0,
    },
    {
      id: 'demo-b4',
      title: 'Deep Focus Craft',
      author: 'Soren Lindqvist',
      pages: 240,
      read: 145,
      summary: 'Thoughts on building sustained creative attention in a noisy year—protecting two morning blocks, batching small admin errands, and closing open loops on paper.',
      chapters: [
        {
          id: 'demo-b4-c1',
          title: 'Two Protected Blocks',
          content: 'Trying to focus deeply for eight straight hours backfires. Two calm ninety-minute mornings produce better work than an entire week of fragmented multitasking.',
        },
      ],
      lastChapterId: 'demo-b4-c1',
      lastSpread: 0,
    },
    {
      id: 'demo-b5',
      title: 'The Quiet Garden',
      author: 'Claire Dubois',
      pages: 192,
      read: 38,
      summary: 'Essays on patience, seasonal rhythms, and tending things slowly—started for winter evenings.',
      chapters: [
        {
          id: 'demo-b5-c1',
          title: 'Winter Rest',
          content: 'Nothing blooms year-round, yet we expect ourselves to run at full summer speed in December. Rest is part of the growth cycle, not a pause from it.',
        },
      ],
      lastChapterId: 'demo-b5-c1',
      lastSpread: 0,
    },
  ];

  // Reading log & focus log across last 14 days
  const readingLog: Record<string, number> = {};
  const focusLog: Record<string, number> = {};
  const last14Pages = [18, 24, 0, 32, 16, 28, 22, 12, 35, 20, 0, 26, 30, 18];
  const last14Focus = [25, 50, 0, 75, 25, 50, 25, 45, 50, 25, 0, 50, 75, 25];
  for (let i = 0; i < 14; i++) {
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() - (13 - i));
    const dk = dateKey(d);
    const p = last14Pages[i];
    if (p > 0) readingLog[dk] = p;
    const f = last14Focus[i];
    if (f > 0) focusLog[dk] = f;
  }

  // Vision Map (6 primary nodes + 3 linked sub-visions)
  const vision: VisionItem[] = [
    { id: 'demo-v1', url: '', caption: 'Health & Energy', parentId: null },
    { id: 'demo-v1a', url: '', caption: 'Consistent 7.5h sleep', parentId: 'demo-v1' },
    { id: 'demo-v2', url: '', caption: 'Deep Reading', parentId: null },
    { id: 'demo-v2a', url: '', caption: '12 thoughtful books', parentId: 'demo-v2' },
    { id: 'demo-v3', url: '', caption: 'Financial Calm', parentId: null },
    { id: 'demo-v4', url: '', caption: 'Creative Craft', parentId: null },
    { id: 'demo-v4a', url: '', caption: 'Personal sketchbook', parentId: 'demo-v4' },
    { id: 'demo-v5', url: '', caption: 'Travel & Wonder', parentId: null },
    { id: 'demo-v6', url: '', caption: 'Close Relationships', parentId: null },
  ];

  const visionGoals: VisionGoal[] = [
    {
      id: 'demo-vg-1',
      title: 'Meditate 100 times',
      quote: 'A quieter head, one breath at a time.',
      category: 'mind',
      targetDate: '2027-03',
      mode: 'numeric',
      current: 42,
      target: 100,
      unit: 'sessions',
      step: 1,
      autoSource: 'meditation',
    },
    {
      id: 'demo-vg-2',
      title: 'Read 12 books',
      quote: 'Less scrolling, more stories.',
      category: 'growth',
      targetDate: '2026-12',
      mode: 'numeric',
      current: 2,
      target: 12,
      unit: 'books',
      step: 1,
      autoSource: 'books_finished',
    },
    {
      id: 'demo-vg-3',
      title: 'Launch my design newsletter',
      quote: 'Share what I learn, build in public.',
      category: 'work',
      targetDate: '2027-04',
      mode: 'checklist',
      items: [
        { id: 'demo-vg3-1', text: 'Pick a name', done: true },
        { id: 'demo-vg3-2', text: 'Write 3 issues ahead', done: true },
        { id: 'demo-vg3-3', text: 'Design the template', done: false },
        { id: 'demo-vg3-4', text: 'Tell 20 friends', done: false },
        { id: 'demo-vg3-5', text: 'Hit send', done: false },
      ],
    },
    {
      id: 'demo-vg-4',
      title: 'Save a $6,000 safety net',
      quote: 'Steady calm for unexpected weeks.',
      category: 'money',
      targetDate: '2027-10',
      mode: 'numeric',
      current: 3900,
      target: 6000,
      unit: 'dollars',
      step: 100,
      autoSource: 'none',
    },
    {
      id: 'demo-vg-5',
      title: 'Morning walk streak',
      quote: 'Daylight before screens every morning.',
      category: 'health',
      targetDate: '2027-01',
      mode: 'streak',
      streak: 14,
      targetStreak: 30,
      lastCheckIn: anchorToday,
      autoSource: 'habit_streak',
      linkedHabitId: 'demo-h-move',
    },
    {
      id: 'demo-vg-6',
      title: 'Craft a calm home studio',
      quote: 'A tidy corner that invites deep work.',
      category: 'life',
      targetDate: '2027-02',
      mode: 'steps',
      items: [
        { id: 'demo-vg6-1', text: 'Clear and sort desk drawers', done: true },
        { id: 'demo-vg6-2', text: 'Mount warm shelf lighting', done: true },
        { id: 'demo-vg6-3', text: 'Organize analog notebooks', done: false },
        { id: 'demo-vg6-4', text: 'Add one trailing plant', done: false },
      ],
    },
  ];

  const draftState: SoftHourState = {
    xp: 940,
    profile: {
      name: 'Maya Lin',
      avatar: '',
      motto: 'Slow mornings, steady habits, quiet evenings.',
      bio: 'Product designer exploring gentle productivity, analog notebooks, autumn travel, and calm daily rhythms.',
    },
    habits,
    tasks,
    events,
    journal,
    journalFont: 'dm',
    journalSummary:
      '2026 was a year of steady rhythm over intensity. Protected morning walks, reading 20 pages a day, simple monthly finance check-ins, and an unforgettable autumn trip to Kyoto defined the year.',
    journalLearnings: {
      '2025': 'Trying to overhaul ten habits at once burns out by February. Automating savings early freed up surprising mental energy. Protecting sleep fixes half of everything else.',
      '2026': 'Writing short notes inside books beats highlighting. Keeping one calm calendar with both events and task deadlines stops last-minute stress.',
    },
    journalBlankPages: [
      {
        id: 'demo-bp-1',
        title: 'Winter Bucket List',
        content: 'Make cardamom cinnamon rolls\nRe-read favorite essay from Kyoto\nHost cozy soup night with Sam & Priya\nClear desk drawers before January 1',
        createdAt: Date.UTC(2026, 11, 2),
      },
      {
        id: 'demo-bp-2',
        title: 'Favorite Quotes 2026',
        content: '“How we spend our days is, of course, how we spend our lives.”\n\n“Consistency beats intensity.”',
        createdAt: Date.UTC(2026, 8, 19),
      },
      {
        id: 'demo-bp-3',
        title: 'Blank Sketch & Notes',
        content: '',
        createdAt: Date.UTC(2026, 11, 18),
      },
    ],
    money: [],
    books,
    vision,
    visionGoals,
    visionCenter: { name: 'My 2026', imageData: '' },
    meditation: { sessions: 42, totalMinutes: 465, lastSession: anchorToday },
    finances,
    budgets,
    accounts,
    categories,
    readingLog,
    focusLog,
    water,
    mood,
    sleep,
    reminders: createDefaultReminderSettings(),
    reminderRuntime: createDefaultReminderRuntime(),
    theme: currentTheme,
    heroScene: 'mountains',
    heroSkyMode: 'auto',
    currency: 'USD',
    trophies: [],
    collapsed: false,
    appLock: { enabled: false, salt: '', hash: '', iterations: 120000, hint: '' },
  };

  // Compute real earned trophies matching this demo state
  draftState.trophies = TROPHIES.filter((t) => t.test(draftState)).map((t) => t.id);

  return draftState;
}
