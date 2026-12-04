import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTheme,effectiveTheme} from '../src/appearance.ts';
test('appearance defaults and persisted settings validate without replacing corrupt data',()=>{
 assert.equal(parseTheme(null),'dark');
 for(const theme of ['dark','light','system'])assert.equal(parseTheme(JSON.stringify({version:1,theme})),theme);
 for(const raw of ['{broken','null','{"version":2,"theme":"light"}','{"version":1,"theme":"pink"}'])assert.throws(()=>parseTheme(raw));
 assert.equal(effectiveTheme('system',false),'light');assert.equal(effectiveTheme('system',true),'dark');assert.equal(effectiveTheme('dark',false),'dark');
});
