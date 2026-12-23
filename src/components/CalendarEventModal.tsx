import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckSquare,
  Clock,
  Copy,
  MapPin,
  Pencil,
  Repeat,
  Trash2,
} from 'lucide-react';
import type {
  CalendarEvent,
  CalendarLabelId,
  CalendarRepeatRule,
  TaskStatus,
} from '../types/softhour';
import { CALENDAR_LABELS } from '../types/softhour';
import {
  addDays,
  formatDurationLabel,
  formatTimeRange,
  getCalendarLabel,
  parseDateKey,
  repeatLabel,
  toDateKey,
} from '../utils/calendar';
import { AnimatedModal } from './MotionPrimitives';

export interface EventModalSeed {
  mode: 'create' | 'view' | 'edit';
  event?: CalendarEvent;
  occurrenceDate?: string;
  initialDate?: string;
  initialTime?: string | null;
}

interface CalendarEventModalProps {
  seed: EventModalSeed | null;
  onClose: () => void;
  onSave: (data: Omit<CalendarEvent, 'id'>, editId?: string) => void;
  onSaveTask: (
    text: string,
    opts: { status: TaskStatus; deadlineDate: string; deadlineTime?: string }
  ) => void;
  onDuplicate: (data: Omit<CalendarEvent, 'id'>) => void;
  onToggleComplete: (id: string, date: string) => void;
  onDeleteSeries: (id: string) => void;
  onExcludeOccurrence: (id: string, date: string) => void;
}

const DURATION_OPTIONS = [
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
  { value: 45, label: '45 min' },
  { value: 60, label: '1 hour' },
  { value: 90, label: '1.5 hours' },
  { value: 120, label: '2 hours' },
  { value: 180, label: '3 hours' },
  { value: 240, label: '4 hours' },
];

const TASK_STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'pending', label: 'Pending' },
];

const addMonthsKey = (dateKey: string, months: number): string => {
  const base = parseDateKey(dateKey);
  const targetDay = base.getDate();
  const next = new Date(base.getFullYear(), base.getMonth() + months, 1);
  const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
  next.setDate(Math.min(targetDay, lastDay));
  return toDateKey(next);
};

