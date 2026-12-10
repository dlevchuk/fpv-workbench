import {compareCli, parseCli} from './cli.ts';

export type CaptureKind = 'dump' | 'diff';
type Capture = {cli:string; date:string; captureKind?:CaptureKind};

export function detectCliCaptureKind(cli:string):CaptureKind|undefined {
  // The command echo can follow a banner. Never infer a type from the file name or size.
  let detected:CaptureKind|undefined;
  for(const line of cli.split(/\r?\n/,40)){
    const text=line.trim();
    const command=text.match(/^(?:#\s*)?(dump|diff) all(?: (?:showdefaults|nosave))*$/i);
    if(command){
      const kind=command[1].toLowerCase() as CaptureKind;
      if(detected&&detected!==kind)return undefined;
      detected=kind;
    }else if(text&&!text.startsWith('#'))break;
  }
  return detected;
}

export function captureKind(snapshot:Capture):CaptureKind|undefined {
  return snapshot.captureKind??detectCliCaptureKind(snapshot.cli);
}

export function fullBaseline<T extends Capture>(snapshots:readonly T[], at?:string):T|undefined {
  return snapshots.reduce<T|undefined>((latest,item)=>
    captureKind(item)==='dump'&&(!at||Date.parse(item.date)<=Date.parse(at))&&(!latest||Date.parse(item.date)>Date.parse(latest.date))?item:latest,undefined);
}

export function captureComparison(before:Capture,after:Capture,search='') {
  const comparison=compareCli(parseCli(before.cli),parseCli(after.cli),search);
  return captureKind(after)==='diff' ? {...comparison,changes:comparison.changes.filter(row=>row.after)} : comparison;
}
