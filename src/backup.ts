import {validateChannels,type BackupPreview} from './backup-format';
export {parseBackup,type BackupPreview} from './backup-format';
import {t} from './i18n.ts';
import {decodeCabinet,encodeCabinet,type CabinetData} from './inventory-store';
import {decodePlaces,placesKey} from './weather-locations';
import {readDocument} from './storage';
import {channelsKey} from './workspace-store';
import {readPhoto,putPhoto} from './files';
import {validatePhoto} from './photos';
import {readZip,writeZip} from './zip';
const encode=(s:string)=>new TextEncoder().encode(s),decode=(b:Uint8Array)=>new TextDecoder('utf-8',{fatal:true}).decode(b);
export async function createBackup(data:CabinetData,demo=false){
 const places=demo?'[]':await readDocument(placesKey,decodePlaces)??'[]',channels=demo?'null':await readDocument(channelsKey,validateChannels)??'null';decodePlaces(places);validateChannels(channels);
 const files:Record<string,Uint8Array>={'cabinet.json':encode(encodeCabinet(data)),'places.json':encode(places),'channels.json':encode(channels),'manifest.json':encode(JSON.stringify({format:'fpv-workbench',version:1,date:new Date().toISOString()}))};
 for(const drone of data.drones)if(drone.photo){const bytes=await readPhoto(drone.photo.id);if(validatePhoto(bytes).mime!==drone.photo.mime)throw new Error(t("Фото не відповідає картці."));files['photos/'+drone.photo.id]=bytes;}
 return writeZip(files);
}
export async function stageBackup(preview:BackupPreview,demo=false){
 const ids=new Map<string,string>();for(const [id,bytes] of Object.entries(preview.photos)){const image=await createImageBitmap(new Blob([new Uint8Array(bytes)]));image.close();const next=crypto.randomUUID();await putPhoto(next,bytes,demo);ids.set(id,next);}
 return {...preview.data,drones:preview.data.drones.map(d=>({...d,photo:d.photo?{...d.photo,id:ids.get(d.photo.id)??d.photo.id}:null}))};
}
