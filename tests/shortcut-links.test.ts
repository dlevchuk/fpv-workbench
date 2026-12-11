import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lastOpenedActiveDrone,parseAndroidShortcut,parseIosShortcut} from '../src/shortcut-links.ts';
import {newDrone} from '../src/inventory-store.ts';

test('static shortcut intents match the exact navigation allowlist',()=>{
 const manifest=readFileSync(new URL('../android/app/src/main/AndroidManifest.xml',import.meta.url),'utf8');
 const xml=readFileSync(new URL('../android/app/src/main/res/xml/launcher_shortcuts.xml',import.meta.url),'utf8');
 assert.match(manifest,/android:name="android.app.shortcuts" android:resource="@xml\/launcher_shortcuts"/);
 const urls=Array.from(xml.matchAll(/android:data="([^"]+)"/g),match=>match[1]);
 assert.deepEqual(urls.map(parseAndroidShortcut),['record-flight','record-simulator','last-drone']);
 for(const value of [undefined,null,0,{},'constructor','https://example.com/shortcut/record-flight',urls[0]+'?id=test',urls[0]+'/',urls[0].replace('record','delete')])assert.equal(parseAndroidShortcut(value),null);
});
test('the last opened board excludes archives and never substitutes an untouched record',()=>{
 const a={...newDrone(),lastOpenedAt:'2026-12-10T10:00:00+02:00'};
 const b={...newDrone(),lastOpenedAt:'2026-12-10T09:00:00Z'};
 const archived={...newDrone(),status:'archived' as const,lastOpenedAt:'2026-12-11T10:00:00Z'};
 const untouched={...newDrone(),updatedAt:'2026-12-12T10:00:00Z'};
 assert.equal(lastOpenedActiveDrone([a,b,archived,untouched]),b);
 assert.equal(lastOpenedActiveDrone([archived,untouched]),undefined);
});

test('iOS App Intents routes carry one exact invocation ID and no caller data',()=>{
 const prefix='com.dlevchuk.fpvworkbench://shortcut/';
 const id='099f8dd5-9c73-4d13-ace7-15427870bdab';
 const allowed=['record-flight','record-simulator','last-drone'] as const;
 for(const action of allowed){
  assert.deepEqual(parseIosShortcut(prefix+action+'?id='+id),{action,id});
 }
 const base=prefix+allowed[0]+'?id='+id;
 for(const value of [null,{},prefix+allowed[0],prefix+'erase?id='+id,base+'&drone=42',base+'#fragment',base+'\n',base.replace(id,'not-a-uuid'),base.replace('4d13','5d13'),base.replace('ace7','fce7'),base.replace('://shortcut','://SHORTCUT')]){
  assert.equal(parseIosShortcut(value),null);
 }
});
