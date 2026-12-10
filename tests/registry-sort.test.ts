import assert from 'node:assert/strict';
import test from 'node:test';
import {parseRegistrySort, registrySortOptions} from '../src/registry-sort.ts';

test('registry sort accepts known values and defaults to recent for missing or invalid preferences',()=>{
 for(const value of Object.keys(registrySortOptions))assert.equal(parseRegistrySort(value),value);
 for(const value of [null,'','unknown','constructor','__proto__'])assert.equal(parseRegistrySort(value),'recent');
});
