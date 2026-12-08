import {useLayoutEffect,useRef,type ComponentProps} from 'react';
/** A full-screen editor traps focus and makes the covered application inert. */
export function EditorForm({onRequestClose,children,...props}:ComponentProps<'form'>&{onRequestClose:()=>boolean|Promise<boolean>}){
 const ref=useRef<HTMLFormElement>(null);
 useLayoutEffect(()=>{
  const form=ref.current!;const previous=document.activeElement as HTMLElement|null,changed:{node:HTMLElement;inert:boolean}[]=[];
  let node:HTMLElement=form.parentElement!;
  while(node!==document.body){for(const sibling of node.parentElement?.children??[]){if(sibling!==node&&sibling instanceof HTMLElement){changed.push({node:sibling,inert:sibling.inert});sibling.inert=true;}}node=node.parentElement!;}
  if(!form.contains(document.activeElement))form.querySelector<HTMLElement>('button,input,select,textarea')?.focus();
  return()=>{for(const item of changed)item.node.inert=item.inert;if(previous?.isConnected)previous.focus();};
 },[]);
 return <div role="dialog" aria-modal="true" aria-label={props['aria-label']}><form {...props} ref={ref} onKeyDown={event=>{
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();void onRequestClose();}
  if(event.key==='Tab'){
   const elements=[...ref.current!.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled):not([type=hidden]),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex="0"]')].filter(el=>el.getClientRects().length>0);
   const first=elements[0],last=elements.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  }
  props.onKeyDown?.(event);
 }}>{children}</form></div>;
}
