import {useEffect,useRef} from 'react';
import {Capacitor} from '@capacitor/core';
import {App} from '@capacitor/app';

export const isAndroid=Capacitor.getPlatform()==='android';
export const isIOS=Capacitor.getPlatform()==='ios';
export const isMobile=isAndroid||isIOS;
export const androidBackEvent='fpv:android-back';
const backFallbackEvent='fpv:android-back-fallback';

export function dispatchAndroidBack(onBack:()=>void) {
  if(window.dispatchEvent(new Event(androidBackEvent,{cancelable:true}))&&
    window.dispatchEvent(new Event(backFallbackEvent,{cancelable:true})))onBack();
}

export function useAndroidBack(onBack:()=>void,canHandle:()=>boolean=()=>true) {
  const latest=useRef({onBack,canHandle});latest.current={onBack,canHandle};
  useEffect(()=>{
    if(isIOS){
      // UIKit recognizes the physical gesture; React still owns Back and draft guards.
      const root=document.documentElement;
      let tracking=false;
      function reset(){
        tracking=false;
        delete root.dataset.iosBackTracking;
        root.style.removeProperty('--ios-back-shift');
      }
      function onEdge(event:Event){
        const {phase,progress}=(event as CustomEvent<{phase?:string;progress?:number}>).detail??{};
        if(phase==='tracking'){
          if(!latest.current.canHandle()||!Number.isFinite(progress))return;
          tracking=true;
          root.dataset.iosBackTracking='true';
          root.style.setProperty('--ios-back-shift', `${Math.max(0,Math.min(progress!,0.9))*100}%`);
          return;
        }
        if(phase!=='cancelled'&&phase!=='finished')return;
        const wasTracking=tracking;
        reset();
        if(wasTracking&&phase==='finished'&&latest.current.canHandle())dispatchAndroidBack(latest.current.onBack);
      }
      window.addEventListener('fpv:ios-edge-back',onEdge);
      return ()=>{window.removeEventListener('fpv:ios-edge-back',onEdge);reset();};
    }
    if(!isAndroid)return;
    const listener=App.addListener('backButton',()=>{
      if(latest.current.canHandle())dispatchAndroidBack(latest.current.onBack);
    });
    void listener.catch(error=>console.error('Android back listener:',error));
    return ()=>{void listener.then(handle=>handle.remove()).catch(error=>console.error('Android back cleanup:',error));};
  },[]);
}

type CloseResult=boolean|undefined|Promise<boolean>;
const leaveGuards=new Set<()=>CloseResult>();
let leavePending=false;
export async function requestLeave(){
 if(leavePending)return false;
 leavePending=true;
 try{
  for(const guard of leaveGuards){if(await guard()===false)return false;}
  return true;
 }catch(error){console.error('Editor close:',error);return false;}
 finally{leavePending=false;}
}
/** Undefined means no editor; true closes it; false preserves the draft. */
export function useAndroidBackGuard(active:boolean,handle:()=>CloseResult,handleLeave:()=>CloseResult=handle){
 const latest=useRef({handle,handleLeave});latest.current={handle,handleLeave};
 useEffect(()=>{
  if(!active)return;
  const back=(event:Event)=>{
   const result=latest.current.handle();
   if(result!==undefined){event.preventDefault();event.stopImmediatePropagation();void Promise.resolve(result).catch(error=>console.error('Editor close:',error));}
  };
  const leave=()=>latest.current.handleLeave();
  window.addEventListener(androidBackEvent,back);leaveGuards.add(leave);
  return()=>{window.removeEventListener(androidBackEvent,back);leaveGuards.delete(leave);};
 },[active]);
}
export function useAndroidBackFallback(active:boolean,handle:()=>boolean){
 useEffect(()=>{
  if(!active)return;
  const back=(event:Event)=>{if(handle())event.preventDefault();};
  window.addEventListener(backFallbackEvent,back);
  return()=>window.removeEventListener(backFallbackEvent,back);
 },[active,handle]);
}
export function minimizeAndroid(){if(!isAndroid)return;void App.minimizeApp().catch(error=>console.error('Android minimize:',error));}
