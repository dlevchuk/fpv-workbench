import {useState} from 'react';
import {droneCatalog,type DronePreset} from './drone-catalog';
import {t,locale} from './i18n';
import {Icon} from './Icon';
import {useAndroidBackFallback} from './android';
import {Quad} from './Quad';

export function DroneCatalog({onChoose,onBack}:{onChoose:(preset:DronePreset)=>void;onBack:()=>void}){
 const [query,setQuery]=useState(''),[model,setModel]=useState('');
 function back(){if(model)setModel('');else onBack();return true;}
 useAndroidBackFallback(true,back);
 const models=[...new Set(droneCatalog.map(preset=>preset.model))];
 const filtered=model?droneCatalog.filter(preset=>preset.model===model):models.filter(name=>
  (name+' BETAFPV').toLocaleLowerCase(locale).includes(query.toLocaleLowerCase(locale)));
 return <section className="workspace-page android-stage-page">
  <header className="android-screen-heading">
   <button className="android-icon-action" aria-label={t('Назад')} onClick={back}><Icon name="back"/></button>
   <h1>{model||t('Каталог')}</h1>
  </header>
  {!model&&<input type="search" aria-label={t('Виробник або модель')} placeholder={t('Виробник або модель')} value={query} onChange={event=>setQuery(event.target.value)}/>}
  <div className="android-row-group">
   {filtered.map(item=>{
    if(typeof item!=='string')return <button key={item.id} className="android-list-link" onClick={()=>onChoose(item)}><span><strong>{item.variant}</strong><small>{item.manufacturer}</small></span><Icon name="chevron"/></button>;
    const variants=droneCatalog.filter(preset=>preset.model===item);
    return <button key={item} className="android-list-link" onClick={()=>variants.length===1?onChoose(variants[0]):setModel(item)}><Quad/><span><strong>{item}</strong><small>BETAFPV · Whoop</small></span><Icon name="chevron"/></button>;
   })}
  </div>
  {!filtered.length&&<><p>{t('Нічого не знайдено')}</p><button onClick={()=>setQuery('')}>{t('Скинути пошук')}</button></>}
 </section>;
}
