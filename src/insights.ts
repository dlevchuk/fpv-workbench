import type { DroneFlight } from './inventory-store';

export function buildFlightTimeline(flights: DroneFlight[]) {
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
  return { points: all.slice(-30), totalDays: all.length };
}
export const changeLabels = { added: 'Додано', removed: 'Видалено з експорту', changed: 'Змінено', unchanged: 'Без змін' } as const;
export type ChangeKind = keyof typeof changeLabels;
export function summarizeChanges(changes: { status: string }[]) {
  const counts: Record<ChangeKind, number> = { added: 0, removed: 0, changed: 0, unchanged: 0 };
  for (const row of changes) if (Object.hasOwn(counts, row.status)) counts[row.status as ChangeKind]++;
  return counts;
}
