import {useEffect,useRef} from 'react';
import {App} from '@capacitor/app';
import {isAndroid,isIOS} from './android';
import {parseAndroidShortcut,parseIosShortcut,type AndroidShortcut} from './shortcut-links';

const consumedLaunchKey='fpv-workbench:initial-shortcut';
const consumedIosLaunchKey='fpv-workbench:ios-shortcut';
export function useMobileShortcuts(ready:boolean,onShortcut:(action:AndroidShortcut)=>void) {
  const latest=useRef(onShortcut);
  latest.current=onShortcut;
  const lastIosId=useRef('');
  useEffect(()=>{
    if(!(isAndroid||isIOS)||!ready)return;
    if(isIOS){
      let cancelled=false;
      let sawEvent=false;
      function route(url:unknown){
        const command=parseIosShortcut(url);
        if(!command||cancelled)return;
        sawEvent=true;
        if(lastIosId.current===command.id)return;
        lastIosId.current=command.id;
        try{
          if(sessionStorage.getItem(consumedIosLaunchKey)===command.id)return;
          sessionStorage.setItem(consumedIosLaunchKey,command.id);
        }catch{/* Navigation also works if session storage is unavailable. */}
        latest.current(command.action);
      }
      const listener=App.addListener('appUrlOpen',event=>route(event.url));
      void listener.then(async()=>{
        if(sawEvent||cancelled)return;
        const launch=await App.getLaunchUrl();
        if(!sawEvent)route(launch?.url);
      }).catch(error=>console.error('iOS shortcut listener:',error));
      return ()=>{cancelled=true;void listener.then(handle=>handle.remove()).catch(()=>{});};
    }
    let cancelled=false;
    let starting=true;
    let queued:AndroidShortcut|null=null;
    const listener=App.addListener('appUrlOpen',event=>{
      const action=parseAndroidShortcut(event.url);
      if(!action||cancelled)return;
      if(starting)queued=action;
      else latest.current(action);
    });
    void listener.then(async()=>{
      let cold:AndroidShortcut|null=null;
      try{
        const launch=await App.getLaunchUrl();
        if(cancelled)return;
        const action=parseAndroidShortcut(launch?.url);
        if(action){
          // BridgeActivity also emits the initial ACTION_VIEW via appUrlOpen.
          // A language switch or restore reloads the WebView, not the original launcher request.
          cold=action;
          try{
            if(sessionStorage.getItem(consumedLaunchKey)===action)cold=null;
            else sessionStorage.setItem(consumedLaunchKey,action);
          }catch{/* An unavailable session store must not prevent navigation. */}
        }
      }finally{
        if(!cancelled){
          starting=false;
          const action=queued??cold;
          if(action)latest.current(action);
        }
      }
    }).catch(error=>console.error('Android shortcut listener:',error));
    return ()=>{cancelled=true;void listener.then(handle=>handle.remove()).catch(()=>{});};
  },[ready]);
}
