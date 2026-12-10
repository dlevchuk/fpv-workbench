import {t} from './i18n.ts';
import type {CabinetData, Drone} from './inventory-store.ts';

export type AchievementCategory = 'cabinet' | 'backup' | 'flights';
type Definition = {
  id:string; category:AchievementCategory; name:string; description:string;
  icon:'inventory'|'file'|'note'|'folder'|'tools'|'download'|'upload'|'clock'|'drone';
  target:number; progress?:(data:CabinetData)=>number; planned?:true;
};

function passport(drone:Drone) {
  return Number(Boolean(drone.model.trim() && (drone.inventoryId.trim() || drone.serial.trim()) && drone.photo));
}

function noteDays(drone:Drone) {
  const days=new Set<string>();
  for(const note of drone.noteCommits){
    if(!note.createdAt)continue;
    const date=new Date(note.createdAt);
    if(Number.isFinite(date.getTime()))days.add(date.toDateString());
  }
  return days.size;
}

function fleetProgress(data:CabinetData) {
  const current=data.drones.filter(drone=>drone.status!=='archived');
  const counted=current.filter(drone=>drone.status==='ready'||drone.status==='maintenance').length;
  return current.length&&counted===current.length?data.drones.length:Math.min(2,counted);
}

const definitions = [
  {id:'first-drone',category:'cabinet',name:'Перший борт',description:'Збережіть першу картку в кабінеті.',icon:'drone',target:1,progress:(d:CabinetData)=>d.drones.length},
  {id:'drone-passport',category:'cabinet',name:'Паспорт борта',description:'Заповніть модель, інвентарний або серійний номер і додайте фото.',icon:'file',target:1,progress:(d:CabinetData)=>Number(d.drones.some(passport))},
  {id:'note-days',category:'cabinet',name:'Є що згадати',description:'Додайте нотатки про один борт у три різні дні.',icon:'note',target:3,progress:(d:CabinetData)=>d.drones.reduce((n,drone)=>Math.max(n,noteDays(drone)),0)},
  {id:'fleet-catalogued',category:'cabinet',name:'Парк на обліку',description:'Заведіть щонайменше три картки й укажіть статус усіх неархівованих бортів.',icon:'inventory',target:3,progress:fleetProgress},
  {id:'archived-with-reason',category:'cabinet',name:'До архіву, не в забуття',description:'Архівуйте картку з нотаткою про причину.',icon:'folder',target:1,planned:true},
  {id:'service-book',category:'cabinet',name:'Сервісна книжка',description:'Зв’яжіть запис про проблему з підсумком обслуговування.',icon:'tools',target:1,planned:true},
  {id:'backup-exported',category:'backup',name:'Запасний ключ',description:'Експортуйте резервну копію кабінету в ZIP.',icon:'download',target:1},
  {id:'backup-verified',category:'backup',name:'Копія читається',description:'Відкрийте ZIP і пройдіть перевірку перед відновленням.',icon:'file',target:1},
  {id:'backup-restored',category:'backup',name:'Переїзд без втрат',description:'Успішно відновіть кабінет із ZIP.',icon:'upload',target:1},
  {id:'first-flight',category:'flights',name:'Перший виліт',description:'Запишіть перший реальний політ у журнал.',icon:'drone',target:1,progress:(d:CabinetData)=>Number(d.drones.some(drone=>drone.flights.length>0))},
  {id:'flight-reflection',category:'flights',name:'Не просто політав',description:'Запишіть, що вийшло і що хочете відпрацювати наступного разу.',icon:'note',target:1,progress:(d:CabinetData)=>Number(d.drones.some(drone=>drone.flights.some(flight=>Boolean(flight.reflection?.wentWell.trim()&&flight.reflection.nextTime.trim()))))},
  {id:'stopped-session',category:'flights',name:'На сьогодні досить',description:'Запишіть причину скасування чи раннього завершення сесії.',icon:'clock',target:1,planned:true},
  {id:'first-sim',category:'flights',name:'Спочатку в симі',description:'Збережіть перше тренування в симуляторі.',icon:'clock',target:1,progress:(d:CabinetData)=>d.profile.simulatorSessions?.length??0},
] as const satisfies readonly Definition[];
const catalog:readonly Definition[]=definitions;
export function isAchievementId(id:string) { return catalog.some(item=>item.id===id); }

export type AchievementView = Omit<Definition,'progress'> & { value:number; unlocked:boolean };
export type BackupAchievement = 'backup-exported' | 'backup-verified' | 'backup-restored';

export function earnedAchievementIds(data:CabinetData):string[] {
  return catalog.filter(item=>!item.planned&&item.progress&&item.progress(data)>=item.target).map(item=>item.id);
}

export function mergeAchievementUnlocks(data:CabinetData, ...other:readonly (readonly string[])[]):string[] {
  const ids=[...new Set([...(data.profile.achievementUnlocks??[]),...other.flat(),...earnedAchievementIds(data)])];
  return [...ids.filter(isAchievementId),...ids.filter(id=>!isAchievementId(id))].slice(0,64);
}

export function getAchievements(data:CabinetData, unlocked:readonly string[]=data.profile.achievementUnlocks??[]):AchievementView[]{
  const granted=new Set(mergeAchievementUnlocks(data,unlocked));
  return catalog.map(({progress,...item})=>{
    const unlocked=!item.planned&&granted.has(item.id);
    return {...item,name:t(item.name),description:t(item.description),unlocked,value:unlocked?item.target:Math.min(item.target,progress?.(data)??0)};
  });
}

export function achievementCounts(views:readonly AchievementView[]) {
  return {unlocked:views.filter(item=>item.unlocked).length,total:views.filter(item=>!item.planned).length};
}
