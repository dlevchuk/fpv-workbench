import {compareCli,parseCli} from './cli';
import {summarizeChanges} from './insights';
import type {Snapshot} from './inventory-store';

export function SnapshotSummary({snapshot,previous}:{snapshot:Snapshot;previous?:Snapshot}) {
  if(!previous) return <small className="snapshot-change-summary">Перший snapshot · база історії</small>;
  const before=parseCli(previous.cli),after=parseCli(snapshot.cli);
  const counts=summarizeChanges(compareCli(before,after).changes);
  return <small className="snapshot-change-summary">Від «{previous.name}»: +{counts.added} додано · −{counts.removed} з експорту · {counts.changed} змінено
    {(!before.version||!after.version||before.version!==after.version)&&<span className="snapshot-version-warning">Версії різні або невідомі — звірте попередження CLI Diff.</span>}
  </small>;
}
