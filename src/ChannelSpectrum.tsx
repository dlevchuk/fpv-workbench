import {t} from './i18n.ts';
import type { Channel } from './channels';

export function ChannelSpectrum({ assigned, minGap, min, max }: { assigned: Channel[]; minGap: number; min: number; max: number }) {
  const ordered = [...assigned].sort((a, b) => a.frequency - b.frequency);
  const position = (frequency: number) => (frequency - min) / (max - min || 1) * 100;
  return <figure className="channel-spectrum" aria-label={t("Розподіл {0} пілотів; мінімальний інтервал {1} MHz",[assigned.length,minGap])}>
    <figcaption><strong>{t("Карта частот")}</strong><span>{t("Центральні частоти · MHz")}</span></figcaption>
    <div className="spectrum-chart-row spectrum-ruler"><span>{t("Пілот / канал")}</span><div><span>{min}</span><span>{max}</span></div></div>
    {assigned.map((channel, index) => <div key={channel.id} className="spectrum-chart-row"><div className="spectrum-pilot"><strong>{index + 1} · {channel.id}</strong><small>{channel.frequency} MHz{index === 0 ? t(" · фікс.") : ''}</small></div><div className="spectrum-track">{ordered.map(c => <span aria-hidden="true" key={c.id} className="spectrum-guide" style={{ left: `${position(c.frequency)}%` }}/>)}<span aria-hidden="true" className={'spectrum-dot ' + (index === 0 ? 'fixed' : '')} style={{ left: `${position(channel.frequency)}%` }}/></div></div>)}
    <details className="spectrum-intervals"><summary>{t("Інтервали між сусідніми каналами")}</summary>{ordered.slice(1).map((channel, i) => {
      const previous = ordered[i], gap = channel.frequency - previous.frequency;
      return <div key={channel.id} className="spectrum-chart-row"><div className="spectrum-pilot"><strong>{previous.id} — {channel.id}</strong><small>{gap} MHz{gap === minGap ? t(" · мін.") : ''}</small></div><div className="spectrum-gap-track"><span className={'spectrum-gap ' + (gap === minGap ? 'closest' : '')} style={{ left: `${position(previous.frequency)}%`, width: `${gap / (max - min || 1) * 100}%` }}/></div></div>;
    })}</details>
  </figure>;
}

export function AndroidChannelSpectrum({assigned,fixed,minGap,min,max}:{assigned:Channel[];fixed:boolean[];minGap:number;min:number;max:number}) {
  const position=(frequency:number)=>(frequency-min)/(max-min||1)*100;
  return <figure className="android-channel-spectrum">
    <figcaption>
      <span><strong>{t('Карта частот')}</strong><small>{t('Центральні частоти · MHz')}</small></span>
      <span><strong>{minGap} MHz</strong><small>{t('Мін. відстань')}</small></span>
    </figcaption>
    <div className="android-channel-axis" aria-hidden="true"><span>{min}</span><span>{max}</span></div>
    <ol className="android-channel-spectrum-rows">
      {assigned.map((channel,index)=><li key={index}>
        <div className="android-channel-spectrum-label">
          <strong>{t('Пілот ')}{index+1} · {channel.id}</strong>
          <small>{channel.frequency} MHz · {fixed[index]?t('Зафіксований'):t('Запропонований')}</small>
        </div>
        <div className="android-channel-track" aria-hidden="true"><span className={fixed[index]?'is-fixed':''} style={{left:position(channel.frequency)+'%'}}/></div>
      </li>)}
    </ol>
    <p>{t('Розрахунок за центральними частотами, а не вимірювання ефіру. Не гарантує відсутності завад.')}</p>
  </figure>;
}
