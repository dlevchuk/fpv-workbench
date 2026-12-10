import {test} from 'node:test';
import assert from 'node:assert/strict';
import {captureComparison,captureKind,fullBaseline} from '../src/config-capture.ts';
import {decodeCabinet,emptyCabinet,encodeCabinet,newDrone} from '../src/inventory-store.ts';

const first={date:'2026-01-01T00:00:00Z',cli:'# dump all\nset craft_name = Old\nset sample_only_in_base = on\nsave\n'};
const diff={date:'2026-01-02T00:00:00Z',cli:'# diff all\nset craft_name = New\nsave\n'};
test('full baseline is per drone, never inferred from a diff or a later export',()=>{
 assert.equal(captureKind(first),'dump');
 assert.equal(captureKind(diff),'diff');
 assert.equal(fullBaseline([diff]),undefined);
 assert.equal(fullBaseline([diff,first],diff.date),first);
 assert.equal(fullBaseline([first],'2025-12-31T00:00:00Z'),undefined);
 assert.equal(captureKind({date:first.date,cli:'set craft_name = Test\n# dump all'}),undefined);
});
test('a leading CLI preamble may identify an import, but an unlabeled or conflicting one stays unknown',()=>{
 assert.equal(captureKind({...first,cli:'\uFEFF# version\r\n# Betaflight / TEST (TEST) 4.5.0\r\n\r\n'+first.cli}),'dump');
 assert.equal(captureKind({...diff,cli:'# CLI dump transcript\n'+diff.cli}),'diff');
 assert.equal(captureKind({...first,cli:'# version\nset craft_name = Unknown\nsave\n'}),undefined);
 assert.equal(captureKind({...first,cli:'# dump all\n# diff all\nset craft_name = Conflict'}),undefined);
});
test('absence in diff is not removal',()=>{
 const rows=captureComparison(first,diff).changes;
 assert.equal(rows.length,1);
 assert.equal(rows[0].status,'changed');
 assert.equal(rows[0].before?.value,'Old');
 assert.equal(rows[0].after?.value,'New');
});
test('capture kind survives current local storage and backup round trip',()=>{
 const board={...newDrone(),name:'Sample',snapshots:[{...first,id:'one',name:'Full',notes:'',captureKind:'dump' as const}]};
 const cabinet={...emptyCabinet(),drones:[board]};
 assert.equal(decodeCabinet(encodeCabinet(cabinet),true).drones[0].snapshots[0].captureKind,'dump');
});
