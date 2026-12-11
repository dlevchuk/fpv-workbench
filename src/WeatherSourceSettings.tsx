import {t} from './i18n';

export function WeatherSourceSettings(){
 return <section className="workspace-page settings-page" aria-label={t('Джерела погоди')}>
  <section className="settings-group" aria-labelledby="weather-source-primary">
   <h2 id="weather-source-primary">Open-Meteo</h2>
   <p className="settings-card settings-inset settings-caption">{t('Основний прогноз. API-ключ не потрібен.')}</p>
  </section>
  <section className="settings-group" aria-labelledby="weather-source-secondary">
   <h2 id="weather-source-secondary">DWD ICON‑EU</h2>
   <p className="settings-card settings-inset settings-caption">{t('Основа нижнього суцільного шару хмар у метрах над землею. Без ключа; оновлюється разом із прогнозом на телефоні.')}</p>
  </section>
 </section>;
}
