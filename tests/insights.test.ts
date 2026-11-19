import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFlightTimeline, summarizeChanges } from '../src/insights.ts';
const flight=(date:string,durationSeconds:number,id:string)=>({id,date,durationSeconds,createdAt:'2026-11-19T10:00:00Z',notes:''});
test('timeline groups days chronologically and computes exact cumulative time without mutating flights',()=>{
 const flights=[flight('2026-11-19',61,'a'),flight('2026-10-01',60,'b'),flight('2026-11-19',29,'c')];
 const original=structuredClone(flights);
 assert.deepEqual(buildFlightTimeline(flights),{totalDays:2,points:[
  {date:'2026-10-01',seconds:60,count:1,cumulativeSeconds:60},
  {date:'2026-11-19',seconds:90,count:2,cumulativeSeconds:150},
 ]});assert.deepEqual(flights,original);
 assert.deepEqual(buildFlightTimeline([]),{totalDays:0,points:[]});
});
test('chart window retains the all-time cumulative total before its first visible day',()=>{
 const flights=Array.from({length:40},(_,i)=>flight(new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10),60,String(i)));
 const result=buildFlightTimeline(flights);assert.equal(result.totalDays,40);assert.equal(result.points.length,30);
 assert.equal(result.points[0].cumulativeSeconds,11*60);assert.equal(result.points[29].cumulativeSeconds,40*60);
});
test('diff summary counts explicit statuses, including an empty comparison',()=>{
 assert.deepEqual(summarizeChanges([{status:'added'},{status:'changed'},{status:'removed'},{status:'changed'},{status:'unchanged'}]),{added:1,removed:1,changed:2,unchanged:1});
 assert.deepEqual(summarizeChanges([]),{added:0,removed:0,changed:0,unchanged:0});
});
