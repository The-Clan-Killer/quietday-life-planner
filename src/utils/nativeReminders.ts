import { Capacitor } from '@capacitor/core';
import {
  LocalNotifications,
  type ActionPerformed,
  type LocalNotificationSchema,
} from '@capacitor/local-notifications';
import type { ReminderNotificationKind, SoftHourState } from '../types/softhour';
import { dateKey, hhmmToMinutes } from './helpers';
import {
  getBrowserNotificationState,
  isEventOccurringOnDate,
  requestBrowserNotificationPermission,
  type BrowserNotificationState,
} from './reminderUtils';

export const ACTION_TYPE_WATER = 'QUIETDAY_WATER';
export const ACTION_TYPE_SLEEP = 'QUIETDAY_SLEEP';
export const ACTION_TYPE_EVENT = 'QUIETDAY_EVENT';
export const ACTION_TYPE_TASK = 'QUIETDAY_TASK';

export const ACTION_ID_DRINK = 'drink';
export const ACTION_ID_SNOOZE_15 = 'snooze_15';
export const ACTION_ID_SNOOZE_10 = 'snooze_10';
export const ACTION_ID_LOG_SLEEP = 'log_sleep';
export const ACTION_ID_OPEN = 'open';
export const ACTION_ID_MARK_DONE = 'mark_done';

const MAX_SCHEDULED_NOTIFICATIONS = 60;
const MAX_ITEM_SLOTS = 30;
const MAX_WATER_SLOTS = 24;
const MANAGED_ID_BASE = 710_000_000;
const MANAGED_ID_SPAN = 89_000_000;

export type ReminderPlatform = 'android' | 'ios' | 'web';

export interface UnifiedNotificationStatus {
  platform: ReminderPlatform;
  isNative: boolean;
  permission: BrowserNotificationState;
  exactAlarmAllowed: boolean | null;
}

export interface PlannedNotificationExtra {
  key: string;
  kind: ReminderNotificationKind;
  targetId?: string;
  date?: string;
  title?: string;
  subtitle?: string;
}

export interface PlannedLocalNotification {
  id: number;
  key: string;
  kind: ReminderNotificationKind;
  title: string;
  body: string;
  actionTypeId: string;
  schedule:
    | { at: Date; allowWhileIdle: true }
    | { on: { hour: number; minute: number }; allowWhileIdle: true; repeats: true };
  extra: PlannedNotificationExtra;
}

export interface NativeActionEvent {
  actionId: string;
  key: string;
  kind: ReminderNotificationKind;
  targetId?: string;
  date?: string;
}

let actionsRegistered = false;

export function getReminderPlatform(): ReminderPlatform {
  try {
    const p = Capacitor.getPlatform();
    if (p === 'android' || p === 'ios') return p;
    return 'web';
  } catch {
    return 'web';
  }
}

export function isNativeRemindersPlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function hashNotificationId(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return MANAGED_ID_BASE + (Math.abs(h) % MANAGED_ID_SPAN);
}

function isManagedId(id: number): boolean {
  return id >= MANAGED_ID_BASE && id < MANAGED_ID_BASE + MANAGED_ID_SPAN;
}

function isMinutesInWindow(nowMin: number, startMin: number, endMin: number): boolean {
  if (startMin <= endMin) {
    return nowMin >= startMin && nowMin <= endMin;
  }
  return nowMin >= startMin || nowMin <= endMin;
}

function parseHHMM(hhmm: string): { hour: number; minute: number } {
  const mins = hhmmToMinutes(hhmm);
  return { hour: Math.floor(mins / 60), minute: mins % 60 };
}

/**
 * Computes a prioritized rolling queue of <= 60 local notifications so QuietDay
 * stays safely beneath iOS's 64-pending-notification OS ceiling.
 */
