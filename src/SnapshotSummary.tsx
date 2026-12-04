import {t} from './i18n.ts';
import {compareCli,parseCli} from './cli';
import {summarizeChanges} from './insights';
import type {Snapshot} from './inventory-store';

export function SnapshotSummary({snapshot,previous}:{snapshot:Snapshot;previous?:Snapshot}) {
  if(!previous) return <small className="snapshot-change-summary">{t("Перший snapshot · база історії")}</small>;
  const before=parseCli(previous.cli),after=parseCli(snapshot.cli);
  const counts=summarizeChanges(compareCli(before,after).changes);
  return <small className="snapshot-change-summary">{t("Від «")}{previous.name}»: +{counts.added} {t("додано · −")}{counts.removed} {t("з експорту ·")} {counts.changed} {t("змінено")} {(!before.version||!after.version||before.version!==after.version)&&<span className="snapshot-version-warning">{t("Версії різні або невідомі — звірте попередження CLI Diff.")}</span>}
  </small>;
}
