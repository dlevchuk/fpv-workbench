export type NoteCommit = { id: string; title: string; body: string; author: string; createdAt: string | null };
export type Snapshot = { id: string; name: string; notes: string; cli: string; date: string };
export const droneStatuses = {
  unknown: 'Не вказано', ready: 'Готовий до польоту', building: 'У збірці', repair: 'На ремонті', retired: 'Списаний',
};
export type DroneStatus = keyof typeof droneStatuses;
export const componentFields = {
  frame: 'Модель рами', fc: 'Flight controller', esc: 'ESC', motors: 'Модель моторів',
  receiver: 'Приймач', vtx: 'Модель VTX', camera: 'Камера', battery: 'Акумулятор',
} as const;
export type Drone = {
  id: string; name: string; inventoryId: string; serial: string; status: DroneStatus;
  frame: string; fc: string; esc: string; motors: string; receiver: string; vtx: string; camera: string; battery: string;
  frameDiameterInches: number | null; motorKv: number | null;
  notes: string; noteCommits: NoteCommit[]; createdAt: string | null; updatedAt: string | null; snapshots: Snapshot[];
};
export type CabinetData = { version: 2; profile: { name: string }; drones: Drone[] };
export const storageKey = 'betaflight-vault:v1'; // Preserve existing browser data through the format migration.
export const emptyCabinet = (): CabinetData => ({ version: 2, profile: { name: '' }, drones: [] });
export function newDrone(): Drone {
  return { id: crypto.randomUUID(), name: '', inventoryId: '', serial: '', status: 'unknown',
    frame: '', fc: '', esc: '', motors: '', receiver: '', vtx: '', camera: '', battery: '',
    frameDiameterInches: null, motorKv: null, notes: '', noteCommits: [], createdAt: new Date().toISOString(), updatedAt: null, snapshots: [] };
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Некоректний формат даних.');
  return value as Record<string, unknown>;
}
function text(value: unknown, max: number, required = false): string {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw new Error('Некоректне або надто довге текстове поле.');
  return value;
}
function positiveNumber(value: unknown, integer = false): number | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || (integer && !Number.isSafeInteger(value))) throw new Error('Діаметр рами та KV мають бути додатними числами; KV — ціле число.');
  return value;
}
function date(value: unknown): string | null {
  if (value === null) return null;
  const result = text(value, 64, true);
  if (!Number.isFinite(Date.parse(result))) throw new Error('Некоректна дата.');
  return result;
}
function uniqueIds(items: { id: string }[]) {
  if (new Set(items.map(item => item.id)).size !== items.length) throw new Error('Повторюються ідентифікатори записів.');
}
function validateDrone(input: unknown, legacy: boolean): Drone {
  const d = object(input);
  if (!Array.isArray(d.snapshots)) throw new Error('Відсутня історія конфігурацій.');
  const snapshots = d.snapshots.map(input => {
    const s = object(input);
    const cli = text(s.cli, 524288, true);
    if (new TextEncoder().encode(cli).length > 524288) throw new Error('CLI exceeds 512 KiB');
    const created = date(s.date);
    if (!created) throw new Error('Відсутня дата конфігурації.');
    return { id: text(s.id, 200, true), name: text(s.name, 120, true), notes: text(s.notes, 8000), cli, date: created };
  });
  uniqueIds(snapshots);
  const legacyNotes = text(d.notes, 8000);
  const rawCommits = d.noteCommits === undefined
    ? (legacyNotes.trim() ? [{ id: 'legacy-notes', title: 'Попередні примітки', body: legacyNotes, author: '', createdAt: null }] : [])
    : d.noteCommits;
  if (!Array.isArray(rawCommits)) throw new Error('Некоректна історія приміток.');
  const noteCommits = rawCommits.map(input => {
    const n = object(input);
    return { id: text(n.id, 200, true), title: text(n.title, 120, true), body: text(n.body, 8000), author: text(n.author, 120), createdAt: date(n.createdAt) };
  });
  uniqueIds(noteCommits);
  const status = legacy ? 'unknown' : text(d.status, 20);
  if (!Object.hasOwn(droneStatuses, status)) throw new Error('Невідомий статус дрона.');
  return {
    id: text(d.id, 200, true), name: text(d.name, 120, true),
    inventoryId: legacy ? '' : text(d.inventoryId, 120), serial: legacy ? '' : text(d.serial, 120),
    status: status as DroneStatus,
    frame: text(d.frame, 120), fc: text(d.fc, 120),
    ...Object.fromEntries(['esc', 'motors', 'receiver', 'vtx', 'camera', 'battery'].map(field => [field, legacy ? '' : text(d[field], 120)])) as Pick<Drone, 'esc' | 'motors' | 'receiver' | 'vtx' | 'camera' | 'battery'>,
    frameDiameterInches: positiveNumber(d.frameDiameterInches), motorKv: positiveNumber(d.motorKv, true),
    notes: legacyNotes, noteCommits, createdAt: legacy ? null : date(d.createdAt), updatedAt: legacy ? null : date(d.updatedAt), snapshots,
  };
}
/** Accept legacy drone arrays without changing CLI bytes, notes, IDs or historical dates. */
export function decodeCabinet(raw: string): CabinetData {
  const input: unknown = JSON.parse(raw);
  const legacy = Array.isArray(input);
  const container = legacy ? { version: 2, profile: { name: '' }, drones: input } : object(input);
  if (container.version !== 2 || !Array.isArray(container.drones)) throw new Error('Непідтримувана версія резервної копії.');
  const profile = object(container.profile);
  const drones = container.drones.map(d => validateDrone(d, legacy));
  uniqueIds(drones);
  return { version: 2, profile: { name: text(profile.name, 120) }, drones };
}
export function encodeCabinet(data: CabinetData): string {
  const json = JSON.stringify(data, (_key, value) => {
    if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('Некоректне числове поле.');
    return value;
  });
  return JSON.stringify(decodeCabinet(json), null, 2);
}
export function saveCabinet(storage: Pick<Storage, 'getItem' | 'setItem'>, data: CabinetData, previousRaw: string | null): string {
  if (storage.getItem(storageKey) !== previousRaw) throw new Error('Дані змінилися в іншій вкладці. Оновіть сторінку перед збереженням.');
  const raw = encodeCabinet(data);
  storage.setItem(storageKey, raw); // Let quota/access errors propagate; keep the previous in-memory state on failure.
  return raw;
}

