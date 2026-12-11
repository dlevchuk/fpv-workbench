import {t,locale} from './i18n.ts';
import {documents,readDocument} from './storage';
import {currentPosition} from './location';
import {WeatherChart} from './WeatherChart';
import {isIOS,isMobile,useAndroidBackFallback} from './android';
import {useEffect,useRef,useState} from 'react';
import {WindChart} from './WindChart';
import {decodePlaces,geocodingUrl,parseLocations,placesKey,type WeatherPlace} from './weather-locations';
import {Icon} from './Icon';
import './android-weather-refresh.css';
import {confirmAction,promptAction} from './AndroidDialogs';
import {forecastUrl,parseForecast,weatherConcerns,type Forecast} from './weather';
import {WeatherCloudSource} from './WeatherCloudSource';
import {ceilingCoverage,fetchCeiling,cloudDisplay,cloudLabel,type CloudForecast,type CloudDisplay} from './weather-cloud-source';

export function FlightWeather({demo=false,active=true}:{demo?:boolean;active?:boolean}){
  const [locationOpen,setLocationOpen]=useState(isMobile),[cached,setCached]=useState(false);
  const [newPlaceOpen,setNewPlaceOpen]=useState(false);
  useAndroidBackFallback(isMobile&&active,()=>{
    if(!locationOpen){request.current++;setBusy(false);setLocationOpen(true);setNewPlaceOpen(false);setError('');return true;}
    if(!newPlaceOpen)return false;
    request.current++;searchRequest.current++;setBusy(false);setSearchBusy(false);
    setNewPlaceOpen(false);setError('');return true;
  });
  const placeButton=useRef<HTMLButtonElement>(null),pickerTitle=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    if(!isMobile)return;
    if(!active){
      request.current++;searchRequest.current++;setBusy(false);setSearchBusy(false);
      setLocationOpen(true);
      setNewPlaceOpen(false);setError('');return;
    }
    if(locationOpen)pickerTitle.current?.focus();
    else placeButton.current?.focus();
  },[active,locationOpen,newPlaceOpen]);
  const [offline,setOffline]=useState(()=>isMobile&&!navigator.onLine);
  useEffect(()=>{
    if(!isMobile)return;
    const update=()=>setOffline(!navigator.onLine);
    window.addEventListener('online',update);window.addEventListener('offline',update);
    return ()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);};
  },[]);
  const previousPlaces=useRef<string|null>(null);
  const [savedPlaces,setSavedPlaces]=useState<WeatherPlace[]>([]);
  const [placesError,setPlacesError]=useState('');
  const [placesReady,setPlacesReady]=useState(demo);
  const [placesBlocked,setPlacesBlocked]=useState(false);
  const [placesSaving,setPlacesSaving]=useState(false);
  const placesLock=useRef(false);
  useEffect(()=>{
    if(demo)return;
    let cancelled=false;
    void readDocument(placesKey,decodePlaces).then(raw=>{if(cancelled)return;previousPlaces.current=raw;setSavedPlaces(raw?decodePlaces(raw):[]);setPlacesReady(true);}).catch(()=>{if(cancelled)return;setPlacesError(t("Збережені місця недоступні. Їх не перезаписано; прогноз і пошук працюють."));setPlacesBlocked(true);setPlacesReady(true);});
    return ()=>{cancelled=true;};
  },[demo]);
  const [query,setQuery]=useState('');const [results,setResults]=useState<WeatherPlace[]>([]);
  const [searchBusy,setSearchBusy]=useState(false);const [searchError,setSearchError]=useState('');
  const searchRequest=useRef(0);
  const [location,setLocation]=useState<WeatherPlace|null>(null);
  const [placeMessage,setPlaceMessage]=useState('');
  async function changePlaces(next:WeatherPlace[]) {
    if(placesLock.current){setPlacesError(t("Зачекайте завершення збереження місць."));return false;}
    placesLock.current=true;setPlacesSaving(true);
    try{
      const valid=decodePlaces(JSON.stringify(next));
      if(!demo){if(!placesReady||placesBlocked)throw new Error(t("Збережені місця недоступні. Дані не перезаписано."));const raw=JSON.stringify(valid);await documents.write(placesKey,raw,previousPlaces.current);previousPlaces.current=raw;}
      setSavedPlaces(valid);setPlacesError('');return true;
    }catch(e){setPlacesError(e instanceof Error?e.message:t("Не вдалося зберегти місце."));return false;}finally{placesLock.current=false;setPlacesSaving(false);}
  }
  async function savePlace(){
    if(!location)return;
    const name=(isMobile?await promptAction({title:t('Зберегти місце'),message:t('Назва місця польотів'),inputLabel:t('Назва місця польотів'),initialValue:location.name}):prompt(t("Назва місця польотів"),location.name))?.trim();if(!name)return;
    if(name.length>120){setPlacesError(t("Назва місця: до 120 символів."));return;}
    const existing=savedPlaces.find(p=>p.latitude===location.latitude&&p.longitude===location.longitude);
    const place={...location,id:existing?.id??crypto.randomUUID(),name};
    if(await changePlaces(existing?savedPlaces.map(p=>p.id===existing.id?place:p):[...savedPlaces,place]))setPlaceMessage(t("Місце збережено")+(demo?t(" у демо до перезавантаження."):isMobile?t(" на цьому пристрої."):t(" у цьому браузері.")));
  }
  async function searchPlaces(){
    if(offline)return;
    const id=++searchRequest.current;setSearchBusy(true);setSearchError('');setResults([]);
    try{const response=await fetch(geocodingUrl(query),{signal:AbortSignal.timeout(15000)});if(!response.ok)throw new Error(t("Пошук місць тимчасово недоступний."));const found=parseLocations(await response.json());if(searchRequest.current!==id)return;setResults(found);if(!found.length)setSearchError(t("Нічого не знайдено. Уточніть назву або введіть координати."));}
    catch(e){if(searchRequest.current===id)setSearchError(e instanceof Error?e.message:t("Помилка пошуку."));}
    finally{if(searchRequest.current===id)setSearchBusy(false);}
  }
  const matchesCurrent=(p:WeatherPlace)=>Boolean(location&&forecast&&p.latitude===location.latitude&&p.longitude===location.longitude);
  function choosePlace(p:WeatherPlace){
    if(offline){
      if(matchesCurrent(p)){setError('');setPlace(p.name);setLocationOpen(false);setNewPlaceOpen(false);}
      return;
    }
    setLatitude(String(p.latitude));setLongitude(String(p.longitude));
    const id=++request.current;setError('');setBusy(true);setPlaceMessage('');
    void load(p.latitude,p.longitude,id,p.name);
  }

  const [latitude,setLatitude]=useState('');const [longitude,setLongitude]=useState('');
  const [forecast,setForecast]=useState<Forecast|null>(null);const [selected,setSelected]=useState(0);
  const [extra,setExtra]=useState<{forForecast:Forecast;data:CloudForecast}|undefined>();
  const [ceilingStatus,setCeilingStatus]=useState<{forForecast:Forecast;text:string}|undefined>();
  const dwdRequest=useRef<AbortController|null>(null);
  useEffect(()=>()=>dwdRequest.current?.abort(),[]);
  useEffect(()=>{if(!active||locationOpen)dwdRequest.current?.abort();},[active,locationOpen]);
  async function loadCeiling(lat:number,lon:number,id:number,main:Forecast){
    if(!isMobile||demo)return;
    if(!ceilingCoverage(lat,lon)){setCeilingStatus({forForecast:main,text:t('Прогноз основи хмар доступний для України та сусідніх районів.')});return;}
    dwdRequest.current?.abort();
    const controller=new AbortController();dwdRequest.current=controller;
    const timer=window.setTimeout(()=>controller.abort(),25000);
    setCeilingStatus({forForecast:main,text:t('Завантажуємо прогноз DWD…')});
    try{
      const data=await fetchCeiling(lat,lon,controller.signal);
      if(request.current!==id||controller.signal.aborted)return;
      setExtra({forForecast:main,data});
      setCeilingStatus({forForecast:main,text:main.hours.some(h=>data.has(h.time))?'':t('На ці години немає висоти від DWD.')});
    }catch{
      if(request.current===id&&dwdRequest.current===controller)
        setCeilingStatus({forForecast:main,text:t('DWD не завантажився. Доступна оцінка LCL.')});
    }finally{
      window.clearTimeout(timer);
      if(dwdRequest.current===controller)dwdRequest.current=null;
    }
  }
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [updated,setUpdated]=useState<Date|null>(null);
  const [place,setPlace]=useState('');const request=useRef(0);
  useEffect(()=>{
   if(demo)return;
   try{
    const raw=localStorage.getItem('fpv-weather-cache:v1');
    if(!raw)return;
    const cache=JSON.parse(raw);
    if(cache.version!==1||!Number.isFinite(cache.date)||!cache.location||typeof cache.location.name!=='string')return;
    forecastUrl(cache.location.latitude,cache.location.longitude);
    const result=parseForecast(cache.raw,cache.date);
    setForecast(result);setLocation(cache.location);setPlace(cache.location.name);
    setLatitude(String(cache.location.latitude));setLongitude(String(cache.location.longitude));
    setUpdated(new Date(cache.date));setCached(true);
   }catch{/* A bad cache does not affect saved places or trigger a network request. */}
  },[demo]);
  async function load(lat:number,lon:number,id:number,name?:string){
    try{
      const url=forecastUrl(lat,lon);const response=await fetch(url,{signal:AbortSignal.timeout(15000)});
      if(!response.ok) throw new Error(t("Погодний сервіс недоступний (")+response.status+t("). Спробуйте пізніше."));
      const raw=await response.json();const result=parseForecast(raw);if(request.current!==id)return;
      setForecast(result);setSelected(0);setUpdated(new Date());setCached(false);setLocationOpen(false);setNewPlaceOpen(false);const title=name??lat.toFixed(4)+'°, '+lon.toFixed(4)+'°';setPlace(title);const current={id:'current',name:title,latitude:lat,longitude:lon};setLocation(current);
      void loadCeiling(lat,lon,id,result);
      if(!demo)try{localStorage.setItem('fpv-weather-cache:v1',JSON.stringify({version:1,date:Date.now(),location:current,raw}));}catch{setError(t('Не вдалося зберегти прогноз для офлайн-перегляду.'));}
    }catch(e){if(request.current===id){if(isMobile&&forecast)setCached(true);setError(e instanceof Error&&e.name==='TimeoutError'?t("Час очікування минув. Повторіть запит."):e instanceof Error?e.message:t("Не вдалося отримати прогноз."));}}
    finally{if(request.current===id)setBusy(false);}
  }
  async function locate(){
    if(offline)return;
    const id=++request.current;setError('');if(!isMobile)setForecast(null);setBusy(true);
    try{
      const position=await currentPosition();if(request.current!==id)return;
      const lat=position.coords.latitude,lon=position.coords.longitude;setLatitude(String(lat));setLongitude(String(lon));await load(lat,lon,id);
    }catch(error){if(request.current!==id)return;setBusy(false);setError(error instanceof Error?error.message:t("Не вдалося визначити місце. Введіть координати вручну."));}
  }
  const supplement=extra&&extra.forForecast===forecast?extra.data:undefined;
  const cloudSource=!isMobile&&active&&forecast&&location&&!demo?<WeatherCloudSource key={request.current} latitude={location.latitude} longitude={location.longitude} offline={offline} onForecast={data=>setExtra(data?{forForecast:forecast,data}:undefined)}/>:null;
  const hour=forecast?.hours[selected];
  const cloudAt=(h:Forecast['hours'][number])=>cloudDisplay(h,supplement?.get(h.time));
  const currentCloud:CloudDisplay=hour?cloudAt(hour):{kind:'unknown'};
  const base=currentCloud.kind==='forecast'||currentCloud.kind==='lcl'?currentCloud.height:null;
  const concerns=hour?weatherConcerns(hour):[];
  const format=(value:number|null,unit:string)=>value===null?t("Немає даних"):value.toLocaleString(locale,{maximumFractionDigits:1})+' '+unit;
  const time=(value:number)=>new Intl.DateTimeFormat(locale,{timeZone:forecast!.timezone,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(value);
  const ceiling=Math.max(1000,Math.ceil((base??0)/500)*500+500);
  const freshness=updated&&new Intl.DateTimeFormat(locale,{timeZone:forecast?.timezone,day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(updated);
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>{
    if(!isMobile||!active||!updated)return;
    setNow(Date.now());
    const timer=window.setInterval(()=>setNow(Date.now()),60000);
    return ()=>window.clearInterval(timer);
  },[active,updated]);
  const ageInMinutes=updated?Math.max(0,Math.floor((now-updated.getTime())/60000)):null;
  const age=ageInMinutes===null?'':ageInMinutes>=1440?t('{0} д тому',[Math.floor(ageInMinutes/1440)]):ageInMinutes>=60?t('{0} год тому',[Math.floor(ageInMinutes/60)]):ageInMinutes>0?t('{0} хв тому',[ageInMinutes]):t('щойно');
  const placeFields=<section className="weather-location"><button disabled={busy||offline} onClick={locate}><Icon name="location"/>{busy?t("Отримуємо дані…"):t("Визначити моє місце")}</button><p>{isMobile&&!isIOS?t("Android попросить дозвіл на приблизне місце лише за цією кнопкою."):isIOS?t("Дозвіл на геопозицію запитується лише після натискання цієї кнопки."):t("Браузер попросить дозвіл, якщо його ще не надано.")} {isMobile?t("Останній прогноз і його координати зберігаються на цьому пристрої. Координати потрібні Open-Meteo для запиту прогнозу."):t("Координати передаються Open-Meteo лише для прогнозу та зберігаються на пристрої лише після дії «Зберегти місце».")}</p>
    <form className="weather-search" onSubmit={e=>{e.preventDefault();void searchPlaces();}}><label>{t("Населений пункт")}<input type="search" required minLength={2} maxLength={120} placeholder={t("Київ, Львів, Berlin…")} value={query} onChange={e=>{setQuery(e.target.value);searchRequest.current++;setSearchBusy(false);setResults([]);setSearchError('');}}/></label><button disabled={searchBusy||offline} type="submit">{searchBusy?t("Шукаємо…"):t("Знайти місце")}</button></form>
    {searchError&&<p role="status">{searchError}</p>}{results.length>0&&<ul className="weather-place-results" aria-label={t("Результати пошуку місць")}>{results.map(p=><li key={p.id}><button disabled={busy||(offline&&!matchesCurrent(p))} onClick={()=>choosePlace(p)}>{p.name}<small>{p.latitude.toFixed(4)}°, {p.longitude.toFixed(4)}°</small></button></li>)}</ul>}
    <form className={isMobile?'aw-coordinates':undefined} onSubmit={e=>{e.preventDefault();if(offline)return;const id=++request.current;setError('');if(!isMobile)setForecast(null);setBusy(true);void load(latitude.trim()?Number(latitude):NaN,longitude.trim()?Number(longitude):NaN,id);}}><label>{t("Широта")}<input type="number" step="any" min="-90" max="90" required placeholder="50.4501" value={latitude} onChange={e=>setLatitude(e.target.value)}/></label><label>{t("Довгота")}<input type="number" step="any" min="-180" max="180" required placeholder="30.5234" value={longitude} onChange={e=>setLongitude(e.target.value)}/></label><button disabled={busy||offline} type="submit">{t("Показати прогноз")}</button></form></section>;
  const savedPlaceFields=<section className="saved-weather-places"><div className="heading"><h2>{t("Місця польотів")}</h2>{!isMobile&&forecast&&<button disabled={!placesReady||placesSaving||placesBlocked} onClick={()=>void savePlace()}>{t("Зберегти місце")}</button>}</div><p className="caption">{demo?t("Демо-місця зберігаються лише до перезавантаження."):isMobile?t("До 50 місць у SQLite на пристрої. Відкриття місця завантажує свіжий прогноз."):t("До 50 місць у цьому браузері. Відкриття місця завантажує свіжий прогноз.")}</p>{!savedPlaces.length&&<p className="caption">{t("Збережіть місце після отримання прогнозу.")}</p>}
    {savedPlaces.length>0&&<ul className="weather-place-results" aria-label={t("Збережені місця")}>{savedPlaces.map(p=><li key={p.id}><button disabled={busy||(offline&&!matchesCurrent(p))} onClick={()=>choosePlace(p)}>{p.name}<small>{p.latitude.toFixed(4)}°, {p.longitude.toFixed(4)}°</small></button><button disabled={placesSaving||!placesReady||placesBlocked} aria-label={t('Перейменувати місце {0}',[p.name])} onClick={async()=>{const name=(isMobile?await promptAction({title:t('Перейменувати місце {0}',[p.name]),message:t('Назва місця польотів'),inputLabel:t('Назва місця польотів'),initialValue:p.name}):prompt(t('Назва місця польотів'),p.name))?.trim();if(name&&name.length<=120)void changePlaces(savedPlaces.map(item=>item.id===p.id?{...item,name}:item));}}><Icon name="edit"/></button><button aria-label={t("Видалити місце {0}",[p.name])} disabled={!placesReady||placesSaving} onClick={async()=>{const message=t("Видалити місце «{0}»?",[p.name]);if(isMobile?await confirmAction({title:message,message:'',destructive:true}):confirm(message))void changePlaces(savedPlaces.filter(item=>item.id!==p.id));}}><Icon name="trash"/></button></li>)}</ul>}{placesError&&<p className="warning" role="alert">{placesError}</p>}{!isMobile&&placeMessage&&<p role="status">{placeMessage}</p>}</section>;
  if(isMobile)return <section className="flight-weather aw-screen">
   {!locationOpen&&<div className="aw-main">
    <h1>{t('Погода для польотів')}</h1>
    <header className="aw-place" aria-busy={busy}>
     <button className="aw-place-select" ref={placeButton} disabled={busy} onClick={()=>{setLocationOpen(true);setNewPlaceOpen(false);setError('');}}>
      <Icon name="location"/><strong>{place||t('Вибрати місце')}</strong><Icon name="chevron"/>
     </button>
     {updated&&<div className="aw-freshness" title={freshness??undefined}>{t(cached||offline?'Збережений прогноз':'Оновлено')} · {age}</div>}
     {forecast&&location&&<button className="aw-refresh" disabled={busy||offline} onClick={()=>{const id=++request.current;setBusy(true);setError('');void load(location.latitude,location.longitude,id,location.name);}}>{busy?t('Оновлюємо…'):t('Оновити')}</button>}
    </header>
    {offline&&<p className="aw-status" role="status">{t('Немає з’єднання. Для оновлення потрібен інтернет.')}</p>}
    {error&&<p className="warning" role="alert">{error}</p>}
    {placesError&&<p role="alert">{placesError}</p>}{placeMessage&&<p role="status">{placeMessage}</p>}
    {forecast?<WeatherChart forecast={forecast} supplement={supplement} selected={selected} onSelect={setSelected} sourceStatus={ceilingStatus?.forForecast===forecast?ceilingStatus.text:undefined}/>:<div className="aw-empty"><Icon name="weather"/><h2>{t('Прогноз ще не завантажено')}</h2><p>{t('Виберіть місце, щоб отримати погодинний прогноз.')}</p></div>}
    {forecast&&<button className="aw-save-place" disabled={!placesReady||placesSaving||placesBlocked} onClick={()=>void savePlace()}>{t("Зберегти місце")}</button>}
    <p className="aw-source">{t('Дані:')} <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></p>
   </div>}
   {locationOpen&&<div className="aw-picker">
    <h1 tabIndex={-1} ref={pickerTitle}>{t(newPlaceOpen?'Вибрати місце':'Погода для польотів')}</h1>
    {offline&&<p className="aw-status" role="status">{t('Немає з’єднання. Збережені місця доступні на пристрої.')}</p>}
    {error&&<p className="warning" role="alert">{error}</p>}
    {newPlaceOpen?<>{placeFields}<p className="aw-source">{t('Пошук місць:')} <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a> · Open-Meteo</p></>:<>
     {savedPlaceFields}
     {forecast&&location&&!savedPlaces.some(matchesCurrent)&&<button className="aw-last-place" disabled={busy} onClick={()=>{setError('');setLocationOpen(false);}}><Icon name="clock"/><span><strong>{place}</strong><small>{t('Останній прогноз')} · {age}</small></span><Icon name="chevron"/></button>}
     <button className="aw-new-place" disabled={busy||offline} onClick={()=>{setError('');setNewPlaceOpen(true);}}><Icon name="plus"/>{t('Вибрати нове місце')}</button>
    </>}
   </div>}
  </section>;
  return <section className="flight-weather"><div className="welcome-heading"><span className="welcome-comment">// tools / flight-weather</span><h1>{t("Погода для польотів")}</h1><p>{t("Погодинний прогноз на найближчі 48 годин для вашого місця.")}</p></div>
    {placeFields}{savedPlaceFields}
    {error&&<p className="warning" role="alert">{error}</p>}
    {!forecast&&!busy&&!error&&<div className="weather-empty"><Icon name="weather"/><h2>{t("Оберіть місце польотів")}</h2><p>{t("Дозвольте геолокацію або вкажіть координати. Автоматичних запитів до місця немає.")}</p></div>}
    {!isMobile&&forecast&&hour&&<><div className="weather-meta"><strong>{place}</strong><span>{forecast.timezone} {t("· оновлено")} {updated?.toLocaleTimeString(locale)}</span></div>
    <label className="weather-hour">{t("Година прогнозу")}<select value={selected} onChange={e=>setSelected(Number(e.target.value))}>{forecast.hours.map((h,i)=><option key={h.time} value={i}>{time(h.time)}</option>)}</select></label>
    <div className="weather-assessment"><strong>{concerns.length?t("Фактори, що потребують уваги"):t("Порогові попередження відсутні")}</strong><p>{concerns.length?concerns.join(' · '):t("За вибраними показниками. Це не гарантія придатності до польоту.")}</p></div>
    <WindChart hours={forecast.hours} selected={selected} timezone={forecast.timezone} onSelect={setSelected}/>
    <div className="weather-grid"><div><div className="weather-metrics">{[[t("Вітер на 10 м"),format(hour.wind_speed_10m,t("м/с"))],[t("Пориви на 10 м"),format(hour.wind_gusts_10m,t("м/с"))],[t("Температура"),format(hour.temperature_2m,'°C')],[t("Видимість"),format(hour.visibility===null?null:hour.visibility/1000,t("км"))],[t("Імовірність опадів"),format(hour.precipitation_probability,'%')],[t("Опади за годину"),format(hour.precipitation,t("мм"))]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    <details className="weather-method"><summary>{t("Як читати прогноз")}</summary><p>{t("Орієнтовні пороги уваги: вітер ≥ 6 м/с, пориви ≥ 10 м/с, імовірність опадів ≥ 40% або опади &gt; 0 мм, видимість &lt; 3 км, гроза. Це пороги інтерфейсу, а не допустимі межі конкретного дрона. Вітер на висоті може відрізнятися.")}</p></details></div>
    <section className="cloud-panel"><h2>{cloudLabel(currentCloud)}</h2><strong className="cloud-height">{base===null?(currentCloud.kind==='fog'?t('Видимість: {0}',[format(hour.visibility===null?null:hour.visibility/1000,t('км'))]):currentCloud.kind==='clear'?t('Основи хмар немає'):t('Немає даних')):(currentCloud.kind==='lcl'?'≈ ':'')+base.toLocaleString(locale)+t(" м над землею")}</strong>
    <div className="cloud-chart" role="img" aria-label={cloudLabel(currentCloud)}>
    {[0,1,2,3,4].map(i=><div key={i} className="cloud-tick" style={{bottom:(i*25)+'%'}}><span>{Math.round(ceiling*i/4)} {t("м")}</span></div>)}
    {base!==null&&<div className="cloud-level" style={{bottom:(base/ceiling*100)+'%'}}><Icon name="weather"/><span>{currentCloud.kind==='lcl'?'≈ ':''}{base} {t("м")}</span></div>}<span className="cloud-ground">{t("Земля · 0 м AGL")}</span></div>
    <p>{t("Хмарність:")} {format(hour.cloud_cover,'%')}. </p><p className="weather-small">{t("LCL ≈ 125 × (температура − точка роси). Оцінка для добре перемішаного повітря; не визначає фактичну нижню межу всіх типів хмар, товщину шару чи авіаційну стелю.")}</p>{cloudSource}</section></div>
    <div className="weather-table"><table><caption>{t("Погодинний прогноз ·")} {forecast.timezone}</caption><thead><tr><th>{t("Час")}</th><th>{t("Вітер, м/с")}</th><th>{t("Пориви, м/с")}</th><th>{t("Опади, %")}</th><th>{t("Хмари / LCL")}</th></tr></thead><tbody>{forecast.hours.map((h,i)=><tr key={h.time} className={selected===i?'weather-selected':''}><td><button aria-pressed={selected===i} onClick={()=>setSelected(i)}>{time(h.time)}</button></td><td>{format(h.wind_speed_10m,'')}</td><td>{format(h.wind_gusts_10m,'')}</td><td>{format(h.precipitation_probability,'')}</td><td>{(() => {const c=cloudAt(h);return c.kind==='lcl'?'≈ '+format(c.height,t('м'))+' · LCL':c.kind==='forecast'?format(c.height,t('м'))+' · DWD ICON‑EU':cloudLabel(c);})()}</td></tr>)}</tbody></table></div></>}
    <footer className="weather-footer"><p>{t("Дані:")} <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>{t(". Пошук місць:")} <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a> {t("через Open-Meteo. Безкоштовний API для некомерційного використання. Потрібне інтернет-з’єднання.")}</p><p>{t("Це модельний прогноз, а не авіаційний метеобрифінг.")} <a href="https://open-meteo.com/en/docs" target="_blank" rel="noreferrer">{t("Показники API")}</a> · <a href="https://about.metservice.com/assets/downloads/aviation/PPL-2023-digital-edition.pdf" target="_blank" rel="noreferrer">{t("Метод оцінки хмарності (MetService)")}</a></p></footer>
  </section>;
}
