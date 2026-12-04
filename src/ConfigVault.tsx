import {EditorForm} from './EditorForm';
import {t,locale} from './i18n.ts';
import {useAndroidBackGuard} from './android';
import { useEffect, useState, type FormEvent } from 'react';
import { parseCli, compareCli } from './cli';
import { Icon } from './Icon';
import { SnapshotSummary } from './SnapshotSummary';
import { DiffSummary, type ChangeFilter } from './DiffSummary';
import {saveText,openNativeFile} from './files';
import {isAndroid} from './android';
import { droneStatuses, type Drone, type Snapshot } from './inventory-store';

type Props = { active?:boolean; drones: Drone[]; selectedId: string; snapshotId: string; onSelect: (id: string) => void; onChange: (drones: Drone[]) => Promise<boolean>; onOpenCabinet: (id: string) => void };
export function ConfigVault({ active=true, drones, selectedId, snapshotId, onSelect, onChange, onOpenCabinet }: Props) {
  const [base, setBase] = useState(''), [next, setNext] = useState(snapshotId), [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [changeFilter, setChangeFilter] = useState<ChangeFilter>('all');
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  function close(){if(confirm(t("Закрити незбережений snapshot?"))){setCreating(false);return true;}return false;}
  useAndroidBackGuard(active,()=>creating?close():undefined);
  useEffect(() => { setNext(snapshotId); }, [snapshotId]);
  const drone = drones.find(d => d.id === selectedId) || drones[0];
  const snapshots = drone?.snapshots || [];
  const b = snapshots.find(s => s.id === next) || snapshots[snapshots.length - 1];
  const previous = snapshots[snapshots.findIndex(s => s.id === b?.id) - 1];
  const a = snapshots.find(s => s.id === base) || previous || snapshots[0];
  const allComparison = a && b ? compareCli(parseCli(a.cli), parseCli(b.cli)) : null;
  const comparison = a && b ? compareCli(parseCli(a.cli), parseCli(b.cli), search) : null;
  const visibleChanges = comparison?.changes.filter(row => changeFilter === 'all' || row.status === changeFilter) ?? [];
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!drone) return;
    const fields = new FormData(e.currentTarget);
    const name = String(fields.get('name') || '').trim();
    if (!name || name.length > 120) { setError(t("Назва: від 1 до 120 символів.")); return; }
    try {
      const parsed = parseCli(draft);
      if (!parsed.entries.size && !parsed.unsupported.length) throw new Error(t("Вставте конфігурацію CLI."));
      const snapshot: Snapshot = { id: crypto.randomUUID(), name, notes: String(fields.get('notes') || ''), cli: draft, date: new Date().toISOString() };
      if (await onChange(drones.map(d => d.id === drone.id ? { ...d, snapshots: [...d.snapshots, snapshot] } : d))) { setNext(snapshot.id); setCreating(false); setDraft(''); setError(''); }else setError(t('Не вдалося зберегти конфігурацію.'));
    } catch (e) { setError(e instanceof Error ? e.message : t("Помилка імпорту")); }
  }
  async function importNativeCli(){try{const text=await openNativeFile('cli');if(text!==null){setDraft(text);setError('');}}catch(error){setError(error instanceof Error?error.message:t("Не вдалося імпортувати CLI."));}}
  async function exportCli(share=false){if(!b)return;try{await saveText(b.cli,`${b.id}.txt`,'text/plain',share);}catch(error){setError(error instanceof Error?error.message:t("Помилка експорту."));}}
  async function rename(s: Snapshot) {
    const name = prompt(t("Нова назва snapshot"), s.name)?.trim();
    if (!name || name.length > 120 || !drone) return;
    onChange(drones.map(d => d.id === drone.id ? { ...d, snapshots: d.snapshots.map(item => item.id === s.id ? { ...item, name } : item) } : d));
  }
  async function toggleVerified(s: Snapshot) {
    if (!drone) return;
    onChange(drones.map(d => d.id === drone.id ? {...d, snapshots:d.snapshots.map(item => item.id===s.id ? {...item, verified:!item.verified} : item)} : d));
  }
  async function remove(s: Snapshot) {
    if (!drone || !confirm(t("Видалити snapshot «{0}»? Цю дію не можна скасувати.",[s.name]))) return;
    onChange(drones.map(d => d.id === drone.id ? { ...d, snapshots: d.snapshots.filter(item => item.id !== s.id) } : d));
  }
  return <div className="shell"><aside><p className="eyebrow drone-models-title"><Icon name="drone"/>DRONE MODELS</p>{drones.map(d => <button key={d.id} className={'model ' + (d.id === drone?.id ? 'active' : '')} onClick={() => { if (creating && !confirm(t("Закрити незбережений snapshot?"))) return; onSelect(d.id); setBase(''); setNext(''); setCreating(false); }}><strong>{d.name}</strong><small>{d.inventoryId || d.fc || t("Нова модель")} · {d.snapshots.length} CLI</small></button>)}<button onClick={() => onOpenCabinet('')}>{t("Усі дрони")}</button><p className="privacy">{t("Усі конфігурації прив’язані до картки дрона.")}</p></aside><main>{!creating&&error && <p role="alert" className="warning">{error}</p>}
    {creating && drone ? <EditorForm aria-label={t("Новий snapshot ·")} onRequestClose={close} className="full-screen-form" onSubmit={create}>{error&&<p role="alert" className="warning">{error}</p>}<h1>{t("Новий snapshot ·")} {drone.name}</h1><label>{t("Назва")}<input name="name" required maxLength={120}/></label>{isAndroid?<button type="button" onClick={()=>void importNativeCli()}>{t("Імпортувати CLI з файлу")}</button>:<label>{t("Імпорт .txt")}<input type="file" accept=".txt,.cli,.dump,text/plain" onChange={async e => { const file = e.target.files?.[0]; if (!file) return; try { if (file.size > 524288) throw new Error(t("Ліміт файлу — 512 KiB")); setDraft(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer())); setError(''); } catch (e) { setError(e instanceof Error ? e.message : t("Не вдалося прочитати файл")); } }}/></label>}<label>{t("diff all або dump")}<textarea required rows={12} value={draft} onChange={e => setDraft(e.target.value)} spellCheck={false}/></label><label>{t("Коментар до snapshot")}<textarea name="notes" maxLength={8000} rows={3}/></label><div className="actions"><button className="primary" type="submit">{t("Зберегти snapshot")}</button><button type="button" onClick={() => { if (!draft || confirm(t("Закрити незбережений snapshot?"))) setCreating(false); }}>{t("Скасувати")}</button></div></EditorForm> : drone ? <>
      <div className="heading"><div><h1>{drone.name}</h1><p>{drone.inventoryId && drone.inventoryId + ' · '}{drone.fc} {drone.frameDiameterInches !== null && `· ${drone.frameDiameterInches}″`}</p></div><div className="actions"><button onClick={() => onOpenCabinet(drone.id)}><Icon name="inventory"/>{t("Картка дрона")}</button><button className="primary" onClick={() => setCreating(true)}><Icon name="plus"/>Snapshot</button></div></div><span className={'drone-status ' + drone.status}>{droneStatuses[drone.status]}</span>{drone.noteCommits.length > 0 && <p className="caption">{t("Остання примітка:")} {drone.noteCommits[drone.noteCommits.length - 1].title} {t("· історія в картці дрона")}</p>}
      <section className="history" aria-label={t("Історія snapshot")}>{snapshots.map((s,i) => <button key={s.id} className={s.id === b?.id ? 'active' : ''} onClick={() => setNext(s.id)}><strong>{s.name}{s.verified && <span className="verified-label">{t("Перевірена")}</span>}</strong><small>{new Date(s.date).toLocaleString(locale)} · {parseCli(s.cli).version || t("Версія невідома")}</small><SnapshotSummary snapshot={s} previous={snapshots[i-1]}/></button>)}</section>
      {comparison ? <><div className="actions"><button disabled={!previous} onClick={() => {setBase(previous.id);setSearch('');setChangeFilter('all');}}>{t("Порівняти з попереднім")}</button><button aria-pressed={Boolean(b.verified)} onClick={() => toggleVerified(b)}>{b.verified ? t("Зняти позначку «Перевірена»") : t("Позначити як перевірену")}</button></div><p className="caption">{t("Позначка перевірки — ваша оцінка конфігурації; вміст CLI, дата й коментар залишаються незмінними.")}</p><div className="selectors"><label>{t("Базовий snapshot")}<select value={a.id} onChange={e => setBase(e.target.value)}>{snapshots.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>{t("Порівняти з")}<select value={b.id} onChange={e => setNext(e.target.value)}>{snapshots.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label></div><DiffSummary changes={allComparison?.changes ?? []} filter={changeFilter} onFilter={setChangeFilter}/><div className="heading"><h2>{t("Порівняння конфігурацій")}</h2><input aria-label={t("Пошук параметрів")} placeholder={t("Пошук параметра…")} value={search} onChange={e => setSearch(e.target.value)}/></div><div className="comparison"><div className="pair title"><strong>{a.name}</strong><strong>{b.name}</strong></div>{visibleChanges.map(row => <div className={'pair ' + row.status} key={row.key}><code><span className="gutter">{row.before?.line || ''}</span><span className="code-text">{row.before?.raw || '—'}</span></code><code><span className="gutter">{row.after?.line || ''}</span><span className="code-text">{row.after?.raw || '—'}</span></code></div>)}{!visibleChanges.length && <p className="diff-empty">{t("Немає параметрів за обраними фільтрами.")}</p>}</div><p className="caption" aria-live="polite">{t("Показано")} {visibleChanges.length} {t("із")} {allComparison?.changes.length ?? 0} {t("параметрів. Пошук застосовується до рядків.")}</p><p className="legend">{t("− Червоне: попереднє значення · + Зелене: нове значення")}</p><details><summary>{t("Попередження аналізу (")}{comparison.warnings.length})</summary>{comparison.warnings.map(w => <p key={w}>{w}</p>)}</details><div className="actions"><button onClick={()=>void exportCli()}><Icon name="download"/>{t("Експорт оригіналу")}</button>{isAndroid&&<button onClick={()=>void exportCli(true)}>{t("Поділитися CLI")}</button>}<button onClick={() => rename(b)}><Icon name="edit"/>{t("Перейменувати snapshot")}</button><button onClick={() => remove(b)}><Icon name="trash"/>{t("Видалити snapshot")}</button></div>{b.notes && <section className="snapshot-note"><h2>{t("Коментар до snapshot")}</h2><p className="preserve-lines">{b.notes}</p></section>}<details><summary>{t("Оригінальний CLI ·")} {b.name}</summary><pre>{b.cli}</pre></details></> : <section className="empty"><h2>{t("Почніть історію конфігурацій")}</h2><p>{t("Збережіть перший diff all або dump для цієї моделі.")}</p><button className="primary" onClick={() => setCreating(true)}>{t("Імпортувати CLI")}</button></section>}
    </> : <section className="empty"><Icon name="drone" className="empty-icon"/><h1>{t("Додайте дрон до кабінету")}</h1><p>{t("У кожного дрона буде власна комплектація, примітки та історія CLI.")}</p><button className="primary" onClick={() => onOpenCabinet('')}>{t("Відкрити мій кабінет")}</button></section>}
    <footer>{t("Локальний кабінет · Snapshot зберігає незмінні CLI, дату й коментар. Повну резервну копію можна завантажити в кабінеті.")}</footer>
  </main></div>;
}
