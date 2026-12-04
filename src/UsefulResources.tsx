import {t} from './i18n.ts';
import {Icon} from './Icon';

const groups = [
  {title:'Betaflight',description:t("Конфігурація, CLI та налаштування контролера."),links:[
    {title:t("Довідник CLI"),url:'https://betaflight.com/docs/wiki/guides/current/Cli',source:t("Betaflight · офіційна документація"),description:t("Команди, параметри та експорт diff all. Перевіряйте версію прошивки, до якої належить довідник.")},
    {title:t("Початкове налаштування"),url:'https://betaflight.com/docs/wiki/getting-started/setup-guide',source:t("Betaflight · офіційна документація"),description:t("Послідовність початкового налаштування польотного контролера.")},
    {title:t("Пресети"),url:'https://betaflight.com/docs/wiki/app/presets-tab',source:t("Betaflight · офіційна документація"),description:t("Як працюють пресети та як застосовувати їх у застосунку Betaflight.")},
  ]},
  {title:t("Радіозв’язок · ExpressLRS"),description:t("Підготовка передавача та підключення приймача."),links:[
    {title:t("ExpressLRS: з чого почати"),url:'https://www.expresslrs.org/quick-start/getting-started/',source:t("ExpressLRS · офіційна документація"),description:t("Стартова точка документації: необхідні кроки та навігація налаштуванням системи.")},
    {title:t("Підключення приймача"),url:'https://www.expresslrs.org/quick-start/receivers/wiring-up/',source:t("ExpressLRS · офіційна документація"),description:t("Підключення RX до польотного контролера та вибір відповідних контактів.")},
  ]},
  {title:t("Компоненти та живлення"),description:t("Інструкції до обладнання й основи роботи з LiPo."),links:[
    {title:t("Інструкції SpeedyBee"),url:'https://www.speedybee.com/download/',source:t("SpeedyBee · виробник"),description:t("Інструкції та файли для контролерів, стеків, відеопередавачів й іншого обладнання.")},
    {title:t("Посібник з LiPo-акумуляторів"),url:'https://oscarliang.com/lipo-battery-guide/',source:t("Oscar Liang · авторський посібник"),description:t("Позначення акумуляторів, заряджання, використання та зберігання LiPo.")},
  ]},
  {title:t("Навчання та погода"),description:t("Загальні матеріали й джерело погодного інструмента."),links:[
    {title:t("Вступ до FPV"),url:'https://oscarliang.com/fpv-drone-guide/',source:t("Oscar Liang · авторський посібник"),description:t("Огляд компонентів, типів дронів і перших кроків у FPV.")},
    {title:t("Показники погодного прогнозу"),url:'https://open-meteo.com/en/docs',source:t("Open-Meteo · офіційна документація"),description:t("Опис даних про вітер, опади, хмарність і видимість, які використовує наш погодний інструмент.")},
  ]},
];

export function UsefulResources(){
  return <section className="useful-resources"><header className="welcome-heading"><span className="welcome-comment">// tools / resources</span><h1>{t("Корисні джерела")}</h1><p>{t("Документація та практичні матеріали для налаштування й обслуговування FPV-дронів.")}</p></header>
    <div className="resources-intro"><Icon name="book"/><p>{t("Офіційна документація та авторські посібники позначені окремо. Матеріали англійською; посилання відкриваються в новій вкладці.")}</p></div>
    {groups.map(group=><section className="resource-group" key={group.title}><header><h2>{group.title}</h2><p>{group.description}</p></header><div className="resource-grid">{group.links.map(link=><a className="resource-card" href={link.url} target="_blank" rel="noopener noreferrer" key={link.url}><span className="resource-source">{link.source}</span><h3>{link.title}<Icon name="external"/></h3><p>{link.description}</p><span className="resource-domain">{new URL(link.url).hostname}</span><span className="sr-only"> {t("· відкриється в новій вкладці")}</span></a>)}</div></section>)}
  </section>;
}
