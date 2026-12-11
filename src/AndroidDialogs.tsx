import {CompactNoteField} from './CompactNoteField';
import {useLayoutEffect,useRef,useState,type FormEvent,type KeyboardEvent} from 'react';
import {createPortal} from 'react-dom';
import {isMobile,androidBackEvent} from './android';
import {t} from './i18n.ts';
import './android-dialogs.css';

type Options={title:string;message:string;confirmLabel?:string;cancelLabel?:string;destructive?:boolean};
type PromptOptions=Options&{initialValue?:string;expectedValue?:string;inputLabel?:string;multiline?:boolean;maxLength?:number};
type Choice={value:string;label:string};
type ChoiceOptions={title:string;choices:readonly Choice[];currentValue:string};
type Request={options:PromptOptions&{choice?:ChoiceOptions};kind:'confirm'|'prompt'|'choice';settle:(value:string|null)=>void};
let present:((request:Request)=>void)|undefined;

export async function confirmAction(options:Options){
 if(!isMobile)return window.confirm(options.message||options.title);
 return (await ask(options,'confirm'))!==null;
}
export async function promptAction(options:PromptOptions){
 if(!isMobile)return window.prompt(options.message||options.title,options.initialValue??'');
 return ask(options,'prompt');
}
export function chooseAction(options:ChoiceOptions){
 return ask({title:options.title,message:'',choice:options},'choice');
}
function ask(options:Request['options'],kind:Request['kind']){
 return new Promise<string|null>(settle=>present?present({options,kind,settle}):settle(null));
}

export function AndroidDialogHost(){
 const [request,setRequest]=useState<Request|null>(null),pending=useRef<Request|null>(null);
 const ref=useRef<HTMLDialogElement>(null),cancel=useRef<HTMLButtonElement>(null);
 const previous=useRef<HTMLElement|null>(null);
 const backdropDown=useRef(false);
 const [value,setValue]=useState('');
 function finish(result:string|null){
  if(!pending.current)return;
  const {settle}=pending.current;
  pending.current=null;
  backdropDown.current=false;
  ref.current?.close();
  previous.current?.focus({preventScroll:true});
  previous.current=null;
  setRequest(null);
  settle(result);
 }
 useLayoutEffect(()=>{
  const show=(next:Request)=>{
   // Reject duplicate commands while the first one is awaiting a decision.
   if(pending.current){next.settle(null);return;}
   previous.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
   pending.current=next;
   setValue(next.options.initialValue??'');
   setRequest(next);
  };
  const back=(event:Event)=>{
   if(!pending.current)return;
   event.preventDefault();
   event.stopImmediatePropagation();
   finish(null);
  };
  present=show;
  window.addEventListener(androidBackEvent,back,true);
  return()=>{
   window.removeEventListener(androidBackEvent,back,true);
   if(present===show)present=undefined;
   pending.current?.settle(null);
   pending.current=null;
  };
 },[]);
 useLayoutEffect(()=>{
  if(!request||!ref.current)return;
  try{
   ref.current.showModal();
   const target=ref.current.querySelector<HTMLButtonElement>('[aria-pressed=true]')??cancel.current;
   target?.focus({preventScroll:true});
   if(request.kind==='choice')target?.scrollIntoView({block:'nearest'});
  }
  catch{finish(null);}
 },[request]);
 if(!request)return null;
 const options=request.options;
 const prompt=request.kind==='prompt';
 const choice=options.choice;
 const sheet=isMobile&&Boolean(choice);
 const matched=options.expectedValue===undefined||value===options.expectedValue;
 function trapFocus(event:KeyboardEvent<HTMLDialogElement>){
  if(event.key!=='Tab')return;
  const fields=[...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),input,textarea')];
  const first=fields.at(0),last=fields.at(-1);
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
 }
 function submit(event:FormEvent){
  event.preventDefault();
  if(!choice&&matched)finish(prompt?value:'');
 }
 return createPortal(<dialog className={sheet?'fpv-app-dialog fpv-choice-sheet':'fpv-app-dialog'} ref={ref} aria-labelledby="fpv-dialog-title" aria-describedby={options.message&&options.message!==options.title?'fpv-dialog-message':undefined} onKeyDown={trapFocus}
  onPointerDown={event=>{backdropDown.current=sheet&&event.target===event.currentTarget;}}
  onClick={event=>{if(backdropDown.current&&event.target===event.currentTarget)finish(null);backdropDown.current=false;}}
  onCancel={event=>{event.preventDefault();finish(null);}}>
  <form onSubmit={submit}>
   <h2 id="fpv-dialog-title">{options.title}</h2>
   {options.message&&options.message!==options.title&&<p id="fpv-dialog-message">{options.message}</p>}
   {prompt&&(options.multiline
    ? <CompactNoteField label={options.inputLabel??options.title} value={value} autoComplete="off" maxLength={options.maxLength} onChange={event=>setValue(event.target.value)}/>
    : <label>{options.inputLabel??options.title}<input type="text" value={value} autoComplete="off" maxLength={options.maxLength} onChange={event=>setValue(event.target.value)}/></label>)}
   {choice&&<div className="fpv-dialog-choices" role="group" aria-labelledby="fpv-dialog-title">
    {choice.choices.map(item=><button key={item.value} type="button" aria-pressed={item.value===choice.currentValue} onClick={()=>finish(item.value)}>
     <span>{item.label}</span>{item.value===choice.currentValue&&<span aria-hidden="true">✓</span>}
    </button>)}
   </div>}
   <div className="fpv-dialog-actions">
    <button type="button" ref={cancel} onClick={()=>finish(null)}>{options.cancelLabel??t('Скасувати')}</button>
    {!choice&&<button type="submit" disabled={!matched} className={options.destructive?'fpv-dialog-danger':'primary'}>{options.confirmLabel??t('Підтвердити')}</button>}
   </div>
  </form>
 </dialog>,document.body);
}
