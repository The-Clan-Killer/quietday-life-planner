import React, { Suspense, useEffect, useState } from 'react';
import {
  Bell,
  Check,
  Droplet,
  Moon,
  RefreshCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CompanionReaction } from '../types/softhour';
import { COMPANION_3D_LIST } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import {
  getUnifiedNotificationStatus,
  requestUnifiedNotificationPermission,
  type UnifiedNotificationStatus,
} from '../utils/nativeReminders';
import { SleepCompanionArt } from './SleepCompanionArt';

const Companion3DCanvas = React.lazy(() =>
  import('./Companion3DCanvas').then((m) => ({ default: m.Companion3DCanvas }))
);

const PREVIEW_REACTIONS: { id: CompanionReaction; label: string }[] = [
  { id: 'thirsty', label: 'Thirsty' },
  { id: 'happy', label: 'Happy' },
  { id: 'sleepy', label: 'Sleepy' },
  { id: 'alert', label: 'Alert' },
];

const WATER_INTERVALS = [15, 30, 45, 60, 90, 120];
const LEAD_OPTIONS = [0, 5, 10, 15, 30];

export const ReminderSettingsSection: React.FC = () => {
  const {
    state,
    setCompanion3D,
    updateReminderSettings,
    triggerTestReminder,
    scheduledRemindersCount,
    syncNativeReminders,
    toast,
  } = useSoftHour();

  const cfg = state.reminders;
  const [previewReaction, setPreviewReaction] = useState<CompanionReaction>('idle');
  const [notifStatus, setNotifStatus] = useState<UnifiedNotificationStatus>({
    platform: 'web',
    isNative: false,
    permission: 'default',
    exactAlarmAllowed: null,
  });
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    let active = true;
    void getUnifiedNotificationStatus().then((res) => {
      if (active) setNotifStatus(res);
    });
    return () => {
      active = false;
    };
  }, []);

  const permState = notifStatus.permission;

  const activeDef =
    COMPANION_3D_LIST.find((c) => c.id === cfg.companion3D) || COMPANION_3D_LIST[0];

  const handleToggleBrowserNotif = async () => {
    if (cfg.browserNotifications) {
      updateReminderSettings({ browserNotifications: false });
      return;
    }
    const current = await getUnifiedNotificationStatus();
    setNotifStatus(current);
    if (current.permission === 'unsupported') {
      toast('Notifications are unavailable in this window', 'warn');
      return;
    }
    if (current.permission === 'granted') {
      updateReminderSettings({ browserNotifications: true });
      toast(
        current.isNative ? 'Background reminders enabled' : 'Browser notifications enabled',
        'good'
      );
      return;
    }
    const next = await requestUnifiedNotificationPermission();
    setNotifStatus(next);
    if (next.permission === 'granted') {
      updateReminderSettings({ browserNotifications: true });
      toast(
        next.isNative ? 'Background reminders enabled' : 'Browser notifications enabled',
        'good'
      );
    } else {
      updateReminderSettings({ browserNotifications: false });
      toast(
        next.isNative
          ? 'Notifications are blocked in device settings'
          : 'Browser notifications are blocked in browser settings',
        'warn'
      );
    }
  };

  const handleSyncSchedule = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const count = await syncNativeReminders();
      const refreshed = await getUnifiedNotificationStatus();
      setNotifStatus(refreshed);
      toast(
        refreshed.isNative
          ? `Synced ${count} background alerts`
          : `Queued ${count} upcoming alerts`,
        'good'
      );
    } finally {
      setSyncing(false);
    }
  };

  const notifHeading = notifStatus.isNative
    ? 'Background notifications'
    : 'Browser notifications';

  const permSummary =
    permState === 'granted'
      ? cfg.browserNotifications
        ? notifStatus.isNative
          ? 'On · alerts fire when closed'
          : 'On · runs while QuietDay is open'
        : 'Allowed · turned off'
      : permState === 'denied'
      ? notifStatus.isNative
        ? 'Blocked in device settings'
        : 'Blocked in browser settings'
      : permState === 'unsupported'
      ? 'Unavailable in this window'
      : 'Not requested yet';

  return (
    <section className="soft-card p-5 flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="section-label">Reminders & 3D companion</h2>
          <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
            Gentle browser alerts and an animated 3D friend for water, sleep, and upcoming schedule.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => updateReminderSettings({ sound: !cfg.sound })}
            aria-label={cfg.sound ? 'Mute reminder chime' : 'Unmute reminder chime'}
            aria-pressed={cfg.sound}
            className="soft-btn-ghost border inline-flex items-center gap-1.5 text-xs px-3 py-1.5 whitespace-nowrap shrink-0"
            style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            {cfg.sound ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span>{cfg.sound ? 'Sound on' : 'Muted'}</span>
          </button>

          <button
            type="button"
            onClick={() => updateReminderSettings({ enabled: !cfg.enabled })}
            aria-pressed={cfg.enabled}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0"
            style={{
              background: cfg.enabled ? 'var(--accent)' : 'var(--surface-2)',
              color: cfg.enabled ? '#fff' : 'var(--muted)',
            }}
          >
            <Bell className="h-3.5 w-3.5" />
            <span>{cfg.enabled ? 'Active' : 'Paused'}</span>
          </button>
        </div>
      </div>

      {/* Live 3D showcase + 6-character selector */}
      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4 items-stretch">
        <div
          className="rounded-2xl border p-3 flex flex-col justify-between gap-2.5"
          style={{ background: 'var(--surface-2)', borderColor: 'var(--border)' }}
        >
          <div className="h-44 w-full rounded-xl overflow-hidden">
            <Suspense
              fallback={
                <div className="w-full h-full grid place-items-center">
                  <SleepCompanionArt
                    companion={cfg.companion3D}
                    hours={
                      previewReaction === 'sleepy'
                        ? 3
                        : previewReaction === 'thirsty'
                        ? 5.5
                        : 8.5
                    }
                    size={96}
                  />
                </div>
              }
            >
              <Companion3DCanvas
                companion={cfg.companion3D}
                reaction={previewReaction}
                sizeLabel={`${activeDef.name} 3D preview`}
              />
            </Suspense>
          </div>

          <div className="text-center">
            <div className="font-display text-sm font-bold" style={{ color: 'var(--text)' }}>
              {activeDef.name}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
              {activeDef.tagline}
            </div>
          </div>

          <div
            className="grid grid-cols-4 gap-1 p-1 rounded-xl"
            style={{ background: 'var(--card)' }}
            role="group"
            aria-label="Preview companion reaction"
          >
            {PREVIEW_REACTIONS.map((r) => {
              const active = previewReaction === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setPreviewReaction(r.id)}
                  className="py-1 rounded-lg text-[10px] font-semibold cursor-pointer transition-colors whitespace-nowrap"
                  style={{
                    background: active ? 'var(--accent)' : 'transparent',
                    color: active ? '#fff' : 'var(--muted)',
                  }}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4">
          <div>
            <div className="text-xs font-semibold mb-2.5" style={{ color: 'var(--text)' }}>
              Choose 3D character
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {COMPANION_3D_LIST.map((item) => {
                const active = cfg.companion3D === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setCompanion3D(item.id);
                      setPreviewReaction('happy');
                    }}
                    className="relative flex items-center gap-2.5 rounded-xl border p-2.5 text-left cursor-pointer transition-colors"
                    style={{
                      background: active ? 'var(--accent-soft)' : 'var(--surface-2)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                    }}
                  >
                    <div
                      className="h-11 w-11 shrink-0 rounded-lg grid place-items-center"
                      style={{ background: 'var(--card)' }}
                    >
                      <SleepCompanionArt companion={item.id} hours={8.5} size={38} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div
                        className="font-display text-xs font-bold truncate"
                        style={{ color: active ? 'var(--accent)' : 'var(--text)' }}
                      >
                        {item.name}
                      </div>
                      <div
                        className="text-[11px] truncate"
                        style={{ color: 'var(--muted)' }}
                      >
                        3D model
                      </div>
                    </div>
                    {active && (
                      <span
                        className="grid h-4.5 w-4.5 shrink-0 place-items-center rounded-full text-white"
                        style={{ background: 'var(--accent)' }}
                      >
                        <Check className="h-2.5 w-2.5" strokeWidth={3} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Test notification triggers + platform-aware permission */}
          <div
            className="flex flex-col gap-2 pt-3 border-t"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
                  {notifHeading}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  {permSummary}
                  {cfg.browserNotifications && permState === 'granted' && (
                    <span className="font-mono-num">
                      {' '}· {scheduledRemindersCount} queued
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {cfg.browserNotifications && permState === 'granted' && (
                  <button
                    type="button"
                    onClick={handleSyncSchedule}
                    disabled={syncing}
                    className="soft-btn-ghost border inline-flex items-center gap-1.5 text-xs px-3 py-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                    <span>{syncing ? 'Syncing…' : 'Sync schedule'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleToggleBrowserNotif}
                  className={
                    cfg.browserNotifications && permState === 'granted'
                      ? 'soft-btn-ghost border text-xs px-3 py-1.5 whitespace-nowrap shrink-0'
                      : 'soft-btn-primary text-xs px-3 py-1.5 whitespace-nowrap shrink-0'
                  }
                  style={
                    cfg.browserNotifications && permState === 'granted'
                      ? { borderColor: 'var(--border)', color: 'var(--text)' }
                      : undefined
                  }
                >
                  {cfg.browserNotifications && permState === 'granted'
                    ? 'Turn off alerts'
                    : notifStatus.isNative
                    ? 'Enable background alerts'
                    : 'Enable browser alerts'}
                </button>
              </div>
            </div>

            {notifStatus.platform === 'android' && notifStatus.exactAlarmAllowed === false && (
              <div className="text-[11px]" style={{ color: 'var(--warn, #d97706)' }}>
                Exact alarms are off in Android settings — background alerts may be delayed.
              </div>
            )}

            {!notifStatus.isNative && (
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                Closed-app mobile alerts with quick actions activate when packaged with Capacitor (Android &amp; iOS).
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Schedule settings */}
      <div
        className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t"
        style={{ borderColor: 'var(--border)' }}
      >
        {/* Water schedule */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--text)' }}>
              <Droplet className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              Water reminders
            </span>
            <input
              type="checkbox"
              checked={cfg.waterEnabled}
              onChange={(e) => updateReminderSettings({ waterEnabled: e.target.checked })}
              aria-label="Enable water reminders"
              className="h-4 w-4 accent-[var(--accent)] cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--muted)' }}>
              Every
              <select
                value={cfg.waterIntervalMin}
                onChange={(e) =>
                  updateReminderSettings({ waterIntervalMin: Number(e.target.value) })
                }
                className="soft-input !py-1.5 !px-2 text-xs font-mono-num"
              >
                {WATER_INTERVALS.map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--muted)' }}>
              Daily goal
              <input
                type="number"
                min={2}
                max={20}
                value={cfg.waterDailyGoal}
                onChange={(e) =>
                  updateReminderSettings({
                    waterDailyGoal: Math.max(2, Math.min(20, Number(e.target.value) || 8)),
                  })
                }
                className="soft-input !py-1.5 !px-2 text-xs font-mono-num"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--muted)' }}>
              Start
              <input
                type="time"
                value={cfg.waterStartTime}
                onChange={(e) => updateReminderSettings({ waterStartTime: e.target.value })}
                className="soft-input !py-1.5 !px-2 text-xs font-mono-num"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--muted)' }}>
              End
              <input
                type="time"
                value={cfg.waterEndTime}
                onChange={(e) => updateReminderSettings({ waterEndTime: e.target.value })}
                className="soft-input !py-1.5 !px-2 text-xs font-mono-num"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => triggerTestReminder('water')}
            className="soft-btn-ghost border text-xs py-1.5 px-3 w-fit whitespace-nowrap shrink-0"
            style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            Test water reminder
          </button>
        </div>

        {/* Sleep schedule */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--text)' }}>
              <Moon className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              Sleep timing
            </span>
            <input
              type="checkbox"
              checked={cfg.sleepEnabled}
              onChange={(e) => updateReminderSettings({ sleepEnabled: e.target.checked })}
              aria-label="Enable sleep timing reminders"
              className="h-4 w-4 accent-[var(--accent)] cursor-pointer"
            />
          </div>

          <label className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--muted)' }}>
            Bedtime reminder
            <input
              type="time"
              value={cfg.bedtime}
              onChange={(e) => updateReminderSettings({ bedtime: e.target.value })}
              className="soft-input !py-1.5 !px-2 text-xs font-mono-num"
            />
          </label>

          <div className="flex items-end gap-2">
            <label className="flex-1 flex flex-col gap-1 text-[11px]" style={{ color: 'var(--muted)' }}>
              Morning sleep check-in
              <input
                type="time"
                value={cfg.wakeTime}
                disabled={!cfg.wakeEnabled}
                onChange={(e) => updateReminderSettings({ wakeTime: e.target.value })}
                className="soft-input !py-1.5 !px-2 text-xs font-mono-num disabled:opacity-50"
              />
            </label>
            <label className="flex items-center gap-1.5 pb-2 text-xs cursor-pointer" style={{ color: 'var(--text)' }}>
              <input
                type="checkbox"
                checked={cfg.wakeEnabled}
                onChange={(e) => updateReminderSettings({ wakeEnabled: e.target.checked })}
                className="h-4 w-4 accent-[var(--accent)] cursor-pointer"
              />
              <span>On</span>
            </label>
          </div>

          <button
            type="button"
            onClick={() => triggerTestReminder('sleep')}
            className="soft-btn-ghost border text-xs py-1.5 px-3 w-fit whitespace-nowrap shrink-0"
            style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            Test sleep reminder
          </button>
        </div>

        {/* Events & tasks alerts */}
        <div className="flex flex-col gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--text)' }}>
            <Bell className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            Events & due tasks
          </span>

          <label className="flex items-center justify-between gap-2 text-xs cursor-pointer" style={{ color: 'var(--text)' }}>
            <span>Calendar events</span>
            <input
              type="checkbox"
              checked={cfg.eventsEnabled}
              onChange={(e) => updateReminderSettings({ eventsEnabled: e.target.checked })}
              className="h-4 w-4 accent-[var(--accent)] cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-2 text-xs cursor-pointer" style={{ color: 'var(--text)' }}>
            <span>Tasks with deadline time</span>
            <input
              type="checkbox"
              checked={cfg.tasksEnabled}
              onChange={(e) => updateReminderSettings({ tasksEnabled: e.target.checked })}
              className="h-4 w-4 accent-[var(--accent)] cursor-pointer"
            />
          </label>

          <label className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--muted)' }}>
            Notify before
            <select
              value={cfg.leadMinutes}
              onChange={(e) =>
                updateReminderSettings({ leadMinutes: Number(e.target.value) })
              }
              className="soft-input !py-1.5 !px-2 text-xs font-mono-num"
            >
              {LEAD_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m === 0 ? 'At scheduled time' : `${m} min before`}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </section>
  );
};
