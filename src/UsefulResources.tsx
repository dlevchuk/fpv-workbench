import {Icon} from './Icon';

const groups = [
  {title:'Betaflight',description:'Конфігурація, CLI та налаштування контролера.',links:[
    {title:'Довідник CLI',url:'https://betaflight.com/docs/wiki/guides/current/Cli',source:'Betaflight · офіційна документація',description:'Команди, параметри та експорт diff all. Перевіряйте версію прошивки, до якої належить довідник.'},
    {title:'Початкове налаштування',url:'https://betaflight.com/docs/wiki/getting-started/setup-guide',source:'Betaflight · офіційна документація',description:'Послідовність початкового налаштування польотного контролера.'},
    {title:'Пресети',url:'https://betaflight.com/docs/wiki/app/presets-tab',source:'Betaflight · офіційна документація',description:'Як працюють пресети та як застосовувати їх у застосунку Betaflight.'},
  ]},
  {title:'Радіозв’язок · ExpressLRS',description:'Підготовка передавача та підключення приймача.',links:[
    {title:'ExpressLRS: з чого почати',url:'https://www.expresslrs.org/quick-start/getting-started/',source:'ExpressLRS · офіційна документація',description:'Стартова точка документації: необхідні кроки та навігація налаштуванням системи.'},
    {title:'Підключення приймача',url:'https://www.expresslrs.org/quick-start/receivers/wiring-up/',source:'ExpressLRS · офіційна документація',description:'Підключення RX до польотного контролера та вибір відповідних контактів.'},
  ]},
  {title:'Компоненти та живлення',description:'Інструкції до обладнання й основи роботи з LiPo.',links:[
    {title:'Інструкції SpeedyBee',url:'https://www.speedybee.com/download/',source:'SpeedyBee · виробник',description:'Інструкції та файли для контролерів, стеків, відеопередавачів й іншого обладнання.'},
    {title:'Посібник з LiPo-акумуляторів',url:'https://oscarliang.com/lipo-battery-guide/',source:'Oscar Liang · авторський посібник',description:'Позначення акумуляторів, заряджання, використання та зберігання LiPo.'},
  ]},
  {title:'Навчання та погода',description:'Загальні матеріали й джерело погодного інструмента.',links:[
    {title:'Вступ до FPV',url:'https://oscarliang.com/fpv-drone-guide/',source:'Oscar Liang · авторський посібник',description:'Огляд компонентів, типів дронів і перших кроків у FPV.'},
    {title:'Показники погодного прогнозу',url:'https://open-meteo.com/en/docs',source:'Open-Meteo · офіційна документація',description:'Опис даних про вітер, опади, хмарність і видимість, які використовує наш погодний інструмент.'},
  ]},
];

export function UsefulResources(){
  return <section className="useful-resources"><header className="welcome-heading"><span className="welcome-comment">// tools / resources</span><h1>Корисні джерела</h1><p>Документація та практичні матеріали для налаштування й обслуговування FPV-дронів.</p></header>
    <div className="resources-intro"><Icon name="book"/><p>Офіційна документація та авторські посібники позначені окремо. Матеріали англійською; посилання відкриваються в новій вкладці.</p></div>
    {groups.map(group=><section className="resource-group" key={group.title}><header><h2>{group.title}</h2><p>{group.description}</p></header><div className="resource-grid">{group.links.map(link=><a className="resource-card" href={link.url} target="_blank" rel="noopener noreferrer" key={link.url}><span className="resource-source">{link.source}</span><h3>{link.title}<Icon name="external"/></h3><p>{link.description}</p><span className="resource-domain">{new URL(link.url).hostname}</span><span className="sr-only"> · відкриється в новій вкладці</span></a>)}</div></section>)}
  </section>;
}
