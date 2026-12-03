import {registerPlugin} from '@capacitor/core';
import {isAndroid} from './android';
import {readWithMigration,type DocumentStore} from './document-store';

const NativeStorage=registerPlugin<{read(options:{key:string}):Promise<{value:string|null}>;write(options:{key:string;value:string;expected:string|null}):Promise<void>}>('WorkbenchStorage');
export const documents:DocumentStore={
  async read(key){return isAndroid?(await NativeStorage.read({key})).value:localStorage.getItem(key);},
  async write(key,value,expected){
    if(isAndroid){await NativeStorage.write({key,value,expected});return;}
    if(localStorage.getItem(key)!==expected)throw new Error('Дані змінилися в іншій вкладці. Оновіть сторінку перед збереженням.');
    localStorage.setItem(key,value);
  },
};
export function readDocument(key:string,validate:(raw:string)=>unknown){return readWithMigration(documents,key,validate,isAndroid?()=>localStorage.getItem(key):undefined);}
export async function readUnvalidated(key:string){return await documents.read(key)??(isAndroid?localStorage.getItem(key):null);}
