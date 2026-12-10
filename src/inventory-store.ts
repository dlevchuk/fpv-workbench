import type {CaptureKind} from './config-capture.ts';
import {t} from './i18n.ts';
import {decodePriorSimulatorSeconds, decodePriorSimulatorTimes, decodeSimulatorSessions, type PriorSimulatorTime, type SimulatorSession} from './simulator-sessions.ts';
export type {SimulatorSession} from './simulator-sessions.ts';
export type DroneFlight = { id: string; date: string; durationSeconds: number; notes: string; createdAt: string; reflection?: {wentWell:string; nextTime:string} };
export type NoteCommit = { modifiedAt?: string | null; id: string; title: string; body: string; author: string; createdAt: string | null };
export type Snapshot = { id: string; name: string; notes: string; cli: string; date: string; verified?: boolean; captureKind?:CaptureKind };
export const droneStatuses = {
  ready: t("Готовий до польоту"), maintenance: t("На обслуговуванні"), archived: t("В архіві"),
};
export type DroneStatus = keyof typeof droneStatuses;
export type DroneStatusChange = {id:string; from:DroneStatus; to:DroneStatus; createdAt:string};
export const componentFields = {
  fc: 'Flight controller', receiver: t("Приймач"), vtx: t("Модель VTX"), camera: t("Камера"),
} as const;
export type Drone = {
  id: string; name: string; model: string; photo: {id:string;mime:string}|null; lastOpenedAt: string|null; inventoryId: string; serial: string; status: DroneStatus;
  frame: string; fc: string; esc: string; motors: string; receiver: string; vtx: string; camera: string; battery: string;
  frameDiameterInches: number | null; motorKv: number | null;
  notes: string; noteCommits: NoteCommit[]; flights: DroneFlight[]; statusChanges?: DroneStatusChange[]; createdAt: string | null; updatedAt: string | null; snapshots: Snapshot[];
};
export type CabinetData = { version: 3; profile: { name: string; simulatorSessions?: SimulatorSession[]; priorSimulatorSeconds?: number; priorSimulatorTimes?: PriorSimulatorTime[]; achievementUnlocks?: string[] }; drones: Drone[] };
export const storageKey = 'betaflight-vault:v1'; // Preserve existing browser data through the format migration.
export const emptyCabinet = (): CabinetData => ({ version: 3, profile: { name: '' }, drones: [] });
export function newDrone(): Drone {
  return { id: crypto.randomUUID(), name: '', model:'', photo:null, lastOpenedAt:null, inventoryId: '', serial: '', status: 'maintenance',
    frame: '', fc: '', esc: '', motors: '', receiver: '', vtx: '', camera: '', battery: '',
    frameDiameterInches: null, motorKv: null, notes: '', noteCommits: [], flights: [], createdAt: new Date().toISOString(), updatedAt: null, snapshots: [] };
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(t("Некоректний формат даних."));
  return value as Record<string, unknown>;
}
function text(value: unknown, max: number, required = false): string {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw new Error(t("Некоректне або надто довге текстове поле."));
  return value;
}
function positiveNumber(value: unknown, integer = false): number | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || (integer && !Number.isSafeInteger(value))) throw new Error(t("KV має бути додатним цілим числом."));
  return value;
}
function date(value: unknown): string | null {
  if (value === null) return null;
  const result = text(value, 64, true);
  if (!Number.isFinite(Date.parse(result))) throw new Error(t("Некоректна дата."));
  return result;
}
function uniqueIds(items: { id: string }[]) {
  if (new Set(items.map(item => item.id)).size !== items.length) throw new Error(t("Повторюються ідентифікатори записів."));
}
function validateStatusChanges(input:unknown):DroneStatusChange[]{
  if(!Array.isArray(input))throw new Error(t("Некоректний формат даних."));
  const changes=input.map(record=>{
    const item=object(record),createdAt=date(item.createdAt);
    const from=text(item.from,20,true),to=text(item.to,20,true);
    if(!createdAt||from===to||!Object.hasOwn(droneStatuses,from)||!Object.hasOwn(droneStatuses,to))throw new Error(t("Некоректний формат даних."));
    return {id:text(item.id,200,true),from:from as DroneStatus,to:to as DroneStatus,createdAt};
  });
  uniqueIds(changes);
  return changes;
}
function validateDrone(input: unknown, legacy: boolean, migrating: boolean): Drone {
  const d = object(input);
  if (!Array.isArray(d.snapshots)) throw new Error(t("Відсутня історія конфігурацій."));
  const snapshots = d.snapshots.map((input):Snapshot => {
    const s = object(input);
    const cli = text(s.cli, 524288, true);
    if (new TextEncoder().encode(cli).length > 524288) throw new Error('CLI exceeds 512 KiB');
    const created = date(s.date);
    if (!created) throw new Error(t("Відсутня дата конфігурації."));
    if (s.verified !== undefined && typeof s.verified !== 'boolean') throw new Error(t("Некоректна позначка перевірки конфігурації."));
    const kind = s.captureKind;
    if(kind!==undefined&&kind!=='dump'&&kind!=='diff')throw new Error(t("Некоректний тип знімка."));
    return { ...(kind===undefined?{}:{captureKind:kind}), ...(s.verified === undefined ? {} : { verified: s.verified }), id: text(s.id, 200, true), name: text(s.name, 120, true), notes: text(s.notes, 8000), cli, date: created };
  });
  uniqueIds(snapshots);
  const legacyNotes = text(d.notes, 8000);
  const rawCommits = d.noteCommits === undefined
    ? (legacyNotes.trim() ? [{ id: 'legacy-notes', title: t("Попередні примітки"), body: legacyNotes, author: '', createdAt: null }] : [])
    : d.noteCommits;
  if (!Array.isArray(rawCommits)) throw new Error(t("Некоректна історія приміток."));
  const noteCommits = rawCommits.map(input => {
    const n = object(input);
    return { ...(n.modifiedAt === undefined ? {} : {modifiedAt:date(n.modifiedAt)}), id: text(n.id, 200, true), title: text(n.title, 120, true), body: text(n.body, 8000), author: text(n.author, 120), createdAt: date(n.createdAt) };
  });
  uniqueIds(noteCommits);
  if(migrating&&legacyNotes.trim()&&!noteCommits.some(n=>n.body===legacyNotes)){let id='legacy-notes',suffix=1;while(noteCommits.some(n=>n.id===id))id='legacy-notes-'+suffix++;noteCommits.push({id,title:t('Попередні примітки'),body:legacyNotes,author:'',createdAt:null});}
  const rawFlights = d.flights === undefined ? [] : d.flights;
  if (!Array.isArray(rawFlights)) throw new Error(t("Некоректний журнал польотів."));
  const flights = rawFlights.map(input => {
    const f = object(input), created = date(f.createdAt);
    if (!created) throw new Error(t("Відсутня дата створення польоту."));
    return { id: text(f.id, 200, true), ...validateFlightInput(f), createdAt: created };
  });
  uniqueIds(flights);
  const oldStatus = legacy ? 'unknown' : text(d.status, 20);
  const status = migrating ? ({unknown:'maintenance',building:'maintenance',repair:'maintenance',retired:'archived',ready:'ready'} as Record<string,string>)[oldStatus] : oldStatus;
  if(migrating){
    for(const key of ['inventoryId','esc','motors','battery'])if(d[key]!==undefined)text(d[key],120);
    if(d.frameDiameterInches!==undefined&&d.frameDiameterInches!==null&&(typeof d.frameDiameterInches!=='number'||!Number.isFinite(d.frameDiameterInches)||d.frameDiameterInches<=0))throw new Error(t('Некоректне числове поле.'));
    const removed = ['inventoryId','esc','motors','battery','frameDiameterInches'].filter(key=>d[key]!==undefined&&d[key]!==null&&d[key]!=='').map(key=>`${key}: ${d[key]}`);
    if(oldStatus!=='ready')removed.push(`status: ${oldStatus}`);
    let migrationId='migration-v3',suffix=1;while(noteCommits.some(n=>n.id===migrationId))migrationId='migration-v3-'+suffix++;
    if(removed.length)noteCommits.push({id:migrationId,title:t("Міграція картки"),body:removed.join('\n'),author:'',createdAt:null});
  }
  let photo:Drone['photo']=null;
  if(!migrating&&d.photo!==null){const p=object(d.photo);const id=text(p.id,64,true),mime=text(p.mime,30,true);if(!/^[a-f0-9-]{36}$/.test(id)||!['image/jpeg','image/png'].includes(mime))throw new Error(t("Некоректне фото."));photo={id,mime};}
  if (!Object.hasOwn(droneStatuses, status)) throw new Error(t("Невідомий статус дрона."));
  return {
    id: text(d.id, 200, true), name: text(d.name, 120, true), model:migrating?'':text(d.model,120), photo, lastOpenedAt:migrating?null:date(d.lastOpenedAt),
    inventoryId: '', serial: legacy ? '' : text(d.serial, 120),
    status: status as DroneStatus,
    frame: text(d.frame, 120), fc: text(d.fc, 120),
    ...Object.fromEntries(['esc', 'motors', 'receiver', 'vtx', 'camera', 'battery'].map(field => [field, ['esc','motors','battery'].includes(field) ? '' : legacy ? '' : text(d[field], 120)])) as Pick<Drone, 'esc' | 'motors' | 'receiver' | 'vtx' | 'camera' | 'battery'>,
    frameDiameterInches: null, motorKv: positiveNumber(d.motorKv, true),
    notes: legacyNotes, noteCommits, flights, ...(!migrating&&d.statusChanges!==undefined?{statusChanges:validateStatusChanges(d.statusChanges)}:{}), createdAt: legacy ? null : date(d.createdAt), updatedAt: legacy ? null : date(d.updatedAt), snapshots,
  };
}
function validateAchievementUnlocks(input: unknown): string[] {
  if (!Array.isArray(input) || input.length > 64 || input.some(id => typeof id !== 'string' || id.length > 64 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))) {
    throw new Error(t("Некоректний формат даних."));
  }
  return [...new Set(input)].sort();
}
/** Accept legacy drone arrays without changing CLI bytes, notes, IDs or historical dates. */
export function decodeCabinet(raw: string, currentOnly = false): CabinetData {
  const input: unknown = JSON.parse(raw);
  const legacy = Array.isArray(input);
  if (currentOnly && (legacy || object(input).version !== 3)) throw new Error(t("Непідтримувана версія резервної копії."));
  const container = legacy ? { version: 3, profile: { name: '' }, drones: input } : object(input);
  if (![2,3].includes(container.version as number) || !Array.isArray(container.drones)) throw new Error(t("Непідтримувана версія резервної копії."));
  const profile = object(container.profile);
  const drones = container.drones.map(d => validateDrone(d, legacy, legacy||container.version===2));
  uniqueIds(drones);
  return { version: 3, profile: {
    name: text(profile.name, 120),
    ...(!('simulatorSessions' in profile) ? {} : {simulatorSessions: decodeSimulatorSessions(profile.simulatorSessions)}),
    ...(!('priorSimulatorSeconds' in profile) ? {} : {priorSimulatorSeconds: decodePriorSimulatorSeconds(profile.priorSimulatorSeconds)}),
    ...(!('priorSimulatorTimes' in profile) ? {} : {priorSimulatorTimes: decodePriorSimulatorTimes(profile.priorSimulatorTimes)}),
    ...(!('achievementUnlocks' in profile) ? {} : {achievementUnlocks: validateAchievementUnlocks(profile.achievementUnlocks)}),
  }, drones };
}
export function encodeCabinet(data: CabinetData): string {
  const json = JSON.stringify(data, (_key, value) => {
    if (typeof value === 'number' && !Number.isFinite(value)) throw new Error(t("Некоректне числове поле."));
    return value;
  });
  return JSON.stringify(decodeCabinet(json), null, 2);
}
export function saveCabinet(storage: Pick<Storage, 'getItem' | 'setItem'>, data: CabinetData, previousRaw: string | null): string {
  if (storage.getItem(storageKey) !== previousRaw) throw new Error(t("Дані змінилися в іншій вкладці. Оновіть сторінку перед збереженням."));
  const raw = encodeCabinet(data);
  storage.setItem(storageKey, raw); // Let quota/access errors propagate; keep the previous in-memory state on failure.
  return raw;
}

