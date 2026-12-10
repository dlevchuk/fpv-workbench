import test from 'node:test';
import assert from 'node:assert/strict';
import {achievementCounts,earnedAchievementIds,getAchievements,mergeAchievementUnlocks} from '../src/achievements.ts';
import {emptyCabinet,newDrone,type CabinetData,type Drone} from '../src/inventory-store.ts';

const note = (id:string,createdAt:string|null) => ({id,title:'Practice note',body:'',author:'',createdAt});
const named=(name:string,extra:Partial<Drone>={})=>({...newDrone(),name,...extra});
const view=(data:CabinetData,id:string)=>getAchievements(data).find(entry=>entry.id===id)!;

test('old cabinets show completed cabinet achievements without inventing prior backup events',()=>{
 const data={...emptyCabinet(),drones:[
  named('Park model',{model:'Model',serial:'R-1',photo:{id:'sample-id',mime:'image/png'}}),named('Second'),named('Third')
 ]};
 assert.deepEqual(earnedAchievementIds(data),['first-drone','drone-passport','fleet-catalogued']);
 assert.equal(view(data,'backup-exported').unlocked,false);
 assert.equal(view(data,'backup-verified').unlocked,false);
 assert.deepEqual(achievementCounts(getAchievements(data)),{unlocked:3,total:10});
});

test('only dated notes on the same board count toward distinct local calendar days',()=>{
 const a=named('A',{noteCommits:[note('1',null),note('2','2026-12-05T01:00:00'),note('3','2026-12-05T23:55:00'),note('4','2026-12-06T02:00:00')]});
 const b=named('B',{noteCommits:[note('5','2026-12-07T12:00:00')]});
 const data={...emptyCabinet(),drones:[a,b]};
 assert.equal(view(data,'note-days').value,2);
 assert.equal(view(data,'note-days').unlocked,false);
 a.noteCommits.push(note('6','2026-12-07T12:00:00'));
 assert.equal(view(data,'note-days').unlocked,true);
});

test('events deduplicate, historical unlocks survive empty contents, and removed entries do not appear',()=>{
 const data=emptyCabinet();
 const merged=mergeAchievementUnlocks(data,['backup-verified','first-drone'],['backup-verified','backup-restored','service-book']);
 const after={...data,profile:{...data.profile,achievementUnlocks:merged}};
 assert.equal(merged.filter(x=>x==='backup-verified').length,1);
 assert.equal(view(after,'first-drone').unlocked,true);
 assert.equal(view(after,'backup-restored').unlocked,true);
 assert.equal(getAchievements(after).length,10);
 assert.equal(getAchievements(after).some(entry=>entry.id==='service-book'),false);
});

test('a simulator entry unlocks only its badge, not the real flight award',()=>{
 const data=emptyCabinet();
 const after={...data,profile:{...data.profile,simulatorSessions:[{id:'sim-1',simulator:'Liftoff',date:'2026-12-10',durationSeconds:900,notes:''}]}};
 assert.deepEqual(earnedAchievementIds(after),['first-sim']);
 assert.equal(view(after,'first-flight').unlocked,false);
});


test('known badge IDs survive the 64-entry bound and future IDs retain available room',()=>{
 const data=emptyCabinet();
 const future=Array.from({length:70},(_,i)=>'future-'+i);
 const ids=mergeAchievementUnlocks(data,future,['first-sim','first-sim']);
 assert.equal(ids.length,64);
 assert.deepEqual(ids.slice(0,3),['first-sim','future-0','future-1']);
});
