import type {ReactNode} from 'react';
import {Updates} from './Updates';
import {LanguageSelector} from './LanguageSelector';
import {t} from './i18n.ts';
import type {Page} from './navigation';
import {Icon} from './Icon';
import {Quad} from './Quad';
import {useAppearance} from './useAppearance';
import type {Theme} from './appearance';
import {FlightWeather} from './FlightWeather';
import {ChannelCalculator} from './ChannelCalculator';
import './graphite.css';
import './android-material.css';
import './android-settings.css';
import {AndroidDialogHost} from './AndroidDialogs';

type Props = {
  vault: ReactNode;
  cabinet: ReactNode;
  backups: ReactNode;
  page: Page;
  onNavigate: (page: Page) => void;
  onBack: () => void;
  droneOpen: boolean;
  notice: string;
  saving?: boolean;
};

export function AndroidWorkbench({vault, cabinet, backups, page, onNavigate, onBack, droneOpen, notice, saving = false}: Props) {
  const appearance = useAppearance();
  const drone = page === 'cabinet' || page === 'vault';
  const tools = page === 'tools' || page === 'weather' || page === 'calculators';
  const showBack = page === 'updates' || page === 'about' || page === 'backups' || page === 'vault' || page === 'weather' || page === 'calculators' || (page === 'cabinet' && droneOpen);
  const title = page === 'settings' ? t('Налаштування')
    : page === 'backups' ? t('Резервні копії')
    : page === 'updates' ? t('Оновлення')
    : page === 'about' ? t('Про застосунок')
    : page === 'tools' ? t('Інструменти') : '';
  const tabs = [
    {id: 'cabinet', label: t('Дрони'), icon: 'drone', active: drone},
    {id: 'tools', label: t('Інструменти'), icon: 'tools', active: tools},
    {id: 'settings', label: t('Налаштування'), icon: 'settings', active: page === 'settings' || page === 'backups' || page === 'updates' || page === 'about'},
  ] as const;

  return <div className="ide-app native-android graphite android-material" aria-busy={saving}>
    {(page!=='cabinet'||droneOpen)&&<header className="ide-titlebar">
      {showBack
        ? <button type="button" className="android-back" aria-label={t('Назад')} disabled={saving} onClick={onBack}><Icon name="back"/></button>
        : <Quad/>}
      {title ? <h1>{title}</h1> : !showBack && <strong>FPV Workbench</strong>}
    </header>}
    <div className="ide-layout">
      <div className="editor-area">
        <main className="editor-content" inert={saving}>
          {notice && <p className="warning storage-error" role="alert">{notice}</p>}
          <div hidden={page !== 'cabinet'}>{cabinet}</div>
          <div hidden={page !== 'vault'}>{vault}</div>
          <div hidden={page !== 'weather'} className="workspace-page"><FlightWeather active={page==='weather'}/></div>
          <div hidden={page !== 'calculators'} className="workspace-page"><ChannelCalculator active={page==='calculators'}/></div>
          {page === 'tools' && <section className="workspace-page">
            <div className="native-tool-list">
              <button onClick={() => onNavigate('calculators')}><Icon name="radio"/><strong>{t('Розподіл відеоканалів')}</strong><Icon name="chevron"/></button>
              <button onClick={() => onNavigate('weather')}><Icon name="weather"/><strong>{t('Погода для польотів')}</strong><Icon name="chevron"/></button>
            </div>
          </section>}
          {page === 'updates' && <Updates/>}
          {page === 'about' && <Updates about/>}
          {page === 'backups' && <section className="workspace-page settings-page" aria-label={t('Резервні копії')}>
            {backups}
          </section>}
          {page === 'settings' && <section className="workspace-page native-settings">
            <section className="settings-group" aria-labelledby="settings-appearance">
              <h2 id="settings-appearance">{t('Вигляд')}</h2>
              <div className="settings-card">
                <div className="android-preference">
                  <label htmlFor="appearance-theme">{t('Тема')}</label>
                  <select id="appearance-theme" value={appearance.theme} disabled={appearance.disabled} onChange={event => appearance.change(event.target.value as Theme)}>
                    <option value="dark">{t('Темна')}</option>
                    <option value="light">{t('Світла')}</option>
                    <option value="system">{t('Як у системі')}</option>
                  </select>
                </div>
                <div className="android-preference"><LanguageSelector/></div>
                {appearance.error && <p role="alert">{appearance.error}</p>}
              </div>
            </section>
            <section className="settings-group" aria-labelledby="settings-app">
              <h2 id="settings-app">{t('Дані й застосунок')}</h2>
              <div className="settings-card settings-nav">
                <button aria-labelledby="settings-backups-title" onClick={() => onNavigate('backups')}><Icon name="inventory"/><span><strong id="settings-backups-title">{t('Дані та резервні копії')}</strong><small>{t('Створення ZIP, відновлення')}</small></span><Icon name="chevron"/></button>
                <button aria-labelledby="settings-updates-title" onClick={() => onNavigate('updates')}><Icon name="download"/><span><strong id="settings-updates-title">{t('Оновлення')}</strong><small>{t('Стабільний')}</small></span><Icon name="chevron"/></button>
                <button aria-labelledby="settings-about-title" onClick={() => onNavigate('about')}><Icon name="book"/><span><strong id="settings-about-title">{t('Про застосунок')}</strong><small>FPV Workbench</small></span><Icon name="chevron"/></button>
              </div>
            </section>
            <p className="settings-caption">{t('Дані зберігаються на цьому пристрої.')}</p>
          </section>}
        </main>
      </div>
    </div>
    <nav className="android-bottom-nav" aria-label={t('Навігація Android')}>
      {tabs.map(item => <button key={item.id} aria-current={item.active ? 'page' : undefined} disabled={saving} onClick={() => onNavigate(item.id)}>
        <span className="android-nav-indicator"><Icon name={item.icon}/></span>
        <span>{item.label}</span>
      </button>)}
    </nav>
    <AndroidDialogHost/>
  </div>;
}
