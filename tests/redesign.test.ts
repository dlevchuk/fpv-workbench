import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compareVersions} from '../src/versions.ts';
import {droneCatalog} from '../src/drone-catalog.ts';
import {newDrone,encodeCabinet,emptyCabinet,decodeCabinet} from '../src/inventory-store.ts';
test('release ordering handles numeric versions and prerelease identifiers',()=>{
 assert.ok(compareVersions('v0.10.0','0.9.9')>0);
 assert.ok(compareVersions('1.0.0','1.0.0-rc.10')>0);
 assert.ok(compareVersions('1.0.0-rc.10','1.0.0-rc.2')>0);
 assert.ok(compareVersions('1.0.0-alpha','1.0.0-beta')<0);
 assert.equal(compareVersions('v1.2.3','1.2.3'),0);
 assert.throws(()=>compareVersions('broken','1.0.0'));
});
test('each offline preset creates an independent valid cabinet without CLI',()=>{
 for(const preset of droneCatalog){
  const drone={...newDrone(),...preset.fields,name:preset.model,model:preset.model+' · '+preset.variant};
  const data=decodeCabinet(encodeCabinet({...emptyCabinet(),drones:[drone]}),true);
  assert.equal(data.drones[0].snapshots.length,0);
  assert.equal(data.drones[0].model,drone.model);
  assert.ok(preset.source.startsWith('https://betafpv.com/'));
 }
 assert.equal(new Set(droneCatalog.map(p=>p.id)).size,droneCatalog.length);
 assert.throws(()=>decodeCabinet('[]',true));
});