/** Metadata edits must not replace snapshots added while the editor was open. */
/** Keep status history append-only; opening or resaving a card does not create a transition. */
export function setDroneStatus(drone:Drone,status:DroneStatus,createdAt=new Date().toISOString()):Drone{
  if(drone.status===status)return drone;
  const change={id:crypto.randomUUID(),from:drone.status,to:status,createdAt};
  return {...drone,status,statusChanges:[...(drone.statusChanges??[]),change],updatedAt:createdAt};
}

export function updateDroneDetails(drones: Drone[], draft: Drone): Drone[] {
  const name = draft.name.trim(), inventoryId = '';
  if (!name || name.length > 120) throw new Error(t("Назва дрона: від 1 до 120 символів."));
  const current = drones.find(d => d.id === draft.id);
  const updated = { ...draft, ...(current?.statusChanges===undefined?{}:{statusChanges:current.statusChanges}), name, inventoryId, snapshots: current ? current.snapshots : [], notes: current ? current.notes : '', noteCommits: current ? current.noteCommits : [], flights: current ? current.flights : [], lastOpenedAt:current?.lastOpenedAt??null, createdAt: current ? current.createdAt : draft.createdAt, updatedAt: new Date().toISOString() };
  if(!current)return [...drones,updated];
  const saved=setDroneStatus({...updated,status:current.status},draft.status,updated.updatedAt);
  return drones.map(d=>d.id===updated.id?saved:d);
}

