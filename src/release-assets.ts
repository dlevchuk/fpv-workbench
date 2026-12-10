const root='https://github.com/dlevchuk/fpv-workbench/releases';
const maxApkBytes=64*1024*1024;
export const releaseTag=/^v[0-9]{1,9}\.[0-9]{1,9}\.[0-9]{1,9}(?:-[A-Za-z0-9]+(?:[.-][A-Za-z0-9]+)*)?$/;

export function releasePage(tag:string){
 return tag.length<=80&&releaseTag.test(tag)?root+'/tag/'+tag:root;
}

export function releaseApk(tag:string,assets:unknown){
 if(tag.length>80||!releaseTag.test(tag)||!Array.isArray(assets))return null;
 const prefix=root+'/download/'+tag+'/';
 const name='fpv-workbench-'+tag.slice(1)+'-android.apk';
 const matches=(filename:string)=>assets.filter(a=>a?.name===filename&&a.browser_download_url===prefix+filename);
 const apks=matches(name),checksums=matches('SHA256SUMS');
 const size=apks[0]?.size;
 return apks.length===1&&checksums.length===1&&Number.isSafeInteger(size)&&size>0&&size<=maxApkBytes?
  {size}:null;
}
