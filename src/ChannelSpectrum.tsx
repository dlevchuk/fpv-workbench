import type { Channel } from './channels';

export function ChannelSpectrum({ assigned, minGap, min, max }: { assigned: Channel[]; minGap: number; min: number; max: number }) {
  const ordered = [...assigned].sort((a, b) => a.frequency - b.frequency);
  const position = (frequency: number) => (frequency - min) / (max - min || 1) * 100;
  return <figure className="channel-spectrum" aria-label={`Розподіл ${assigned.length} пілотів; мінімальний інтервал ${minGap} MHz`}>
    <figcaption><strong>Карта частот</strong><span>Центральні частоти · MHz</span></figcaption>
    <div className="spectrum-chart-row spectrum-ruler"><span>Пілот / канал</span><div><span>{min}</span><span>{max}</span></div></div>
    {assigned.map((channel, index) => <div key={channel.id} className="spectrum-chart-row"><div className="spectrum-pilot"><strong>{index + 1} · {channel.id}</strong><small>{channel.frequency} MHz{index === 0 ? ' · фікс.' : ''}</small></div><div className="spectrum-track">{ordered.map(c => <span aria-hidden="true" key={c.id} className="spectrum-guide" style={{ left: `${position(c.frequency)}%` }}/>)}<span aria-hidden="true" className={'spectrum-dot ' + (index === 0 ? 'fixed' : '')} style={{ left: `${position(channel.frequency)}%` }}/></div></div>)}
    <details className="spectrum-intervals"><summary>Інтервали між сусідніми каналами</summary>{ordered.slice(1).map((channel, i) => {
      const previous = ordered[i], gap = channel.frequency - previous.frequency;
      return <div key={channel.id} className="spectrum-chart-row"><div className="spectrum-pilot"><strong>{previous.id} — {channel.id}</strong><small>{gap} MHz{gap === minGap ? ' · мін.' : ''}</small></div><div className="spectrum-gap-track"><span className={'spectrum-gap ' + (gap === minGap ? 'closest' : '')} style={{ left: `${position(previous.frequency)}%`, width: `${gap / (max - min || 1) * 100}%` }}/></div></div>;
    })}</details>
  </figure>;
}
