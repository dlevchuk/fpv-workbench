import {test} from 'node:test';
import assert from 'node:assert/strict';
import {releaseMetadata,shouldPublish} from '../scripts/release-plan.mjs';
test('release planning publishes only new main versions or matching tags and fails closed on API errors',async()=>{
 let calls=0;const lookup=async()=>{calls++;return new Response('',{status:404});};
 assert.equal(await shouldPublish('pull_request','refs/pull/1/merge','0.4.1',lookup),false);
 assert.equal(await shouldPublish('workflow_dispatch','refs/heads/main','0.4.1',lookup),false);
 assert.equal(await shouldPublish('push','refs/heads/feature','0.4.1',lookup),false);assert.equal(calls,0);
 assert.equal(await shouldPublish('push','refs/heads/main','0.4.1',lookup),true);
 assert.equal(await shouldPublish('push','refs/tags/v0.4.1','0.4.1',lookup),true);
 await assert.rejects(shouldPublish('push','refs/tags/v0.4.0','0.4.1',lookup));
 const exists=async()=>Response.json({tag_name:'v0.4.1',draft:false});assert.equal(await shouldPublish('push','refs/heads/main','0.4.1',exists),false);
 await assert.rejects(shouldPublish('push','refs/heads/main','0.4.1',async()=>new Response('',{status:500})));
 await assert.rejects(shouldPublish('push','refs/heads/main','0.4.1',async()=>Response.json({tag_name:'v0.4.1',draft:true})));
});
test('release metadata keeps npm, lock, Android and release notes consistent',()=>{
 releaseMetadata();
 const files={'package.json':'{"version":"0.4.1"}','package-lock.json':'{"version":"0.4.1","packages":{"":{"version":"0.4.1"}}}', 'android/app/build.gradle':"versionCode = (project.findProperty('fpvVersionCode') ?: '6').toInteger()\nversionName = (project.findProperty('fpvVersionName') ?: '0.4.1')",'docs/releases/v0.4.1.md':'Release notes'};
 assert.deepEqual(releaseMetadata(p=>files[p]),{version:'0.4.1',build:6});
 assert.throws(()=>releaseMetadata(p=>p==='package-lock.json'?files[p].replace('0.4.1','0.4.0'):files[p]));
 assert.throws(()=>releaseMetadata(p=>p.endsWith('.md')?'':files[p]));
});
