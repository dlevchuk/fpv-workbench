import assert from 'node:assert/strict';
import {readFileSync,appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export function releaseMetadata(read=path=>readFileSync(path,'utf8')){
 const version=JSON.parse(read('package.json')).version;
 assert.match(version,/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
 const lock=JSON.parse(read('package-lock.json'));
 assert.equal(lock.version,version);assert.equal(lock.packages[''].version,version);
 const gradle=read('android/app/build.gradle');
 assert.equal(gradle.match(/versionName.*\?: '([^']+)'/)?.[1],version);
 const build=Number(gradle.match(/versionCode.*\?: '(\d+)'/)?.[1]);
 assert.ok(Number.isSafeInteger(build)&&build>0&&build<=2100000000);
 assert.ok(read(`docs/releases/v${version}.md`).trim());
 return {version,build};
}
export async function shouldPublish(event,ref,version,lookup){
 if(event!=='push')return false;
 if(ref.startsWith('refs/tags/v')){assert.equal(ref,`refs/tags/v${version}`);return true;}
 if(ref!=='refs/heads/main')return false;
 const response=await lookup(version);
 if(response.status===404)return true;
 if(!response.ok)throw new Error(`Release lookup failed (${response.status}); publication stopped.`);
 const release=await response.json();
 assert.equal(release.tag_name,`v${version}`);
 assert.equal(release.draft,false,'Existing draft requires manual review.');
 return false;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {version}=releaseMetadata();
 const publish=await shouldPublish(process.env.GITHUB_EVENT_NAME,process.env.GITHUB_REF,version,v=>fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/releases/tags/v${v}`,{headers:{Accept:'application/vnd.github+json',Authorization:`Bearer ${process.env.GITHUB_TOKEN}`},signal:AbortSignal.timeout(15000)}));
 appendFileSync(process.env.GITHUB_OUTPUT,`version=${version}\npublish=${publish}\n`);
 console.log(publish?`Release v${version} will be published after all checks.`:`No automatic publication for v${version}.`);
}
