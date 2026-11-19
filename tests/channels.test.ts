import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allocateChannels, channels, type Channel } from '../src/channels.ts';
const make=(values:number[]):Channel[]=>values.map((frequency,i)=>({id:`C${i}`,band:'test',frequency}));
function brute(values:Channel[],anchor:string,count:number){
 let best=0;
 function visit(start:number,picked:Channel[]){
  if(picked.length===count){if(!picked.some(c=>c.id===anchor))return;const frequencies=picked.map(c=>c.frequency).sort((a,b)=>a-b);best=Math.max(best,Math.min(...frequencies.slice(1).map((f,i)=>f-frequencies[i])));return;}
  for(let i=start;i<values.length;i++)visit(i+1,[...picked,values[i]]);
 }
 visit(0,[]);return best;
}
test('matches exhaustive optimum for every anchor and group size on irregular frequency sets',()=>{
 for(const values of [[1,3,8,9,12,20,31],[10,14,15,18,23,27],[1,2,3,4,5,6,7]]){
  const candidates=make(values);
  for(const anchor of candidates)for(let count=2;count<=candidates.length;count++){
   const result=allocateChannels(candidates,anchor.id,count);
   assert.equal(result.minGap,brute(candidates,anchor.id,count));
   assert.equal(result.assigned[0].id,anchor.id);
   assert.equal(result.assigned.length,count);
   assert.equal(new Set(result.assigned.map(c=>c.frequency)).size,count);
  }
 }
});
test('Raceband and identical-frequency aliases',()=>{
 const result=allocateChannels(channels.filter(c=>c.band==='R'),'R1',4);
 assert.equal(result.minGap,74);
 assert.equal(allocateChannels(channels,'R1',2).assigned[1].frequency,5945);
 const duplicates=channels.filter(c=>['R7','F8','R1'].includes(c.id));
 assert.throws(()=>allocateChannels(duplicates,'R1',3),/Недостатньо/);
 assert.equal(allocateChannels(duplicates,'R7',2).assigned[0].id,'R7');
});
test('rejects missing anchor, invalid counts and invalid frequencies',()=>{
 assert.throws(()=>allocateChannels([],'R1',2));
 for(const count of [0,1,2.5,NaN,Infinity])assert.throws(()=>allocateChannels(channels,'R1',count));
 assert.throws(()=>allocateChannels(make([NaN,5800]),'C0',2));
 assert.throws(()=>allocateChannels(channels.filter(c=>c.id!=='R1'),'R1',2));
});
