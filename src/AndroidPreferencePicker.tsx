import {useId} from 'react';
import {chooseAction} from './AndroidDialogs';
import {Icon} from './Icon';

export function AndroidPreferencePicker<T extends string>({title,value,choices,disabled,onChange}:{
 title:string;value:T;choices:readonly {value:T;label:string}[];disabled?:boolean;onChange:(value:T)=>void;
}){
 const descriptionId=useId();
 const current=choices.find(item=>item.value===value);
 async function open(){
  const result=await chooseAction({title,currentValue:value,choices});
  const next=choices.find(item=>item.value===result);
  if(next&&next.value!==value)onChange(next.value);
 }
 return <button className="android-preference-picker" type="button" aria-haspopup="dialog" aria-label={title} aria-describedby={descriptionId} disabled={disabled} onClick={open}>
  <strong>{title}</strong><span className="android-preference-value" id={descriptionId}>{current?.label}</span><Icon name="chevron"/>
 </button>;
}