/** Append to the latest drone state; existing history and configurations are never rewritten. */
export function appendDroneNote(drones: Drone[], droneId: string, input: {title: string; body: string}, author: string): Drone[] {
  const title = text(input.title.trim(), 120, true), body = text(input.body, 8000);
  const owner = text(author.trim(), 120) || t("Власник");
  if (!drones.some(d => d.id === droneId)) throw new Error(t("Дрон не знайдено."));
  const note: NoteCommit = { id: crypto.randomUUID(), title, body, author: owner, createdAt: new Date().toISOString() };
  return drones.map(d => d.id === droneId ? { ...d, noteCommits: [...d.noteCommits, note], updatedAt: note.createdAt } : d);
}

function validateFlightInput(input: Record<string, unknown>): Pick<DroneFlight, 'date' | 'durationSeconds' | 'notes' | 'reflection'> {
  const day = text(input.date, 10, true);
  const parsed = new Date(`${day}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day) throw new Error(t("Вкажіть коректну дату польоту."));
  const duration = input.durationSeconds;
  if (typeof duration !== 'number' || !Number.isInteger(duration) || duration < 1 || duration > 86400) throw new Error(t("Тривалість польоту: від 1 секунди до 24 годин."));
  const value = input.reflection === undefined ? null : object(input.reflection);
  const reflection = value ? {wentWell:text(value.wentWell,2000).trim(),nextTime:text(value.nextTime,2000).trim()} : null;
  return { date: day, durationSeconds: duration, notes: text(input.notes, 8000),
    ...(reflection && (reflection.wentWell || reflection.nextTime) ? {reflection} : {}) };
}
export function saveDroneFlight(drones: Drone[], droneId: string, input: Pick<DroneFlight, 'date' | 'durationSeconds' | 'notes' | 'reflection'>, flightId?: string): Drone[] {
  const valid = validateFlightInput(input);
  const drone = drones.find(d => d.id === droneId);
  if (!drone) throw new Error(t("Дрон не знайдено."));
  const previous = flightId ? drone.flights.find(f => f.id === flightId) : undefined;
  if (flightId && !previous) throw new Error(t("Політ не знайдено."));
  const now = new Date().toISOString();
  const flight: DroneFlight = { ...valid, id: previous?.id ?? crypto.randomUUID(), createdAt: previous?.createdAt ?? now };
  return drones.map(d => d.id === droneId ? { ...d, flights: previous ? d.flights.map(f => f.id === previous.id ? flight : f) : [...d.flights, flight], updatedAt: now } : d);
}
export function removeDroneFlight(drones: Drone[], droneId: string, flightId: string): Drone[] {
  const drone = drones.find(d => d.id === droneId);
  if (!drone?.flights.some(f => f.id === flightId)) throw new Error(t("Політ не знайдено."));
  return drones.map(d => d.id === droneId ? { ...d, flights: d.flights.filter(f => f.id !== flightId), updatedAt: new Date().toISOString() } : d);
}
export function flightStats(flights: DroneFlight[]) {
  return { totalSeconds: flights.reduce((sum, f) => sum + f.durationSeconds, 0), count: flights.length,
    lastDate: flights.reduce<string | null>((latest, f) => !latest || f.date > latest ? f.date : latest, null) };
}
export function formatFlightTime(seconds: number): string {
  return [Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60), seconds % 60].map(value => String(value).padStart(2, '0')).join(':');
}

export function editDroneNote(drones:Drone[],droneId:string,noteId:string,input:{title:string;body:string}){
 const title=text(input.title.trim(),120,true),body=text(input.body,8000);
 if(!drones.find(d=>d.id===droneId)?.noteCommits.some(n=>n.id===noteId))throw new Error(t("Запис не знайдено."));
 return drones.map(d=>d.id!==droneId?d:{...d,noteCommits:d.noteCommits.map(n=>n.id!==noteId?n:{...n,title,body,modifiedAt:new Date().toISOString()})});
}


export function formatFlightDuration(seconds:number) {
  const hours=Math.floor(seconds/3600),minutes=Math.floor(seconds/60)%60,remaining=seconds%60;
  return [hours?t('{0} год',[hours]):'',minutes?t('{0} хв',[minutes]):'',remaining||!seconds?t('{0} с',[remaining]):''].filter(Boolean).join(' ');
}

export function updateSnapshotMetadata(drones:Drone[],droneId:string,snapshotId:string,input:{name:string;notes:string;verified:boolean}){
 const name=text(input.name.trim(),120,true),notes=text(input.notes,8000);if(typeof input.verified!=='boolean'||!drones.find(d=>d.id===droneId)?.snapshots.some(s=>s.id===snapshotId))throw new Error(t('Некоректний формат даних.'));
 return drones.map(d=>d.id!==droneId?d:{...d,snapshots:d.snapshots.map(s=>s.id!==snapshotId?s:{...s,name,notes,verified:input.verified})});
}
