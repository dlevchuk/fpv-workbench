import {useState} from 'react';
import {t} from './i18n';

export function WeatherSourceSettings({configured,onChange,onReturn}:{
 configured:boolean;onChange:(key:string)=>void;onReturn?:()=>void;
}){
 const [draft,setDraft]=useState('');
 return <section className="workspace-page settings-page" aria-label={t('Джерела погоди')}>
  <section className="settings-group" aria-labelledby="weather-source-primary">
   <h2 id="weather-source-primary">Open-Meteo</h2>
   <p className="settings-card settings-inset settings-caption">{t('Основний прогноз. API-ключ не потрібен.')}</p>
  </section>
  <section className="settings-group" aria-labelledby="weather-source-secondary">
   <h2 id="weather-source-secondary">Tomorrow.io</h2>
   <div className="settings-card settings-inset weather-source-card">
    <p className="settings-caption" role="status">{t(configured?'Ключ задано на цей сеанс.':'Ключ не задано.')}</p>
    <form className="weather-key-form" onSubmit={event=>{
     event.preventDefault();
     if(!draft.trim())return;
     onChange(draft.trim());setDraft('');
    }}>
     <label>{t('API-ключ Tomorrow.io')}<input type="password" autoComplete="new-password" spellCheck={false} maxLength={256} value={draft} onChange={event=>setDraft(event.target.value)}/></label>
     <button className="primary" disabled={!draft.trim()} type="submit">{t(configured?'Замінити ключ':'Задати ключ')}</button>
     {configured&&<button type="button" onClick={()=>{onChange('');setDraft('');}}>{t('Забути ключ')}</button>}
    </form>
    <p className="settings-caption">{t('Ключ не записується на пристрій. Координати передаються лише після запиту на екрані прогнозу.')}</p>
   </div>
  </section>
  {onReturn&&<button type="button" onClick={onReturn}>{t('Повернутися до прогнозу')}</button>}
 </section>;
}
