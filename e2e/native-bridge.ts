import type {Page} from '@playwright/test';
export type NativeState={listeners:Record<string,()=>void>;shortcutListeners:Record<string,(event:{url:string})=>void>;minimized:number;storageWrites:number;failWrite:boolean;exports:{text:string;base64?:string;name:string;mime:string;mode:string}[];files:Record<string,string>;cancelFile:boolean;locationAllowed:boolean;locationRequests:number;positions:number;systemBars:string[];usbKinds: string[];usbFailure:boolean;updateCalls:{method:string;tag:string}[];updatePermission:boolean;updateFailure:boolean};
export type NativeWindow=Window&{androidBridge:object;nativeState:NativeState;Capacitor:object};
export async function installNativeBridge(page:Page,launchUrl?:string,retainedColdEvent=false,platform:'android'|'ios'='android'){
 await page.addInitScript(({launchUrl,retainedColdEvent,platform})=>{
  const win=window as NativeWindow;
  if(platform==='ios')Object.defineProperty(win,'webkit',{value:{messageHandlers:{bridge:{}}}});else win.androidBridge={};
  win.nativeState={listeners:{},shortcutListeners:{},minimized:0,storageWrites:0,failWrite:false,exports:[],files:{},cancelFile:false,locationAllowed:false,locationRequests:0,positions:0,systemBars:[],usbKinds:[],usbFailure:false,updateCalls:[],updatePermission:false,updateFailure:false};
  let id=0;
  const promise=(name:string)=>({name,rtype:'promise'});
  win.Capacitor={
   PluginHeaders:[{name:'WorkbenchUpdate',methods:[promise('prepare'),promise('install'),promise('openInstallSettings')]},{name:'WorkbenchUsb',methods:[promise('read')]},{name:'SystemBars',methods:[promise('setStyle')]},{name:'App',methods:[{name:'addListener',rtype:'callback'},promise('removeListener'),promise('minimizeApp'),promise('getInfo'),promise('getLaunchUrl')]},{name:'WorkbenchStorage',methods:[promise('read'),promise('write'),promise('commit'),promise('reset')]},{name:'WorkbenchFiles',methods:[promise('open'),promise('save'),promise('share'),promise('putPhoto'),promise('readPhoto'),promise('removePhoto')]},{name:'Geolocation',methods:[promise('requestPermissions'),promise('getCurrentPosition')]}],
   nativeCallback:(_plugin:string,method:string,options:{eventName:string},callback:(event?:{url:string})=>void)=>{if(method!=='addListener')throw new Error('Unexpected callback');const key=String(++id);if(options.eventName==='appUrlOpen'){
     win.nativeState.shortcutListeners[key]=callback;
     if(retainedColdEvent&&launchUrl&&!sessionStorage.getItem('mock-retained-launch-delivered')){
      sessionStorage.setItem('mock-retained-launch-delivered','true');
      queueMicrotask(()=>callback({url:launchUrl}));
     }
    }else win.nativeState.listeners[key]=callback;return key;},
   nativePromise:async(plugin:string,method:string,options:Record<string,unknown>)=>{
    const state=win.nativeState;
    if(plugin==='WorkbenchUsb'&&method==='read'){
     state.usbKinds.push(String(options.kind));
     if(state.usbFailure)throw Object.assign(new Error('USB read failed'),{code:'USB_READ'});
     const name=options.kind==='dump'?'Original':'Updated';
     return {cli:'# version\n# Betaflight / TEST (TEST) 4.5.2\nset craft_name = '+name+'\nsave\n'};
    }
    if(plugin==='WorkbenchUpdate'){
     state.updateCalls.push({method,tag:String(options.tag)});
     if(method==='prepare'){
      if(state.updateFailure)throw Object.assign(new Error('Checksum mismatch'),{code:'UPDATE_INVALID'});
      return {build:'99'};
     }
     if(method==='install')return {needsPermission:!state.updatePermission};
     if(method==='openInstallSettings')return;
    }
    if(plugin==='SystemBars'){state.systemBars.push(options.style as string);return;}
    if(plugin==='App'){
     if(method==='getInfo')return {version:'0.4.0',build:'4'};
     if(method==='getLaunchUrl')return launchUrl?{url:launchUrl}:undefined;
     if(method==='removeListener'){delete state.listeners[options.callbackId as string];delete state.shortcutListeners[options.callbackId as string];}
     else if(method==='minimizeApp')state.minimized++;
     else throw new Error('Unexpected App call');return;
    }
    if(plugin==='WorkbenchStorage'){
     const documents=JSON.parse(sessionStorage.getItem('mock-native-documents')??'{}');const key=options.key as string;
     if(method==='reset'){sessionStorage.setItem('mock-native-documents','{}');sessionStorage.setItem('mock-native-photos','{}');return;}
     if(method==='read')return {value:documents[key]??null};
     if(method==='commit'){if(state.failWrite)throw new Error('SQLite disk full');const changes=options.changes as {key:string;value:string;expected:string|null}[];for(const c of changes)if((documents[c.key]??null)!==c.expected)throw Object.assign(new Error('Concurrent change'),{code:'CONFLICT'});if(options.backup)for(const k of ['betaflight-vault:v1','fpv-weather-places:v1','fpv-channels:v1'])if(documents[k]!==undefined)documents['backup:'+k]=documents[k];for(const c of changes)documents[c.key]=c.value;sessionStorage.setItem('mock-native-documents',JSON.stringify(documents));state.storageWrites++;return;}
     if(method==='write'){
      if(state.failWrite)throw new Error('SQLite disk full');
      if((documents[key]??null)!==options.expected)throw Object.assign(new Error('Concurrent change'),{code:'CONFLICT'});
      documents[key]=options.value;sessionStorage.setItem('mock-native-documents',JSON.stringify(documents));state.storageWrites++;return;
     }
    }
    if(plugin==='WorkbenchFiles'){
     if(method==='removePhoto'){const photos=JSON.parse(sessionStorage.getItem('mock-native-photos')??'{}');delete photos[options.id as string];sessionStorage.setItem('mock-native-photos',JSON.stringify(photos));return;}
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
 },{launchUrl,retainedColdEvent,platform});
}
