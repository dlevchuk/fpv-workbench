import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBoardHistory } from '../src/board-history.ts';
import { decodeCabinet,emptyCabinet,encodeCabinet,newDrone,setDroneStatus,updateDroneDetails } from '../src/inventory-store.ts';

test('board history sorts by recorded day, preserves unknown dates, and exposes no snapshot contents',()=>{
 const drone=newDrone();
 drone.flights=[{id:'ref',date:'2026-11-24',durationSeconds:60,notes:'Calm day',createdAt:'2026-12-01T12:00:00Z'}];
 drone.noteCommits=[
  {id:'z',title:'Last in tie',body:'second',author:'',createdAt:'2026-11-24T12:00:00'},
  {id:'a',title:'First in tie',body:'first',author:'',createdAt:'2026-11-24T12:00:00'},
  {id:'unknown',title:'Old paper note',body:'unknown date',author:'',createdAt:null},
 ];
 drone.snapshots=[{id:'ref',date:'2026-11-25',name:'Saved copy',cli:'private data',notes:'not displayed',verified:true}];
 const prior=structuredClone(drone);
 const history=buildBoardHistory(drone);
 assert.deepEqual(history.map(event=>event.id),['snapshot:ref','note:a','note:z','flight:ref','note:unknown']);
 assert.deepEqual(history[0],{id:'snapshot:ref',kind:'snapshot',title:'Saved copy',verified:true,day:'2026-11-25',time:null});
 assert.equal(history[3].time,null);
 assert.equal(history.at(-1)?.day,null);
 assert.deepEqual(prior,drone);
});

test('only explicit status transitions are appended and survive backup encoding',()=>{
 const drone={...newDrone(),name:'Fixture'};
 assert.equal(setDroneStatus(drone,drone.status),drone);
 assert.equal(updateDroneDetails([drone],{...drone,name:'Renamed'})[0].statusChanges,undefined);
 const edited=updateDroneDetails([drone],{...drone,status:'ready'})[0];
 assert.deepEqual(edited.statusChanges?.map(({from,to})=>({from,to})),[{from:'maintenance',to:'ready'}]);
 const archived=setDroneStatus(edited,'archived','2026-12-02T12:00:00Z');
 assert.equal(archived.statusChanges?.length,2);
 assert.equal(buildBoardHistory(archived).filter(event=>event.kind==='status').length,2);
 const roundTrip=decodeCabinet(encodeCabinet({...emptyCabinet(),drones:[archived]}),true).drones[0];
 assert.deepEqual(roundTrip.statusChanges,archived.statusChanges);
 const old=decodeCabinet(encodeCabinet({...emptyCabinet(),drones:[drone]}),true).drones[0];
 assert.equal(old.statusChanges,undefined);
 const bad={...archived,statusChanges:[archived.statusChanges![0],archived.statusChanges![0]]};
 assert.throws(()=>encodeCabinet({...emptyCabinet(),drones:[bad]}));
});
