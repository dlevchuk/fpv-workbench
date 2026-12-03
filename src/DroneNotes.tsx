import {useAndroidBackGuard} from './android';
import { useState, type FormEvent } from 'react';
import { Icon } from './Icon';
import { appendDroneNote, type Drone } from './inventory-store';

type Props = { active?:boolean; drone: Drone; drones: Drone[]; owner: string; onChange: (drones: Drone[]) => Promise<boolean> };
export function DroneNotes({ drone, drones, owner, onChange, active=true }: Props) {
  const [composing, setComposing] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useAndroidBackGuard(active,()=>{if(!composing)return false;if(!(title||body)||confirm('Скасувати незбережений запис?')){setComposing(false);setTitle('');setBody('');setError('');}return true;});
  async function addNote(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(''); setMessage('');
    try {
      if (await onChange(appendDroneNote(drones, drone.id, {title, body}, owner))) {
        setTitle(''); setBody(''); setComposing(false); setMessage('Запис додано до історії.');
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Не вдалося додати примітку.'); }
  }
  const commits = [...drone.noteCommits].reverse();
  return <section className="note-history" aria-label="Історія приміток дрона">
    <div className="heading"><div><h2><Icon name="note"/>Історія приміток</h2><p className="caption">Зміни збірки, обслуговування й спостереження — окремими записами.</p></div><button className="primary" onClick={() => {setComposing(true); setMessage('');}}><Icon name="plus"/>Додати запис</button></div>
    {error && <p role="alert" className="warning">{error}</p>}{message && <p className="save-message" role="status">{message}</p>}
    {composing && <form className="surface note-composer" onSubmit={addNote}>
      <label>Заголовок запису<input required maxLength={120} placeholder="Замінено VTX на SKYZONE TX2501" value={title} onChange={e => setTitle(e.target.value)}/></label>
      <label>Деталі (необов’язково)<textarea rows={4} maxLength={8000} placeholder="Що змінилося, чому і що перевірити під час наступного польоту…" value={body} onChange={e => setBody(e.target.value)}/></label>
      <div className="note-composer-footer"><span className="caption">{owner || 'Власник'} · дата додається автоматично</span><div className="actions"><button className="primary" type="submit">Додати до історії</button><button type="button" onClick={() => {if (!(title || body) || confirm('Скасувати незбережений запис?')) {setComposing(false); setTitle(''); setBody(''); setError('');}}}>Скасувати</button></div></div>
    </form>}
    {commits.length ? <ol className="commit-timeline">{commits.map((note, index) => {
      const day = note.createdAt ? new Date(note.createdAt).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Імпортовані примітки';
      const previous = commits[index - 1];
      const previousDay = previous?.createdAt ? new Date(previous.createdAt).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Імпортовані примітки';
      return <li key={note.id} className="commit-entry">
        {(index === 0 || day !== previousDay) && <div className="commit-day">{day}</div>}
        <article className="commit-record"><span className="commit-node" aria-hidden="true"/><div className="commit-main"><div className="commit-title-row"><h3>{note.title}</h3><code className="commit-id" aria-label={`ID запису ${note.id}`}>{note.id === 'legacy-notes' ? 'імпорт' : note.id.replaceAll('-', '').slice(0, 7)}</code></div><div className="commit-meta"><span className="commit-avatar" aria-hidden="true">{(note.author || 'І').slice(0, 1).toLocaleUpperCase()}</span><strong>{note.author || 'Імпортовано'}</strong>{note.createdAt ? <time dateTime={note.createdAt}>{new Date(note.createdAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}</time> : <span>Початкова дата невідома</span>}</div>{note.body && <details className="commit-body"><summary>Деталі запису</summary><p className="preserve-lines">{note.body}</p></details>}</div></article>
      </li>;
    })}</ol> : <div className="surface empty"><h2>Історія ще порожня</h2><p>Зафіксуйте першу зміну: заміну компонента, ремонт або результат тестового польоту.</p></div>}
    <p className="caption">Збережені записи незмінні. Для уточнення додайте новий запис — попередня історія залишиться.</p>
  </section>;
}
