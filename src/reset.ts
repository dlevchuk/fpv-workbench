import {registerPlugin} from '@capacitor/core';
import {isAndroid} from './android';
import {emptyCabinet,encodeCabinet} from './inventory-store';
import {cabinetKey,placesKey,channelsKey} from './workspace-store';
const Native=registerPlugin<{reset(options:{confirmation:string}):Promise<void>}>('WorkbenchStorage');
export async function clearLocalData(confirmation:string){
 if(confirmation!=='ВИДАЛИТИ')throw new Error('Confirmation required');
 if(isAndroid)await Native.reset({confirmation});
 else{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('fpv-documents',1);r.onupgradeneeded=()=>r.result.createObjectStore('documents');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('documents','readwrite'),store=tx.objectStore('documents');store.clear();store.put(encodeCabinet(emptyCabinet()),cabinetKey);store.put('[]',placesKey);store.put('null',channelsKey);tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);tx.onerror=()=>{};});}finally{db.close();}
  const photos=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('fpv-photos',1);r.onupgradeneeded=()=>r.result.createObjectStore('photos');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});try{await new Promise<void>((resolve,reject)=>{const tx=photos.transaction('photos','readwrite');tx.objectStore('photos').clear();tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);tx.onerror=()=>{};});}finally{photos.close();}
 }
 for(const key of Object.keys(localStorage))if(key===cabinetKey||key===placesKey||key===channelsKey||key.startsWith('fpv-workbench:'))localStorage.removeItem(key);
}
