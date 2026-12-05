import {t} from './i18n.ts';
import type { DroneFlight } from './inventory-store';

export function buildFlightTimeline(flights: DroneFlight[], limit = 30) {
  const days = new Map<string, { seconds: number; count: number }>();
  for (const flight of flights) {
    const current = days.get(flight.date) ?? { seconds: 0, count: 0 };
    days.set(flight.date, { seconds: current.seconds + flight.durationSeconds, count: current.count + 1 });
  }
  let cumulativeSeconds = 0;
  const all = [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, day]) => {
    cumulativeSeconds += day.seconds;
    return { date, ...day, cumulativeSeconds };
  });
  return { points: all.slice(-limit), totalDays: all.length };
}
export const changeLabels = { added: t("Додано"), removed: t("Видалено з експорту"), changed: t("Змінено"), unchanged: t("Без змін") } as const;
export type ChangeKind = keyof typeof changeLabels;
export function summarizeChanges(changes: { status: string }[]) {
  const counts: Record<ChangeKind, number> = { added: 0, removed: 0, changed: 0, unchanged: 0 };
  for (const row of changes) if (Object.hasOwn(counts, row.status)) counts[row.status as ChangeKind]++;
  return counts;
}

/** Calendar week (Monday onward) and month, excluding future-dated records. */
export function flightPeriodStats(flights: DroneFlight[], day: string) {
  const date = new Date(day+'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==day) throw new Error(t("Некоректна дата підсумку."));
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay()+6)%7);
  const weekStart=date.toISOString().slice(0,10), monthStart=day.slice(0,7)+'-01';
  const sum=(start:string)=>flights.filter(f=>f.date>=start&&f.date<=day).reduce((s,f)=>({count:s.count+1,seconds:s.seconds+f.durationSeconds}),{count:0,seconds:0});
  return {week:sum(weekStart),month:sum(monthStart)};
}
