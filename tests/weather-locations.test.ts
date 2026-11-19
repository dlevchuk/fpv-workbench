import test from 'node:test';
import assert from 'node:assert/strict';
import {geocodingUrl,parseLocations,decodePlaces} from '../src/weather-locations.ts';
test('location search encodes names and validates public API responses',()=>{
 const url=new URL(geocodingUrl('  Київ, Україна  '));assert.equal(url.searchParams.get('name'),'Київ, Україна');assert.equal(url.searchParams.get('language'),'uk');
 assert.throws(()=>geocodingUrl('x'));assert.throws(()=>geocodingUrl('a'.repeat(121)));
 assert.deepEqual(parseLocations({}),[]);assert.throws(()=>parseLocations(null));assert.throws(()=>parseLocations({results:{}}));
 const results=parseLocations({results:[{id:1,name:'Київ',admin1:'Київ',country:'Україна',latitude:50.45,longitude:30.52},{id:2,name:'invalid',latitude:91,longitude:0},{id:3,name:'invalid',latitude:null,longitude:0}]});
 assert.deepEqual(results,[{id:'1',name:'Київ, Київ, Україна',latitude:50.45,longitude:30.52}]);
});
test('saved places roundtrip, reject invalid coordinates, duplicates and excessive records',()=>{
 const place={id:'place-1',name:'Поле',latitude:0,longitude:-180};
 assert.deepEqual(decodePlaces(JSON.stringify([place])),[place]);
 for(const v of [null,{},[place,place],[{...place,latitude:null}],[{...place,longitude:181}],[{...place,name:''}],Array.from({length:51},(_,i)=>({...place,id:String(i)}))])assert.throws(()=>decodePlaces(JSON.stringify(v)));
});
