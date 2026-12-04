import {t} from './i18n.ts';
import {documentKeys,type Change} from './workspace-store';
function open(){return new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('fpv-documents',1);r.onupgradeneeded=()=>r.result.createObjectStore('documents');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export async function readBrowserDocument(key:string){const db=await open();try{return await new Promise<string|null>((resolve,reject)=>{const r=db.transaction('documents').objectStore('documents').get(key);r.onsuccess=()=>{if(r.result!==undefined&&typeof r.result!=='string'){reject(new Error(t('Некоректний документ.')));return;}try{resolve(r.result??(documentKeys.includes(key as typeof documentKeys[number])?localStorage.getItem(key):null));}catch(e){reject(e);}};r.onerror=()=>reject(r.error);});}finally{db.close();}}
export async function commitBrowserDocuments(changes:Change[],backup:boolean){
 for(const c of changes)if(!documentKeys.includes(c.key as typeof documentKeys[number])||new TextEncoder().encode(c.value).length>10*1024*1024)throw new Error(t('Некоректний документ.'));
 const db=await open();try{await new Promise<void>((resolve,reject)=>{
  const tx=db.transaction('documents','readwrite'),store=tx.objectStore('documents'),current:Record<string,string|null>={};let pending=documentKeys.length,failure:unknown;
  tx.oncomplete=()=>resolve();tx.onabort=()=>reject(failure??tx.error);tx.onerror=()=>{};
  for(const key of documentKeys){const r=store.get(key);r.onsuccess=()=>{try{
    if(r.result!==undefined&&typeof r.result!=='string')throw new Error(t('Некоректний документ.'));
    current[key]=r.result??localStorage.getItem(key);if(--pending)return;
    for(const c of changes)if(current[c.key]!==c.expected)throw Object.assign(new Error(t('Дані змінилися. Оновіть сторінку.')),{code:'CONFLICT'});
    if(backup){for(const key of documentKeys)if(current[key]!==null)store.put(current[key],'backup:'+key);else store.delete('backup:'+key);store.put(new Date().toISOString(),'backup:date');}
    for(const c of changes)store.put(c.value,c.key);
  }catch(e){failure=e;tx.abort();}};}
 });}finally{db.close();}
}
