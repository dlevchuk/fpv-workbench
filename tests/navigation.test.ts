import test from 'node:test';
import assert from 'node:assert/strict';
import {androidBackDestination} from '../src/navigation.ts';

test('Android Back returns through the current drone and tool hierarchy',()=>{
  assert.deepEqual(androidBackDestination('vault','drone-1'),{page:'cabinet',selected:'drone-1'});
  assert.deepEqual(androidBackDestination('cabinet','drone-1'),{page:'cabinet',selected:''});
  for(const page of ['weather','calculators','resources'] as const)assert.deepEqual(androidBackDestination(page,''),{page:'tools',selected:''});
  for(const page of ['tools','settings','overview'] as const)assert.deepEqual(androidBackDestination(page,''),{page:'cabinet',selected:''});
  assert.equal(androidBackDestination('cabinet',''),null);
});
