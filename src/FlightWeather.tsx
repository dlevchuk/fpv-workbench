import {useRef,useState} from 'react';
import {Icon} from './Icon';
import {cloudBase,forecastUrl,parseForecast,weatherConcerns,type Forecast} from './weather';

export function FlightWeather(){
  const [latitude,setLatitude]=useState('');const [longitude,setLongitude]=useState('');
  const [forecast,setForecast]=useState<Forecast|null>(null);const [selected,setSelected]=useState(0);
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [updated,setUpdated]=useState<Date|null>(null);
  const [place,setPlace]=useState('');const request=useRef(0);
  async function load(lat:number,lon:number,id:number){
    try{
      const url=forecastUrl(lat,lon);const response=await fetch(url,{signal:AbortSignal.timeout(15000)});
      if(!response.ok) throw new Error('Погодний сервіс недоступний ('+response.status+'). Спробуйте пізніше.');
      const result=parseForecast(await response.json());if(request.current!==id)return;
      setForecast(result);setSelected(0);setUpdated(new Date());setPlace(lat.toFixed(4)+'°, '+lon.toFixed(4)+'°');
    }catch(e){if(request.current===id)setError(e instanceof Error&&e.name==='TimeoutError'?'Час очікування минув. Повторіть запит.':e instanceof Error?e.message:'Не вдалося отримати прогноз.');}
    finally{if(request.current===id)setBusy(false);}
  }
  function locate(){
    const id=++request.current;setError('');setForecast(null);setBusy(true);
    if(!navigator.geolocation){setError('Геолокація недоступна. Введіть координати вручну.');setBusy(false);return;}
    navigator.geolocation.getCurrentPosition(position=>{
      if(request.current!==id)return;
      const lat=position.coords.latitude,lon=position.coords.longitude;setLatitude(String(lat));setLongitude(String(lon));void load(lat,lon,id);
    },e=>{if(request.current!==id)return;setBusy(false);setError(e.code===1?'Доступ до геопозиції не надано. Дозвольте його в налаштуваннях браузера або введіть координати вручну.':'Не вдалося визначити місце. Введіть координати вручну.');},{enableHighAccuracy:false,timeout:10000,maximumAge:300000});
  }
  const hour=forecast?.hours[selected];const base=hour?cloudBase(hour.temperature_2m,hour.dew_point_2m):null;
  const concerns=hour?weatherConcerns(hour):[];
  const format=(value:number|null,unit:string)=>value===null?'Немає даних':value.toLocaleString('uk-UA',{maximumFractionDigits:1})+' '+unit;
  const time=(value:number)=>new Intl.DateTimeFormat('uk-UA',{timeZone:forecast!.timezone,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(value);
  const ceiling=Math.max(1000,Math.ceil((base??0)/500)*500+500);
  return <section className="flight-weather"><div className="welcome-heading"><span className="welcome-comment">// tools / flight-weather</span><h1>Погода для польотів</h1><p>Погодинний прогноз на найближчі 48 годин для вашого місця.</p></div>
    <section className="weather-location"><button disabled={busy} onClick={locate}><Icon name="location"/>{busy?'Отримуємо дані…':'Визначити моє місце'}</button><p>Браузер попросить дозвіл, якщо його ще не надано. Координати передаються Open-Meteo лише для прогнозу та не зберігаються в кабінеті.</p>
    <form onSubmit={e=>{e.preventDefault();const id=++request.current;setError('');setForecast(null);setBusy(true);void load(latitude.trim()?Number(latitude):NaN,longitude.trim()?Number(longitude):NaN,id);}}><label>Широта<input type="number" step="any" min="-90" max="90" required placeholder="50.4501" value={latitude} onChange={e=>setLatitude(e.target.value)}/></label><label>Довгота<input type="number" step="any" min="-180" max="180" required placeholder="30.5234" value={longitude} onChange={e=>setLongitude(e.target.value)}/></label><button disabled={busy} type="submit">Показати прогноз</button></form></section>
    {error&&<p className="warning" role="alert">{error}</p>}
    {!forecast&&!busy&&!error&&<div className="weather-empty"><Icon name="weather"/><h2>Оберіть місце польотів</h2><p>Дозвольте геолокацію або вкажіть координати. Автоматичних запитів до місця немає.</p></div>}
    {forecast&&hour&&<><div className="weather-meta"><strong>{place}</strong><span>{forecast.timezone} · оновлено {updated?.toLocaleTimeString('uk-UA')}</span></div>
    <label className="weather-hour">Година прогнозу<select value={selected} onChange={e=>setSelected(Number(e.target.value))}>{forecast.hours.map((h,i)=><option key={h.time} value={i}>{time(h.time)}</option>)}</select></label>
    <div className="weather-assessment"><strong>{concerns.length?'Фактори, що потребують уваги':'Порогові попередження відсутні'}</strong><p>{concerns.length?concerns.join(' · '):'За вибраними показниками. Це не гарантія придатності до польоту.'}</p></div>
    <div className="weather-grid"><div><div className="weather-metrics">{[['Вітер на 10 м',format(hour.wind_speed_10m,'м/с')],['Пориви на 10 м',format(hour.wind_gusts_10m,'м/с')],['Температура',format(hour.temperature_2m,'°C')],['Видимість',format(hour.visibility===null?null:hour.visibility/1000,'км')],['Імовірність опадів',format(hour.precipitation_probability,'%')],['Опади за годину',format(hour.precipitation,'мм')]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    <details className="weather-method"><summary>Як читати прогноз</summary><p>Орієнтовні пороги уваги: вітер ≥ 6 м/с, пориви ≥ 10 м/с, імовірність опадів ≥ 40% або опади &gt; 0 мм, видимість &lt; 3 км, гроза. Це пороги інтерфейсу, а не допустимі межі конкретного дрона. Вітер на висоті може відрізнятися.</p></details></div>
    <section className="cloud-panel"><span className="eyebrow">ВЕРТИКАЛЬНИЙ ПРОФІЛЬ · ОЦІНКА</span><h2>Основа конвективних хмар</h2><strong className="cloud-height">{base===null?'Немає даних':'≈ '+base.toLocaleString('uk-UA')+' м над землею'}</strong>
    <div className="cloud-chart" role="img" aria-label={base===null?'Недостатньо даних для оцінки':`Оцінка рівня конденсації ${base} метрів над землею; не виміряна висота хмар`}>
    {[0,1,2,3,4].map(i=><div key={i} className="cloud-tick" style={{bottom:(i*25)+'%'}}><span>{Math.round(ceiling*i/4)} м</span></div>)}
    {base!==null&&<div className="cloud-level" style={{bottom:(base/ceiling*100)+'%'}}><Icon name="weather"/><span>≈ {base} м · LCL</span></div>}<span className="cloud-ground">Земля · 0 м AGL</span></div>
    <p>Хмарність: {format(hour.cloud_cover,'%')}. {hour.cloud_cover===0?'За прогнозом небо ясне; LCL не означає наявності хмар.':''}</p><p className="weather-small">LCL ≈ 125 × (температура − точка роси). Оцінка для добре перемішаного повітря; не визначає фактичну нижню межу всіх типів хмар, товщину шару чи авіаційну стелю.</p></section></div>
    <div className="weather-table"><table><caption>Погодинний прогноз · {forecast.timezone}</caption><thead><tr><th>Час</th><th>Вітер, м/с</th><th>Пориви, м/с</th><th>Опади, %</th><th>LCL ≈, м AGL</th></tr></thead><tbody>{forecast.hours.map((h,i)=><tr key={h.time} className={selected===i?'weather-selected':''}><td><button aria-pressed={selected===i} onClick={()=>setSelected(i)}>{time(h.time)}</button></td><td>{format(h.wind_speed_10m,'')}</td><td>{format(h.wind_gusts_10m,'')}</td><td>{format(h.precipitation_probability,'')}</td><td>{format(cloudBase(h.temperature_2m,h.dew_point_2m),'')}</td></tr>)}</tbody></table></div></>}
    <footer className="weather-footer"><p>Дані: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Безкоштовний API для некомерційного використання. Потрібне інтернет-з’єднання.</p><p>Це модельний прогноз, а не авіаційний метеобрифінг. <a href="https://open-meteo.com/en/docs" target="_blank" rel="noreferrer">Показники API</a> · <a href="https://about.metservice.com/assets/downloads/aviation/PPL-2023-digital-edition.pdf" target="_blank" rel="noreferrer">Метод оцінки хмарності (MetService)</a></p></footer>
  </section>;
}
