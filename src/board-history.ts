import type {Drone,DroneStatus} from './inventory-store.ts';

type EventDate={day:string|null; time:string|null};
export type BoardHistoryEvent=EventDate&(
 | {id:string; kind:'flight'; durationSeconds:number; notes:string}
 | {id:string; kind:'note'; title:string; body:string}
 | {id:string; kind:'snapshot'; title:string; verified:boolean}
 | {id:string; kind:'status'; from:DroneStatus; to:DroneStatus}
);
export type BoardHistoryKind=BoardHistoryEvent['kind'];

function calendarDay(value:Date){
 return [value.getFullYear(),String(value.getMonth()+1).padStart(2,'0'),String(value.getDate()).padStart(2,'0')].join('-');
}

function eventDate(value:string|null):EventDate{
 if(!value)return {day:null,time:null};
 // A date-only legacy entry has no stated time.
 if(/^\d{4}-\d{2}-\d{2}$/.test(value))return {day:value,time:null};
 const date=new Date(value);
 return Number.isFinite(date.getTime())?{day:calendarDay(date),time:date.toISOString()}:{day:null,time:null};
}

export function buildBoardHistory(drone:Pick<Drone,'flights'|'noteCommits'|'snapshots'|'statusChanges'>):BoardHistoryEvent[]{
 const entries:BoardHistoryEvent[]=[
  ...drone.flights.map(f=>({kind:'flight' as const,id:'flight:'+f.id,day:f.date,time:null,durationSeconds:f.durationSeconds,notes:f.notes})),
  ...drone.noteCommits.map(n=>({kind:'note' as const,id:'note:'+n.id,...eventDate(n.createdAt),title:n.title,body:n.body})),
  ...drone.snapshots.map(s=>({kind:'snapshot' as const,id:'snapshot:'+s.id,...eventDate(s.date),title:s.name,verified:s.verified===true})),
  ...(drone.statusChanges??[]).map(s=>({kind:'status' as const,id:'status:'+s.id,...eventDate(s.createdAt),from:s.from,to:s.to})),
 ];
 // Unknown dates follow dated entries; within a day actual timestamps precede entries without one.
 return entries.sort((a,b)=>(b.day??'').localeCompare(a.day??'')||(b.time??'').localeCompare(a.time??'')||a.id.localeCompare(b.id));
}
