import test from 'node:test';
import assert from 'node:assert/strict';
import {releaseApk,releasePage} from '../src/release-assets.ts';

test('only the matching release APK and checksum enable verified in-app download',()=>{
 const tag='v0.8.2';
 const root='https://github.com/dlevchuk/fpv-workbench/releases/download/'+tag+'/';
 const apk={name:'fpv-workbench-0.8.2-android.apk',browser_download_url:root+'fpv-workbench-0.8.2-android.apk',size:14_000_000};
 const sha={name:'SHA256SUMS',browser_download_url:root+'SHA256SUMS'};
 assert.deepEqual(releaseApk(tag,[apk,sha]),{size:14_000_000});
 for(const assets of [[apk],[apk,apk,sha],[apk,{...sha,browser_download_url:'https://example.com/SHA256SUMS'}],
  [{...apk,size:1e12},sha],[{...apk,browser_download_url:apk.browser_download_url+'?download=1'},sha],
  [{...apk,browser_download_url:apk.browser_download_url.replace(tag,'v0.8.3')},sha]]) assert.equal(releaseApk(tag,assets),null);
 assert.equal(releaseApk('v0.8.2/../../', [apk,sha]),null);
 assert.equal(releasePage('v0.8.2/../../'),'https://github.com/dlevchuk/fpv-workbench/releases');
 assert.equal(releasePage(tag),'https://github.com/dlevchuk/fpv-workbench/releases/tag/'+tag);
});
