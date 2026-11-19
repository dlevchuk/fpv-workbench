import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeCabinet, emptyCabinet, encodeCabinet, newDrone, saveCabinet, storageKey, updateDroneDetails, appendDroneNote } from '../src/inventory-store.ts';
const cli = '# Betaflight / STM32F405 4.5.1 Jun\r\nset motor_pwm_protocol = DSHOT300\r\n';
const legacy = [{id:'d1',name:'Freestyle',frame:'5 inch',fc:'F405',notes:'До ремонту\nПеревірити мотор',snapshots:[{id:'s1',name:'Stable',notes:'До налаштування',cli,date:'2026-11-19T10:00:00Z'}]}];
test('legacy migration preserves all existing CLI, notes, IDs and dates',()=>{
 const data=decodeCabinet(JSON.stringify(legacy));
 assert.equal(data.version,2);
 const d=data.drones[0];
 assert.equal(d.id,'d1');assert.equal(d.notes,legacy[0].notes);assert.equal(d.fc,'F405');
 assert.equal(d.inventoryId,'');assert.equal(d.status,'unknown');assert.equal(d.createdAt,null);
 assert.deepEqual(d.snapshots,legacy[0].snapshots);
 assert.equal(d.snapshots[0].cli,cli);
});
test('backup roundtrip includes profile, components, statuses, notes and unchanged original snapshots',()=>{
 const data=decodeCabinet(JSON.stringify(legacy));
 data.profile.name='FPV Team';Object.assign(data.drones[0],{inventoryId:'FPV-001',serial:'ABC',status:'repair',esc:'55A',motors:'2207',vtx:'TX2501',camera:'Analog',receiver:'ELRS',battery:'6S'});
 const roundtrip=decodeCabinet(encodeCabinet(data));
 assert.deepEqual(roundtrip,data);
 assert.deepEqual(roundtrip.drones[0].snapshots,legacy[0].snapshots);
});
test('invalid backups are rejected before they can enter storage or reach the CLI parser UI',()=>{
 for(const value of [null,{}, {version:3,profile:{name:''},drones:[]},[null]])assert.throws(()=>decodeCabinet(JSON.stringify(value)));
 const data=decodeCabinet(JSON.stringify(legacy));
 data.drones[0].status='__proto__' as never;assert.throws(()=>encodeCabinet(data));
 data.drones[0].status='ready';data.drones[0].snapshots[0].date='bad';assert.throws(()=>encodeCabinet(data));
 data.drones[0].snapshots[0].date=legacy[0].snapshots[0].date;
 data.drones[0].snapshots[0].cli='я'.repeat(300000);assert.throws(()=>encodeCabinet(data),/512 KiB/);
});
test('duplicate drone and snapshot IDs cannot corrupt record selection',()=>{
 assert.throws(()=>decodeCabinet(JSON.stringify([...legacy,...legacy])),/ідентифікатори/);
 const d=structuredClone(legacy);d[0].snapshots.push(d[0].snapshots[0]);assert.throws(()=>decodeCabinet(JSON.stringify(d)),/ідентифікатори/);
});
test('failed storage writes and concurrent changes preserve previous data',()=>{
 let raw:string|null=JSON.stringify(legacy);
 const initial=raw;
 const storage={getItem:(key:string)=>{assert.equal(key,storageKey);return raw;},setItem:(_key:string,next:string)=>{raw=next;}};
 const migrated=decodeCabinet(raw);
 const next=saveCabinet(storage,migrated,initial);
 assert.equal(raw,next);assert.deepEqual(decodeCabinet(next),migrated);
 assert.throws(()=>saveCabinet(storage,emptyCabinet(),initial),/іншій вкладці/);
 assert.equal(raw,next);
 const full={getItem:()=>raw,setItem:()=>{throw new Error('Quota exceeded');}};
 assert.throws(()=>saveCabinet(full,emptyCabinet(),raw),/Quota/);assert.equal(raw,next);
});
test('new inventory entries start with empty components and isolated snapshot histories',()=>{
 const a=newDrone(),b=newDrone();a.snapshots.push(legacy[0].snapshots[0]);
 assert.notEqual(a.id,b.id);assert.equal(b.snapshots.length,0);assert.equal(a.status,'unknown');
 const state=emptyCabinet();state.drones=[{...a,name:'Test'}];assert.doesNotThrow(()=>encodeCabinet(state));
});

test('frame diameter and motor KV survive backup; missing new fields stay empty',()=>{
 const state=decodeCabinet(JSON.stringify(legacy));
 assert.equal(state.drones[0].frameDiameterInches,null);assert.equal(state.drones[0].motorKv,null);
 Object.assign(state.drones[0],{frameDiameterInches:7.5,motorKv:1750,vtx:'SKYZONE TX2501'});
 const restored=decodeCabinet(encodeCabinet(state));
 assert.equal(restored.drones[0].frameDiameterInches,7.5);assert.equal(restored.drones[0].motorKv,1750);assert.equal(restored.drones[0].vtx,'SKYZONE TX2501');
 for(const motorKv of [-1,0,1.5,Infinity,'1750'])assert.throws(()=>encodeCabinet({...state,drones:[{...state.drones[0],motorKv: motorKv as number}]}));
 for(const frameDiameterInches of [-1,0,'7'])assert.throws(()=>encodeCabinet({...state,drones:[{...state.drones[0],frameDiameterInches:frameDiameterInches as number}]}));
});

