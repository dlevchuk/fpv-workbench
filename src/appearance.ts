import {t} from './i18n.ts';
export type Theme='dark'|'light'|'system';
export const appearanceKey='fpv-workbench:appearance:v1';
export function parseTheme(raw:string|null):Theme {
 if(raw===null)return 'dark';
 const data=JSON.parse(raw);
 if(data.version!==1||!['dark','light','system'].includes(data.theme))throw new Error(t("Некоректні налаштування оформлення."));
 return data.theme;
}
export function effectiveTheme(theme:Theme,systemDark:boolean){return theme==='system'?(systemDark?'dark':'light'):theme;}
