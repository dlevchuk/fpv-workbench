import {validateChannels,type BackupPreview} from './backup-format';
export {parseBackup,type BackupPreview} from './backup-format';
import {t} from './i18n.ts';
import {encodeCabinet,type CabinetData} from './inventory-store';
import {decodePlaces,placesKey} from './weather-locations';
import {readDocument} from './storage';
import {channelsKey} from './workspace-store';
import {readPhoto,putPhoto,removePhoto} from './files';
import {validatePhoto} from './photos';
import {writeZip,zipLimit} from './zip';

const encode=(s:string)=>new TextEncoder().encode(s);

export async function createBackup(data:CabinetData,demo=false){
 const places=demo?'[]':await readDocument(placesKey,decodePlaces)??'[]';
 const channels=demo?'null':await readDocument(channelsKey,validateChannels)??'null';
 const files:Record<string,Uint8Array>={
  'cabinet.json':encode(encodeCabinet(data)),
  'places.json':encode(places),
  'channels.json':encode(channels),
  'manifest.json':encode(JSON.stringify({format:'fpv-workbench',version:1,date:new Date().toISOString()})),
 };
 let total=Object.values(files).reduce((sum,bytes)=>sum+bytes.length,0);
 for(const {photo} of data.drones){
  if(!photo)continue;
  const name='photos/'+photo.id;
  const bytes=files[name]??await readPhoto(photo.id);
  if(validatePhoto(bytes).mime!==photo.mime)throw new Error(t("Фото не відповідає картці."));
  if(!files[name])total+=bytes.length;
  if(total>zipLimit)throw new Error(t("ZIP перевищує 25 MiB."));
  files[name]=bytes;
 }
 return writeZip(files);
}

export async function validateBackupPhotos(preview:BackupPreview) {
 for(const bytes of Object.values(preview.photos)){
  const {mime}=validatePhoto(bytes);
  const bitmap=await createImageBitmap(new Blob([new Uint8Array(bytes)],{type:mime}));
  bitmap.close();
 }
}

export async function restoreBackup(preview:BackupPreview,demo:boolean,commit:(data:CabinetData)=>Promise<boolean>){
 const ids=new Map<string,string>();
 let committed=false;
 try{
  for(const [id,bytes] of Object.entries(preview.photos)){
   const next=crypto.randomUUID();
   await putPhoto(next,bytes,demo);
   ids.set(id,next);
  }
  const data={...preview.data,drones:preview.data.drones.map(drone=>{
   if(!drone.photo)return drone;
   const id=ids.get(drone.photo.id);
   if(!id)throw new Error(t("Фото відсутнє або пошкоджене."));
   return {...drone,photo:{...drone.photo,id}};
  })};
  committed=await commit(data);
  return committed;
 }finally{
  // A failed restore owns only its new IDs. Current and rollback photos stay available.
  if(!committed)await Promise.allSettled([...ids.values()].map(id=>removePhoto(id,demo)));
 }
}
