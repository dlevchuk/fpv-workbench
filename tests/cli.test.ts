import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCli, compareCli } from '../src/cli.ts';

test('scope, last assignment, CRLF, original export and unsupported commands', () => {
  const text = '# Betaflight / STM32F405 (S405) 4.5.1 Jun 1\r\nset a = 1\r\nprofile 0\r\nset a = 2\r\nprofile 1\r\nset a = 3\r\nset a = 4\r\nrateprofile 0\r\nset rate = 500\r\nunknown x\r\n';
  const p = parseCli(text);
  assert.equal(p.original, text);
  assert.equal(p.version, '4.5.1');
  assert.equal(p.entries.get('master/set/a')?.value, '1');
  assert.equal(p.entries.get('profile:0/set/a')?.value, '2');
  assert.equal(p.entries.get('profile:1/set/a')?.value, '4');
  assert.equal(p.entries.get('rateprofile:0/set/rate')?.value, '500');
  assert.equal(p.unsupported.length, 1);
});
test('semantic matching ignores order and reports explicit value changes', () => {
  const a = parseCli('resource MOTOR 1 A01\nfeature GPS\nset a = 1\nset removed = 9');
  const b = parseCli('set a=2\nfeature -GPS\nresource MOTOR 1 A01\nset added = 3');
  assert.deepEqual(compareCli(a,b).changes.map(x => x.status).sort(), ['added','changed','changed','removed','unchanged']);
  assert.equal(compareCli(a,b,'resource').changes.length, 1);
  assert.ok(compareCli(a,b).warnings.some(x => x.includes('unknown')));
});
test('reset clears earlier assignments and versions trigger a warning', () => {
  assert.equal(parseCli('set a = 1\ndefaults nosave\nset b = 2').entries.size, 1);
  const a = parseCli('# Betaflight / STM32F405 4.4.0 Jan');
  const b = parseCli('# Betaflight / STM32F405 4.5.0 Jan');
  assert.ok(compareCli(a,b).warnings.some(x => x.includes('Different firmware')));
  assert.throws(() => parseCli('a'.repeat(524289)));
});
