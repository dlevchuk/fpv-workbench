import {useEffect,useRef} from 'react';
import {App} from '@capacitor/app';
import {isAndroid} from './android';
import {parseAndroidShortcut,type AndroidShortcut} from './shortcut-links';

const consumedLaunchKey='fpv-workbench:initial-shortcut';
export function useAndroidShortcuts(ready:boolean,onShortcut:(action:AndroidShortcut)=>void) {
  const latest=useRef(onShortcut);
  latest.current=onShortcut;
  useEffect(()=>{
    if(!isAndroid||!ready)return;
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
