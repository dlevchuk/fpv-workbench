import test from 'node:test';
import assert from 'node:assert/strict';
import {readWithMigration,type DocumentStore} from '../src/document-store.ts';

function memory(value:string|null=null){
 const state={value,writes:0};
 const store:DocumentStore={async read(){return state.value;},async write(_key,next,expected){if(state.value!==expected)throw {code:'CONFLICT'};state.value=next;state.writes++;}};
 return {state,store};
}
test('migration validates before copying, preserves exact text and never replaces native data',async()=>{
 const {state,store}=memory();const original='{"cli":"set x = 1\\r\\n","notes":"Україна 🚁"}';
 assert.equal(await readWithMigration(store,'cabinet',JSON.parse,()=>original),original);
 assert.equal(state.value,original);assert.equal(state.writes,1);
 assert.equal(await readWithMigration(store,'cabinet',JSON.parse,()=>'{"new":true}'),original);assert.equal(state.writes,1);
 const invalid=memory();await assert.rejects(readWithMigration(invalid.store,'cabinet',JSON.parse,()=>'{invalid'));assert.equal(invalid.state.writes,0);
 const empty=memory();assert.equal(await readWithMigration(empty.store,'cabinet',JSON.parse),null);assert.equal(empty.state.writes,0);
});
test('concurrent migration uses committed native data, and disk failures never report success',async()=>{
 const {store,state}=memory();store.write=async()=>{state.value='{"native":true}';throw {code:'CONFLICT'};};
 assert.equal(await readWithMigration(store,'cabinet',JSON.parse,()=>'{"legacy":true}'),'{"native":true}');
 const failed=memory();failed.store.write=async()=>{throw new Error('disk full');};
 await assert.rejects(readWithMigration(failed.store,'cabinet',JSON.parse,()=>'{"legacy":true}'),/disk full/);assert.equal(failed.state.value,null);
 const corrupt=memory('{broken');await assert.rejects(readWithMigration(corrupt.store,'cabinet',JSON.parse,()=>'{"valid":true}'));assert.equal(corrupt.state.value,'{broken');
});

test('Android upgrade fixture covers the cabinet data retained across APK replacement',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {decodeCabinet}=await import('../src/inventory-store.ts');
 const data=decodeCabinet(await readFile(new URL('./fixtures/android-upgrade.json',import.meta.url),'utf8'));
 assert.equal(data.profile.name,'Upgrade verification');
 assert.equal(data.drones[0].flights[0].durationSeconds,255);
 assert.equal(data.drones[0].noteCommits.length,1);
 assert.ok(data.drones[0].snapshots[0].cli.includes('\r\n'));
});
