import {t} from './i18n.ts';
export type WeatherPlace = {id:string;name:string;latitude:number;longitude:number};
export const placesKey='fpv-weather-places:v1';
function coordinates(latitude:unknown,longitude:unknown):boolean {
  return typeof latitude==='number'&&Number.isFinite(latitude)&&Math.abs(latitude)<=90&&typeof longitude==='number'&&Number.isFinite(longitude)&&Math.abs(longitude)<=180;
}
export function geocodingUrl(query:string) {
  const name=query.trim();if(name.length<2||name.length>120) throw new Error(t("Введіть назву від 2 до 120 символів."));
  return 'https://geocoding-api.open-meteo.com/v1/search?'+new URLSearchParams({name,count:'6',language:'uk',format:'json'});
}
export function parseLocations(raw:unknown):WeatherPlace[] {
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error(t("Некоректна відповідь пошуку місць."));
  const result=(raw as {results?:unknown}).results;
  if(result===undefined)return [];
  if(!Array.isArray(result))throw new Error(t("Некоректна відповідь пошуку місць."));
  return result.slice(0,6).flatMap((r:unknown)=>{
    if(!r||typeof r!=='object')return [];
    const v=r as Record<string,unknown>;
    if(typeof v.name!=='string'||!v.name.trim()||!coordinates(v.latitude,v.longitude)||!Number.isSafeInteger(v.id))return [];
    const name=[v.name,v.admin1,v.country].filter((s):s is string=>typeof s==='string'&&s.length>0).join(', ').slice(0,120);
    return [{id:String(v.id),name,latitude:v.latitude as number,longitude:v.longitude as number}];
  });
}
export function decodePlaces(raw:string):WeatherPlace[]{
  const data:unknown=JSON.parse(raw);
  if(!Array.isArray(data)||data.length>50)throw new Error(t("Не вдалося прочитати збережені місця."));
  const places=data.map((v:unknown)=>{
    if(!v||typeof v!=='object')throw new Error(t("Некоректне місце."));
    const r=v as Record<string,unknown>;
    if(typeof r.id!=='string'||!r.id||r.id.length>200||typeof r.name!=='string'||!r.name.trim()||r.name.length>120||!coordinates(r.latitude,r.longitude))throw new Error(t("Некоректне місце."));
    return {id:r.id,name:r.name,latitude:r.latitude as number,longitude:r.longitude as number};
  });
  if(new Set(places.map(p=>p.id)).size!==places.length)throw new Error(t("Повторюються місця."));
  return places;
}