export const CalendarEventModal: React.FC<CalendarEventModalProps> = ({
  seed,
  onClose,
  onSave,
  onSaveTask,
  onDuplicate,
  onToggleComplete,
  onDeleteSeries,
  onExcludeOccurrence,
}) => {
  const [mode, setMode] = useState<'create' | 'view' | 'edit'>('create');
  const [createTab, setCreateTab] = useState<'event' | 'task'>('event');
  const [text, setText] = useState('');
  const [date, setDate] = useState('');
  const [allDay, setAllDay] = useState(false);
  const [time, setTime] = useState('09:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [label, setLabel] = useState<CalendarLabelId>('personal');
  const [repeat, setRepeat] = useState<CalendarRepeatRule>('none');
  const [repeatUntil, setRepeatUntil] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [taskStatus, setTaskStatus] = useState<TaskStatus>('ongoing');
  const [taskHasTime, setTaskHasTime] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!seed) return;
    setError('');
    setMode(seed.mode);
    setCreateTab('event');
    setTaskStatus('ongoing');
    if (seed.event) {
      const ev = seed.event;
      setText(ev.text);
      setDate(ev.date);
      setAllDay(!ev.time);
      setTime(ev.time || '09:00');
      setTaskHasTime(Boolean(ev.time));
      setDurationMinutes(ev.durationMinutes || 60);
      setLabel(ev.label || 'personal');
      setRepeat(ev.repeat || 'none');
      setRepeatUntil(ev.repeatUntil || '');
      setLocation(ev.location || '');
      setNotes(ev.notes || '');
    } else {
      setText('');
      setDate(seed.initialDate || '');
      const hasInitTime = Boolean(seed.initialTime);
      setAllDay(seed.initialTime === null);
      setTime(hasInitTime ? seed.initialTime! : '09:00');
      setTaskHasTime(hasInitTime);
      setDurationMinutes(60);
      setLabel('personal');
      setRepeat('none');
      setRepeatUntil('');
      setLocation('');
      setNotes('');
    }
  }, [seed]);

  const repeatPresets = useMemo(() => {
    if (!date) {
      return [{ id: 'none', label: 'No end', value: '' }];
    }
    const year = parseDateKey(date).getFullYear();
    return [
      { id: 'none', label: 'No end', value: '' },
      { id: '1w', label: '1 week', value: addDays(date, 7) },
      { id: '1m', label: '1 month', value: addMonthsKey(date, 1) },
      { id: '3m', label: '3 months', value: addMonthsKey(date, 3) },
      { id: 'eoy', label: 'End of year', value: `${year}-12-31` },
    ];
  }, [date]);

  if (!seed) {
    return null;
  }

  const activeEvent = seed.event;
  const occDate = seed.occurrenceDate || activeEvent?.date || date;
  const isOccCompleted = Boolean(activeEvent?.completedDates?.includes(occDate));
  const labelDef = getCalendarLabel(activeEvent?.label || label);
  const isCreatingTask = mode === 'create' && createTab === 'task';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (isCreatingTask) {
      if (!clean) {
        setError('Add a title for this task.');
        return;
      }
      if (!date) {
        setError('Pick a due date.');
        return;
      }
      setError('');
      onSaveTask(clean, {
        status: taskStatus,
        deadlineDate: date,
        deadlineTime: taskHasTime && time ? time : undefined,
      });
      onClose();
      return;
    }

    if (!clean) {
      setError('Add a title for this event.');
      return;
    }
    if (!date) {
      setError('Pick a date.');
      return;
    }
    if (repeat !== 'none' && repeatUntil && repeatUntil < date) {
      setError('Repeat end date must be on or after the start date.');
      return;
    }
    setError('');
    onSave(
      {
        text: clean,
        date,
        time: allDay ? null : time || '09:00',
        durationMinutes: allDay ? 60 : Math.max(15, Math.min(720, Number(durationMinutes) || 60)),
        label,
        repeat,
        repeatUntil: repeat !== 'none' && repeatUntil ? repeatUntil : undefined,
        location: location.trim(),
        notes: notes.trim(),
        excludedDates: mode === 'edit' ? activeEvent?.excludedDates || [] : [],
        completedDates: mode === 'edit' ? activeEvent?.completedDates || [] : [],
      },
      mode === 'edit' && activeEvent ? activeEvent.id : undefined
    );
    onClose();
  };

  const formattedDate = (k: string) =>
    parseDateKey(k).toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

  const formattedShortDate = (k: string) =>
    parseDateKey(k).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

  return (
    <AnimatedModal
      open={Boolean(seed)}
      onClose={onClose}
      title={
        mode === 'view'
          ? activeEvent?.text || 'Event'
          : mode === 'edit'
          ? 'Edit event'
          : isCreatingTask
          ? 'New task'
          : 'New event'
      }
      subtitle={
        mode === 'view'
          ? isOccCompleted
            ? `Completed · ${labelDef.name}`
            : labelDef.name
          : mode === 'edit'
          ? activeEvent?.repeat && activeEvent.repeat !== 'none'
            ? 'Changes apply to this recurring series.'
            : 'Update time, label, or details.'
          : isCreatingTask
          ? 'Creates a task synced with your Tasks page.'
          : 'Organize your schedule with labels, time, and repeats.'
      }
      maxWidthClass="max-w-lg"
    >
      {mode === 'view' && activeEvent ? (
        <div className="flex flex-col gap-4">
          {isOccCompleted && (
            <div
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium border"
              style={{
                background: 'var(--surface-2)',
                borderColor: 'var(--border)',
                color: 'var(--muted)',
              }}
            >
              <span
                className="grid h-4 w-4 shrink-0 place-items-center rounded-[4px]"
                style={{ background: 'var(--muted)', color: '#ffffff' }}
              >
                <Check className="h-2.5 w-2.5" strokeWidth={3.2} />
              </span>
              <span>Completed for {formattedShortDate(occDate)}</span>
            </div>
          )}
          <div className="flex flex-col gap-2.5 text-sm">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="mt-1.5 h-3 w-3 rounded-full shrink-0"
                style={{ background: isOccCompleted ? 'var(--muted)' : labelDef.color }}
              />
              <div className="min-w-0">
                <div
                  className={`font-medium ${isOccCompleted ? 'line-through' : ''}`}
                  style={{ color: isOccCompleted ? 'var(--muted)' : 'var(--text)' }}
                >
                  {formattedDate(occDate)}
                </div>
                <div
                  className={`font-mono-num text-xs mt-0.5 flex items-center gap-1.5 ${
                    isOccCompleted ? 'line-through' : ''
                  }`}
                  style={{ color: 'var(--muted)' }}
                >
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {activeEvent.time
                      ? `${formatTimeRange(activeEvent.time, activeEvent.durationMinutes)} · ${formatDurationLabel(activeEvent.durationMinutes)}`
                      : 'All day'}
                  </span>
                </div>
              </div>
            </div>

            {activeEvent.repeat && activeEvent.repeat !== 'none' && (
              <div className="flex items-center gap-3" style={{ color: 'var(--muted)' }}>
                <Repeat className="h-4 w-4 shrink-0" />
                <span className="text-xs">
                  {repeatLabel(activeEvent.repeat)}
                  {activeEvent.repeatUntil ? ` until ${activeEvent.repeatUntil}` : ''}
                </span>
              </div>
            )}

            {activeEvent.location && (
              <div className="flex items-center gap-3" style={{ color: 'var(--text)' }}>
                <MapPin className="h-4 w-4 shrink-0" style={{ color: 'var(--muted)' }} />
                <span className="text-sm">{activeEvent.location}</span>
              </div>
            )}

            {activeEvent.notes && (
              <div
                className="rounded-xl px-3.5 py-2.5 text-sm whitespace-pre-wrap leading-relaxed"
                style={{ background: 'var(--surface-2)', color: 'var(--text)' }}
              >
                {activeEvent.notes}
              </div>
            )}
          </div>

          <div
            className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-1.5 flex-wrap">
              {activeEvent.repeat && activeEvent.repeat !== 'none' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onExcludeOccurrence(activeEvent.id, occDate);
                      onClose();
                    }}
                    className="soft-btn-ghost soft-btn-danger !text-xs !px-2.5 !py-1.5"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    This day
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteSeries(activeEvent.id);
                      onClose();
                    }}
                    className="soft-btn-ghost soft-btn-danger !text-xs !px-2.5 !py-1.5"
                  >
                    All repeats
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteSeries(activeEvent.id);
                    onClose();
                  }}
                  className="soft-btn-ghost soft-btn-danger !text-xs !px-2.5 !py-1.5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onDuplicate({
                    text: `${activeEvent.text} (copy)`,
                    date: occDate,
                    time: activeEvent.time,
                    durationMinutes: activeEvent.durationMinutes || 60,
                    label: activeEvent.label || 'personal',
                    location: activeEvent.location || '',
                    notes: activeEvent.notes || '',
                    repeat: 'none',
                    completedDates: [],
                  });
                  onClose();
                }}
                className="soft-btn-ghost !text-xs !px-2.5 !py-1.5"
                title="Duplicate event"
              >
                <Copy className="h-3.5 w-3.5" />
                Duplicate
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={isOccCompleted}
                onClick={() => {
                  onToggleComplete(activeEvent.id, occDate);
                  onClose();
                }}
                className="rounded-xl border !text-xs !px-3 !py-2 font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap hover:bg-[var(--surface-2)]"
                style={{
                  background: isOccCompleted ? 'var(--surface-2)' : 'var(--card)',
                  borderColor: 'var(--border)',
                  color: isOccCompleted ? 'var(--muted)' : 'var(--text)',
                }}
              >
                <Check className="h-3.5 w-3.5" />
                {isOccCompleted ? 'Mark incomplete' : 'Mark complete'}
              </button>
              <button
                type="button"
                onClick={() => setMode('edit')}
                className="soft-btn-primary !text-xs !px-3.5 !py-2 inline-flex items-center gap-1.5"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </button>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          {mode === 'create' && (
            <div
              role="tablist"
              aria-label="Entry type"
              className="grid grid-cols-2 gap-1 rounded-xl p-1"
              style={{ background: 'var(--surface-2)' }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={createTab === 'event'}
                onClick={() => {
                  setCreateTab('event');
                  if (error) setError('');
                }}
                className="flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium cursor-pointer transition-colors"
                style={{
                  background: createTab === 'event' ? 'var(--card)' : 'transparent',
                  color: createTab === 'event' ? 'var(--text)' : 'var(--muted)',
                  boxShadow:
                    createTab === 'event' ? '0 1px 2px rgba(0, 0, 0, 0.06)' : 'none',
                }}
              >
                <Calendar className="h-3.5 w-3.5" />
                Event
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={createTab === 'task'}
                onClick={() => {
                  setCreateTab('task');
                  if (error) setError('');
                }}
                className="flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium cursor-pointer transition-colors"
                style={{
                  background: createTab === 'task' ? 'var(--card)' : 'transparent',
                  color: createTab === 'task' ? 'var(--text)' : 'var(--muted)',
                  boxShadow:
                    createTab === 'task' ? '0 1px 2px rgba(0, 0, 0, 0.06)' : 'none',
                }}
              >
                <CheckSquare className="h-3.5 w-3.5" />
                Task
              </button>
            </div>
          )}

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
              Title
            </label>
            <input
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (error) setError('');
              }}
              placeholder={isCreatingTask ? 'Add task' : 'Add title'}
              className="soft-input w-full"
              autoFocus
            />
          </div>

          {isCreatingTask ? (
            <>
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                  Status
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {TASK_STATUS_OPTIONS.map((opt) => {
                    const active = taskStatus === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setTaskStatus(opt.value)}
                        className="flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium cursor-pointer transition-colors border"
                        style={{
                          background: active
                            ? 'color-mix(in srgb, var(--accent) 14%, var(--card))'
                            : 'var(--surface-2)',
                          borderColor: active ? 'var(--accent)' : 'transparent',
                          color: 'var(--text)',
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                    Due date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="soft-input w-full font-mono-num"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                      Due time
                    </label>
                    <label
                      className="inline-flex items-center gap-1.5 text-xs cursor-pointer"
                      style={{ color: 'var(--text)' }}
                    >
                      <input
                        type="checkbox"
                        checked={taskHasTime}
                        onChange={(e) => setTaskHasTime(e.target.checked)}
                        className="accent-[var(--accent)]"
                      />
                      Add time
                    </label>
                  </div>
                  <input
                    type="time"
                    value={time}
                    disabled={!taskHasTime}
                    onChange={(e) => setTime(e.target.value)}
                    className="soft-input w-full font-mono-num disabled:opacity-45"
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                  Calendar label
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {CALENDAR_LABELS.map((item) => {
                    const active = label === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setLabel(item.id)}
                        className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium cursor-pointer transition-colors border whitespace-nowrap"
                        style={{
                          background: active
                            ? `color-mix(in srgb, ${item.color} 18%, var(--card))`
                            : 'var(--surface-2)',
                          borderColor: active ? item.color : 'transparent',
                          color: 'var(--text)',
                        }}
                      >
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ background: item.color }}
                        />
                        <span className="truncate">{item.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                      Start time
                    </label>
                    <label
                      className="inline-flex items-center gap-1.5 text-xs cursor-pointer"
                      style={{ color: 'var(--text)' }}
                    >
                      <input
                        type="checkbox"
                        checked={allDay}
                        onChange={(e) => setAllDay(e.target.checked)}
                        className="accent-[var(--accent)]"
                      />
                      All day
                    </label>
                  </div>
                  <input
                    type="time"
                    value={time}
                    disabled={allDay}
                    onChange={(e) => setTime(e.target.value)}
                    className="soft-input w-full font-mono-num disabled:opacity-45"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                    Duration
                  </label>
                  <select
                    value={durationMinutes}
                    disabled={allDay}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="soft-input w-full disabled:opacity-45"
                  >
                    {DURATION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                    Repeat
                  </label>
                  <select
                    value={repeat}
                    onChange={(e) => {
                      const next = e.target.value as CalendarRepeatRule;
                      setRepeat(next);
                      if (next === 'none' && error) setError('');
                    }}
                    className="soft-input w-full"
                  >
                    <option value="none">Does not repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
              </div>

              {repeat !== 'none' && (
                <div
                  className="flex flex-col gap-2 rounded-xl p-3 border"
                  style={{
                    background: 'var(--surface-2)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="calendar-repeat-until"
                      className="text-xs font-medium"
                      style={{ color: 'var(--muted)' }}
                    >
                      Repeat until
                    </label>
                    <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      Optional
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {repeatPresets.map((preset) => {
                      const active =
                        preset.value === '' ? !repeatUntil : repeatUntil === preset.value;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setRepeatUntil(preset.value);
                            if (error) setError('');
                          }}
                          className="rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors border whitespace-nowrap"
                          style={{
                            background: active
                              ? 'color-mix(in srgb, var(--accent) 16%, var(--card))'
                              : 'var(--card)',
                            borderColor: active ? 'var(--accent)' : 'var(--border)',
                            color: active ? 'var(--text)' : 'var(--muted)',
                          }}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  <input
                    id="calendar-repeat-until"
                    type="date"
                    value={repeatUntil}
                    min={date || undefined}
                    onChange={(e) => {
                      setRepeatUntil(e.target.value);
                      if (error) setError('');
                    }}
                    className="soft-input w-full font-mono-num"
                  />

                  <div
                    className="flex items-center gap-1.5 text-[11px]"
                    style={{ color: 'var(--muted)' }}
                  >
                    <Repeat className="h-3 w-3 shrink-0" />
                    <span>
                      {repeatUntil
                        ? `Repeats ${repeat} until ${formattedShortDate(repeatUntil)}`
                        : `Repeats ${repeat} with no end date`}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                  Location (optional)
                </label>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Room, café, or video link"
                  className="soft-input w-full"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                  Notes (optional)
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Agenda, reminders, or context..."
                  rows={2}
                  className="soft-input w-full resize-none"
                />
              </div>
            </>
          )}

          {error && (
            <div className="text-xs font-medium" style={{ color: 'var(--bad, #dc2626)' }}>
              {error}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-1 text-xs" style={{ color: 'var(--muted)' }}>
              {isCreatingTask ? (
                <>
                  <CheckSquare className="h-3.5 w-3.5" />
                  <span>Syncs with Tasks</span>
                </>
              ) : (
                <>
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Local calendar</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onClose} className="soft-btn-ghost">
                Cancel
              </button>
              <button type="submit" className="soft-btn-primary">
                {mode === 'edit'
                  ? 'Save changes'
                  : isCreatingTask
                  ? 'Save task'
                  : 'Save event'}
              </button>
            </div>
          </div>
        </form>
      )}
    </AnimatedModal>
  );
};
