import test from 'node:test';
import assert from 'node:assert/strict';
import {journalMonthToDate} from '../src/journal-month.ts';

test('month-to-date groups dated entries, never placing old, future or undated time',()=>{
 const summary=journalMonthToDate([
  {date:'2026-02-28',durationSeconds:11},
  {date:'2026-03-01',durationSeconds:120},
  {date:'2026-03-01',durationSeconds:90},
  {date:'2026-03-03',durationSeconds:31},
  {date:'2026-03-04',durationSeconds:47},
  {date:'2026-03-00',durationSeconds:73},
  {date:'2026-03-02T00:00:00Z',durationSeconds:43},
  {date:null,durationSeconds:3600},
  {durationSeconds:7200},
 ],'2026-03-03');
 assert.deepEqual(summary,{count:3,seconds:241,days:[
  {date:'2026-03-01',seconds:210,count:2},
  {date:'2026-03-02',seconds:0,count:0},
  {date:'2026-03-03',seconds:31,count:1},
 ]});
});

test('first day and leap-day keep their civil dates',()=>{
 assert.equal(journalMonthToDate([],'2027-01-01').days.length,1);
 const summary=journalMonthToDate([{date:'2024-02-29',durationSeconds:12}],'2024-02-29');
 assert.equal(summary.days.length,29);
 assert.equal(summary.days.at(-1)?.seconds,12);
});
