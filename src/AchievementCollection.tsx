import {useState} from 'react';
import {achievementCounts,type AchievementCategory,type AchievementView} from './achievements';
import {Icon} from './Icon';
import {t} from './i18n.ts';
import './achievements.css';

const filters = [
  {id:'all',label:'Усі'}, {id:'cabinet',label:'Кабінет'}, {id:'backup',label:'Бекапи'}, {id:'flights',label:'Льотний журнал'},
] as const;

function Medal() {
  return <svg className="achievement-medal-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="9" r="5.3"/><path d="m8.5 13-2 7 5.5-2.5 5.5 2.5-2-7M10 9l1.4 1.4L14 8"/></svg>;
}

export function AchievementsLink({views,onOpen}:{views:readonly AchievementView[];onOpen:()=>void}) {
  const {unlocked,total}=achievementCounts(views);
  return <button type="button" className="achievements-link" onClick={onOpen}>
    <span className="achievement-glyph medal"><Medal/></span>
    <strong>{t('Відзнаки')}</strong>
    <span className="achievement-link-count">{t('{0} із {1}',[unlocked,total])}</span>
    <Icon name="chevron"/>
  </button>;
}

export function Achievements({views}:{views:readonly AchievementView[]}) {
  const [filter,setFilter]=useState<'all'|AchievementCategory>('all');
  const {unlocked,total}=achievementCounts(views);
  const display=views.filter(item=>filter==='all'||item.category===filter);
  return <section className="workspace-page achievements-collection" aria-label={t('Колекція відзнак')}>
    <div className="achievements-summary">
      <span className="achievement-glyph medal"><Medal/></span>
      <div>
        <strong>{t('{0} із {1} отримано',[unlocked,total])}</strong>
        {total>0&&<progress className="achievement-progress" value={unlocked} max={total} aria-label={t('Прогрес колекції')}/>}
      </div>
    </div>
    <div className="achievement-filters" role="group" aria-label={t('Категорії відзнак')}>
      {filters.map(entry=><button type="button" key={entry.id} aria-pressed={entry.id===filter} onClick={()=>setFilter(entry.id)}>{t(entry.label)}</button>)}
    </div>
    <AchievementGroup title={t('Отримані')} entries={display.filter(item=>item.unlocked)}/>
    <AchievementGroup title={t('Ще не отримані')} entries={display.filter(item=>!item.unlocked&&!item.planned)}/>
    <AchievementGroup title={t('У плані')} entries={display.filter(item=>item.planned)}/>
  </section>;
}

function AchievementGroup({title,entries}:{title:string;entries:AchievementView[]}) {
  if(!entries.length)return null;
  return <section className="achievements-group" aria-label={title}>
    <h2>{title}</h2>
    <ul>
      {entries.map(item=><li key={item.id} className={item.unlocked?'achievement-unlocked':''}>
        <span className="achievement-glyph"><Icon name={item.icon}/></span>
        <div className="achievement-detail">
          <strong>{item.name}</strong>
          <small>{item.description}</small>
          {!item.unlocked&&!item.planned&&item.target>1&&<progress className="achievement-progress" value={item.value} max={item.target} aria-label={t('Прогрес: {0}',[item.name])}/>}
        </div>
        {item.unlocked?<span className="achievement-state">{t('Отримано')}</span>:!item.planned&&item.target>1?<span className="achievement-state">{t('{0} із {1}',[item.value,item.target])}</span>:null}
      </li>)}
    </ul>
  </section>;
}
