import {useRef,useState} from 'react';
import {droneCatalog,type DronePreset} from './drone-catalog';
import {currentLanguage,t,locale} from './i18n';
import {Icon} from './Icon';
import {isIOS,useAndroidBackFallback} from './android';
import {Quad} from './Quad';
import {openBinary,fromBase64} from './files';
import {prepareBundledIllustration,preparePhoto} from './photos';
import {manufacturerGallery,presetPhotoUrl,removePresetPhoto,savePresetPhoto} from './preset-photos';
import {confirmAction} from './AndroidDialogs';
import './preset-photos.css';
import air65Art from './preset-art/air65-anime.webp?no-inline';
import air75Art from './preset-art/air75-anime.webp?no-inline';
import meteor75Art from './preset-art/meteor75-anime.webp?no-inline';

const artByModel:Readonly<Partial<Record<string,string>>>={Air65:air65Art,Air75:air75Art,Meteor75:meteor75Art};
const labels=currentLanguage==='en'?{
 gallery:'Manufacturer photos',add:'Add my photo',mine:'My preset photo',art:'Preset illustration',
 local:'Preset photos stay on this device. A photo copied to a drone card is included in its ZIP backup.',
 remove:'Remove only the preset photo? Photos already copied to drone cards will not change.'
}:{
 gallery:'Фото виробника',add:'Додати своє фото',mine:'Моє фото пресету',art:'Ілюстрація пресету',
 local:'Фото пресетів зберігаються на цьому пристрої. Фото, скопійоване в картку дрона, увійде в її ZIP-копію.',
 remove:'Прибрати лише фото пресету? Фото, скопійовані в картки дронів, не зміняться.'
};

export function DroneCatalog({onChoose,onBack}:{onChoose:(preset:DronePreset,photo?:Uint8Array)=>void;onBack:()=>void}){
 const [query,setQuery]=useState(''),[model,setModel]=useState('');
 const [photos,setPhotos]=useState(()=>Object.fromEntries(droneCatalog.map(preset=>[preset.id,presetPhotoUrl(localStorage,preset.id)])));
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const picking=useRef(false);
 const iosPhotoInput=useRef<HTMLInputElement>(null), iosPhotoPreset=useRef<DronePreset|null>(null);
 function back(){if(picking.current)return true;if(model){setModel('');setError('');}else onBack();return true;}
 async function choose(preset:DronePreset){
  if(picking.current)return;
  const photo=photos[preset.id],art=artByModel[preset.model];
  if(photo){onChoose(preset,fromBase64(photo.slice('data:image/jpeg;base64,'.length)));return;}
  if(!art){onChoose(preset);return;}
  picking.current=true;setBusy(true);
  let bytes:Uint8Array|undefined;
  try{
   const response=await fetch(art);
   if(response.ok)bytes=await prepareBundledIllustration(await response.arrayBuffer());
  }catch{/* A missing bundled illustration must not block choosing the preset. */}
  finally{picking.current=false;setBusy(false);}
  onChoose(preset,bytes);
 }
 async function editPhoto(preset:DronePreset,remove=false,file?:File){
  if(picking.current)return;
  if(isIOS&&!remove&&!file){iosPhotoPreset.current=preset;iosPhotoInput.current?.click();return;}
  picking.current=true;setBusy(true);setError('');
  try{
   if(remove){
    if(!await confirmAction({title:t('Прибрати фото'),message:labels.remove,confirmLabel:t('Прибрати фото'),destructive:true}))return;
    removePresetPhoto(localStorage,preset.id);
   }else{
    if(file&&file.size>2*1024*1024)throw new Error(t('Фото перевищує 2 MiB.'));
    const bytes=file?new Uint8Array(await file.arrayBuffer()):await openBinary('photo');if(!bytes)return;
    savePresetPhoto(localStorage,preset.id,await preparePhoto(bytes,384));
   }
   setPhotos(previous=>({...previous,[preset.id]:presetPhotoUrl(localStorage,preset.id)}));
  }catch{setError(t('Не вдалося зберегти фото.'));}
  finally{picking.current=false;setBusy(false);}
 }
 function photoActions(preset:DronePreset){
  const photo=photos[preset.id];
  return <div className="preset-variant-actions">
   <a href={manufacturerGallery(preset)} target="_blank" rel="noreferrer">{labels.gallery}<Icon name="external"/></a>
   <button type="button" disabled={busy} onClick={()=>void editPhoto(preset)}>{photo?t('Змінити фото'):labels.add}</button>
   {photo&&<button type="button" disabled={busy} onClick={()=>void editPhoto(preset,true)}>{t('Прибрати фото')}</button>}
  </div>;
 }
 useAndroidBackFallback(true,back);
 const models=[...new Set(droneCatalog.map(preset=>preset.model))];
 const filtered=model?droneCatalog.filter(preset=>preset.model===model):models.filter(name=>
  (name+' BETAFPV').toLocaleLowerCase(locale).includes(query.toLocaleLowerCase(locale)));
 return <section className="workspace-page android-stage-page">
  {isIOS&&<input ref={iosPhotoInput} hidden type="file" accept="image/jpeg,image/png" aria-label={labels.add} onChange={e=>{const file=e.currentTarget.files?.[0],preset=iosPhotoPreset.current;e.currentTarget.value='';iosPhotoPreset.current=null;if(file&&preset)void editPhoto(preset,false,file);}}/>}
  <header className="android-screen-heading">
   <button className="android-icon-action" aria-label={t('Назад')} onClick={back}><Icon name="back"/></button>
   <h1>{model||t('Каталог')}</h1>
  </header>
  {!model&&<input type="search" aria-label={t('Виробник або модель')} placeholder={t('Виробник або модель')} value={query} onChange={event=>setQuery(event.target.value)}/>}
  <div className="android-row-group preset-photo-list">
   {filtered.map(item=>{
    if(typeof item!=='string'){
     const ownPhoto=photos[item.id],photo=ownPhoto??artByModel[item.model];
     return <div className="preset-variant" key={item.id}>
      <button type="button" className="android-list-link" disabled={busy} onClick={()=>void choose(item)}>
       {photo?<img className="preset-thumbnail" src={photo} alt=""/>:<Quad/>}
       <span><strong>{item.variant}</strong><small>{item.manufacturer}{photo?' · '+(ownPhoto?labels.mine:labels.art):''}</small></span><Icon name="chevron"/>
      </button>
      {photoActions(item)}
     </div>;
    }
    const variants=droneCatalog.filter(preset=>preset.model===item);
    const photo=variants.map(preset=>photos[preset.id]).find(Boolean)??artByModel[item];
    const only=variants.length===1?variants[0]:undefined;
    return <div className="preset-model-row" key={item}>
     <button type="button" className="android-list-link" disabled={busy} onClick={()=>{if(only)void choose(only);else{setModel(item);setError('');}}}>
      {photo?<img className="preset-thumbnail" src={photo} alt=""/>:<Quad/>}
      <span><strong>{item}</strong><small>BETAFPV · Whoop</small></span><Icon name="chevron"/>
     </button>
     {only&&photoActions(only)}
    </div>;
   })}
  </div>
  {filtered.length>0&&<p className="preset-photo-hint">{labels.local}</p>}
  {error&&<p role="alert" className="warning">{error}</p>}
  {!filtered.length&&<><p>{t('Нічого не знайдено')}</p><button onClick={()=>setQuery('')}>{t('Скинути пошук')}</button></>}
 </section>;
}
