import {t} from './i18n.ts';
import { changeLabels, summarizeChanges, type ChangeKind } from './insights';
export type ChangeFilter = ChangeKind | 'all';
export function DiffSummary({ changes, filter, onFilter }: { changes: {status: string}[]; filter: ChangeFilter; onFilter: (filter: ChangeFilter) => void }) {
  const counts = summarizeChanges(changes);
  const entries = Object.entries(counts) as [ChangeKind, number][];
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  return <section className="diff-summary" aria-label={t("Підсумок змін явних параметрів")}>
    <div className="heading"><strong>{t("Явні параметри в експорті")}</strong><button aria-pressed={filter === 'all'} onClick={() => onFilter('all')}>{t("Усі:")} {total}</button></div>
    <div className="diff-distribution" role="img" aria-label={entries.map(([status, count]) => `${changeLabels[status]}: ${count}`).join(', ')}>{entries.filter(([, count]) => count > 0).map(([status, count]) => <span key={status} className={'diff-segment ' + status} style={{ width: `${count / total * 100}%` }}/>)}</div>
    <div className="diff-counts">{entries.map(([status, count]) => <button key={status} className="diff-count" aria-pressed={filter === status} onClick={() => onFilter(status)}><span className={'diff-swatch ' + status}/><span>{changeLabels[status]}</span><strong>{count}</strong></button>)}</div>
  </section>;
}
