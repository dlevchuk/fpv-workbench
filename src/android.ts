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
      // This shell handles Back in React, so WKWebView has no page history to swipe.
      let start:{id:number;x:number;y:number}|undefined;
      function begin(event:TouchEvent){
        const touch=event.touches[0];
        start=event.touches.length===1&&touch&&touch.clientX<=24&&
          !(event.target instanceof Element&&event.target.closest('input,textarea,select,[contenteditable], [role=slider]'))
          ?{id:touch.identifier,x:touch.clientX,y:touch.clientY}:undefined;
      }
      function move(event:TouchEvent){
        const touch=event.touches[0];
        if(start&&(event.touches.length!==1||!touch||Math.abs(touch.clientY-start.y)>35))start=undefined;
      }
      function end(event:TouchEvent){
        const initial=start;start=undefined;
        const touch=event.changedTouches[0];
        if(!initial||!touch||touch.identifier!==initial.id||!latest.current.canHandle())return;
        const dx=touch.clientX-initial.x,dy=Math.abs(touch.clientY-initial.y);
        if(dx>=65&&dy<=35&&dx>2*dy)dispatchAndroidBack(latest.current.onBack);
      }
      function cancel(){start=undefined;}
      document.addEventListener('touchstart',begin,{passive:true});
      document.addEventListener('touchmove',move,{passive:true});
      document.addEventListener('touchend',end,{passive:true});
      document.addEventListener('touchcancel',cancel,{passive:true});
      return ()=>{
        document.removeEventListener('touchstart',begin);
        document.removeEventListener('touchmove',move);
        document.removeEventListener('touchend',end);
        document.removeEventListener('touchcancel',cancel);
      };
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
