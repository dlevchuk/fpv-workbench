import {test} from 'node:test';
import assert from 'node:assert/strict';
import {presetPhotoUrl,removePresetPhoto,savePresetPhoto,manufacturerGallery} from '../src/preset-photos.ts';
import {droneCatalog} from '../src/drone-catalog.ts';
import {catalog} from '../src/catalog.ts';

test('preset photos are independent per variant and can be replaced or removed',()=>{
 const records=new Map<string,string>();
 const store={getItem:(key:string)=>records.get(key)??null,setItem:(key:string,value:string)=>{records.set(key,value);},removeItem:(key:string)=>{records.delete(key);}};
 const fixture=new Uint8Array(24);fixture.set([255,216,255]);
 assert.equal(presetPhotoUrl(store,'air65-racing'),null);
 savePresetPhoto(store,'air65-racing',fixture);
 assert.match(presetPhotoUrl(store,'air65-racing')??'',/^data:image\/jpeg;base64,/);
 assert.equal(presetPhotoUrl(store,'air65-freestyle'),null);
 const before=presetPhotoUrl(store,'air65-racing');
 assert.throws(()=>savePresetPhoto(store,'air65-racing',new Uint8Array(24)),/Invalid preset photo/);
 assert.throws(()=>savePresetPhoto(store,'bad/key',fixture),/Invalid preset ID/);
 assert.equal(presetPhotoUrl(store,'air65-racing'),before);
 removePresetPhoto(store,'air65-racing');
 assert.equal(presetPhotoUrl(store,'air65-racing'),null);
});

test('current catalog variants link to manufacturer pages rather than raw embedded files',()=>{
 for(const preset of [...droneCatalog,...catalog]){
  const gallery=new URL(manufacturerGallery(preset));
  assert.equal(gallery.protocol,'https:');
  assert.match(gallery.hostname,/^(betafpv\.com|www\.happymodel\.cn)$/);
  assert.doesNotMatch(gallery.pathname,/\.(?:pdf|jpe?g|png|webp)$/i);
 }
});
