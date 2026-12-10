import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendDroneNote, decodeCabinet, emptyCabinet, encodeCabinet, flightStats, formatFlightTime, newDrone, removeDroneFlight, saveDroneFlight, updateDroneDetails } from '../src/inventory-store.ts';
const entry={date:'2026-11-19',durationSeconds:330,notes:'Тест GPS'};
function fleet(){return [{...newDrone(),id:'a',name:'Quad A'},{...newDrone(),id:'b',name:'Quad B'}];}
test('flight time is accumulated per drone in exact seconds, without mutating other records',()=>{
 const original=fleet();const before=structuredClone(original);
 let drones=saveDroneFlight(original,'a',entry);
 drones=saveDroneFlight(drones,'a',{...entry,durationSeconds:61,date:'2026-11-18'});
 drones=saveDroneFlight(drones,'b',{...entry,durationSeconds:10});
 assert.deepEqual(original,before);
 assert.deepEqual(flightStats(drones[0].flights),{totalSeconds:391,count:2,lastDate:'2026-11-19'});
 assert.equal(flightStats(drones[1].flights).totalSeconds,10);
 assert.equal(formatFlightTime(391),'00:06:31');
 assert.equal(formatFlightTime(3600+61),'01:01:01');assert.equal(formatFlightTime(90000),'25:00:00');
 assert.deepEqual(flightStats([]),{totalSeconds:0,count:0,lastDate:null});assert.equal(formatFlightTime(0),'00:00:00');
});
test('editing and removing flights recomputes totals and keeps original record identity',()=>{
 let drones=saveDroneFlight(fleet(),'a',entry);
 const previous=structuredClone(drones[0].flights[0]);
 drones=saveDroneFlight(drones,'a',{...entry,durationSeconds:90,notes:'Уточнено'},previous.id);
 assert.equal(drones[0].flights.length,1);assert.equal(drones[0].flights[0].id,previous.id);
 assert.equal(drones[0].flights[0].createdAt,previous.createdAt);assert.equal(flightStats(drones[0].flights).totalSeconds,90);
 drones=removeDroneFlight(drones,'a',previous.id);assert.equal(flightStats(drones[0].flights).totalSeconds,0);
 assert.throws(()=>saveDroneFlight(drones,'a',entry,'missing'),/не знайдено/);
 assert.throws(()=>removeDroneFlight(drones,'a','missing'),/не знайдено/);
 assert.throws(()=>saveDroneFlight(drones,'missing',entry),/не знайдено/);
});
test('flight validation rejects impossible dates and invalid durations',()=>{
 for(const date of ['2026-02-30','2025-02-29','2026-13-01','2026-1-1','invalid',''])assert.throws(()=>saveDroneFlight(fleet(),'a',{...entry,date}));
 assert.doesNotThrow(()=>saveDroneFlight(fleet(),'a',{...entry,date:'2024-02-29',durationSeconds:86400}));
 for(const durationSeconds of [0,-1,1.5,NaN,Infinity,86401])assert.throws(()=>saveDroneFlight(fleet(),'a',{...entry,durationSeconds}));
 assert.throws(()=>saveDroneFlight(fleet(),'a',{...entry,notes:'x'.repeat(8001)}));
});
test('backup restore preserves flights, and old cabinets default to an empty journal',()=>{
 const data=emptyCabinet();data.drones=saveDroneFlight(fleet(),'a',entry);
 const restored=decodeCabinet(encodeCabinet(data));assert.deepEqual(restored,data);
 const old=JSON.parse(encodeCabinet(data));delete old.drones[0].flights;
 assert.deepEqual(decodeCabinet(JSON.stringify(old)).drones[0].flights,[]);
 const duplicate=structuredClone(data);duplicate.drones[0].flights.push(duplicate.drones[0].flights[0]);assert.throws(()=>encodeCabinet(duplicate),/ідентифікатори/);
 const invalid=structuredClone(data);invalid.drones[0].flights[0].date='bad';assert.throws(()=>encodeCabinet(invalid));
});
test('metadata drafts and note updates preserve the latest flight journal and snapshots',()=>{
 let drones=fleet();drones[0].snapshots=[{id:'s',name:'Stable',cli:'set a = 1\r\n',date:'2026-11-19T10:00:00Z',notes:'Snapshot notes'}];
 const draft=structuredClone(drones[0]);
 drones=saveDroneFlight(drones,'a',entry);
 const flights=structuredClone(drones[0].flights),snapshots=structuredClone(drones[0].snapshots);
 drones=appendDroneNote(drones,'a',{title:'Flight checked',body:''},'Pilot');
 drones=updateDroneDetails(drones,{...draft,vtx:'New VTX'});
 assert.deepEqual(drones[0].flights,flights);assert.deepEqual(drones[0].snapshots,snapshots);assert.equal(drones[0].noteCommits.length,1);
});

test('optional flight reflection survives a cabinet round trip without affecting totals',()=>{
 const reflection={wentWell:'  Smooth recreational session  ',nextTime:'  Try a different course  '};
 const drones=saveDroneFlight(fleet(),'a',{...entry,reflection});
 const data={...emptyCabinet(),drones};
 const restored=decodeCabinet(encodeCabinet(data),true).drones[0].flights[0];
 assert.deepEqual(restored.reflection,{wentWell:'Smooth recreational session',nextTime:'Try a different course'});
 assert.equal(flightStats([restored]).totalSeconds,entry.durationSeconds);
 assert.equal(saveDroneFlight(fleet(),'a',entry)[0].flights[0].reflection,undefined);
 assert.throws(()=>saveDroneFlight(fleet(),'a',{...entry,reflection:{wentWell:'x'.repeat(2001),nextTime:''}}));
});
