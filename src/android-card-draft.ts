import {droneCatalog,type DronePreset} from './drone-catalog';
import {presetKeys,type PresetKey} from './drone-preset-apply';
import {decodeCabinet,emptyCabinet,type Drone} from './inventory-store';

export const androidCardDraftKey='fpv-android:drone-draft:v1';
const maxEncodedPhoto=2_800_000;
export type CardDraft={drone:Drone;preset:DronePreset|null;touched:ReadonlySet<PresetKey>;photo:Uint8Array|null};

function encodePhoto(photo:Uint8Array|null){
 if(!photo)return null;
 let binary='';
 for(let offset=0;offset<photo.length;offset+=0x4000)binary+=String.fromCharCode(...photo.subarray(offset,offset+0x4000));
 return btoa(binary);
}

/** Card name may still be empty until the user commits it. Other fields use the ordinary schema. */
function validateDraftDrone(value:Drone){
 const {name}=value;
 if(typeof name!=='string'||name.length>120)throw new Error('Invalid draft name');
 const drone=decodeCabinet(JSON.stringify({...emptyCabinet(),drones:[{...value,name:name.trim()?name:'(draft)'}]}),true).drones[0];
 return {...drone,name};
}

export function readCardDraft():CardDraft|null{
 try{
  const raw=localStorage.getItem(androidCardDraftKey);if(!raw)return null;
  const saved=JSON.parse(raw);
  const drone=validateDraftDrone(saved.drone);
  const preset=droneCatalog.find(p=>p.id===saved.presetId)??null;
  const touched=new Set(presetKeys.filter(field=>Array.isArray(saved.touched)&&saved.touched.includes(field)));
  if(saved.photo!==null&&(typeof saved.photo!=='string'||saved.photo.length>maxEncodedPhoto))return null;
  const photo=saved.photo===null?null:Uint8Array.from(atob(saved.photo),char=>char.charCodeAt(0));
  return {drone,preset,touched,photo};
 }catch{return null;}
}

export function saveCardDraft({drone,preset,touched,photo}:CardDraft){
 const encoded=encodePhoto(photo);
 if(encoded&&encoded.length>maxEncodedPhoto)throw new Error('Draft photo limit exceeded');
 localStorage.setItem(androidCardDraftKey,JSON.stringify({drone:validateDraftDrone(drone),presetId:preset?.id,touched:[...touched],photo:encoded}));
}

export function clearCardDraft(id:string){
 const raw=localStorage.getItem(androidCardDraftKey);
 if(raw&&JSON.parse(raw)?.drone?.id===id)localStorage.removeItem(androidCardDraftKey);
}
