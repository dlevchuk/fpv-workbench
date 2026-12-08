import {useState} from 'react';
import {languageKey,parseLanguage,t,type Language} from './i18n.ts';
import {requestLeave} from './android';
import {AndroidPreferencePicker} from './AndroidPreferencePicker';
export function LanguageSelector({androidPicker=false}:{androidPicker?:boolean}){const [state]=useState(()=>{try{return {value:parseLanguage(localStorage.getItem(languageKey)),error:''};}catch{return {value:'uk' as Language,error:t('Не вдалося прочитати мову. Збережені налаштування не змінено.')};}}),[error,setError]=useState(state.error);
 async function change(next:string){if(!await requestLeave())return;try{localStorage.setItem(languageKey,next);window.location.reload();}catch{setError(t('Не вдалося зберегти мову. Попередній вибір залишився.'));}}
 if(androidPicker)return <><AndroidPreferencePicker<Language> title={t('Мова')} value={state.value} disabled={Boolean(state.error)} onChange={change} choices={[
  {value:'uk',label:'Українська'},{value:'en',label:'English'},{value:'system',label:t('Як у системі')},
 ]}/>{error&&<p role="alert">{error}</p>}</>;
 return <><label htmlFor="workbench-language">{t('Мова')}</label><select id="workbench-language" value={state.value} disabled={Boolean(state.error)} onChange={e=>change(e.target.value)}><option value="uk">Українська</option><option value="en">English</option><option value="system">{t('Як у системі')}</option></select>{error&&<p role="alert">{error}</p>}</>;
}
