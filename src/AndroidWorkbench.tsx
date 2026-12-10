import {useEffect,useState,type ReactNode} from 'react';
import {Achievements,AchievementsLink} from './AchievementCollection';
import type {AchievementView} from './achievements';
import {Updates} from './Updates';
import {LanguageSelector} from './LanguageSelector';
import {t} from './i18n.ts';
import type {Page} from './navigation';
import {Icon} from './Icon';
import {Quad} from './Quad';
import {useAppearance} from './useAppearance';
import type {Theme} from './appearance';
import {FlightWeather} from './FlightWeather';
import {WeatherSourceSettings} from './WeatherSourceSettings';
import {ChannelCalculator} from './ChannelCalculator';
import './graphite.css';
import './android-material.css';
import './android-settings.css';
import {isAndroid,isIOS} from './android';
import {AndroidDialogHost} from './AndroidDialogs';
import {AndroidPreferencePicker} from './AndroidPreferencePicker';
import {registrySortOptions,type RegistrySort} from './registry-sort';

type Props = {
  vault: ReactNode;
  cabinet: ReactNode;
  backups: ReactNode;
  page: Page;
  onNavigate: (page: Page) => void;
  onBack: () => void;
  notice: string;
  saving?: boolean;
  registrySort: RegistrySort;
  registrySortError: string;
  onRegistrySortChange: (sort: RegistrySort) => void;
  achievementViews: AchievementView[];
  achievementNotice?: number;
  onDismissAchievementNotice?: () => void;
};

