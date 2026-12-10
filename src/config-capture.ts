import {compareCli, parseCli} from './cli.ts';

export type CaptureKind = 'dump' | 'diff';
type Capture = {cli:string; date:string; captureKind?:CaptureKind};

export function captureKind(snapshot:Capture):CaptureKind|undefined {
  if(snapshot.captureKind) return snapshot.captureKind;
  // Legacy CLI transcripts may include the command echo. Do not guess from length or name.
  const command=snapshot.cli.trimStart().split(/\r?\n/,1)[0]
    .match(/^(?:#\s*)?(dump|diff) all(?: [\w ]+)?\s*$/i);
  return command?.[1].toLowerCase() as CaptureKind|undefined;
}

export function fullBaseline<T extends Capture>(snapshots:readonly T[], at?:string):T|undefined {
  return snapshots.reduce<T|undefined>((latest,item)=>
    captureKind(item)==='dump'&&(!at||Date.parse(item.date)<=Date.parse(at))&&(!latest||Date.parse(item.date)>Date.parse(latest.date))?item:latest,undefined);
}

export function captureComparison(before:Capture,after:Capture,search='') {
  const comparison=compareCli(parseCli(before.cli),parseCli(after.cli),search);
  return captureKind(after)==='diff' ? {...comparison,changes:comparison.changes.filter(row=>row.after)} : comparison;
}
