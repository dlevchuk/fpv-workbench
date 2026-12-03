import {useEffect,useRef} from 'react';
import {Capacitor} from '@capacitor/core';
import {App} from '@capacitor/app';

export const isAndroid=Capacitor.getPlatform()==='android';
const backEvent='fpv:android-back';

export function useAndroidBack(onBack:()=>void,canHandle:()=>boolean=()=>true) {
  const latest=useRef({onBack,canHandle});latest.current={onBack,canHandle};
  useEffect(()=>{
    if(!isAndroid)return;
    const listener=App.addListener('backButton',()=>{
      if(latest.current.canHandle()&&window.dispatchEvent(new Event(backEvent,{cancelable:true})))latest.current.onBack();
    });
    void listener.catch(error=>console.error('Android back listener:',error));
    return ()=>{void listener.then(handle=>handle.remove()).catch(error=>console.error('Android back cleanup:',error));};
  },[]);
}

/** Visible editors consume Back before the top-level navigation changes. */
export function useAndroidBackGuard(active:boolean, handle:()=>boolean) {
  useEffect(()=>{
    if(!isAndroid||!active)return;
    const listener=(event:Event)=>{if(handle()){event.preventDefault();event.stopImmediatePropagation();}};
    window.addEventListener(backEvent,listener);
    return ()=>window.removeEventListener(backEvent,listener);
  },[active,handle]);
}
export function minimizeAndroid(){void App.minimizeApp().catch(error=>console.error('Android minimize:',error));}
