import {registerPlugin} from '@capacitor/core';
import {isAndroid} from './android';

const NativeFiles=registerPlugin<{
  open(options:{kind:'cabinet'|'cli'}):Promise<{cancelled:boolean;text?:string}>;
  save(options:{name:string;text:string;mime:string}):Promise<{cancelled:boolean}>;
  share(options:{name:string;text:string;mime:string}):Promise<void>;
}>('WorkbenchFiles');
let pickerBusy=false;
async function nativeAction<T>(action:()=>Promise<T>){if(pickerBusy)throw new Error('Завершіть поточну операцію з файлом.');pickerBusy=true;try{return await action();}finally{pickerBusy=false;}}
export async function openNativeFile(kind:'cabinet'|'cli'){
  const result=await nativeAction(()=>NativeFiles.open({kind}));if(result.cancelled)return null;
  if(typeof result.text!=='string')throw new Error('Не вдалося прочитати файл.');
  const limit=kind==='cli'?524288:10*1024*1024;
  if(new TextEncoder().encode(result.text).length>limit)throw new Error('Файл перевищує дозволений розмір.');
  return result.text;
}
export async function saveText(text:string,name:string,type='application/json',share=false){
  if(isAndroid){
    const options={text,name,mime:type.startsWith('text/plain')?'text/plain':'application/json'};
    if(share){await nativeAction(()=>NativeFiles.share(options));return true;}
    return !(await nativeAction(()=>NativeFiles.save(options))).cancelled;
  }
  const url=URL.createObjectURL(new Blob([text],{type}));
  const link=document.createElement('a');link.href=url;link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);return true;
}
