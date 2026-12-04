import {english} from './translations.ts';
export type Language='uk'|'en'|'system';
export const languageKey='fpv-workbench:language:v1';
export function parseLanguage(raw:string|null):Language{if(raw===null)return 'uk';if(!['uk','en','system'].includes(raw))throw new Error('Некоректні налаштування мови.');return raw as Language;}
export function resolveLanguage(language:Language,system:string){return language==='system'?(system.toLowerCase().startsWith('en')?'en':'uk'):language;}
let language:Language='uk';try{if(typeof window!=='undefined')language=parseLanguage(localStorage.getItem(languageKey));}catch{/* Preserve corrupt preferences; the selector reports the problem. */}
export const currentLanguage=resolveLanguage(language,typeof navigator==='undefined'?'uk':navigator.language);
export const locale=currentLanguage==='en'?'en-GB':'uk-UA';
export function translate(key:string,args:unknown[]=[],language:'uk'|'en'=currentLanguage){const text=(language==='en'?english[key]??key:key).replaceAll('&gt;','>').replaceAll('&lt;','<').replaceAll('&amp;','&');return text.replace(/\{(\d+)\}/g,(match,index)=>Number(index)<args.length?String(args[Number(index)]):match);}
export const t=translate;
if(typeof document!=='undefined')document.documentElement.lang=currentLanguage;
export function localizedNativeError(error:unknown){
 const code=(error as {code?:string})?.code;
 const messages:Record<string,string>={CONFLICT:'Дані змінилися. Оновіть сторінку.',STORAGE_READ:'Не вдалося прочитати кабінет. Дані не перезаписано. Відновіть резервну копію або перевірте доступ до сховища.',STORAGE_WRITE:'Не вдалося зберегти дані.',INVALID_INPUT:'Некоректний формат даних.',FILE_OPEN:'Файл недоступний.',FILE_READ:'Не вдалося прочитати файл.',FILE_SAVE:'Помилка експорту.',FILE_SHARE:'Помилка експорту.',FILE_ACTIVITY:'Файл недоступний.',PHOTO_READ:'Фото недоступне.',PHOTO_WRITE:'Не вдалося зберегти фото.'};
 return Object.assign(new Error(code&&Object.hasOwn(messages,code)?t(messages[code]):error instanceof Error?t(error.message):t('Файл недоступний.'),{cause:error}),{code});
}
