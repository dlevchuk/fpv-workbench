import {useState,type ReactNode} from 'react';
import type {CabinetData} from './inventory-store';
import {BackupPanel} from './BackupPanel';
import {UpdateSettings} from './UpdateSettings';
import {EditorForm} from './EditorForm';
import {useAndroidBackGuard} from './android';
import {createBackup} from './backup';
import {saveBinary} from './files';
import {Quad} from './Quad';
import {t} from './i18n.ts';
type Props={data:CabinetData;demo:boolean;blocked:boolean;onRestore:(data:CabinetData,restore?:boolean,extras?:{places:string;channels:string})=>Promise<boolean>;onReset:(confirmation:string)=>Promise<void>};
export function Settings({data,demo,blocked,onRestore,onReset,appearance}:{appearance:ReactNode}&Props){
 const [reset,setReset]=useState(false),[armed,setArmed]=useState(false),[confirmation,setConfirmation]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 function close(){if(busy)return false;setReset(false);setArmed(false);setConfirmation('');setError('');return true;}
 useAndroidBackGuard(reset,()=>close());
 async function exportBeforeReset(){setBusy(true);setError('');try{if(await saveBinary(await createBackup(data),'fpv-workbench-before-reset.zip'))setArmed(true);}catch(e){setError(e instanceof Error?e.message:t('Помилка експорту.'));}finally{setBusy(false);}}
 async function remove(){if(confirmation!=='ВИДАЛИТИ'||busy)return;setBusy(true);setError('');try{await onReset(confirmation);window.location.reload();}catch{setError(t('Очищення не завершено. Повторіть дію; частина даних уже могла бути видалена.'));}finally{setBusy(false);}}
 return <section className="workspace-page native-settings"><h1>{t('Налаштування')}</h1><section className="surface"><h2>{t('Дані та резервні копії')}</h2><BackupPanel data={data} demo={demo} blocked={blocked} onRestore={onRestore}/><button disabled={demo} className="danger-action" onClick={()=>setReset(true)}>{t('Видалити всі локальні дані')}</button></section><UpdateSettings/><section className="surface"><h2>{t('Про застосунок')}</h2><div className="graphite-about"><Quad/><strong>FPV Workbench</strong></div><p>{t('Локальний робочий простір для ваших дронів, конфігурацій та польотів.')}</p>{appearance}<p><a href="https://github.com/dlevchuk/fpv-workbench" target="_blank" rel="noreferrer">{t('Репозиторій')}</a> · <a href="https://github.com/dlevchuk/fpv-workbench/issues/new" target="_blank" rel="noreferrer">{t('Повідомити про помилку')}</a></p></section>{reset&&<EditorForm className="full-screen-form" aria-label={t('Видалити всі локальні дані')} onRequestClose={close} onSubmit={e=>{e.preventDefault();void remove();}}><header className="form-header"><button type="button" disabled={busy} onClick={close}>{t('Скасувати')}</button><h2>{t('Видалити всі локальні дані')}</h2></header><p>{t('Буде видалено дрони, фото, CLI, примітки, польоти, місця, параметри, кеш і внутрішні копії. Зовнішні ZIP-файли залишаться. Спочатку збережіть копію.')}</p>{!armed?<div className="actions"><button type="button" disabled={busy||blocked} onClick={()=>void exportBeforeReset()}>{t('Експорт ZIP')}</button><button type="button" disabled={busy} onClick={()=>setArmed(true)}>{t('Продовжити без копії')}</button></div>:<><label>{t('Введіть ВИДАЛИТИ')}<input autoComplete="off" value={confirmation} onChange={e=>setConfirmation(e.target.value)} disabled={busy}/></label><button className="danger-action" disabled={busy||confirmation!=='ВИДАЛИТИ'}>{t('Остаточно видалити')}</button></>}{error&&<p role="alert" className="warning">{error}</p>}</EditorForm>}</section>;
}
export type SettingsProps=Props;
