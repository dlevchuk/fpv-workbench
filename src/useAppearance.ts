import {t} from './i18n.ts';
import {useLayoutEffect,useState} from 'react';
import {Capacitor,SystemBars,SystemBarsStyle} from '@capacitor/core';
import {appearanceKey,parseTheme,effectiveTheme,type Theme} from './appearance';
export function useAppearance(){
 const [theme,setTheme]=useState<Theme>('dark');
 const [error,setError]=useState('');
 const [ready,setReady]=useState(false);
 const [blocked,setBlocked]=useState(false);
 useLayoutEffect(()=>{try{setTheme(parseTheme(localStorage.getItem(appearanceKey)));}catch{setBlocked(true);setError(t("Не вдалося прочитати оформлення. Збережені налаштування не змінено."));}setReady(true);},[]);
 useLayoutEffect(()=>{
  const media=matchMedia('(prefers-color-scheme: dark)');
  const apply=()=>{const resolved=effectiveTheme(theme,media.matches);document.documentElement.dataset.theme=resolved;if(Capacitor.getPlatform()==='android')void SystemBars.setStyle({style:resolved==='dark'?SystemBarsStyle.Dark:SystemBarsStyle.Light}).catch(error=>console.error('System bar appearance:',error));};
  apply();media.addEventListener('change',apply);
  return()=>{media.removeEventListener('change',apply);delete document.documentElement.dataset.theme;};
 },[theme]);
 function change(next:Theme){
  if(!ready||blocked)return;
  try{localStorage.setItem(appearanceKey,JSON.stringify({version:1,theme:next}));setTheme(next);setError('');}catch{setError(t("Не вдалося зберегти тему. Попередній вибір залишився."));}
 }
 return {theme,change,error,disabled:!ready||blocked};
}
