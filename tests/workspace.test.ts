import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeCabinet,encodeCabinet,editDroneNote,emptyCabinet,newDrone} from '../src/inventory-store.ts';
import {readZip,writeZip} from '../src/zip.ts';
import {parseBackup} from '../src/backup-format.ts';
import {english} from '../src/translations.ts';
import {parseLanguage,resolveLanguage,translate,localizedNativeError} from '../src/i18n.ts';
const encode=(s:string)=>new TextEncoder().encode(s);
test('v2 migration preserves historical bytes and moves all removed fields into a dated-as-unknown note once',()=>{
 const d={...newDrone(),name:'Тест',status:'unknown',inventoryId:'old-id',esc:'55 A',motors:'2207',battery:'6S',frameDiameterInches:5,frame:'Frame model',noteCommits:[],snapshots:[{id:'s',name:'Raw',notes:'Original',cli:'\uFEFF# Betaflight 4.5.1\r\nset x = 1\r\n',date:'2026-11-01T10:00:00Z'}]};
 const raw=JSON.stringify({version:2,profile:{name:'Owner'},drones:[d]});const migrated=decodeCabinet(raw).drones[0];assert.equal(migrated.status,'maintenance');assert.equal(migrated.frame,'Frame model');assert.deepEqual(migrated.snapshots,d.snapshots);assert.equal(migrated.inventoryId,'');
 const note=migrated.noteCommits[0];for(const value of ['old-id','55 A','2207','6S','5','unknown'])assert.ok(note.body.includes(value));assert.equal(note.createdAt,null);
 assert.deepEqual(decodeCabinet(encodeCabinet({...emptyCabinet(),drones:[migrated]})).drones[0],migrated);
 const changed=editDroneNote([migrated],migrated.id,note.id,{title:'Updated',body:'Details'})[0].noteCommits[0];assert.equal(changed.createdAt,null);assert.ok(changed.modifiedAt);assert.equal(note.title,'Міграція картки');
});
test('ZIP validates CRC, paths, duplicates, methods, missing entries and manifest before restore',()=>{
 const files={'manifest.json':encode(JSON.stringify({format:'fpv-workbench',version:1,date:'2026-12-04T12:00:00Z'})),'cabinet.json':encode(encodeCabinet(emptyCabinet())),'places.json':encode('[]'),'channels.json':encode('null')};const zip=writeZip(files);
 assert.deepEqual(parseBackup(zip).data,emptyCabinet());assert.equal(Object.keys(readZip(zip)).length,4);
 const corrupt=zip.slice();corrupt[50]^=1;assert.throws(()=>readZip(corrupt));
 const method=zip.slice();new DataView(method.buffer).setUint16(8,8,true);assert.throws(()=>readZip(method));
 assert.throws(()=>writeZip({'cabinet.json':new Uint8Array(10*1024*1024+1)}));assert.throws(()=>writeZip({'photos/../../private':encode('secret')}));assert.throws(()=>parseBackup(writeZip({'cabinet.json':files['cabinet.json']})));
 assert.throws(()=>parseBackup(writeZip({...files,'places.json':encode('broken')})));
 assert.throws(()=>readZip(zip.slice(0,-1)));assert.throws(()=>readZip(new Uint8Array(26*1024*1024)));
 assert.deepEqual(parseBackup(files['cabinet.json']).data,emptyCabinet());
});
test('localization resolves system language and preserves interpolation values without translating user data',()=>{
 const conflict=localizedNativeError({code:'CONFLICT',message:'SQLite details'});assert.equal(conflict.code,'CONFLICT');assert.equal(conflict.message,'Дані змінилися. Оновіть сторінку.');
 assert.equal(parseLanguage(null),'uk');assert.throws(()=>parseLanguage('bad'));assert.equal(resolveLanguage('system','en-US'),'en');assert.equal(resolveLanguage('system','de-DE'),'uk');
 assert.equal(translate('Мої дрони',[],'en'),'My drones');assert.equal(translate('Додати політ для {0}',['Мій особистий дрон'],'en'),'Add flight for Мій особистий дрон');assert.equal(translate('Мої дрони',[],'uk'),'Мої дрони');assert.ok(Object.keys(english).length>500);
 for(const [key,value] of Object.entries(english)){assert.ok(value.trim(),key);assert.deepEqual([...key.matchAll(/\{\d+\}/g)].map(m=>m[0]).sort(),[...value.matchAll(/\{\d+\}/g)].map(m=>m[0]).sort(),key);}
});
