import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Repeat } from 'lucide-react';
import type { Task } from '../types/softhour';
import type { CalendarOccurrence } from '../utils/calendar';
import {
  formatTime12,
  getCalendarLabel,
  layoutDayTimedEvents,
  minutesToTime,
  parseDateKey,
  timeToMinutes,
} from '../utils/calendar';
import { pad } from '../utils/helpers';

const HOUR_HEIGHT = 56; // px per hour

interface CalendarTimeGridProps {
  days: string[]; // 7 for Week, 1 for Day
  today: string;
  occurrences: CalendarOccurrence[];
  tasks: Task[];
  showTasks: boolean;
  onSelectEvent: (occ: CalendarOccurrence) => void;
  onSlotClick: (date: string, time: string | null) => void;
  onDropEvent: (eventId: string, targetDate: string, targetTime: string | null) => void;
  onToggleTask: (taskId: string) => void;
}

export const CalendarTimeGrid: React.FC<CalendarTimeGridProps> = ({
  days,
  today,
  occurrences,
  tasks,
  showTasks,
  onSelectEvent,
  onSlotClick,
  onDropEvent,
  onToggleTask,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [nowMin, setNowMin] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });
  const [dragTarget, setDragTarget] = useState<{ date: string; minutes: number | null } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      const d = new Date();
      setNowMin(d.getHours() * 60 + d.getMinutes());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Determine hour range: default 6:00–23:00, auto-extend if events occur earlier/later
  const { startHour, endHour } = useMemo(() => {
    let minH = 6;
    let maxH = 23;
    for (const occ of occurrences) {
      if (!occ.source.time) continue;
      const m = timeToMinutes(occ.source.time);
      const h = Math.floor(m / 60);
      const endH = Math.ceil((m + (occ.source.durationMinutes || 60)) / 60);
      if (h < minH) minH = Math.max(0, h);
      if (endH > maxH) maxH = Math.min(24, endH);
    }
    return { startHour: minH, endHour: maxH };
  }, [occurrences]);

  const hours = useMemo(
    () => Array.from({ length: endHour - startHour }, (_, i) => startHour + i),
    [startHour, endHour]
  );

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const focusMin = days.includes(today) ? Math.max(startHour * 60, nowMin - 90) : 8 * 60;
    const topPx = ((focusMin - startHour * 60) / 60) * HOUR_HEIGHT;
    el.scrollTop = Math.max(0, topPx);
    // Scroll once when switching day count/range
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days.length, days[0]]);

  const isWeek = days.length > 1;
  const totalHeight = hours.length * HOUR_HEIGHT;

  const formatHour = (h: number) => {
    if (h === 0) return '12 AM';
    if (h === 12) return '12 PM';
    return h < 12 ? `${h} AM` : `${h - 12} PM`;
  };

  const handleDragStart = (e: React.DragEvent, occ: CalendarOccurrence) => {
    e.dataTransfer.setData('text/plain', occ.eventId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleColumnDragOver = (e: React.DragEvent, date: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
    const y = Math.max(0, Math.min(totalHeight - 15, e.clientY - rect.top));
    const rawMin = startHour * 60 + (y / HOUR_HEIGHT) * 60;
    const snapped = Math.round(rawMin / 30) * 30;
    if (!dragTarget || dragTarget.date !== date || dragTarget.minutes !== snapped) {
      setDragTarget({ date, minutes: snapped });
    }
  };

  const handleColumnDrop = (e: React.DragEvent, date: string) => {
    e.preventDefault();
    const eventId = e.dataTransfer.getData('text/plain');
    const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
    const y = Math.max(0, Math.min(totalHeight - 15, e.clientY - rect.top));
    const rawMin = startHour * 60 + (y / HOUR_HEIGHT) * 60;
    const snapped = Math.round(rawMin / 30) * 30;
    setDragTarget(null);
    if (eventId) {
      onDropEvent(eventId, date, minutesToTime(snapped));
    }
  };

  const handleAllDayDrop = (e: React.DragEvent, date: string) => {
    e.preventDefault();
    const eventId = e.dataTransfer.getData('text/plain');
    setDragTarget(null);
    if (eventId) {
      onDropEvent(eventId, date, null);
    }
  };

  return (
    <div className="flex flex-col border-t" style={{ borderColor: 'var(--border)' }}>
      {/* Horizontal overflow wrapper on narrow screens for Week view */}
      <div className="overflow-x-auto">
        <div className={isWeek ? 'min-w-[680px]' : 'w-full'}>
          {/* Column day headers */}
          <div
            className="grid border-b"
            style={{
              gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))`,
              borderColor: 'var(--border)',
            }}
          >
            <div className="h-14" />
            {days.map((dKey) => {
              const dt = parseDateKey(dKey);
              const isToday = dKey === today;
              return (
                <button
                  key={dKey}
                  type="button"
                  onClick={() => onSlotClick(dKey, '09:00')}
                  className="h-14 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors hover:bg-[var(--surface-2)] border-l"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span
                    className="text-[11px] font-medium"
                    style={{ color: isToday ? 'var(--accent)' : 'var(--muted)' }}
                  >
                    {dt.toLocaleDateString(undefined, { weekday: 'short' })}
                  </span>
                  <span
                    className="grid h-7 w-7 place-items-center rounded-full font-mono-num text-sm font-bold"
                    style={
                      isToday
                        ? { background: 'var(--accent)', color: '#ffffff' }
                        : { color: 'var(--text)' }
                    }
                  >
                    {dt.getDate()}
                  </span>
                </button>
              );
            })}
          </div>

          {/* All-day & Task deadlines strip */}
          <div
            className="grid border-b"
            style={{
              gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))`,
              borderColor: 'var(--border)',
              background: 'var(--surface-2)',
            }}
          >
            <div
              className="flex items-center justify-end pr-2 text-[10px] font-medium py-1.5"
              style={{ color: 'var(--muted)' }}
            >
              All day
            </div>
            {days.map((dKey) => {
              const allDayEvs = occurrences.filter((o) => o.date === dKey && !o.source.time);
              const dayTasks = showTasks
                ? tasks
                    .filter((t) => t.deadlineDate === dKey)
                    .sort((a, b) => Number(Boolean(a.done)) - Number(Boolean(b.done)))
                : [];
              const isDrop = dragTarget?.date === dKey && dragTarget.minutes === null;
              return (
                <div
                  key={dKey}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragTarget({ date: dKey, minutes: null });
                  }}
                  onDragLeave={() => {
                    if (isDrop) setDragTarget(null);
                  }}
                  onDrop={(e) => handleAllDayDrop(e, dKey)}
                  onClick={(e) => {
                    if (e.target === e.currentTarget) onSlotClick(dKey, null);
                  }}
                  className="min-h-[34px] p-1 flex flex-col gap-1 border-l transition-colors"
                  style={{
                    borderColor: 'var(--border)',
                    background: isDrop ? 'var(--accent-soft)' : undefined,
                  }}
                >
                  {allDayEvs.map((occ) => {
                    const lbl = getCalendarLabel(occ.source.label);
                    const done = occ.isCompleted;
                    return (
                      <button
                        key={occ.occurrenceKey}
                        type="button"
                        draggable
                        onDragStart={(e) => handleDragStart(e, occ)}
                        onClick={() => onSelectEvent(occ)}
                        className="text-left rounded-md px-1.5 py-0.5 text-[11px] font-medium truncate cursor-pointer flex items-center gap-1 transition-[background-color,opacity,border-color]"
                        style={{
                          background: done
                            ? 'color-mix(in srgb, var(--surface-2) 85%, var(--card))'
                            : `color-mix(in srgb, ${lbl.color} 20%, var(--card))`,
                          color: done ? 'var(--muted)' : 'var(--text)',
                          border: done
                            ? '1px solid var(--border)'
                            : `1px solid color-mix(in srgb, ${lbl.color} 42%, transparent)`,
                          opacity: done ? 0.72 : 1,
                        }}
                        title={`${done ? 'Completed · ' : ''}${occ.source.text} (All day)`}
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
                  {dayTasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[11px] truncate transition-opacity"
                      style={{
                        background: t.done ? 'var(--surface-2)' : 'var(--card)',
                        border: '1px dashed var(--border)',
                        color: t.done ? 'var(--muted)' : 'var(--text)',
                        opacity: t.done ? 0.65 : 1,
                      }}
                    >
                      <button
                        type="button"
                        aria-pressed={t.done}
                        onClick={() => onToggleTask(t.id)}
                        aria-label={
                          t.done ? `Mark "${t.text}" as incomplete` : `Mark "${t.text}" as done`
                        }
                        className="grid h-3.5 w-3.5 shrink-0 place-items-center rounded border cursor-pointer transition-colors hover:border-[var(--accent)]"
                        style={{
                          borderColor: 'var(--muted)',
                          background: t.done ? 'var(--muted)' : 'transparent',
                          color: '#ffffff',
                        }}
                      >
                        {t.done && <Check className="h-2.5 w-2.5" strokeWidth={3.2} />}
                      </button>
                      <span className={`truncate ${t.done ? 'line-through' : ''}`}>
                        {t.text}
                      </span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>

          {/* Scrollable hourly grid */}
          <div
            ref={scrollRef}
            className="overflow-y-auto relative"
            style={{ maxHeight: '560px' }}
          >
            <div
              className="grid relative"
              style={{
                gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))`,
                height: `${totalHeight}px`,
              }}
            >
              {/* Time axis */}
              <div className="relative select-none">
                {hours.map((h, idx) => (
                  <div
                    key={h}
                    className="absolute right-2 font-mono-num text-[10px]"
                    style={{
                      top: `${idx === 0 ? 2 : idx * HOUR_HEIGHT - 7}px`,
                      color: 'var(--muted)',
                    }}
                  >
                    {idx === 0 ? '' : formatHour(h)}
                  </div>
                ))}
              </div>

              {/* Day columns */}
              {days.map((dKey) => {
                const isToday = dKey === today;
                const dayOccs = occurrences.filter((o) => o.date === dKey && o.source.time);
                const positioned = layoutDayTimedEvents(dayOccs);
                const showNowLine =
                  isToday && nowMin >= startHour * 60 && nowMin <= endHour * 60;
                const nowTop = ((nowMin - startHour * 60) / 60) * HOUR_HEIGHT;

                return (
                  <div
                    key={dKey}
                    onDragOver={(e) => handleColumnDragOver(e, dKey)}
                    onDragLeave={() => {
                      if (dragTarget?.date === dKey) setDragTarget(null);
                    }}
                    onDrop={(e) => handleColumnDrop(e, dKey)}
                    className="relative border-l"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    {/* Clickable hour slots */}
                    {hours.map((h, idx) => (
                      <button
                        key={h}
                        type="button"
                        aria-label={`Add event on ${dKey} at ${formatHour(h)}`}
                        onClick={() => onSlotClick(dKey, `${pad(h)}:00`)}
                        className="absolute inset-x-0 cursor-pointer border-b transition-colors hover:bg-[var(--surface-2)]/65"
                        style={{
                          top: `${idx * HOUR_HEIGHT}px`,
                          height: `${HOUR_HEIGHT}px`,
                          borderColor: 'color-mix(in srgb, var(--border) 65%, transparent)',
                        }}
                      />
                    ))}

                    {/* Drag drop ghost slot */}
                    {dragTarget && dragTarget.date === dKey && dragTarget.minutes !== null && (
                      <div
                        className="pointer-events-none absolute inset-x-1 rounded-lg border-2 border-dashed z-20"
                        style={{
                          top: `${((dragTarget.minutes - startHour * 60) / 60) * HOUR_HEIGHT}px`,
                          height: `${HOUR_HEIGHT}px`,
                          borderColor: 'var(--accent)',
                          background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
                        }}
                      >
                        <span
                          className="font-mono-num text-[10px] font-semibold px-1.5 py-0.5 inline-block"
                          style={{ color: 'var(--accent)' }}
                        >
                          {formatTime12(minutesToTime(dragTarget.minutes))}
                        </span>
                      </div>
                    )}

                    {/* Current time indicator */}
                    {showNowLine && (
                      <div
                        className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                        style={{ top: `${nowTop}px` }}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full -ml-1.5 shrink-0"
                          style={{ background: '#dc2626' }}
                        />
                        <span className="h-[1.5px] flex-1" style={{ background: '#dc2626' }} />
                      </div>
                    )}

                    {/* Positioned timed event blocks */}
                    {positioned.map(({ occ, startMin, endMin, col, cols }) => {
                      const top = Math.max(0, ((startMin - startHour * 60) / 60) * HOUR_HEIGHT);
                      const height = Math.max(24, ((endMin - startMin) / 60) * HOUR_HEIGHT - 2);
                      const lbl = getCalendarLabel(occ.source.label);
                      const done = occ.isCompleted;
                      const widthPct = 100 / cols;
                      const leftPct = col * widthPct;
                      return (
                        <button
                          key={occ.occurrenceKey}
                          type="button"
                          draggable
                          onDragStart={(e) => handleDragStart(e, occ)}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectEvent(occ);
                          }}
                          className="absolute rounded-lg px-2 py-1 text-left overflow-hidden cursor-pointer z-10 transition-[filter,transform,background-color,opacity,border-color] hover:brightness-95 active:scale-[0.99] border"
                          style={{
                            top: `${top + 1}px`,
                            height: `${height}px`,
                            left: `calc(${leftPct}% + 2px)`,
                            width: `calc(${widthPct}% - 4px)`,
                            background: done
                              ? 'color-mix(in srgb, var(--surface-2) 90%, var(--card))'
                              : `color-mix(in srgb, ${lbl.color} 20%, var(--card))`,
                            borderColor: done
                              ? 'var(--border)'
                              : `color-mix(in srgb, ${lbl.color} 45%, transparent)`,
                            color: done ? 'var(--muted)' : 'var(--text)',
                            opacity: done ? 0.74 : 1,
                          }}
                          title={`${done ? 'Completed · ' : ''}${occ.source.text} · ${formatTime12(occ.source.time)}`}
                        >
                          <div className="flex items-center gap-1 min-w-0">
                            <span
                              aria-hidden="true"
                              className="h-1.5 w-1.5 rounded-full shrink-0"
                              style={{ background: done ? 'var(--muted)' : lbl.color }}
                            />
                            <span
                              className={`text-[11px] font-semibold leading-tight truncate ${
                                done ? 'line-through' : ''
                              }`}
                            >
                              {occ.source.text}
                            </span>
                            {occ.isRecurringInstance && (
                              <Repeat className="h-2.5 w-2.5 shrink-0 opacity-70" />
                            )}
                          </div>
                          {height >= 36 && (
                            <div
                              className={`font-mono-num text-[10px] leading-tight mt-0.5 truncate ${
                                done ? 'line-through' : ''
                              }`}
                              style={{ color: 'var(--muted)' }}
                            >
                              {formatTime12(occ.source.time)}
                              {occ.source.location ? ` · ${occ.source.location}` : ''}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
