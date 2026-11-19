import React, { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Workbench, type Page } from './Workbench';
import { Cabinet } from './Cabinet';
import { ConfigVault } from './ConfigVault';
import { decodeCabinet, emptyCabinet, encodeCabinet, saveCabinet, storageKey, type CabinetData, type Drone } from './inventory-store';
import { createDemoCabinet } from './demo';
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
  const [demo, setDemo] = useState(() => new URLSearchParams(window.location.search).get('demo') === '1');
  const [demoData, setDemoData] = useState(createDemoCabinet);
  const [demoError, setDemoError] = useState('');
  const [demoRevision, setDemoRevision] = useState(0);
  const activeData = demo ? demoData : data;
  const [error, setError] = useState(initial.error);
  const [page, setPage] = useState<Page>('cabinet');
  const [selected, setSelected] = useState('');
  const [snapshot, setSnapshot] = useState('');
  const previousRaw = useRef(initial.raw);
  const [blocked, setBlocked] = useState(Boolean(initial.error));
  function commit(next: CabinetData, restore = false) {
    if (demo) {
      try { setDemoData(decodeCabinet(encodeCabinet(next))); setDemoError(''); return true; }
      catch (e) { setDemoError(e instanceof Error ? e.message : 'Не вдалося оновити демо.'); return false; }
    }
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
  function updateDrones(drones: Drone[]) { return commit({ ...activeData, drones }); }
  function navigate(next: Page) { if (next === 'cabinet') setSelected(''); setPage(next); }
  function openConfigs(id: string, snapshotId = '') { setSelected(id); setSnapshot(snapshotId); setPage('vault'); }
  function changeDemo() {
    const next = !demo;
    const url = new URL(window.location.href);
    if (next) url.searchParams.set('demo', '1'); else url.searchParams.delete('demo');
    window.history.replaceState(null, '', url);
    setDemo(next); setPage('cabinet'); setSelected(''); setSnapshot('');
  }
  function resetDemo() {
    if (!demo || !confirm('Відновити початковий демо-набір? Зміни в демо буде скинуто; особистий кабінет не зміниться.')) return;
    setDemoData(createDemoCabinet()); setDemoError(''); setDemoRevision(n => n + 1);
    setPage('cabinet'); setSelected(''); setSnapshot('');
  }
  return <Workbench key={demo ? `demo-${demoRevision}` : 'personal'} page={page} onNavigate={navigate} notice={demo ? demoError : error}
    demo={demo} onToggleDemo={changeDemo} onResetDemo={resetDemo}
    cabinet={<Cabinet key={selected} data={activeData} selectedId={selected} onSelect={setSelected} demo={demo}
      onSave={commit} onDronesChange={updateDrones} onOpenConfigs={openConfigs} blocked={!demo && blocked}/>}
    vault={<ConfigVault key={selected} drones={activeData.drones} selectedId={selected} snapshotId={snapshot}
      onSelect={id => {setSelected(id); setSnapshot('');}} onChange={updateDrones}
      onOpenCabinet={id => {setSelected(id); setPage('cabinet');}}/>}/>

}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
