import {t} from './i18n.ts';
import {useEffect,useState} from 'react';
import {readPhoto} from './files';
import {Quad} from './Quad';
import type {Drone} from './inventory-store';
export function DronePhoto({photo}:{photo:Drone['photo']}){const [url,setUrl]=useState('');useEffect(()=>{let active=true,objectUrl='';setUrl('');if(photo)void readPhoto(photo.id).then(bytes=>{if(active){objectUrl=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:photo.mime}));setUrl(objectUrl);}}).catch(()=>{});return()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl);};},[photo?.id,photo?.mime]);return <span className="drone-photo">{url?<img loading="lazy" decoding="async" src={url} alt={t("Фото дрона")}/>:<Quad/>}</span>;}