export function buildReminderSchedulePlan(
  state: SoftHourState,
  nowMs = Date.now(),
  opts?: { privacyMask?: boolean }
): PlannedLocalNotification[] {
  const cfg = state.reminders;
  if (!cfg?.enabled || !cfg.browserNotifications) return [];

  const privacyMask = Boolean(opts?.privacyMask || state.appLock?.enabled);
  const runtime = state.reminderRuntime || {
    firedKeys: {},
    snoozedUntil: {},
    lastWaterPromptAt: 0,
    lastWaterDrinkAt: 0,
  };

  const now = new Date(nowMs);
  const todayStr = dateKey(now);
  const plan: PlannedLocalNotification[] = [];

  // 1. Daily repeating sleep timing alerts (2 slots reserved)
  if (cfg.sleepEnabled) {
    const bed = parseHHMM(cfg.bedtime);
    const bedKey = 'repeat:sleep';
    plan.push({
      id: hashNotificationId(bedKey),
      key: bedKey,
      kind: 'sleep',
      title: 'Time to wind down',
      body: `Bedtime reminder · ${cfg.bedtime}`,
      actionTypeId: ACTION_TYPE_SLEEP,
      schedule: {
        on: { hour: bed.hour, minute: bed.minute },
        allowWhileIdle: true,
        repeats: true,
      },
      extra: { key: bedKey, kind: 'sleep' },
    });

    if (cfg.wakeEnabled) {
      const wake = parseHHMM(cfg.wakeTime);
      const wakeKey = 'repeat:wake';
      plan.push({
        id: hashNotificationId(wakeKey),
        key: wakeKey,
        kind: 'wake',
        title: 'Good morning — log your sleep',
        body: `Morning check-in · ${cfg.wakeTime}`,
        actionTypeId: ACTION_TYPE_SLEEP,
        schedule: {
          on: { hour: wake.hour, minute: wake.minute },
          allowWhileIdle: true,
          repeats: true,
        },
        extra: { key: wakeKey, kind: 'wake' },
      });
    }
  }

  // 2. Upcoming calendar events & due tasks over the next 7 days (up to 30 slots)
  const lead = Math.max(0, cfg.leadMinutes || 0);
  const itemCandidates: { atMs: number; item: PlannedLocalNotification }[] = [];

  for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset);
    const dk = dateKey(d);

    if (cfg.eventsEnabled) {
      for (const ev of state.events) {
        if (!ev.time || !isEventOccurringOnDate(ev, dk)) continue;
        const { hour, minute } = parseHHMM(ev.time);
        const targetTime = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute, 0, 0);
        const fireMs = targetTime.getTime() - lead * 60 * 1000;
        const key = `event:${ev.id}:${dk}`;
        const snoozeAt = runtime.snoozedUntil?.[key] || 0;
        const effectiveFireMs = Math.max(fireMs, snoozeAt);
        if (effectiveFireMs <= nowMs + 15_000) continue;

        itemCandidates.push({
          atMs: effectiveFireMs,
          item: {
            id: hashNotificationId(key),
            key,
            kind: 'event',
            title: privacyMask ? 'Upcoming calendar event' : ev.text,
            body:
              lead > 0
                ? `${privacyMask ? 'Scheduled in QuietDay' : `Starts at ${ev.time}`} · in ${lead}m`
                : `${privacyMask ? 'Open QuietDay to view details' : `Starting now · ${ev.time}`}`,
            actionTypeId: ACTION_TYPE_EVENT,
            schedule: { at: new Date(effectiveFireMs), allowWhileIdle: true },
            extra: { key, kind: 'event', targetId: ev.id, date: dk },
          },
        });
      }
    }

    if (cfg.tasksEnabled) {
      for (const t of state.tasks) {
        if (t.done || t.deadlineDate !== dk || !t.deadlineTime) continue;
        const { hour, minute } = parseHHMM(t.deadlineTime);
        const targetTime = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute, 0, 0);
        const fireMs = targetTime.getTime() - lead * 60 * 1000;
        const key = `task:${t.id}:${dk}`;
        const snoozeAt = runtime.snoozedUntil?.[key] || 0;
        const effectiveFireMs = Math.max(fireMs, snoozeAt);
        if (effectiveFireMs <= nowMs + 15_000) continue;

        itemCandidates.push({
          atMs: effectiveFireMs,
          item: {
            id: hashNotificationId(key),
            key,
            kind: 'task',
            title: privacyMask ? 'Task due soon' : t.text,
            body:
              lead > 0
                ? `${privacyMask ? 'Due in QuietDay' : `Due at ${t.deadlineTime}`} · in ${lead}m`
                : `${privacyMask ? 'Open QuietDay to view details' : `Due now · ${t.deadlineTime}`}`,
            actionTypeId: ACTION_TYPE_TASK,
            schedule: { at: new Date(effectiveFireMs), allowWhileIdle: true },
            extra: { key, kind: 'task', targetId: t.id, date: dk },
          },
        });
      }
    }
  }

  itemCandidates.sort((a, b) => a.atMs - b.atMs);
  for (const cand of itemCandidates.slice(0, MAX_ITEM_SLOTS)) {
    plan.push(cand.item);
  }

  // 3. Rolling water interval slots over the next 48 hours (up to 24 slots)
  if (cfg.waterEnabled) {
    const startMin = hhmmToMinutes(cfg.waterStartTime);
    const endMin = hhmmToMinutes(cfg.waterEndTime);
    const intervalMin = Math.max(15, cfg.waterIntervalMin || 60);
    const intervalMs = intervalMin * 60 * 1000;
    const goal = cfg.waterDailyGoal || 8;
    const todayGlasses = state.water?.[todayStr] || 0;
    const lastRef = Math.max(runtime.lastWaterDrinkAt || 0, runtime.lastWaterPromptAt || 0);
    const waterSnoozeUntil = runtime.snoozedUntil?.water || 0;
    const earliestMs = Math.max(
      nowMs + 30_000,
      lastRef > 0 ? lastRef + intervalMs : nowMs + intervalMs,
      waterSnoozeUntil
    );

    const remainingWaterBudget = Math.min(
      MAX_WATER_SLOTS,
      Math.max(0, MAX_SCHEDULED_NOTIFICATIONS - plan.length)
    );

    let cursorMs = earliestMs;
    const maxHorizonMs = nowMs + 48 * 60 * 60 * 1000;
    let added = 0;

    while (added < remainingWaterBudget && cursorMs <= maxHorizonMs) {
      const slot = new Date(cursorMs);
      const slotDay = dateKey(slot);
      const slotMin = slot.getHours() * 60 + slot.getMinutes();

      if (slotDay === todayStr && todayGlasses >= goal) {
        // Jump to next day's window start
        const start = parseHHMM(cfg.waterStartTime);
        const tomorrow = new Date(slot.getFullYear(), slot.getMonth(), slot.getDate() + 1, start.hour, start.minute, 0, 0);
        cursorMs = tomorrow.getTime();
        continue;
      }

      if (!isMinutesInWindow(slotMin, startMin, endMin)) {
        // Advance cleanly to next day's window start if past end, or today's start if before start
        const start = parseHHMM(cfg.waterStartTime);
        const nextStart = new Date(slot.getFullYear(), slot.getMonth(), slot.getDate(), start.hour, start.minute, 0, 0);
        if (nextStart.getTime() <= cursorMs) {
          nextStart.setDate(nextStart.getDate() + 1);
        }
        cursorMs = nextStart.getTime();
        continue;
      }

      const key = `water:${slotDay}:${slot.getHours()}:${slot.getMinutes()}`;
      plan.push({
        id: hashNotificationId(key),
        key,
        kind: 'water',
        title: 'Time for a glass of water',
        body:
          slotDay === todayStr
            ? `${todayGlasses} / ${goal} glasses today`
            : `Daily goal: ${goal} glasses`,
        actionTypeId: ACTION_TYPE_WATER,
        schedule: { at: slot, allowWhileIdle: true },
        extra: { key, kind: 'water', date: slotDay },
      });
      added += 1;
      cursorMs += intervalMs;
    }
  }

  return plan.slice(0, MAX_SCHEDULED_NOTIFICATIONS);
}

