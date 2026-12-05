import {t,locale} from './i18n.ts';
import { useEffect, useRef, useState } from 'react';
import { buildFlightTimeline } from './insights';
import { formatFlightTime, type DroneFlight } from './inventory-store';

export function FlightTimeline({ flights }: { flights: DroneFlight[] }) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(500);
  const [selectedDay, setSelectedDay] = useState('');
  const hasFlights = flights.length > 0;
  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const observer = new ResizeObserver(entries => setWidth(Math.max(180, Math.round(entries[0].contentRect.width))));
    observer.observe(node); return () => observer.disconnect();
  }, [hasFlights]);
  const { points, totalDays } = buildFlightTimeline(flights);
  if (!points.length) return null;
  const selected = points.find(point => point.date === selectedDay) ?? points[points.length - 1];
  const total = points[points.length - 1].cumulativeSeconds;
  const firstTime = Date.parse(points[0].date), lastTime = Date.parse(points[points.length - 1].date);
  const left = Math.max(76, formatFlightTime(total).length * 7 + 12), right = width - 16, top = 18, bottom = 168, height = 204;
  const x = (date: string) => lastTime === firstTime ? (left + right) / 2 : left + (Date.parse(date) - firstTime) / (lastTime - firstTime) * (right - left);
  const y = (seconds: number) => bottom - seconds / total * (bottom - top);
  const stepPath = points.map((point, i) => i === 0 ? `M ${x(point.date)} ${y(point.cumulativeSeconds)}` : `H ${x(point.date)} V ${y(point.cumulativeSeconds)}`).join(' ');
  const ticks = [...new Set([0, Math.floor(total / 2), total])];
  const shortDay = (day: string) => `${day.slice(8, 10)}.${day.slice(5, 7)}`;
  const displayDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(locale);
  return <section className="surface flight-timeline" aria-label={t("Графік накопичення нальоту")}>
    <div className="heading"><div><h2>{t("Як накопичувався наліт")}</h2><p className="caption">{t("Наліт за весь час · год:хв:с")}{totalDays > 30 ? t(" · показано останні 30 днів із польотами") : ''}</p></div><label>{t("День польотів")}<select value={selected.date} onChange={e => setSelectedDay(e.target.value)}>{points.map(point => <option key={point.date} value={point.date}>{displayDay(point.date)}</option>)}</select></label></div>
    <div ref={container} className="flight-plot"><svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={t("Накопичений наліт: {0}, {1} днів із польотами. Вибрано {2}: {3}.",[formatFlightTime(total),totalDays,displayDay(selected.date),formatFlightTime(selected.cumulativeSeconds)])}>
      {ticks.map(tick => <g key={tick}><line x1={left} x2={right} y1={y(tick)} y2={y(tick)} className="plot-grid"/><text x={left - 10} y={y(tick) + 4} textAnchor="end" className="plot-label">{formatFlightTime(tick)}</text></g>)}
      {points.length > 1 && <path d={stepPath} className="flight-step"/>}
      {points.map(point => <circle key={point.date} cx={x(point.date)} cy={y(point.cumulativeSeconds)} r="2.5" className="flight-point"><title>{displayDay(point.date)} · {formatFlightTime(point.cumulativeSeconds)}</title></circle>)}
      <line x1={x(selected.date)} x2={x(selected.date)} y1={top} y2={bottom} className="plot-selection"/>
      <circle cx={x(selected.date)} cy={y(selected.cumulativeSeconds)} r="5" className="flight-selected-point"/>
      {points.length === 1 || right - left < 100 ? <text x={(left + right) / 2} y={height - 10} textAnchor="middle" className="plot-label">{shortDay(selected.date)}</text> : <><text x={left} y={height - 10} className="plot-label">{shortDay(points[0].date)}</text><text x={right} y={height - 10} textAnchor="end" className="plot-label">{shortDay(points[points.length - 1].date)}</text></>}
    </svg></div>
    <div className="flight-day-detail" aria-live="polite"><strong>{displayDay(selected.date)}</strong><span>{t("За день:")} {formatFlightTime(selected.seconds)}</span><span>{t("Польотів:")} {selected.count}</span><span>{t("Накопичено:")} {formatFlightTime(selected.cumulativeSeconds)}</span></div>
  </section>;
}
