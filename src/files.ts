import {t,localizedNativeError} from './i18n.ts';
import {registerPlugin} from '@capacitor/core';
import {isAndroid,isIOS} from './android';
import {zipLimit} from './zip';

const NativeFiles=registerPlugin<{
  open(options:{kind:'cabinet'|'cli'|'archive'|'photo'}):Promise<{cancelled:boolean;text?:string;base64?:string}>;
  save(options:{name:string;text?:string;base64?:string;mime:string}):Promise<{cancelled:boolean}>;
  share(options:{name:string;text?:string;base64?:string;mime:string}):Promise<void>;
putPhoto(options:{id:string;base64:string}):Promise<void>;readPhoto(options:{id:string}):Promise<{base64:string}>;removePhoto(options:{id:string}):Promise<void>;}>('WorkbenchFiles');
const NativeZip=registerPlugin<{
 open():Promise<{cancelled:boolean;base64?:string}>;
 save(options:{name:string;base64:string}):Promise<{cancelled:boolean}>;
 share(options:{name:string;base64:string}):Promise<{cancelled:boolean}>;
}>('WorkbenchZip');
let pickerBusy=false;
async function nativeAction<T>(action:()=>Promise<T>){if(pickerBusy)throw new Error(t("Завершіть поточну операцію з файлом."));pickerBusy=true;try{return await action();}catch(error){throw localizedNativeError(error);}finally{pickerBusy=false;}}
export async function openNativeFile(kind:'cabinet'|'cli'|'archive'|'photo'){
  const result=await nativeAction(()=>NativeFiles.open({kind}));if(result.cancelled)return null;
  if(typeof result.text!=='string')throw new Error(t("Не вдалося прочитати файл."));
  const limit=kind==='cli'?524288:10*1024*1024;
  if(new TextEncoder().encode(result.text).length>limit)throw new Error(t("Файл перевищує дозволений розмір."));
  return result.text;
}
export async function saveText(text:string,name:string,type='application/json',share=false){
  if(isAndroid){
    const options={text,name,mime:type.startsWith('text/plain')?'text/plain':'application/json'};
    if(share){await nativeAction(()=>NativeFiles.share(options));return true;}
    return !(await nativeAction(()=>NativeFiles.save(options))).cancelled;
  }
  const url=URL.createObjectURL(new Blob([text],{type}));
  const link=document.createElement('a');link.href=url;link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);return true;
}

export function toBase64(bytes:Uint8Array){let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(raw);}
export function fromBase64(raw:string){return Uint8Array.from(atob(raw),c=>c.charCodeAt(0));}
export async function openBinary(kind:'archive'|'photo'){
 const r=await nativeAction(()=>isIOS&&kind==='archive'?NativeZip.open():NativeFiles.open({kind}));
 if(r.cancelled)return null;
 if(!r.base64)throw new Error(t("Файл недоступний."));
 const limit=kind==='photo'?2*1024*1024:zipLimit;
 if(r.base64.length>Math.ceil(limit/3)*4)throw new Error(t("Файл перевищує дозволений розмір."));
 const bytes=fromBase64(r.base64);
 if(bytes.length>limit)throw new Error(t("Файл перевищує дозволений розмір."));
 return bytes;
}
export async function saveBinary(bytes:Uint8Array,name:string,share=false){
 if(isIOS){
  if(bytes.length>zipLimit)throw new Error(t("Копія перевищує 25 MiB."));
  const options={name,base64:toBase64(bytes)};
  return !(await nativeAction(()=>share?NativeZip.share(options):NativeZip.save(options))).cancelled;
 }
 if(isAndroid){const options={base64:toBase64(bytes),name,mime:'application/zip'};if(share){await nativeAction(()=>NativeFiles.share(options));return true;}return !(await nativeAction(()=>NativeFiles.save(options))).cancelled;}
 const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/zip'}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return true;
}
function photoDb(){return new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('fpv-photos',1);r.onupgradeneeded=()=>r.result.createObjectStore('photos');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
const demoPhotos=new Map<string,Uint8Array>();
export function clearDemoPhotos(){demoPhotos.clear();}
export async function putPhoto(id:string,bytes:Uint8Array,demo=false){
 if(demo){demoPhotos.set(id,bytes.slice());return;}
 if(isAndroid){await NativeFiles.putPhoto({id,base64:toBase64(bytes)}).catch(error=>{throw localizedNativeError(error);});return;}
 const db=await photoDb();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('photos','readwrite');tx.objectStore('photos').add(bytes,id);tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);tx.onerror=()=>{};});}finally{db.close();}
}
export async function readPhoto(id:string){if(demoPhotos.has(id))return demoPhotos.get(id)!.slice();if(isAndroid)return fromBase64((await NativeFiles.readPhoto({id}).catch(error=>{throw localizedNativeError(error);})).base64);const db=await photoDb();try{return await new Promise<Uint8Array>((resolve,reject)=>{const tx=db.transaction('photos');const r=tx.objectStore('photos').get(id);r.onsuccess=()=>r.result?resolve(new Uint8Array(r.result)):reject(new Error(t("Фото недоступне.")));r.onerror=()=>reject(r.error);});}finally{db.close();}}

// Only call this for provisional photos that were never referenced by a committed document.
export async function removePhoto(id:string,demo=false) {
 if(demo){demoPhotos.delete(id);return;}
 if(isAndroid){await NativeFiles.removePhoto({id});return;}
 const db=await photoDb();
 try {
  await new Promise<void>((resolve,reject)=>{
   const tx=db.transaction('photos','readwrite');
   tx.objectStore('photos').delete(id);
   tx.oncomplete=()=>resolve();
   tx.onabort=()=>reject(tx.error);
  });
 }finally{db.close();}
}
