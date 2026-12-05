import {useEffect,useRef} from 'react';
import {Capacitor} from '@capacitor/core';
import {App} from '@capacitor/app';

export const isAndroid=Capacitor.getPlatform()==='android';
const backEvent='fpv:android-back';
const backFallbackEvent='fpv:android-back-fallback';

export function dispatchAndroidBack(onBack:()=>void) {
  if(window.dispatchEvent(new Event(backEvent,{cancelable:true}))&&
    window.dispatchEvent(new Event(backFallbackEvent,{cancelable:true})))onBack();
}

export function useAndroidBack(onBack:()=>void,canHandle:()=>boolean=()=>true) {
  const latest=useRef({onBack,canHandle});latest.current={onBack,canHandle};
  useEffect(()=>{
    if(!isAndroid)return;
    const listener=App.addListener('backButton',()=>{
      if(latest.current.canHandle())dispatchAndroidBack(latest.current.onBack);
    });
    void listener.catch(error=>console.error('Android back listener:',error));
    return ()=>{void listener.then(handle=>handle.remove()).catch(error=>console.error('Android back cleanup:',error));};
  },[]);
}

const leaveEvent='fpv:leave-editor';
export function requestLeave(){return window.dispatchEvent(new Event(leaveEvent,{cancelable:true}));}
/** Undefined means no editor; true closes it; false preserves the draft. */
export function useAndroidBackGuard(active:boolean,handle:()=>boolean|undefined){
 useEffect(()=>{
  if(!active)return;
  const back=(event:Event)=>{if(handle()!==undefined){event.preventDefault();event.stopImmediatePropagation();}};
  const leave=(event:Event)=>{if(handle()===false){event.preventDefault();event.stopImmediatePropagation();}};
  window.addEventListener(backEvent,back);window.addEventListener(leaveEvent,leave);
  return()=>{window.removeEventListener(backEvent,back);window.removeEventListener(leaveEvent,leave);};
 },[active,handle]);
}
export function useAndroidBackFallback(active:boolean,handle:()=>boolean){
 useEffect(()=>{
  if(!active)return;
  const back=(event:Event)=>{if(handle())event.preventDefault();};
  window.addEventListener(backFallbackEvent,back);
  return()=>window.removeEventListener(backFallbackEvent,back);
 },[active,handle]);
}
export function minimizeAndroid(){void App.minimizeApp().catch(error=>console.error('Android minimize:',error));}
