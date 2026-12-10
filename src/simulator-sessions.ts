import {t} from './i18n.ts';

export type SimulatorSession = {id: string; simulator: string; date: string; durationSeconds: number; notes: string};
export type SimulatorSessionInput = Omit<SimulatorSession, 'id'>;

export type PriorSimulatorTime = {simulator:string; durationSeconds:number};

function decodeSimulatorName(input:unknown):string {
  if(typeof input!=='string'||!input.trim()||input.length>80)throw new Error(t('Вкажіть назву симулятора (до 80 символів).'));
  return input.trim();
}

export function decodePriorSimulatorTimes(input:unknown):PriorSimulatorTime[] {
  if(!Array.isArray(input)||input.length>100)throw new Error(t('Некоректний минулий наліт.'));
  const names=new Set<string>();
  return input.map(value=>{
    if(!value||typeof value!=='object'||Array.isArray(value))throw new Error(t('Некоректний минулий наліт.'));
    const simulator=decodeSimulatorName(value.simulator);
    const key=simulator.toLowerCase();
    if(names.has(key))throw new Error(t('Минулий наліт для цього симулятора вже є. Відредагуйте наявний запис.'));
    names.add(key);
    return {simulator,durationSeconds:decodePriorSimulatorSeconds(value.durationSeconds)};
  });
}

export const maxPriorSimulatorHours=9999;

export function decodePriorSimulatorSeconds(input:unknown):number {
  if(typeof input!=='number'||!Number.isSafeInteger(input)||input<60||input%60!==0||input>(maxPriorSimulatorHours*60+59)*60){
    throw new Error(t('Вкажіть минулий наліт у годинах і хвилинах.'));
  }
  return input;
}

export function validateSimulatorSession(input: unknown): SimulatorSessionInput {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error(t('Некоректний запис симулятора.'));
  const {simulator, date, durationSeconds, notes} = input as Record<string, unknown>;
  const simulatorName=decodeSimulatorName(simulator);
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(t('Вкажіть коректну дату тренування.'));
  const parsed = new Date(date + 'T00:00:00Z');
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) throw new Error(t('Вкажіть коректну дату тренування.'));
  if (typeof durationSeconds !== 'number' || !Number.isSafeInteger(durationSeconds) || durationSeconds < 1 || durationSeconds > 86400) {
    throw new Error(t('Тривалість тренування: від 1 секунди до 24 годин.'));
  }
  if (typeof notes !== 'string' || notes.length > 8000) throw new Error(t('Некоректне або надто довге текстове поле.'));
  return {simulator:simulatorName, date, durationSeconds, notes};
}

export function decodeSimulatorSessions(input: unknown): SimulatorSession[] {
  if (!Array.isArray(input)) throw new Error(t('Некоректний запис симулятора.'));
  const ids = new Set<string>();
  return input.map(value => {
    const fields = validateSimulatorSession(value);
    const {id} = value as Record<string, unknown>;
    if (typeof id !== 'string' || !id.trim() || id.length > 200 || ids.has(id)) throw new Error(t('Некоректний запис симулятора.'));
    ids.add(id);
    return {id, ...fields};
  });
}

export function saveSimulatorSession(
  sessions: SimulatorSession[], input: SimulatorSessionInput, id?: string,
): SimulatorSession[] {
  const valid = validateSimulatorSession(input);
  if (id !== undefined) {
    if (!sessions.some(session => session.id === id)) throw new Error(t('Тренування не знайдено.'));
    return sessions.map(session => session.id === id ? {id, ...valid} : session);
  }
  return [...sessions, {id: crypto.randomUUID(), ...valid}];
}

export function orderSimulatorSessions(sessions: SimulatorSession[]): SimulatorSession[] {
  return [...sessions].reverse().sort((a, b) => b.date.localeCompare(a.date));
}

export function selectJournalPeriod<T extends {date: string}>(records: T[], day: string, days: 7 | 30 | null): T[] {
  if (days === null) return records;
  const start = new Date(day + 'T00:00:00Z');
  start.setUTCDate(start.getUTCDate() - days + 1);
  const firstDay = start.toISOString().slice(0, 10);
  return records.filter(record => record.date >= firstDay && record.date <= day);
}
