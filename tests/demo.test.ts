import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDemoCabinet } from '../src/demo.ts';
import { decodeCabinet, encodeCabinet, flightStats } from '../src/inventory-store.ts';
import { compareCli, parseCli } from '../src/cli.ts';
const reference = new Date(2026, 10, 19, 12);

test('demo is a valid exportable cabinet with reproducible models, histories and flight totals', () => {
 const data=createDemoCabinet(reference);
 assert.deepEqual(decodeCabinet(encodeCabinet(data)),data);
 assert.equal(data.drones.length,4);
 assert.equal(data.drones.reduce((n,d)=>n+d.snapshots.length,0),8);
 assert.equal(data.drones.reduce((n,d)=>n+d.flights.length,0),26);
 assert.equal(data.drones.reduce((n,d)=>n+d.noteCommits.length,0),8);
 assert.equal(data.drones.reduce((n,d)=>n+flightStats(d.flights).totalSeconds,0),10200);
 assert.deepEqual(new Set(data.drones.map(d=>d.status)),new Set(['ready','repair','building']));
 assert.ok(data.drones.every(d=>d.inventoryId.startsWith('DEMO-')));
 assert.ok(data.drones.flatMap(d=>d.flights).every(f=>f.date<'2026-11-19'));
 assert.equal(data.drones[0].flights.at(-1)?.date,'2026-11-18');
});
test('demo demonstrates all diff types, profile scoping and firmware-version warnings', () => {
 const [freestyle,explorer,,micro]=createDemoCabinet(reference).drones;
 const base=parseCli(freestyle.snapshots[0].cli), next=parseCli(freestyle.snapshots[2].cli);
 assert.deepEqual(new Set(compareCli(base,next).changes.map(c=>c.status)),new Set(['added','removed','changed','unchanged']));
 assert.equal(next.entries.get('profile:0/set/p_roll')?.value,'48');
 assert.equal(next.entries.get('profile:1/set/p_roll')?.value,'50');
 assert.equal(next.unsupported.length,0);
 assert.ok(compareCli(parseCli(explorer.snapshots[0].cli),parseCli(explorer.snapshots[1].cli)).warnings.some(w=>w.includes('Different firmware')));
 assert.equal(micro.snapshots.length,0);assert.equal(micro.flights.length,0);
 assert.ok(freestyle.snapshots.every(s=>s.cli.startsWith('# DEMO:')));
});
test('demo reset creates a fresh dataset without sharing mutable arrays or record objects', () => {
 const original=createDemoCabinet(reference), expected=structuredClone(original), second=createDemoCabinet(reference);
 original.drones[0].snapshots[0].cli='changed';original.drones[0].noteCommits[0].title='changed';original.drones[0].flights.length=0;
 assert.deepEqual(second,expected);assert.deepEqual(createDemoCabinet(reference),expected);
 assert.doesNotThrow(()=>encodeCabinet(createDemoCabinet(new Date(2024,2,1,12))));
 assert.throws(()=>createDemoCabinet(new Date('invalid')));
});
