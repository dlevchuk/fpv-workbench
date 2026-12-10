import {useId,useState,type TextareaHTMLAttributes} from 'react';
import {t} from './i18n';
import './compact-note-field.css';

type Props=Omit<TextareaHTMLAttributes<HTMLTextAreaElement>,'id'|'rows'> & {label:string};

export function CompactNoteField({label,...input}:Props){
 const id=useId();
 const [expanded,setExpanded]=useState(false);
 const action=t(expanded?'Згорнути':'Розгорнути');
 return <div className="compact-note-field">
  <div className="compact-note-heading">
   <label htmlFor={id}>{label}</label>
   <button type="button" aria-label={action+' · '+label} aria-expanded={expanded} aria-controls={id} onClick={()=>setExpanded(!expanded)}>{action}</button>
  </div>
  <textarea {...input} id={id} rows={expanded?6:1}/>
 </div>;
}
