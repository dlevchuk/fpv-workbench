import {localizedNativeError} from './i18n.ts';
import type {Change} from './workspace-store';
import {readBrowserDocument,commitBrowserDocuments} from './browser-documents';
import {registerPlugin} from '@capacitor/core';
import {isAndroid} from './android';
import {androidCardDraftKey} from './android-card-draft';
import {readWithMigration,type DocumentStore} from './document-store';

const NativeStorage=registerPlugin<{reset(options:{confirmation:string}):Promise<void>;commit(options:{changes:Change[];backup:boolean}):Promise<void>;read(options:{key:string}):Promise<{value:string|null}>;write(options:{key:string;value:string;expected:string|null}):Promise<void>}>('WorkbenchStorage');
export const documents:DocumentStore={
  async read(key){return isAndroid?(await NativeStorage.read({key}).catch(error=>{throw localizedNativeError(error);})).value:await readBrowserDocument(key);},
  async write(key,value,expected){
    if(isAndroid){await NativeStorage.write({key,value,expected}).catch(error=>{throw localizedNativeError(error);});return;}
    await commitBrowserDocuments([{key,value,expected}],false);
  },
};
export function readDocument(key:string,validate:(raw:string)=>unknown){return readWithMigration(documents,key,validate);}
export async function readUnvalidated(key:string){return documents.read(key);}

export async function commitDocuments(changes:Change[],backup=true){if(isAndroid)await NativeStorage.commit({changes,backup}).catch(error=>{throw localizedNativeError(error);});else await commitBrowserDocuments(changes,backup);}


export async function resetAndroidWorkspace(){
 if(!isAndroid)throw new Error('Android only');
 await NativeStorage.reset({confirmation:'ВИДАЛИТИ'});
 for(const key of ['fpv-weather-cache:v1','betaflight-vault:v1','fpv-weather-places:v1','fpv-channels:v1',androidCardDraftKey])localStorage.removeItem(key);
}