/** Metadata edits must not replace snapshots added while the editor was open. */
export function updateDroneDetails(drones: Drone[], draft: Drone): Drone[] {
  const name = draft.name.trim(), inventoryId = draft.inventoryId.trim();
  if (!name || name.length > 120) throw new Error('Назва дрона: від 1 до 120 символів.');
  if (inventoryId && drones.some(d => d.id !== draft.id && d.inventoryId.toLocaleLowerCase() === inventoryId.toLocaleLowerCase())) throw new Error('Цей інвентарний номер уже використовується.');
  const current = drones.find(d => d.id === draft.id);
  const updated = { ...draft, name, inventoryId, snapshots: current ? current.snapshots : [], notes: current ? current.notes : '', noteCommits: current ? current.noteCommits : [], createdAt: current ? current.createdAt : draft.createdAt, updatedAt: new Date().toISOString() };
  return current ? drones.map(d => d.id === updated.id ? updated : d) : [...drones, updated];
}

/** Append to the latest drone state; existing history and configurations are never rewritten. */
export function appendDroneNote(drones: Drone[], droneId: string, input: {title: string; body: string}, author: string): Drone[] {
  const title = text(input.title.trim(), 120, true), body = text(input.body, 8000);
  const owner = text(author.trim(), 120) || 'Власник';
  if (!drones.some(d => d.id === droneId)) throw new Error('Дрон не знайдено.');
  const note: NoteCommit = { id: crypto.randomUUID(), title, body, author: owner, createdAt: new Date().toISOString() };
  return drones.map(d => d.id === droneId ? { ...d, noteCommits: [...d.noteCommits, note], updatedAt: note.createdAt } : d);
}