export async function getUnifiedNotificationStatus(): Promise<UnifiedNotificationStatus> {
  const platform = getReminderPlatform();
  const isNative = isNativeRemindersPlatform();
  if (!isNative) {
    return {
      platform: 'web',
      isNative: false,
      permission: getBrowserNotificationState(),
      exactAlarmAllowed: null,
    };
  }
  try {
    const perm = await LocalNotifications.checkPermissions();
    let exactAlarmAllowed: boolean | null = null;
    if (platform === 'android') {
      try {
        const exact = await LocalNotifications.checkExactNotificationSetting();
        exactAlarmAllowed = exact.exact_alarm === 'granted';
      } catch {
        exactAlarmAllowed = null;
      }
    }
    const mapped: BrowserNotificationState =
      perm.display === 'granted'
        ? 'granted'
        : perm.display === 'denied'
        ? 'denied'
        : 'default';
    return {
      platform,
      isNative: true,
      permission: mapped,
      exactAlarmAllowed,
    };
  } catch {
    return {
      platform,
      isNative: true,
      permission: 'unsupported',
      exactAlarmAllowed: null,
    };
  }
}

export async function requestUnifiedNotificationPermission(): Promise<UnifiedNotificationStatus> {
  const platform = getReminderPlatform();
  const isNative = isNativeRemindersPlatform();
  if (!isNative) {
    const permission = await requestBrowserNotificationPermission();
    return {
      platform: 'web',
      isNative: false,
      permission,
      exactAlarmAllowed: null,
    };
  }
  try {
    await registerNativeActionTypes();
    const perm = await LocalNotifications.requestPermissions();
    let exactAlarmAllowed: boolean | null = null;
    if (platform === 'android') {
      try {
        const exact = await LocalNotifications.checkExactNotificationSetting();
        exactAlarmAllowed = exact.exact_alarm === 'granted';
      } catch {
        exactAlarmAllowed = null;
      }
    }
    const mapped: BrowserNotificationState =
      perm.display === 'granted'
        ? 'granted'
        : perm.display === 'denied'
        ? 'denied'
        : 'default';
    return {
      platform,
      isNative: true,
      permission: mapped,
      exactAlarmAllowed,
    };
  } catch {
    return {
      platform,
      isNative: true,
      permission: 'denied',
      exactAlarmAllowed: null,
    };
  }
}

