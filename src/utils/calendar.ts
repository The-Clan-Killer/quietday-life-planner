import type { CalendarEvent, CalendarLabelDef, CalendarLabelId } from '../types/softhour';
import { CALENDAR_LABELS } from '../types/softhour';
import { pad } from './helpers';

export interface CalendarOccurrence {
  eventId: string;
  occurrenceKey: string; // `${eventId}__${date}`
  date: string; // YYYY-MM-DD of this occurrence
  source: CalendarEvent;
  isRecurringInstance: boolean;
  isCompleted: boolean;
}

export function getCalendarLabel(id?: CalendarLabelId): CalendarLabelDef {
  return CALENDAR_LABELS.find((l) => l.id === id) || CALENDAR_LABELS[0];
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(key: string, delta: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export function startOfWeekKey(key: string): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() - d.getDay());
  return toDateKey(d);
}

export function weekDaysFor(anchorKey: string): string[] {
  const start = startOfWeekKey(anchorKey);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function timeToMinutes(t: string | null | undefined): number {
  if (!t) return 0;
  const [hh, mm] = t.split(':').map(Number);
  if (!Number.isFinite(hh)) return 0;
  return Math.max(0, Math.min(23 * 60 + 59, hh * 60 + (Number.isFinite(mm) ? mm : 0)));
}

export function minutesToTime(total: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 45, Math.round(total)));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${pad(hh)}:${pad(mm)}`;
}

export function formatTime12(t: string | null | undefined): string {
  if (!t) return 'All day';
  const [hhStr, mmStr] = t.split(':');
  const hh = parseInt(hhStr || '0', 10);
  const mm = parseInt(mmStr || '0', 10);
  if (!Number.isFinite(hh)) return t;
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return mm === 0 ? `${h12} ${suffix}` : `${h12}:${pad(mm)} ${suffix}`;
}

export function formatTimeRange(time: string | null, durationMinutes = 60): string {
  if (!time) return 'All day';
  const startM = timeToMinutes(time);
  const endM = Math.min(24 * 60 - 1, startM + Math.max(15, durationMinutes));
  return `${formatTime12(time)} – ${formatTime12(minutesToTime(endM))}`;
}

export function formatDurationLabel(mins = 60): string {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const r = mins % 60;
  return r === 0 ? `${h}h` : `${h}h ${r}m`;
}

export function repeatLabel(repeat?: CalendarEvent['repeat']): string {
  switch (repeat) {
    case 'daily':
      return 'Repeats daily';
    case 'weekly':
      return 'Repeats weekly';
    case 'monthly':
      return 'Repeats monthly';
    default:
      return '';
  }
}

/**
 * Expands single and recurring calendar events within [rangeStart, rangeEnd] (inclusive).
 * Skips any occurrence listed in `excludedDates` or outside `repeatUntil`.
 */
export function expandCalendarEvents(
  events: CalendarEvent[],
  rangeStart: string,
  rangeEnd: string,
  visibleLabels?: Record<CalendarLabelId, boolean>
): CalendarOccurrence[] {
  const out: CalendarOccurrence[] = [];
  const startD = parseDateKey(rangeStart);
  const endD = parseDateKey(rangeEnd);

  for (const ev of events) {
    const labelId: CalendarLabelId = ev.label || 'personal';
    if (visibleLabels && visibleLabels[labelId] === false) continue;

    const repeat = ev.repeat || 'none';
    const excluded = new Set(ev.excludedDates || []);
    const completed = new Set(ev.completedDates || []);
    const untilKey = ev.repeatUntil || null;

    if (repeat === 'none') {
      if (ev.date >= rangeStart && ev.date <= rangeEnd && !excluded.has(ev.date)) {
        out.push({
          eventId: ev.id,
          occurrenceKey: `${ev.id}__${ev.date}`,
          date: ev.date,
          source: ev,
          isRecurringInstance: false,
          isCompleted: completed.has(ev.date),
        });
      }
      continue;
    }

    const baseD = parseDateKey(ev.date);
    if (baseD > endD) continue;
    if (untilKey && untilKey < rangeStart) continue;

    const hardEnd = untilKey && untilKey < rangeEnd ? parseDateKey(untilKey) : endD;

    if (repeat === 'daily') {
      const cur = new Date(baseD);
      if (cur < startD) {
        const diffDays = Math.floor((startD.getTime() - cur.getTime()) / 864e5);
        cur.setDate(cur.getDate() + Math.max(0, diffDays));
      }
      let guard = 0;
      while (cur <= hardEnd && guard < 400) {
        const k = toDateKey(cur);
        if (k >= rangeStart && k <= rangeEnd && !excluded.has(k)) {
          out.push({
            eventId: ev.id,
            occurrenceKey: `${ev.id}__${k}`,
            date: k,
            source: ev,
            isRecurringInstance: true,
            isCompleted: completed.has(k),
          });
        }
        cur.setDate(cur.getDate() + 1);
        guard++;
      }
    } else if (repeat === 'weekly') {
      const cur = new Date(baseD);
      if (cur < startD) {
        const diffDays = Math.floor((startD.getTime() - cur.getTime()) / 864e5);
        const weeksToSkip = Math.max(0, Math.floor(diffDays / 7));
        cur.setDate(cur.getDate() + weeksToSkip * 7);
      }
      let guard = 0;
      while (cur <= hardEnd && guard < 120) {
        const k = toDateKey(cur);
        if (k >= rangeStart && k <= rangeEnd && !excluded.has(k)) {
          out.push({
            eventId: ev.id,
            occurrenceKey: `${ev.id}__${k}`,
            date: k,
            source: ev,
            isRecurringInstance: true,
            isCompleted: completed.has(k),
          });
        }
        cur.setDate(cur.getDate() + 7);
        guard++;
      }
    } else if (repeat === 'monthly') {
      const anchorDay = baseD.getDate();
      let y = startD.getFullYear();
      let m = startD.getMonth();
      const baseYm = baseD.getFullYear() * 12 + baseD.getMonth();
      if (y * 12 + m < baseYm) {
        y = baseD.getFullYear();
        m = baseD.getMonth();
      }
      let guard = 0;
      while (guard < 36) {
        const maxDay = new Date(y, m + 1, 0).getDate();
        const occDate = new Date(y, m, Math.min(anchorDay, maxDay));
        if (occDate > hardEnd) break;
        if (occDate >= baseD) {
          const k = toDateKey(occDate);
          if (k >= rangeStart && k <= rangeEnd && !excluded.has(k)) {
            out.push({
              eventId: ev.id,
              occurrenceKey: `${ev.id}__${k}`,
              date: k,
              source: ev,
              isRecurringInstance: true,
              isCompleted: completed.has(k),
            });
          }
        }
        m++;
        if (m > 11) {
          m = 0;
          y++;
        }
        guard++;
      }
    }
  }

  return out.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.source.time ? 1 : 0) - (b.source.time ? 1 : 0) ||
      (a.source.time || '').localeCompare(b.source.time || '')
  );
}

/**
 * Simple overlap layout for timed events inside a single day column.
 * Assigns column index and total columns so side-by-side blocks never obscure each other.
 */
export interface PositionedOccurrence {
  occ: CalendarOccurrence;
  startMin: number;
  endMin: number;
  col: number;
  cols: number;
}

export function layoutDayTimedEvents(items: CalendarOccurrence[]): PositionedOccurrence[] {
  const mapped = items
    .filter((i) => Boolean(i.source.time))
    .map((occ) => {
      const startMin = timeToMinutes(occ.source.time);
      const dur = Math.max(20, occ.source.durationMinutes || 60);
      return { occ, startMin, endMin: Math.min(24 * 60, startMin + dur) };
    })
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  const clusters: (typeof mapped)[] = [];
  for (const item of mapped) {
    const lastCluster = clusters[clusters.length - 1];
    if (!lastCluster) {
      clusters.push([item]);
      continue;
    }
    const maxEnd = Math.max(...lastCluster.map((c) => c.endMin));
    if (item.startMin < maxEnd) {
      lastCluster.push(item);
    } else {
      clusters.push([item]);
    }
  }

  const result: PositionedOccurrence[] = [];
  for (const cluster of clusters) {
    const colEnds: number[] = [];
    const placed: { item: (typeof mapped)[number]; col: number }[] = [];
    for (const item of cluster) {
      let assigned = -1;
      for (let c = 0; c < colEnds.length; c++) {
        if (colEnds[c] <= item.startMin) {
          assigned = c;
          break;
        }
      }
      if (assigned === -1) {
        assigned = colEnds.length;
        colEnds.push(item.endMin);
      } else {
        colEnds[assigned] = item.endMin;
      }
      placed.push({ item, col: assigned });
    }
    const cols = Math.max(1, colEnds.length);
    for (const p of placed) {
      result.push({
        occ: p.item.occ,
        startMin: p.item.startMin,
        endMin: p.item.endMin,
        col: p.col,
        cols,
      });
    }
  }

  return result;
}
