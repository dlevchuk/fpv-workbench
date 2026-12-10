import {useState} from 'react';
import {catalog,droneFromPreset} from './catalog';
import type {Drone} from './inventory-store';
import {Quad} from './Quad';
import {EditorForm} from './EditorForm';
import {useAndroidBackGuard} from './android';
import {t,locale,currentLanguage} from './i18n.ts';
import {manufacturerGallery} from './preset-photos';
export function PresetCatalog({active=true,onChoose,onClose}:{active?:boolean;onChoose:(drone:Drone)=>void;onClose:()=>void}){
 const [query,setQuery]=useState(''),[model,setModel]=useState('');
 function back(){if(model){setModel('');return true;}onClose();return true;}
 useAndroidBackGuard(active,back);
 const models=[...new Set(catalog.map(p=>p.manufacturer+' '+p.model))].filter(name=>name.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
 const variants=catalog.filter(p=>p.manufacturer+' '+p.model===model);
 return <EditorForm className="full-screen-form" aria-label={t('Каталог пресетів')} onRequestClose={back} onSubmit={e=>e.preventDefault()}><header className="form-header"><button type="button" onClick={()=>model?setModel(''):onClose()}>{t('Назад')}</button><h1>{model||t('Каталог пресетів')}</h1><button type="button" onClick={onClose}>{t('Скасувати')}</button></header><p>{t('Оберіть ревізію. Перед збереженням перевірте й відредагуйте комплектацію. Невідомі поля порожні; CLI не додається.')}</p>{!model&&<label>{t('Пошук моделі')}<input value={query} onChange={e=>setQuery(e.target.value)}/></label>}<div className="preset-grid">{model?variants.map(p=><article className="surface" key={p.id}><Quad/><h2>{p.variant}</h2><p>{p.type} · {p.hardware.frame}</p><p>{t('Перевірено:')} {new Date(p.checked+'T12:00:00').toLocaleDateString(locale)}</p><a href={manufacturerGallery(p)} target="_blank" rel="noreferrer">{currentLanguage==='en'?'Manufacturer photos':'Фото виробника'}</a><button type="button" className="primary" onClick={()=>onChoose(droneFromPreset(p))}>{t('Переглянути пресет')}</button></article>):models.map(name=>{const choices=catalog.filter(p=>p.manufacturer+' '+p.model===name);return <div className="surface" key={name}><button type="button" className="preset-model" onClick={()=>choices.length===1?onChoose(droneFromPreset(choices[0])):setModel(name)}><Quad/><strong>{name}</strong><small>{choices[0]?.type}</small></button>{choices.length===1&&<a href={manufacturerGallery(choices[0])} target="_blank" rel="noreferrer">{currentLanguage==='en'?'Manufacturer photos':'Фото виробника'}</a>}</div>;})}</div>{!models.length&&!model&&<p>{t('Нічого не знайдено')}</p>}<small>{t('Ілюстрація Quad замість фото виробника. Особисті картки не змінюються після оновлення каталогу.')}</small></EditorForm>;
}