test('editing an older inventory draft preserves snapshots added in Config Vault meanwhile',()=>{
 const data=decodeCabinet(JSON.stringify(legacy));
 const draft=structuredClone(data.drones[0]);draft.vtx='New VTX';draft.notes='New notes';
 const added={...data.drones[0].snapshots[0],id:'s2',name:'After tuning'};
 data.drones[0].snapshots.push(added);
 const result=updateDroneDetails(data.drones,draft);
 assert.equal(result[0].snapshots.length,2);assert.deepEqual(result[0].snapshots[1],added);
 assert.equal(result[0].vtx,'New VTX');assert.equal(result[0].notes,legacy[0].notes);assert.equal(result[0].createdAt,null);
 const other={...newDrone(),name:'Other',inventoryId:'FPV-001'};
 data.drones[0].inventoryId='FPV-001';
 assert.throws(()=>updateDroneDetails(data.drones,other),/використовується/);
});

test('previous plain notes migrate exactly once without inventing a historical timestamp',()=>{
 const data=decodeCabinet(JSON.stringify(legacy));
 const note=data.drones[0].noteCommits[0];
 assert.equal(note.id,'legacy-notes');assert.equal(note.body,legacy[0].notes);assert.equal(note.createdAt,null);
 assert.equal(decodeCabinet(encodeCabinet(data)).drones[0].noteCommits.length,1);
 const oldV2=JSON.parse(encodeCabinet(data));delete oldV2.drones[0].noteCommits;
 assert.deepEqual(decodeCabinet(JSON.stringify(oldV2)).drones[0].noteCommits,[note]);
 const blank=structuredClone(legacy);blank[0].notes='';assert.equal(decodeCabinet(JSON.stringify(blank)).drones[0].noteCommits.length,0);
});
test('commit-style notes append with fixed author and date while preserving prior records and CLI',()=>{
 const original=decodeCabinet(JSON.stringify(legacy));const before=structuredClone(original);
 const one=appendDroneNote(original.drones,'d1',{title:'  Замінено VTX  ',body:'Модель TX2501\nПеревірити зображення'},'FPV Team');
 const note=one[0].noteCommits[1];assert.equal(note.title,'Замінено VTX');assert.equal(note.author,'FPV Team');assert.ok(Number.isFinite(Date.parse(note.createdAt!)));
 assert.deepEqual(original,before);assert.deepEqual(one[0].snapshots,original.drones[0].snapshots);
 const two=appendDroneNote(one,'d1',{title:'Тестовий політ',body:''},'Інший автор');
 assert.deepEqual(two[0].noteCommits[1],note);assert.notEqual(two[0].noteCommits[2].id,note.id);
 const restored=decodeCabinet(encodeCabinet({...original,drones:two}));assert.deepEqual(restored.drones[0].noteCommits,two[0].noteCommits);
 const staleDraft=structuredClone(original.drones[0]);staleDraft.fc='New FC';
 assert.deepEqual(updateDroneDetails(two,staleDraft)[0].noteCommits,two[0].noteCommits);
});
test('empty, oversized and malformed history entries are rejected',()=>{
 const data=decodeCabinet(JSON.stringify(legacy));
 for(const title of ['', '   ', 'x'.repeat(121)])assert.throws(()=>appendDroneNote(data.drones,'d1',{title,body:''},''));
 assert.throws(()=>appendDroneNote(data.drones,'d1',{title:'Title',body:'x'.repeat(8001)},''));
 assert.throws(()=>appendDroneNote(data.drones,'missing',{title:'Title',body:''},''),/не знайдено/);
 const invalid=structuredClone(data);invalid.drones[0].noteCommits[0].createdAt='bad';assert.throws(()=>encodeCabinet(invalid));
 const duplicate=structuredClone(data);duplicate.drones[0].noteCommits.push(duplicate.drones[0].noteCommits[0]);assert.throws(()=>encodeCabinet(duplicate),/ідентифікатори/);
});

test('verified snapshot metadata roundtrips without changing CLI, dates or notes; invalid flags are rejected',()=>{
 const data=decodeCabinet(JSON.stringify(legacy));const before=structuredClone(data.drones[0].snapshots[0]);
 data.drones[0].snapshots[0].verified=true;
 const saved=decodeCabinet(encodeCabinet(data)).drones[0].snapshots[0];
 assert.deepEqual(saved,{...before,verified:true});
 data.drones[0].snapshots[0].verified=false;assert.equal(decodeCabinet(encodeCabinet(data)).drones[0].snapshots[0].verified,false);
 data.drones[0].snapshots[0].verified='true' as never;assert.throws(()=>encodeCabinet(data),/позначка/);
});
