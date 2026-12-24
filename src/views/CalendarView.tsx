import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Plus,
  Repeat,
} from 'lucide-react';
import type { CalendarEvent } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import { pad, todayKey } from '../utils/helpers';
import type { CalendarOccurrence } from '../utils/calendar';
import {
  addDays,
  expandCalendarEvents,
  formatTime12,
  formatTimeRange,
  getCalendarLabel,
  parseDateKey,
  repeatLabel,
  toDateKey,
  weekDaysFor,
} from '../utils/calendar';
import {
  HeaderActions,
  HeaderGhostButton,
  HeaderPrimaryButton,
  HeaderViewSwitcher,
} from '../components/HeaderSlot';
import { CalendarTimeGrid } from '../components/CalendarTimeGrid';
import type { EventModalSeed } from '../components/CalendarEventModal';
import { CalendarEventModal } from '../components/CalendarEventModal';
import { softEase } from '../components/MotionPrimitives';

type CalViewMode = 'month' | 'week' | 'day' | 'agenda';

const DOW_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CalendarView: React.FC = () => {
  const {
    state,
    addEvent,
    updateEvent,
    excludeEventDate,
    toggleEventOccurrenceDone,
    deleteEvent,
    addTask,
    toggleTask,
    navigationTarget,
    clearNavigationTarget,
    toast,
  } = useSoftHour();

  const today = todayKey();
  const [viewMode, setViewMode] = useState<CalViewMode>('month');
  const [anchorDate, setAnchorDate] = useState<string>(today);
  const [direction, setDirection] = useState(1);
  const [dragDayTarget, setDragDayTarget] = useState<string | null>(null);
  const [modalSeed, setModalSeed] = useState<EventModalSeed | null>(null);

  useEffect(() => {
    if (!navigationTarget || navigationTarget.tab !== 'calendar' || navigationTarget.kind !== 'event') {
      return;
    }
    const { itemId, date, id } = navigationTarget;
    clearNavigationTarget(id);
    if (date) setAnchorDate(date);
    if (itemId) {
      const ev = state.events.find((e) => e.id === itemId);
      if (ev) {
        setModalSeed({
          mode: 'view',
          event: ev,
          occurrenceDate: date || ev.date,
        });
      }
    }
  }, [clearNavigationTarget, navigationTarget, state.events]);

  const anchorObj = useMemo(() => parseDateKey(anchorDate), [anchorDate]);
  const monthStartKey = `${anchorObj.getFullYear()}-${pad(anchorObj.getMonth() + 1)}-01`;
  const monthGridStart = addDays(monthStartKey, -parseDateKey(monthStartKey).getDay());
  const monthGridEnd = addDays(monthGridStart, 41); // 6 weeks full grid
  const weekDays = useMemo(() => weekDaysFor(anchorDate), [anchorDate]);

  const activeRange = useMemo(() => {
    if (viewMode === 'month') return { start: monthGridStart, end: monthGridEnd };
    if (viewMode === 'week') return { start: weekDays[0], end: weekDays[6] };
    if (viewMode === 'day') return { start: anchorDate, end: anchorDate };
    return { start: anchorDate, end: addDays(anchorDate, 60) };
  }, [viewMode, monthGridStart, monthGridEnd, weekDays, anchorDate]);

  const occurrences = useMemo(
    () =>
      expandCalendarEvents(state.events, activeRange.start, activeRange.end),
    [state.events, activeRange]
  );

  const stepRange = (delta: number) => {
    setDirection(delta);
    if (viewMode === 'month') {
      const next = new Date(anchorObj.getFullYear(), anchorObj.getMonth() + delta, 1);
      setAnchorDate(toDateKey(next));
    } else if (viewMode === 'week') {
      setAnchorDate(addDays(anchorDate, delta * 7));
    } else if (viewMode === 'day') {
      setAnchorDate(addDays(anchorDate, delta));
    } else {
      setAnchorDate(addDays(anchorDate, delta * 30));
    }
  };

  const jumpToday = () => {
    setAnchorDate(today);
  };

  const rangeTitle = useMemo(() => {
    if (viewMode === 'month') {
      return anchorObj.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    }
    if (viewMode === 'week') {
      const first = parseDateKey(weekDays[0]);
      const last = parseDateKey(weekDays[6]);
      if (first.getMonth() === last.getMonth()) {
        return `${first.toLocaleDateString(undefined, { month: 'long' })} ${first.getDate()}–${last.getDate()}, ${first.getFullYear()}`;
      }
      return `${first.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${last.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    if (viewMode === 'day') {
      return anchorObj.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    }
    return `Agenda from ${anchorObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
  }, [viewMode, anchorObj, weekDays]);

  const handleSaveEvent = (data: Omit<CalendarEvent, 'id'>, editId?: string) => {
    if (editId) {
      updateEvent(editId, data);
      toast('Event updated', 'good');
    } else {
      addEvent(data);
    }
  };

  const handleDropEvent = (
    eventId: string,
    targetDate: string,
    targetTime: string | null | undefined
  ) => {
    const target = state.events.find((e) => e.id === eventId);
    if (!target) return;
    const patch: Partial<Omit<CalendarEvent, 'id'>> = { date: targetDate };
    if (targetTime !== undefined) {
      patch.time = targetTime;
    }
    updateEvent(eventId, patch);
    toast(
      `Moved "${target.text}" to ${targetDate}${
        targetTime ? ` · ${formatTime12(targetTime)}` : targetTime === null ? ' (All day)' : ''
      }`,
      'good'
    );
  };

  const openCreateModal = (date = anchorDate, time: string | null = '09:00') => {
    setModalSeed({ mode: 'create', initialDate: date, initialTime: time });
  };

  const openEventModal = (occ: CalendarOccurrence) => {
    setModalSeed({
      mode: 'view',
      event: occ.source,
      occurrenceDate: occ.date,
    });
  };

  // Agenda grouped by date
  const agendaGroups = useMemo(() => {
    if (viewMode !== 'agenda') return [];
    const map = new Map<
      string,
      {
        events: CalendarOccurrence[];
        tasks: typeof state.tasks;
      }
    >();
    for (const occ of occurrences) {
      const bucket = map.get(occ.date) || { events: [], tasks: [] };
      bucket.events.push(occ);
      map.set(occ.date, bucket);
    }
    for (const t of state.tasks) {
      if (!t.deadlineDate) continue;
      if (t.deadlineDate < activeRange.start || t.deadlineDate > activeRange.end) continue;
      const bucket = map.get(t.deadlineDate) || { events: [], tasks: [] };
      bucket.tasks.push(t);
      map.set(t.deadlineDate, bucket);
    }
    for (const bucket of map.values()) {
      bucket.tasks.sort((a, b) => Number(Boolean(a.done)) - Number(Boolean(b.done)));
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, bucket]) => ({ date, ...bucket }));
  }, [viewMode, occurrences, state.tasks, activeRange]);

  const monthCells = useMemo(
    () => Array.from({ length: 42 }, (_, i) => addDays(monthGridStart, i)),
    [monthGridStart]
  );

  const selectedDayEvents = useMemo(
    () => occurrences.filter((o) => o.date === anchorDate),
    [occurrences, anchorDate]
  );
  const selectedDayTasks = useMemo(
    () =>
      state.tasks
        .filter((t) => t.deadlineDate === anchorDate)
        .sort((a, b) => Number(Boolean(a.done)) - Number(Boolean(b.done))),
    [state.tasks, anchorDate]
  );

  const liveModalSeed = useMemo<EventModalSeed | null>(() => {
    if (!modalSeed) return null;
    if (!modalSeed.event) return modalSeed;
    const fresh = state.events.find((e) => e.id === modalSeed.event?.id);
    if (!fresh) return null;
    return { ...modalSeed, event: fresh };
  }, [modalSeed, state.events]);

  return (
    <div className="flex flex-col gap-3">
      <HeaderViewSwitcher
        ariaLabel="Calendar view mode"
        value={viewMode}
        onChange={setViewMode}
        options={[
          { id: 'month', label: 'Month' },
          { id: 'week', label: 'Week' },
          { id: 'day', label: 'Day' },
          { id: 'agenda', label: 'Agenda' },
        ]}
      />
      <HeaderActions>
        <HeaderGhostButton
          label="Today"
          icon={<CalendarDays className="h-3.5 w-3.5" />}
          onClick={jumpToday}
          title="Jump to today"
        />
        <HeaderPrimaryButton
          label="Add event"
          icon={<Plus className="h-4 w-4" />}
          onClick={() => openCreateModal(anchorDate, '09:00')}
        />
      </HeaderActions>

      {/* Main Google Calendar-style workspace card */}
      <section className="soft-card overflow-hidden">
        {/* Slim range stepping bar */}
        <div
          className="flex items-center justify-between gap-2 px-3 py-2 border-b"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={() => stepRange(-1)}
              aria-label="Previous"
              className="grid h-8 w-8 place-items-center rounded-lg cursor-pointer transition-colors hover:bg-[var(--surface-2)] shrink-0"
              style={{ color: 'var(--text)' }}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => stepRange(1)}
              aria-label="Next"
              className="grid h-8 w-8 place-items-center rounded-lg cursor-pointer transition-colors hover:bg-[var(--surface-2)] shrink-0"
              style={{ color: 'var(--text)' }}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <h2
              className="md:hidden font-display text-sm font-bold tracking-tight truncate ml-1"
              style={{ color: 'var(--text)' }}
            >
              {rangeTitle}
            </h2>
          </div>
          <span
            className="hidden md:inline font-mono-num text-xs truncate"
            style={{ color: 'var(--muted)' }}
          >
            Click any date to add an event or task
          </span>
        </div>

        {/* Active view (full width) */}
        <div className="min-w-0">
            {viewMode === 'month' && (
              <div className="flex flex-col">
                <div
                  className="grid grid-cols-7 border-b"
                  style={{ borderColor: 'var(--border)' }}
                >
                  {DOW_SHORT.map((d) => (
                    <div
                      key={d}
                      className="py-2 text-center text-[11px] font-semibold"
                      style={{ color: 'var(--muted)' }}
                    >
                      {d}
                    </div>
                  ))}
                </div>

                <AnimatePresence mode="wait" custom={direction}>
                  <motion.div
                    key={`${anchorObj.getFullYear()}-${anchorObj.getMonth()}`}
                    custom={direction}
                    initial={{ opacity: 0, x: direction * 18 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: direction * -18 }}
                    transition={{ duration: 0.2, ease: softEase }}
                    className="grid grid-cols-7"
                  >
                    {monthCells.map((dKey, idx) => {
                      const dt = parseDateKey(dKey);
                      const inMonth = dt.getMonth() === anchorObj.getMonth();
                      const isToday = dKey === today;
                      const isSelected = dKey === anchorDate;
                      const isDrop = dragDayTarget === dKey;
                      const dayEvs = occurrences.filter((o) => o.date === dKey);
                      const dayTasks = state.tasks
                        .filter((t) => t.deadlineDate === dKey)
                        .sort((a, b) => Number(Boolean(a.done)) - Number(Boolean(b.done)));
                      const totalCount = dayEvs.length + dayTasks.length;

                      return (
                        <div
                          key={dKey}
                          onClick={() => setAnchorDate(dKey)}
                          onDoubleClick={() => openCreateModal(dKey, '09:00')}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (dragDayTarget !== dKey) setDragDayTarget(dKey);
                          }}
                          onDragLeave={() => {
                            if (isDrop) setDragDayTarget(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const eventId = e.dataTransfer.getData('text/plain');
                            setDragDayTarget(null);
                            if (eventId) handleDropEvent(eventId, dKey, undefined);
                          }}
                          className="min-h-[84px] sm:min-h-[104px] p-1 sm:p-1.5 flex flex-col gap-0.5 cursor-pointer transition-colors border-b border-r"
                          style={{
                            borderColor: 'color-mix(in srgb, var(--border) 75%, transparent)',
                            borderRightWidth: (idx + 1) % 7 === 0 ? 0 : 1,
                            background: isDrop
                              ? 'var(--accent-soft)'
                              : isSelected
                              ? 'color-mix(in srgb, var(--accent) 6%, var(--card))'
                              : !inMonth
                              ? 'color-mix(in srgb, var(--surface-2) 55%, transparent)'
                              : undefined,
                          }}
                        >
                          <div className="flex items-center justify-between mb-0.5">
                            <span
                              className="grid h-6 min-w-[24px] px-1 place-items-center rounded-full font-mono-num text-[11px] font-bold"
                              style={
                                isToday
                                  ? { background: 'var(--accent)', color: '#ffffff' }
                                  : {
                                      color: inMonth ? 'var(--text)' : 'var(--muted)',
                                      opacity: inMonth ? 1 : 0.65,
                                    }
                              }
                            >
                              {dt.getDate()}
                            </span>
                            {isSelected && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openCreateModal(dKey, '09:00');
                                }}
                                aria-label={`Add event on ${dKey}`}
                                className="hidden sm:grid h-5 w-5 place-items-center rounded hover:bg-[var(--surface-2)] cursor-pointer"
                                style={{ color: 'var(--muted)' }}
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            )}
                          </div>

                          {dayEvs.slice(0, 2).map((occ) => {
                            const lbl = getCalendarLabel(occ.source.label);
                            const done = occ.isCompleted;
                            return (
                              <button
                                key={occ.occurrenceKey}
                                type="button"
                                draggable
                                onDragStart={(e) => {
                                  e.dataTransfer.setData('text/plain', occ.eventId);
                                  e.dataTransfer.effectAllowed = 'move';
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEventModal(occ);
                                }}
                                className="w-full text-left rounded px-1 py-0.5 text-[10px] font-medium leading-tight truncate cursor-pointer flex items-center gap-1 transition-[filter,background-color,opacity] hover:brightness-95"
                                style={{
                                  background: done
                                    ? 'color-mix(in srgb, var(--surface-2) 82%, transparent)'
                                    : `color-mix(in srgb, ${lbl.color} 19%, var(--card))`,
                                  color: done ? 'var(--muted)' : 'var(--text)',
                                  opacity: done ? 0.68 : 1,
                                }}
                                title={`${done ? 'Completed · ' : ''}${occ.source.text}${occ.source.time ? ` · ${formatTime12(occ.source.time)}` : ''}`}
                              >
                                <span
                                  aria-hidden="true"
                                  className="h-1.5 w-1.5 rounded-full shrink-0"
                                  style={{ background: done ? 'var(--muted)' : lbl.color }}
                                />
                                <span className={`truncate ${done ? 'line-through' : ''}`}>
                                  {occ.source.text}
                                </span>
                              </button>
                            );
                          })}

                          {dayEvs.length < 2 &&
                            dayTasks.slice(0, 2 - dayEvs.length).map((t) => (
                              <div
                                key={t.id}
                                className="rounded px-1 py-0.5 text-[10px] leading-tight truncate flex items-center gap-1 transition-opacity"
                                style={{
                                  border: '1px dashed var(--border)',
                                  color: t.done ? 'var(--muted)' : 'var(--text)',
                                  opacity: t.done ? 0.62 : 1,
                                  background: t.done
                                    ? 'color-mix(in srgb, var(--surface-2) 70%, transparent)'
                                    : undefined,
                                }}
                                title={`${t.done ? 'Completed task' : 'Task deadline'}: ${t.text}`}
                              >
                                <button
                                  type="button"
                                  aria-pressed={t.done}
                                  aria-label={
                                    t.done ? `Mark "${t.text}" as incomplete` : `Mark "${t.text}" as done`
                                  }
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleTask(t.id);
                                  }}
                                  className="grid h-3 w-3 shrink-0 place-items-center rounded-[3px] border cursor-pointer transition-colors hover:border-[var(--accent)]"
                                  style={{
                                    borderColor: t.done ? 'var(--muted)' : 'var(--muted)',
                                    background: t.done ? 'var(--muted)' : 'transparent',
                                    color: '#ffffff',
                                  }}
                                >
                                  {t.done && <Check className="h-2 w-2" strokeWidth={3.5} />}
                                </button>
                                <span
                                  className={`truncate ${t.done ? 'line-through' : ''}`}
                                >
                                  {t.text}
                                </span>
                              </div>
                            ))}

                          {totalCount > 2 && (
                            <span
                              className="font-mono-num text-[10px] px-1 mt-0.5"
                              style={{ color: 'var(--muted)' }}
                            >
                              +{totalCount - 2} more
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </motion.div>
                </AnimatePresence>
              </div>
            )}

            {viewMode === 'week' && (
              <CalendarTimeGrid
                days={weekDays}
                today={today}
                occurrences={occurrences}
                tasks={state.tasks}
                showTasks
                onSelectEvent={openEventModal}
                onSlotClick={(d, t) => openCreateModal(d, t)}
                onDropEvent={handleDropEvent}
                onToggleTask={toggleTask}
              />
            )}

            {viewMode === 'day' && (
              <CalendarTimeGrid
                days={[anchorDate]}
                today={today}
                occurrences={occurrences}
                tasks={state.tasks}
                showTasks
                onSelectEvent={openEventModal}
                onSlotClick={(d, t) => openCreateModal(d, t)}
                onDropEvent={handleDropEvent}
                onToggleTask={toggleTask}
              />
            )}

            {viewMode === 'agenda' && (
              <div className="p-4 sm:p-5">
                {agendaGroups.length > 0 ? (
                  <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border)' }}>
                    {agendaGroups.map((group) => {
                      const dt = parseDateKey(group.date);
                      const isToday = group.date === today;
                      return (
                        <div
                          key={group.date}
                          className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start gap-2.5 sm:gap-5"
                          style={{ borderColor: 'var(--border)' }}
                        >
                          <div className="sm:w-36 shrink-0 flex sm:flex-col items-baseline sm:items-start gap-2 sm:gap-0.5">
                            <span
                              className="font-mono-num text-xs font-bold"
                              style={{ color: isToday ? 'var(--accent)' : 'var(--text)' }}
                            >
                              {isToday
                                ? 'Today'
                                : dt.toLocaleDateString(undefined, {
                                    weekday: 'short',
                                    month: 'short',
                                    day: 'numeric',
                                  })}
                            </span>
                            <span className="font-mono-num text-[11px]" style={{ color: 'var(--muted)' }}>
                              {group.date}
                            </span>
                          </div>

                          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                            {group.events.map((occ) => {
                              const lbl = getCalendarLabel(occ.source.label);
                              const done = occ.isCompleted;
                              return (
                                <button
                                  key={occ.occurrenceKey}
                                  type="button"
                                  onClick={() => openEventModal(occ)}
                                  className="w-full text-left flex items-start justify-between gap-3 rounded-xl px-3 py-2 cursor-pointer transition-[background-color,opacity] hover:bg-[var(--surface-2)]"
                                  style={{
                                    background: done ? 'var(--surface-2)' : undefined,
                                    opacity: done ? 0.72 : 1,
                                  }}
                                >
                                  <div className="flex items-start gap-2.5 min-w-0">
                                    <span
                                      aria-hidden="true"
                                      className="mt-1.5 h-2.5 w-2.5 rounded-full shrink-0"
                                      style={{ background: done ? 'var(--muted)' : lbl.color }}
                                    />
                                    <div className="min-w-0">
                                      <div
                                        className={`text-sm font-semibold truncate ${
                                          done ? 'line-through' : ''
                                        }`}
                                        style={{ color: done ? 'var(--muted)' : 'var(--text)' }}
                                      >
                                        {occ.source.text}
                                      </div>
                                      <div
                                        className="text-xs mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5"
                                        style={{ color: 'var(--muted)' }}
                                      >
                                        <span>{done ? `Completed · ${lbl.name}` : lbl.name}</span>
                                        {occ.isRecurringInstance && (
                                          <span className="inline-flex items-center gap-1">
                                            · <Repeat className="h-3 w-3" /> {repeatLabel(occ.source.repeat)}
                                          </span>
                                        )}
                                        {occ.source.location && (
                                          <span className="inline-flex items-center gap-1">
                                            · <MapPin className="h-3 w-3" /> {occ.source.location}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                  <span
                                    className={`font-mono-num text-xs shrink-0 pt-0.5 ${
                                      done ? 'line-through' : ''
                                    }`}
                                    style={{ color: 'var(--muted)' }}
                                  >
                                    {occ.source.time
                                      ? formatTimeRange(occ.source.time, occ.source.durationMinutes)
                                      : 'All day'}
                                  </span>
                                </button>
                              );
                            })}

                            {group.tasks.map((t) => (
                              <div
                                key={t.id}
                                className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 transition-opacity"
                                style={{
                                  background: 'var(--surface-2)',
                                  opacity: t.done ? 0.65 : 1,
                                }}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <button
                                    type="button"
                                    aria-pressed={t.done}
                                    onClick={() => toggleTask(t.id)}
                                    aria-label={
                                      t.done ? `Mark "${t.text}" as incomplete` : `Mark "${t.text}" as done`
                                    }
                                    className="grid h-4.5 w-4.5 shrink-0 place-items-center rounded-md border-2 cursor-pointer transition-colors hover:border-[var(--accent)]"
                                    style={{
                                      borderColor: t.done ? 'var(--muted)' : 'var(--border)',
                                      background: t.done ? 'var(--muted)' : 'transparent',
                                      color: '#ffffff',
                                    }}
                                  >
                                    {t.done && <Check className="h-3 w-3" strokeWidth={3} />}
                                  </button>
                                  <div className="min-w-0">
                                    <div
                                      className={`text-sm font-medium truncate transition-colors ${
                                        t.done ? 'line-through' : ''
                                      }`}
                                      style={{ color: t.done ? 'var(--muted)' : 'var(--text)' }}
                                    >
                                      {t.text}
                                    </div>
                                    <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                                      {t.done ? 'Completed' : 'Task deadline'}
                                    </div>
                                  </div>
                                </div>
                                <span
                                  className={`font-mono-num text-xs shrink-0 ${t.done ? 'line-through' : ''}`}
                                  style={{ color: 'var(--muted)' }}
                                >
                                  {t.deadlineTime ? formatTime12(t.deadlineTime) : 'Due'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-10 text-center flex flex-col items-center gap-2.5">
                    <p className="text-sm" style={{ color: 'var(--muted)' }}>
                      No events
                    </p>
                    <button
                      type="button"
                      onClick={() => openCreateModal(anchorDate, '09:00')}
                      className="soft-btn-primary text-xs"
                    >
                      Schedule an event
                    </button>
                  </div>
                )}
              </div>
            )}
        </div>
      </section>

      {/* Selected day detail strip under Month view */}
      {viewMode === 'month' && (
        <section className="soft-card p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="section-label">
                {anchorDate === today ? 'Today' : parseDateKey(anchorDate).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
              </h2>
              <p className="font-mono-num text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                {selectedDayEvents.length + selectedDayTasks.length} scheduled
              </p>
            </div>
            <button
              type="button"
              onClick={() => openCreateModal(anchorDate, '09:00')}
              className="soft-btn-ghost !text-xs !px-3 !py-1.5 inline-flex items-center gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              Add here
            </button>
          </div>

          {selectedDayEvents.length > 0 || selectedDayTasks.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {selectedDayEvents.map((occ) => {
                const lbl = getCalendarLabel(occ.source.label);
                const done = occ.isCompleted;
                return (
                  <button
                    key={occ.occurrenceKey}
                    type="button"
                    onClick={() => openEventModal(occ)}
                    className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left cursor-pointer transition-[background-color,opacity,border-color,filter] hover:brightness-97 border"
                    style={{
                      background: done
                        ? 'var(--surface-2)'
                        : `color-mix(in srgb, ${lbl.color} 12%, var(--card))`,
                      borderColor: done
                        ? 'var(--border)'
                        : `color-mix(in srgb, ${lbl.color} 32%, transparent)`,
                      opacity: done ? 0.72 : 1,
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ background: done ? 'var(--muted)' : lbl.color }}
                      />
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-semibold truncate ${
                            done ? 'line-through' : ''
                          }`}
                          style={{ color: done ? 'var(--muted)' : 'var(--text)' }}
                        >
                          {occ.source.text}
                        </div>
                        <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                          {done ? `Completed · ${lbl.name}` : lbl.name}
                          {occ.source.location ? ` · ${occ.source.location}` : ''}
                          {occ.isRecurringInstance ? ' · Repeats' : ''}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`font-mono-num text-xs shrink-0 ${done ? 'line-through' : ''}`}
                      style={{ color: 'var(--muted)' }}
                    >
                      {occ.source.time ? formatTime12(occ.source.time) : 'All day'}
                    </span>
                  </button>
                );
              })}

              {selectedDayTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 border transition-opacity"
                  style={{
                    borderColor: 'var(--border)',
                    background: 'var(--surface-2)',
                    opacity: t.done ? 0.65 : 1,
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      aria-pressed={t.done}
                      onClick={() => toggleTask(t.id)}
                      aria-label={
                        t.done ? `Mark "${t.text}" as incomplete` : `Mark "${t.text}" as done`
                      }
                      className="grid h-4.5 w-4.5 shrink-0 place-items-center rounded-md border-2 cursor-pointer transition-colors hover:border-[var(--accent)]"
                      style={{
                        borderColor: t.done ? 'var(--muted)' : 'var(--border)',
                        background: t.done ? 'var(--muted)' : 'transparent',
                        color: '#ffffff',
                      }}
                    >
                      {t.done && <Check className="h-3 w-3" strokeWidth={3} />}
                    </button>
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-medium truncate transition-colors ${
                          t.done ? 'line-through' : ''
                        }`}
                        style={{ color: t.done ? 'var(--muted)' : 'var(--text)' }}
                      >
                        {t.text}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        {t.done ? 'Completed' : 'Task deadline'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-mono-num text-xs shrink-0 ${t.done ? 'line-through' : ''}`}
                    style={{ color: 'var(--muted)' }}
                  >
                    {t.deadlineTime ? formatTime12(t.deadlineTime) : 'Due'}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm py-2" style={{ color: 'var(--muted)' }}>
              No events
            </p>
          )}
        </section>
      )}

      <CalendarEventModal
        seed={liveModalSeed}
        onClose={() => setModalSeed(null)}
        onSave={handleSaveEvent}
        onSaveTask={(title, opts) => addTask(title, opts)}
        onDuplicate={(data) => addEvent(data)}
        onToggleComplete={toggleEventOccurrenceDone}
        onDeleteSeries={(id) => {
          deleteEvent(id);
          toast('Event deleted');
        }}
        onExcludeOccurrence={(id, d) => excludeEventDate(id, d)}
      />
    </div>
  );
};
