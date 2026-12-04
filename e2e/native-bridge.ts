import type {Page} from '@playwright/test';
export type NativeState={listeners:Record<string,()=>void>;minimized:number;storageWrites:number;failWrite:boolean;exports:{text:string;base64?:string;name:string;mime:string;mode:string}[];files:Record<string,string>;cancelFile:boolean;locationAllowed:boolean;locationRequests:number;positions:number;systemBars:string[]};
export type NativeWindow=Window&{androidBridge:object;nativeState:NativeState;Capacitor:object};
export async function installNativeBridge(page:Page){
 await page.addInitScript(()=>{
  const win=window as NativeWindow;
  win.androidBridge={};win.nativeState={listeners:{},minimized:0,storageWrites:0,failWrite:false,exports:[],files:{},cancelFile:false,locationAllowed:false,locationRequests:0,positions:0,systemBars:[]};
  let id=0;
  const promise=(name:string)=>({name,rtype:'promise'});
  win.Capacitor={
   PluginHeaders:[{name:'SystemBars',methods:[promise('setStyle')]},{name:'App',methods:[{name:'addListener',rtype:'callback'},promise('removeListener'),promise('minimizeApp')]},{name:'WorkbenchStorage',methods:[promise('read'),promise('write'),promise('commit'),promise('info'),promise('reset')]},{name:'WorkbenchFiles',methods:[promise('open'),promise('save'),promise('share'),promise('putPhoto'),promise('readPhoto')]},{name:'Geolocation',methods:[promise('requestPermissions'),promise('getCurrentPosition')]}],
   nativeCallback:(_plugin:string,method:string,_options:unknown,callback:()=>void)=>{if(method!=='addListener')throw new Error('Unexpected callback');const key=String(++id);win.nativeState.listeners[key]=callback;return key;},
   nativePromise:async(plugin:string,method:string,options:Record<string,unknown>={})=>{
    const state=win.nativeState;
    if(plugin==='SystemBars'){state.systemBars.push(options.style as string);return;}
    if(plugin==='App'){
     if(method==='removeListener')delete state.listeners[options.callbackId as string];
     else if(method==='minimizeApp')state.minimized++;
     else throw new Error('Unexpected App call');return;
    }
    if(plugin==='WorkbenchStorage'){
     const documents=JSON.parse(sessionStorage.getItem('mock-native-documents')??'{}');const key=options.key as string;
     if(method==='info')return {version:'0.4.0',build:'5'};
     if(method==='reset'){if(options.confirmation!=='ВИДАЛИТИ')throw new Error('Confirmation required');if(state.failWrite)throw new Error('Reset failed');sessionStorage.setItem('mock-native-documents',JSON.stringify({'betaflight-vault:v1':JSON.stringify({version:3,profile:{name:''},drones:[]}),'fpv-weather-places:v1':'[]','fpv-channels:v1':'null'}));sessionStorage.setItem('mock-native-photos','{}');state.storageWrites++;return;}
     if(method==='read')return {value:documents[key]??null};
     if(method==='commit'){if(state.failWrite)throw new Error('SQLite disk full');const changes=options.changes as {key:string;value:string;expected:string|null}[];for(const c of changes)if((documents[c.key]??null)!==c.expected)throw Object.assign(new Error('Concurrent change'),{code:'CONFLICT'});if(options.backup)for(const k of ['betaflight-vault:v1','fpv-weather-places:v1','fpv-channels:v1'])if(documents[k]!==undefined)documents['backup:'+k]=documents[k];for(const c of changes)documents[c.key]=c.value;sessionStorage.setItem('mock-native-documents',JSON.stringify(documents));state.storageWrites++;return;}
     if(method==='write'){
      if(state.failWrite)throw new Error('SQLite disk full');
      if((documents[key]??null)!==options.expected)throw Object.assign(new Error('Concurrent change'),{code:'CONFLICT'});
      documents[key]=options.value;sessionStorage.setItem('mock-native-documents',JSON.stringify(documents));state.storageWrites++;return;
     }
    }
    if(plugin==='WorkbenchFiles'){
     if(method==='putPhoto'){const photos=JSON.parse(sessionStorage.getItem('mock-native-photos')??'{}');if(photos[options.id as string])throw new Error('Duplicate photo');photos[options.id as string]=options.base64;sessionStorage.setItem('mock-native-photos',JSON.stringify(photos));return;}
     if(method==='readPhoto'){const photos=JSON.parse(sessionStorage.getItem('mock-native-photos')??'{}');if(!photos[options.id as string])throw new Error('Missing photo');return {base64:photos[options.id as string]};}
     if(state.cancelFile)return {cancelled:true};
     if(method==='open'){const text=state.files[options.kind as string];if(text===undefined)throw new Error('Missing file fixture');return options.kind==='archive'||options.kind==='photo'?{base64:text,cancelled:false}:{text,cancelled:false};}
     if(method==='save'||method==='share'){state.exports.push({text:(options.text??'') as string,base64:options.base64 as string|undefined,name:options.name as string,mime:options.mime as string,mode:method});return {cancelled:false};}
    }
    if(plugin==='Geolocation'){
     if(method==='requestPermissions'){state.locationRequests++;return {location:state.locationAllowed?'granted':'denied',coarseLocation:state.locationAllowed?'granted':'denied'};}
     if(method==='getCurrentPosition'){state.positions++;return {timestamp:Date.now(),coords:{latitude:50.45,longitude:30.52,accuracy:1000}};}
    }
    throw new Error('Unexpected native call: '+plugin+'.'+method);
   },
  };
 });
}
