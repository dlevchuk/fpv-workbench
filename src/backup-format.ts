import {t} from './i18n.ts';
import {decodeCabinet,type CabinetData} from './inventory-store.ts';
import {decodePlaces} from './weather-locations.ts';
import {validatePhoto} from './photos.ts';
import {readZip,zipLimit} from './zip.ts';
const decode=(b:Uint8Array)=>new TextDecoder('utf-8',{fatal:true}).decode(b);
export type ChannelSettings = {version:1;enabled:string[];anchor:string;pilots:number;excluded:string[];fixed?:string[]};
const channelId = /^[ABEFRLX][1-8]$/;
export function validateChannels(raw:string): ChannelSettings | null {
 const data=JSON.parse(raw);
 if(data===null)return null;
 if(data.version!==1||!Array.isArray(data.enabled)||data.enabled.length>7||new Set(data.enabled).size!==data.enabled.length||!data.enabled.every((band:unknown)=>typeof band==='string'&&['A','B','E','F','R','L','X'].includes(band))||!Number.isInteger(data.pilots)||data.pilots<2||data.pilots>8||typeof data.anchor!=='string'||(data.anchor!==''&&!channelId.test(data.anchor))||!Array.isArray(data.excluded)||data.excluded.length>56||new Set(data.excluded).size!==data.excluded.length||!data.excluded.every((channel:unknown)=>typeof channel==='string'&&channelId.test(channel))||(data.fixed!==undefined&&(!Array.isArray(data.fixed)||data.fixed.length!==data.pilots||!data.fixed.every((slot:unknown)=>typeof slot==='string'&&(slot===''||channelId.test(slot))))))throw new Error(t("Некоректні параметри каналів."));
 return data;
}
export type BackupPreview={data:CabinetData;places:string|null;channels:string|null;date:string|null;photos:Record<string,Uint8Array>};
export function parseBackup(bytes:Uint8Array,currentOnly=false):BackupPreview {
 if(bytes.length>zipLimit)throw new Error(t("Копія перевищує 25 MiB."));
 if(bytes[0]!==0x50||bytes[1]!==0x4b){if(currentOnly)throw new Error(t("Непідтримувана копія."));if(bytes.length>10*1024*1024)throw new Error(t("JSON перевищує 10 MiB."));const data=decodeCabinet(decode(bytes).replace(/^\uFEFF/,''));if(data.drones.some(d=>d.photo))throw new Error(t('JSON не містить файлів фото. Використайте повну ZIP-копію.'));return {data,places:null,channels:null,date:null,photos:{}};}
 const files=readZip(bytes);for(const name of ['manifest.json','cabinet.json','places.json','channels.json'])if(!files[name])throw new Error(t("Неповна резервна копія."));
 const manifest=JSON.parse(decode(files['manifest.json']));if(!manifest||manifest.format!=='fpv-workbench'||manifest.version!==1||typeof manifest.date!=='string'||!Number.isFinite(Date.parse(manifest.date)))throw new Error(t("Непідтримувана копія."));
 const data=decodeCabinet(decode(files['cabinet.json']),currentOnly),places=decode(files['places.json']),channels=decode(files['channels.json']);decodePlaces(places);validateChannels(channels);
 const photos:Record<string,Uint8Array>={},used=new Set<string>();for(const drone of data.drones)if(drone.photo){const name='photos/'+drone.photo.id,bytes=files[name];if(!bytes||validatePhoto(bytes).mime!==drone.photo.mime)throw new Error(t("Фото відсутнє або пошкоджене."));photos[drone.photo.id]=bytes;used.add(name);}
 if(Object.keys(files).some(name=>name.startsWith('photos/')&&!used.has(name)))throw new Error(t("Копія містить сторонні фото."));
 return {data,places,channels,date:manifest.date,photos};
}
