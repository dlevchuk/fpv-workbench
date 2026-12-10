import assert from 'node:assert/strict';
import test from 'node:test';
import {parseBackup} from '../src/backup-format.ts';
import {decodeCabinet,emptyCabinet,encodeCabinet,flightStats,newDrone} from '../src/inventory-store.ts';
import {decodeSimulatorSessions,saveSimulatorSession,selectJournalPeriod,type SimulatorSession} from '../src/simulator-sessions.ts';
import {writeZip} from '../src/zip.ts';

const example={date:'2026-12-10',durationSeconds:1250,simulator:'Liftoff',notes:'Тестова сесія'};
const encode=(value:string)=>new TextEncoder().encode(value);

test('legacy profiles stay unchanged; prior time, sessions and unlocks survive ZIP parsing',async()=>{
  const old=emptyCabinet();
  const current={...old,profile:{...old.profile,simulatorSessions:saveSimulatorSession([],example),priorSimulatorSeconds:45000,priorSimulatorTimes:[{simulator:"Liftoff",durationSeconds:3600}],achievementUnlocks:['sim-first','sim-first']}};
  assert.deepEqual(decodeCabinet(encodeCabinet(old),true),old);
  assert.deepEqual(decodeCabinet(encodeCabinet(current),true).profile.achievementUnlocks,['sim-first']);
  const zip=writeZip({
    'cabinet.json':encode(encodeCabinet(current)),
    'places.json':encode('[]'),'channels.json':encode('null'),
    'manifest.json':encode(JSON.stringify({format:'fpv-workbench',version:1,date:'2026-12-10T12:00:00Z'})),
  });
  const restored=await parseBackup(zip,true);
  assert.deepEqual(restored.data.profile.simulatorSessions,current.profile.simulatorSessions);
  assert.deepEqual(restored.data.profile.achievementUnlocks,['sim-first']);
  assert.equal(restored.data.profile.priorSimulatorSeconds,45000);
  assert.deepEqual(restored.data.profile.priorSimulatorTimes,current.profile.priorSimulatorTimes);
});

test('session editing keeps IDs and does not mutate the prior journal or real flights',()=>{
  const sessions=saveSimulatorSession([],{...example,simulator:'  My simulator  '});
  const updated=saveSimulatorSession(sessions,{...example,durationSeconds:60},sessions[0].id);
  assert.equal(sessions[0].simulator,'My simulator');
  assert.equal(sessions[0].durationSeconds,1250);
  assert.equal(updated[0].id,sessions[0].id);
  assert.equal(updated[0].durationSeconds,60);
  const cabinet={...emptyCabinet(),drones:[{...newDrone(),name:'Fixture'}],profile:{name:'',simulatorSessions:updated}};
  assert.equal(flightStats(decodeCabinet(encodeCabinet(cabinet)).drones[0].flights).totalSeconds,0);
  assert.throws(()=>saveSimulatorSession([],example,'missing'),/не знайдено/);
});

test('bad dates, durations, unlock IDs, duplicate session IDs and malformed arrays fail closed',()=>{
  for(const change of [{date:'2026-02-30'},{date:'2026-5-08'},{durationSeconds:0},{durationSeconds:86401},{durationSeconds:0.5},{simulator:' '}]){
    assert.throws(()=>saveSimulatorSession([],{...example,...change}));
  }
  const session: SimulatorSession={id:'fixture',...example};
  assert.throws(()=>decodeSimulatorSessions([session,session]));
  assert.throws(()=>decodeSimulatorSessions(null));
  assert.throws(()=>encodeCabinet({...emptyCabinet(),profile:{name:'',achievementUnlocks:['bad ID']}}));
});
test('seven-day filter uses inclusive calendar days and keeps all when disabled',()=>{
  const dates=['2026-12-03','2026-12-04','2026-12-10','2026-12-11'].map(date=>({date}));
  assert.deepEqual(selectJournalPeriod(dates,'2026-12-10',7),dates.slice(1,3));
  assert.deepEqual(selectJournalPeriod(dates,'2026-12-10',null),dates);
});

test('prior simulator time is optional and rejects corrupted values without creating a session',()=>{
  const old=emptyCabinet();
  assert.equal(decodeCabinet(encodeCabinet(old)).profile.priorSimulatorSeconds,undefined);
  for(const invalid of [0,-60,59,61,60.5,36000000,'3600',null]){
    assert.throws(()=>decodeCabinet(JSON.stringify({...old,profile:{name:'',priorSimulatorSeconds:invalid}})));
  }
  const withPrior=decodeCabinet(encodeCabinet({...old,profile:{...old.profile,priorSimulatorSeconds:45000}}));
  assert.equal(withPrior.profile.simulatorSessions,undefined);
  assert.equal(withPrior.profile.achievementUnlocks,undefined);
  assert.equal(withPrior.drones.length,0);
});

test('named prior time validates duration and prevents duplicate simulator totals',()=>{
  const old=emptyCabinet();
  const input={...old,profile:{name:'',priorSimulatorTimes:[{simulator:' Liftoff ',durationSeconds:45000}]}};
  const normalized=decodeCabinet(encodeCabinet(input)).profile;
  assert.deepEqual(normalized.priorSimulatorTimes,[{simulator:'Liftoff',durationSeconds:45000}]);
  assert.equal(normalized.priorSimulatorSeconds,undefined);
  assert.equal(normalized.simulatorSessions,undefined);
  assert.equal(normalized.achievementUnlocks,undefined);
  for(const invalid of [null,{},[null],[{simulator:'',durationSeconds:60}],[{simulator:'Liftoff',durationSeconds:61}],
     [{simulator:'Liftoff',durationSeconds:60},{simulator:' liftOFF ',durationSeconds:60}]]){
    assert.throws(()=>decodeCabinet(JSON.stringify({...old,profile:{name:'',priorSimulatorTimes:invalid}})));
  }
});