export async function registerNativeActionTypes(): Promise<void> {
  if (!isNativeRemindersPlatform() || actionsRegistered) return;
  try {
    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: ACTION_TYPE_WATER,
          actions: [
            { id: ACTION_ID_DRINK, title: '+1 Drink' },
            { id: ACTION_ID_SNOOZE_15, title: 'Snooze 15m' },
          ],
        },
        {
          id: ACTION_TYPE_SLEEP,
          actions: [
            { id: ACTION_ID_LOG_SLEEP, title: 'Log sleep' },
            { id: ACTION_ID_SNOOZE_15, title: 'Snooze 15m' },
          ],
        },
        {
          id: ACTION_TYPE_EVENT,
          actions: [
            { id: ACTION_ID_OPEN, title: 'Open' },
            { id: ACTION_ID_SNOOZE_10, title: 'Snooze 10m' },
          ],
        },
        {
          id: ACTION_TYPE_TASK,
          actions: [
            { id: ACTION_ID_MARK_DONE, title: 'Mark done' },
            { id: ACTION_ID_OPEN, title: 'Open' },
            { id: ACTION_ID_SNOOZE_10, title: 'Snooze 10m' },
          ],
        },
      ],
    });
    actionsRegistered = true;
  } catch {
    // Allow retry later if bridge wasn't ready yet
  }
}

export async function clearAllNativeScheduledReminders(): Promise<void> {
  if (!isNativeRemindersPlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    const managed = pending.notifications
      .filter((n) => isManagedId(n.id))
      .map((n) => ({ id: n.id }));
    if (managed.length > 0) {
      await LocalNotifications.cancel({ notifications: managed });
    }
  } catch {
    // ignore native cancel error
  }
}

export async function syncNativeScheduledReminders(
  state: SoftHourState,
  opts?: { privacyMask?: boolean }
): Promise<{ scheduledCount: number; exactAlarmAllowed: boolean | null }> {
  const plan = buildReminderSchedulePlan(state, Date.now(), opts);
  if (!isNativeRemindersPlatform()) {
    return { scheduledCount: plan.length, exactAlarmAllowed: null };
  }

  try {
    const status = await getUnifiedNotificationStatus();
    if (status.permission !== 'granted') {
      return { scheduledCount: 0, exactAlarmAllowed: status.exactAlarmAllowed };
    }

    await registerNativeActionTypes();
    await clearAllNativeScheduledReminders();

    if (plan.length === 0) {
      return { scheduledCount: 0, exactAlarmAllowed: status.exactAlarmAllowed };
    }

    const notifications: LocalNotificationSchema[] = plan.map((p) => ({
      id: p.id,
      title: p.title,
      body: p.body,
      actionTypeId: p.actionTypeId,
      schedule: p.schedule,
      extra: p.extra,
    }));

    await LocalNotifications.schedule({ notifications });
    return { scheduledCount: plan.length, exactAlarmAllowed: status.exactAlarmAllowed };
  } catch {
    return { scheduledCount: 0, exactAlarmAllowed: null };
  }
}

export async function attachNativeNotificationListener(
  handler: (event: NativeActionEvent) => void
): Promise<() => void> {
  if (!isNativeRemindersPlatform()) {
    return () => {};
  }
  try {
    await registerNativeActionTypes();
    const handle = await LocalNotifications.addListener(
      'localNotificationActionPerformed',
      (action: ActionPerformed) => {
        const raw = action.notification?.extra as Partial<PlannedNotificationExtra> | undefined;
        if (!raw || !raw.kind) return;
        handler({
          actionId: action.actionId,
          key: raw.key || raw.kind,
          kind: raw.kind,
          targetId: raw.targetId,
          date: raw.date,
        });
      }
    );
    return () => {
      void handle.remove();
    };
  } catch {
    return () => {};
  }
}
