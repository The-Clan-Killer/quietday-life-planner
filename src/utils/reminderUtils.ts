import type { ActiveReminder, SoftHourState } from '../types/softhour';
import { dateKey, hhmmToMinutes, todayKey, uid } from './helpers';

export type BrowserNotificationState =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported';

export function getBrowserNotificationState(): BrowserNotificationState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission || 'denied';
  }
}

export function sendBrowserNotification(
  title: string,
  body: string,
  tag: string,
  onClick?: () => void
): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    const n = new Notification(title, {
      body,
      tag,
      renotify: false,
      icon: './pwa-192x192.png',
    } as NotificationOptions);
    n.onclick = () => {
      try {
        window.focus();
      } catch {
        // ignore focus restriction in sandboxed frames
      }
      onClick?.();
      n.close();
    };
  } catch {
    // Ignore errors inside restricted sandboxed/mobile contexts
  }
}

function isMinutesInWindow(nowMin: number, startMin: number, endMin: number): boolean {
  if (startMin <= endMin) {
    return nowMin >= startMin && nowMin <= endMin;
  }
  // Wraps past midnight
  return nowMin >= startMin || nowMin <= endMin;
}

export function isEventOccurringOnDate(
  ev: SoftHourState['events'][number],
  targetDate: string
): boolean {
  if (ev.excludedDates?.includes(targetDate)) return false;
  if (ev.completedDates?.includes(targetDate)) return false;
  if (ev.date === targetDate) return true;
  if (!ev.repeat || ev.repeat === 'none') return false;
  if (ev.date > targetDate) return false;
  if (ev.repeatUntil && ev.repeatUntil < targetDate) return false;

  const start = new Date(`${ev.date}T00:00:00`);
  const target = new Date(`${targetDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(target.getTime())) return false;

  if (ev.repeat === 'daily') return true;
  if (ev.repeat === 'weekly') return start.getDay() === target.getDay();
  if (ev.repeat === 'monthly') return start.getDate() === target.getDate();
  return false;
}

export function evaluateDueReminders(
  state: SoftHourState,
  nowMs = Date.now(),
  existingKeys: Set<string> = new Set()
): { reminders: ActiveReminder[]; waterPrompted: boolean } {
  const cfg = state.reminders;
  if (!cfg?.enabled) return { reminders: [], waterPrompted: false };

  const runtime = state.reminderRuntime || {
    firedKeys: {},
    snoozedUntil: {},
    lastWaterPromptAt: 0,
    lastWaterDrinkAt: 0,
  };

  const now = new Date(nowMs);
  const today = dateKey(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const out: ActiveReminder[] = [];
  let waterPrompted = false;

  const isSnoozed = (key: string) => (runtime.snoozedUntil?.[key] || 0) > nowMs;
  const alreadyFiredToday = (key: string) => runtime.firedKeys?.[key] === today;

  // 1. Drink water reminder
  if (cfg.waterEnabled) {
    const startMin = hhmmToMinutes(cfg.waterStartTime);
    const endMin = hhmmToMinutes(cfg.waterEndTime);
    const waterCount = state.water?.[today] || 0;
    const waterKey = 'water';
    const intervalMs = Math.max(15, cfg.waterIntervalMin) * 60 * 1000;
    const lastRef = Math.max(runtime.lastWaterPromptAt || 0, runtime.lastWaterDrinkAt || 0);

    if (
      waterCount < cfg.waterDailyGoal &&
      isMinutesInWindow(nowMin, startMin, endMin) &&
      !isSnoozed(waterKey) &&
      !existingKeys.has(waterKey) &&
      nowMs - lastRef >= intervalMs
    ) {
      out.push({
        id: uid(),
        key: waterKey,
        kind: 'water',
        title: 'Time for a glass of water',
        subtitle: `${waterCount} / ${cfg.waterDailyGoal} glasses today`,
        reaction: 'thirsty',
        createdAt: nowMs,
      });
      waterPrompted = true;
    }
  }

  // 2. Bedtime reminder
  if (cfg.sleepEnabled) {
    const bedMin = hhmmToMinutes(cfg.bedtime);
    const sleepKey = `sleep:${today}`;
    const diff = nowMin - bedMin;
    if (
      diff >= 0 &&
      diff <= 60 &&
      !alreadyFiredToday(sleepKey) &&
      !isSnoozed(sleepKey) &&
      !existingKeys.has(sleepKey)
    ) {
      out.push({
        id: uid(),
        key: sleepKey,
        kind: 'sleep',
        title: 'Time to wind down',
        subtitle: `Bedtime set for ${cfg.bedtime}`,
        reaction: 'sleepy',
        createdAt: nowMs,
      });
    }
  }

  // 3. Morning wake check-in
  if (cfg.sleepEnabled && cfg.wakeEnabled) {
    const wakeMin = hhmmToMinutes(cfg.wakeTime);
    const wakeKey = `wake:${today}`;
    const sleepLogged = (state.sleep?.[today] || 0) > 0;
    const diff = nowMin - wakeMin;
    if (
      !sleepLogged &&
      diff >= 0 &&
      diff <= 90 &&
      !alreadyFiredToday(wakeKey) &&
      !isSnoozed(wakeKey) &&
      !existingKeys.has(wakeKey)
    ) {
      out.push({
        id: uid(),
        key: wakeKey,
        kind: 'wake',
        title: 'Good morning — log your sleep',
        subtitle: `Morning check-in · ${cfg.wakeTime}`,
        reaction: 'idle',
        createdAt: nowMs,
      });
    }
  }

  const lead = Math.max(0, cfg.leadMinutes);

  // 4. Upcoming calendar events
  if (cfg.eventsEnabled) {
    for (const ev of state.events) {
      if (!ev.time || !isEventOccurringOnDate(ev, today)) continue;
      const evMin = hhmmToMinutes(ev.time);
      const minUntil = evMin - nowMin;
      if (minUntil < -2 || minUntil > lead) continue;
      const evKey = `event:${ev.id}:${today}`;
      if (alreadyFiredToday(evKey) || isSnoozed(evKey) || existingKeys.has(evKey)) continue;
      out.push({
        id: uid(),
        key: evKey,
        kind: 'event',
        title: ev.text,
        subtitle:
          minUntil <= 0 ? `Starting now · ${ev.time}` : `In ${minUntil}m · ${ev.time}`,
        reaction: 'alert',
        createdAt: nowMs,
        targetId: ev.id,
        date: today,
      });
    }
  }

  // 5. Due tasks with deadline time
  if (cfg.tasksEnabled) {
    for (const t of state.tasks) {
      if (t.done || t.deadlineDate !== today || !t.deadlineTime) continue;
      const taskMin = hhmmToMinutes(t.deadlineTime);
      const minUntil = taskMin - nowMin;
      if (minUntil < -2 || minUntil > lead) continue;
      const taskKey = `task:${t.id}:${today}`;
      if (alreadyFiredToday(taskKey) || isSnoozed(taskKey) || existingKeys.has(taskKey)) continue;
      out.push({
        id: uid(),
        key: taskKey,
        kind: 'task',
        title: t.text,
        subtitle:
          minUntil <= 0
            ? `Due now · ${t.deadlineTime}`
            : `Due in ${minUntil}m · ${t.deadlineTime}`,
        reaction: 'alert',
        createdAt: nowMs,
        targetId: t.id,
        date: today,
      });
    }
  }

  return { reminders: out, waterPrompted };
}

export function buildTestReminder(
  kind: 'water' | 'sleep',
  state: SoftHourState,
  nowMs = Date.now()
): ActiveReminder {
  const today = todayKey();
  if (kind === 'sleep') {
    return {
      id: uid(),
      key: `test-sleep-${nowMs}`,
      kind: 'sleep',
      title: 'Time to wind down',
      subtitle: `Bedtime set for ${state.reminders.bedtime}`,
      reaction: 'sleepy',
      createdAt: nowMs,
    };
  }
  const glasses = state.water?.[today] || 0;
  const goal = state.reminders.waterDailyGoal || 8;
  return {
    id: uid(),
    key: `test-water-${nowMs}`,
    kind: 'water',
    title: 'Time for a glass of water',
    subtitle: `${glasses} / ${goal} glasses today`,
    reaction: glasses >= goal ? 'celebrate' : 'thirsty',
    createdAt: nowMs,
  };
}
