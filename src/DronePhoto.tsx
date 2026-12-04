import {t} from './i18n.ts';
import {useEffect,useState} from 'react';
import {readPhoto} from './files';
import {Quad} from './Quad';
import type {Drone} from './inventory-store';

export function DronePhoto({photo,preview=null}:{photo:Drone['photo'];preview?:Uint8Array|null}){
 const [url,setUrl]=useState('');
 const id=photo?.id,mime=photo?.mime;
 useEffect(()=>{
  let active=true,objectUrl='';
  setUrl('');
  async function load(){
   const bytes=preview??(id?await readPhoto(id):null);
   if(!active||!bytes)return;
   objectUrl=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:preview?'image/jpeg':mime}));
   setUrl(objectUrl);
  }
  void load().catch(()=>{});
  return ()=>{
   active=false;
   if(objectUrl)URL.revokeObjectURL(objectUrl);
  };
 },[id,mime,preview]);
 return <span className="drone-photo">{url
  ? <img loading="lazy" decoding="async" src={url} alt={t("Фото дрона")}/>
  : <Quad/>}
 </span>;
}