export function AndroidWorkbench({vault, cabinet, backups, page, onNavigate, onBack, notice, saving = false, registrySort, registrySortError, onRegistrySortChange, achievementViews, achievementNotice, onDismissAchievementNotice}: Props) {
  const appearance = useAppearance();
  const [tomorrowKey,setTomorrowKey]=useState('');
  const [sourcesFromForecast,setSourcesFromForecast]=useState(false);
  function showWeatherSources(fromForecast:boolean){
    setSourcesFromForecast(fromForecast);
    onNavigate('weather-sources');
  }
  useEffect(()=>{
    if(!achievementNotice || !onDismissAchievementNotice)return;
    const timer=window.setTimeout(onDismissAchievementNotice,10000);
    return ()=>window.clearTimeout(timer);
  },[achievementNotice,onDismissAchievementNotice]);
  function showAchievements() {
    onDismissAchievementNotice?.();
    onNavigate('achievements');
  }
  const drone = page === 'cabinet' || page === 'vault';
  const tools = page === 'tools' || page === 'weather' || page === 'calculators';
  const showBack = page === 'weather-sources' || page === 'achievements' || page === 'updates' || page === 'about' || page === 'backups' || page === 'vault' || page === 'weather' || page === 'calculators';
  const title = page === 'settings' ? t('Налаштування')
    : page === 'achievements' ? t('Відзнаки')
    : page === 'backups' ? t('Резервні копії')
    : page === 'updates' ? t('Оновлення')
    : page === 'about' ? t('Про застосунок')
    : page === 'weather-sources' ? t('Джерела погоди')
    : page === 'tools' ? t('Інструменти') : '';
  const tabs = [
    {id: 'cabinet', label: t('Дрони'), icon: 'drone', active: drone},
    {id: 'tools', label: t('Інструменти'), icon: 'fpvTools', active: tools},
    {id: 'settings', label: t('Налаштування'), icon: 'fpvSettings', active: page === 'settings' || page === 'weather-sources' || page === 'achievements' || page === 'backups' || page === 'updates' || page === 'about'},
  ] as const;

  return <div className={'ide-app native-android graphite android-material'+(isIOS?' native-ios':'')} aria-busy={saving}>
    {page!=='cabinet'&&<header className="ide-titlebar">
      {showBack
        ? <button type="button" className="android-back" aria-label={t('Назад')} disabled={saving} onClick={onBack}><Icon name="back"/></button>
        : <Quad/>}
      {title ? <h1>{title}</h1> : !showBack && <strong>Quadlog</strong>}
    </header>}
    <div className="ide-layout">
      <div className="editor-area">
        <main className="editor-content" inert={saving}>
          {notice && <p className="warning storage-error" role="alert">{notice}</p>}
          <div hidden={page !== 'cabinet'}>{cabinet}</div>
          <div hidden={page !== 'vault'}>{vault}</div>
          <div hidden={page !== 'weather'} className="workspace-page"><FlightWeather active={page==='weather'} retainForecast={page==='weather-sources'&&sourcesFromForecast} androidSource={{key:tomorrowKey,onSettings:()=>showWeatherSources(true)}}/></div>
          <div hidden={page !== 'calculators'} className="workspace-page"><ChannelCalculator active={page==='calculators'}/></div>
          {page === 'tools' && <section className="workspace-page">
            <div className="native-tool-list">
              <button onClick={() => onNavigate('calculators')}><Icon name="radio"/><strong>{t('Розподіл відеоканалів')}</strong><Icon name="chevron"/></button>
              <button onClick={() => onNavigate('weather')}><Icon name="weather"/><strong>{t('Погода для польотів')}</strong><Icon name="chevron"/></button>
            </div>
          </section>}
          {page === 'weather-sources' && <WeatherSourceSettings configured={Boolean(tomorrowKey)} onChange={setTomorrowKey} onReturn={sourcesFromForecast?()=>onNavigate('weather'):undefined}/>}
          {isAndroid && page === 'updates' && <Updates/>}
          {page === 'about' && <Updates about/>}
          {page === 'backups' && <section className="workspace-page settings-page" aria-label={t('Резервні копії')}>
            {backups}
          </section>}
          {page === 'achievements' && <Achievements views={achievementViews}/>}
          {page === 'settings' && <section className="workspace-page native-settings">
            <section className="settings-group" aria-labelledby="settings-appearance">
              <h2 id="settings-appearance">{t('Вигляд')}</h2>
              <div className="settings-card">
                <div className="android-preference">
                  <AndroidPreferencePicker<Theme> title={t('Тема')} value={appearance.theme} disabled={appearance.disabled} onChange={appearance.change} choices={[
                    {value:'dark',label:t('Темна')},{value:'light',label:t('Світла')},{value:'system',label:t('Як у системі')},
                  ]}/>
                </div>
                <div className="android-preference"><LanguageSelector androidPicker/></div>
                {appearance.error && <p role="alert">{appearance.error}</p>}
              </div>
            </section>
            <section className="settings-group" aria-labelledby="settings-registry">
              <h2 id="settings-registry">{t('Список дронів')}</h2>
              <div className="settings-card">
                <div className="android-preference">
                  <AndroidPreferencePicker<RegistrySort> title={t('Сортування за замовчуванням')} value={registrySort}
                    onChange={onRegistrySortChange} choices={(Object.keys(registrySortOptions) as RegistrySort[]).map(value=>({value,label:t(registrySortOptions[value])}))}/>
                </div>
                {registrySortError&&<p role="alert">{registrySortError}</p>}
              </div>
            </section>
            <AchievementsLink views={achievementViews} onOpen={showAchievements}/>
            <section className="settings-group" aria-labelledby="settings-app">
              <h2 id="settings-app">{t('Дані й застосунок')}</h2>
              <div className="settings-card settings-nav">
                <button aria-labelledby="settings-backups-title" onClick={() => onNavigate('backups')}><Icon name="inventory"/><span><strong id="settings-backups-title">{t('Дані та резервні копії')}</strong><small>{t('Створення ZIP, відновлення')}</small></span><Icon name="chevron"/></button>
                <button aria-labelledby="settings-weather-sources-title" onClick={() => showWeatherSources(false)}><Icon name="weather"/><span><strong id="settings-weather-sources-title">{t('Джерела погоди')}</strong><small>Open-Meteo · Tomorrow.io</small></span><Icon name="chevron"/></button>
                {isAndroid&&<button aria-labelledby="settings-updates-title" onClick={() => onNavigate('updates')}><Icon name="download"/><span><strong id="settings-updates-title">{t('Оновлення')}</strong><small>{t('Стабільний')}</small></span><Icon name="chevron"/></button>}
                <button aria-labelledby="settings-about-title" onClick={() => onNavigate('about')}><Icon name="book"/><span><strong id="settings-about-title">{t('Про застосунок')}</strong><small>Quadlog · {t("FPV журнал")}</small></span><Icon name="chevron"/></button>
              </div>
            </section>
            <p className="settings-caption">{t('Дані зберігаються на цьому пристрої.')}</p>
          </section>}
        </main>
      </div>
    </div>
    <nav className="android-bottom-nav" aria-label={t(isAndroid?'Навігація Android':'Навігація')}>
      {tabs.map(item => <button key={item.id} aria-current={item.active ? 'page' : undefined} disabled={saving} onClick={() => onNavigate(item.id)}>
        <span className="android-nav-indicator"><Icon name={item.icon}/></span>
        <span>{item.label}</span>
      </button>)}
    </nav>
    {Boolean(achievementNotice) && <aside className="achievement-notice">
      <span role="status">{t(achievementNotice===1?'Нова відзнака':'Нові відзнаки')}</span>
      <button type="button" disabled={saving} onClick={showAchievements}>{t('Переглянути відзнаки')}</button>
      <button type="button" className="achievement-notice-dismiss" aria-label={t('Закрити')} onClick={onDismissAchievementNotice}>×</button>
    </aside>}
    <AndroidDialogHost/>
  </div>;
}
