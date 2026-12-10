import {CompactNoteField} from './CompactNoteField';
import {confirmAction} from './AndroidDialogs';
import {EditorForm} from './EditorForm';
import {t,locale} from './i18n.ts';
import {isAndroid,useAndroidBackGuard} from './android';
import {Icon} from './Icon';
import {useState,type FormEvent} from 'react';
import {appendDroneNote,editDroneNote,type Drone,type NoteCommit} from './inventory-store';
type Props={active?:boolean;drone:Drone;drones:Drone[];owner:string;onChange:(drones:Drone[])=>Promise<boolean>};
export function DroneNotes({drone,drones,owner,onChange,active=true}:Props){
 const [composing,setComposing]=useState(false),[editing,setEditing]=useState<string|null>(null),[title,setTitle]=useState(''),[body,setBody]=useState(''),[query,setQuery]=useState(''),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [searchOpen,setSearchOpen]=useState(false),[expanded,setExpanded]=useState<string|null>(null),[menu,setMenu]=useState<string|null>(null);
 const original=drone.noteCommits.find(note=>note.id===editing);
 async function close(){if((title!==(original?.title??'')||body!==(original?.body??''))&&!await confirmAction({title:t("Відхилити зміни?"),message:t("Скасувати незбережений запис?"),confirmLabel:t("Відхилити зміни"),destructive:true}))return false;setComposing(false);setTitle('');setBody('');setEditing(null);setError('');return true;}
 useAndroidBackGuard(active,()=>{
  if(composing)return close();
  if(menu){setMenu(null);return true;}
  if(searchOpen){setSearchOpen(false);setQuery('');return true;}
 });
 function edit(note?:NoteCommit){setMenu(null);setTitle(note?.title??'');setBody(note?.body??'');setEditing(note?.id??null);setComposing(true);setMessage('');setError('');}
 async function save(e:FormEvent){e.preventDefault();setError('');try{const next=editing?editDroneNote(drones,drone.id,editing,{title,body}):appendDroneNote(drones,drone.id,{title,body},owner);if(await onChange(next)){setComposing(false);setTitle('');setBody('');setEditing(null);setMessage(t("Запис збережено."));}else setError(t('Не вдалося зберегти запис.'));}catch(e){setError(e instanceof Error?e.message:t("Не вдалося зберегти запис."));}}
 async function remove(note:NoteCommit){if(!await confirmAction({title:t("Видалити запис"),message:t("Видалити запис «{0}»?",[note.title]),confirmLabel:t("Видалити"),destructive:true}))return;if(await onChange(drones.map(d=>d.id===drone.id?{...d,noteCommits:d.noteCommits.filter(n=>n.id!==note.id)}:d)))setMessage(t("Запис видалено."));}
 const notes=[...drone.noteCommits].reverse().sort((a,b)=>(b.createdAt??'').localeCompare(a.createdAt??'')).filter(n=>(n.title+' '+n.body).toLocaleLowerCase().includes(query.toLocaleLowerCase()));
 if(isAndroid)return <section className="android-notes">
  <header className="android-screen-heading">
   <div><h1>{t('Примітки')}</h1><small>{drone.name}</small></div>
   <button type="button" className="android-icon-action" aria-label={t('Пошук приміток')} aria-expanded={searchOpen} onClick={()=>{setSearchOpen(!searchOpen);if(searchOpen)setQuery('');}}><Icon name="search"/></button>
  </header>
  {searchOpen&&<input type="search" autoFocus aria-label={t('Пошук приміток')} value={query} onChange={event=>setQuery(event.target.value)}/>}
  {!composing&&error&&<p role="alert" className="warning">{error}</p>}
  {message&&<p role="status" className="save-message">{message}</p>}
  {notes.length>0&&<ol className="android-row-group android-note-list">
   {notes.map(note=><li key={note.id}>
    <div className="android-split-row">
     <button type="button" className="android-list-link" aria-expanded={expanded===note.id} onClick={()=>setExpanded(expanded===note.id?null:note.id)}>
      <span>
       <strong>{note.title}</strong>
       {note.createdAt&&<small><time dateTime={note.createdAt}>{new Date(note.createdAt).toLocaleString(locale)}</time></small>}
       {note.modifiedAt&&<small>{t('Змінено:')} {new Date(note.modifiedAt).toLocaleString(locale)}</small>}
       {note.body&&expanded!==note.id&&<small className="android-line-preview">{note.body}</small>}
      </span>
      <Icon name="chevron"/>
     </button>
     <button type="button" className="android-icon-action" aria-label={t('Дії для {0}',[note.title])} aria-expanded={menu===note.id} onClick={()=>setMenu(menu===note.id?null:note.id)}><Icon name="more"/></button>
    </div>
    {expanded===note.id&&note.body&&<p className="android-note-body preserve-lines">{note.body}</p>}
    {menu===note.id&&<div className="actions android-row-actions">
     <button type="button" onClick={()=>edit(note)}>{t('Редагувати')}</button>
     <button type="button" className="danger-action" onClick={()=>{setMenu(null);void remove(note);}}>{t('Видалити')}</button>
    </div>}
   </li>)}
  </ol>}
  {!notes.length&&<p>{query?t('Нічого не знайдено'):t('Історія ще порожня')}</p>}
  {!notes.length&&query&&<button type="button" onClick={()=>setQuery('')}>{t('Скинути пошук')}</button>}
  <div className="android-screen-action"><button type="button" className="primary" onClick={()=>edit()}>{t('+ Примітка')}</button></div>
  {composing&&<EditorForm aria-label={editing?t('Редагувати примітку'):t('Нова примітка')} onRequestClose={close} className="full-screen-form android-stage-form" onSubmit={save}>
   <h1>{editing?t('Редагувати примітку'):t('Нова примітка')}</h1>
   <small>{drone.name}</small>
   {error&&<p role="alert" className="warning">{error}</p>}
   <label>{t('Заголовок')}<input required maxLength={120} value={title} onChange={event=>setTitle(event.target.value)}/></label>
   <CompactNoteField label={t('Текст (необов’язково)')} maxLength={8000} value={body} onChange={event=>setBody(event.target.value)}/>
   <div className="actions"><button className="primary" type="submit">{t('Зберегти')}</button><button type="button" onClick={close}>{t('Скасувати')}</button></div>
  </EditorForm>}
 </section>;
 return <section className="note-history" aria-label={t("Історія приміток дрона")}><div className="heading"><h2>{t("Історія приміток")}</h2><button className="primary" onClick={()=>edit()}>{t("Додати запис")}</button></div>{!composing&&error&&<p role="alert" className="warning">{error}</p>}{message&&<p role="status">{message}</p>}{composing?<EditorForm aria-label={t("Редагувати запис")} onRequestClose={close} className="full-screen-form note-composer" onSubmit={save}><header className="form-header"><button type="button" onClick={close}>{t("Скасувати")}</button><h2>{editing?t("Редагувати запис"):t("Новий запис")}</h2><button className="primary">{t("Зберегти запис")}</button></header>{error&&<p role="alert" className="warning">{error}</p>}<label>{t("Заголовок запису")}<input required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/></label><label>{t("Деталі (необов’язково)")}<textarea rows={8} maxLength={8000} value={body} onChange={e=>setBody(e.target.value)}/></label></EditorForm>:<><label>{t("Пошук приміток")}<input value={query} onChange={e=>setQuery(e.target.value)}/></label><ol className="commit-timeline">{notes.map(note=><li key={note.id} className="commit-entry"><article className="commit-record"><span className="commit-node" aria-hidden="true"/><div className="commit-main"><h3>{note.title}</h3><div className="commit-meta">{note.createdAt?<time dateTime={note.createdAt}>{new Date(note.createdAt).toLocaleString(locale)}</time>:<span>{t("Початкова дата невідома")}</span>}{note.modifiedAt&&<span>{t("Змінено:")} {new Date(note.modifiedAt).toLocaleString(locale)}</span>}</div>{note.body&&<details><summary>{t("Деталі запису")}</summary><p className="preserve-lines">{note.body}</p></details>}<div className="actions"><button onClick={()=>edit(note)}>{t("Редагувати запис")}</button><button onClick={()=>void remove(note)}>{t("Видалити запис")}</button></div></div></article></li>)}</ol>{!notes.length&&<p>{query?t("Нічого не знайдено"):t("Історія ще порожня")}</p>}</>}</section>;
}
