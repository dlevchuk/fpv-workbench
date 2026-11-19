import React, { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Workbench, type Page } from './Workbench';
import { Cabinet } from './Cabinet';
import { ConfigVault } from './ConfigVault';
import { decodeCabinet, emptyCabinet, saveCabinet, storageKey, type CabinetData, type Drone } from './inventory-store';
import './style.css';

function readInitial() {
  try {
    const raw = localStorage.getItem(storageKey);
    return { data: raw ? decodeCabinet(raw) : emptyCabinet(), raw, error: '' };
  } catch {
    return { data: emptyCabinet(), raw: null, error: 'Не вдалося прочитати кабінет. Дані не перезаписано. Відновіть резервну копію або перевірте доступ до сховища.' };
  }
}
function App() {
  const [initial] = useState(readInitial);
  const [data, setData] = useState(initial.data);
  const [error, setError] = useState(initial.error);
  const [page, setPage] = useState<Page>('cabinet');
  const [selected, setSelected] = useState('');
  const [snapshot, setSnapshot] = useState('');
  const previousRaw = useRef(initial.raw);
  const [blocked, setBlocked] = useState(Boolean(initial.error));
  function commit(next: CabinetData, restore = false) {
    try {
      if (blocked && !restore) throw new Error('Збереження заблоковане, щоб не перезаписати непрочитані дані. Скористайтеся відновленням резервної копії.');
      const expected = restore ? localStorage.getItem(storageKey) : previousRaw.current;
      const raw = saveCabinet(localStorage, next, expected);
      previousRaw.current = raw;
      setData(next); setError(''); setBlocked(false);
      return true;
    } catch (e) {
      setError(e instanceof DOMException && e.name === 'QuotaExceededError' ? 'Сховище браузера переповнене. Дані не збережено; експортуйте кабінет для резервної копії.' : e instanceof Error ? e.message : 'Не вдалося зберегти дані.');
      return false;
    }
  }
  function updateDrones(drones: Drone[]) { return commit({ ...data, drones }); }
  function navigate(next: Page) { if (next === 'cabinet') setSelected(''); setPage(next); }
  function openConfigs(id: string, snapshotId = '') { setSelected(id); setSnapshot(snapshotId); setPage('vault'); }
  return <Workbench page={page} onNavigate={navigate} notice={error}
    cabinet={<Cabinet key={selected} data={data} selectedId={selected} onSelect={setSelected}
      onSave={commit} onDronesChange={updateDrones} onOpenConfigs={openConfigs} blocked={blocked}/>}
    vault={<ConfigVault key={selected} drones={data.drones} selectedId={selected} snapshotId={snapshot}
      onSelect={id => {setSelected(id); setSnapshot('');}} onChange={updateDrones}
      onOpenCabinet={id => {setSelected(id); setPage('cabinet');}}/>}/>
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
