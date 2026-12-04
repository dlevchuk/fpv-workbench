import type { CabinetData, Drone, DroneFlight, NoteCommit, Snapshot } from './inventory-store';

/** Fictional, reproducible records. Always return a fresh object tree for an isolated demo session. */
export function createDemoCabinet(reference = new Date()): CabinetData {
  if (!Number.isFinite(reference.getTime())) throw new Error('Некоректна дата демо.');
  const anchor = Date.UTC(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const day = (offset: number) => new Date(anchor + offset * 86400000).toISOString().slice(0, 10);
  const stamp = (offset: number) => `${day(offset)}T10:00:00Z`;
  const owner = 'FPV Demo Team';
  function cli(target: string, version: string, commands: string[]) {
    return ['# DEMO: illustrative CLI fragment, not a flight-ready configuration.', `# Betaflight / ${target} ${version} demo`, ...commands, ''].join('\n');
  }
  function snapshot(id: string, name: string, offset: number, content: string, notes: string): Snapshot {
    return { id, name, date: stamp(offset), cli: content, notes };
  }
  function flights(id: string, offsets: number[], durations: number[]): DroneFlight[] {
    return offsets.map((offset, i) => ({ id: `${id}-flight-${i + 1}`, date: day(offset), durationSeconds: durations[i],
      notes: ['Тестовий політ · контроль відеолінку', 'Тренування · спокійні умови', 'Перевірка після налаштування'][i % 3], createdAt: stamp(offset) }));
  }
  function note(id: string, title: string, body: string, offset: number): NoteCommit {
    return { id, title, body, author: owner, createdAt: stamp(offset) };
  }
  function drone(id: string, name: string, inventoryId: string): Drone {
    return { id, name, model:name,photo:null,lastOpenedAt:null,inventoryId:'', serial: `${inventoryId}-SN`, status: 'ready',
      frame: '', fc: '', esc: '', motors: '', receiver: 'ExpressLRS 2.4 GHz', vtx: 'Analog VTX', camera: 'Analog camera', battery: '',
      frameDiameterInches: null, motorKv: null, notes: '', noteCommits: [], flights: [], snapshots: [], createdAt: stamp(-60), updatedAt: stamp(-1) };
  }
  const freestyle = drone('demo-freestyle', 'Freestyle 5″', 'DEMO-001');
  Object.assign(freestyle, { fc: 'SpeedyBee F405 V4', vtx: 'SKYZONE TX2501', frame: '5″', frameDiameterInches: null, motorKv: 1750 });
  const baseline = ['set motor_pwm_protocol = DSHOT300', 'set dyn_idle_min_rpm = 30', 'set debug_mode = GYRO_SCALED', 'feature -GPS',
    'resource MOTOR 1 A00', 'profile 0', 'set p_roll = 45', 'set d_roll = 30', 'profile 1', 'set p_roll = 50', 'rateprofile 0', 'set roll_rc_rate = 100'];
  const gps = ['set motor_pwm_protocol = DSHOT300', 'set dyn_idle_min_rpm = 30', 'set gps_rescue_min_sats = 8', 'feature GPS',
    'resource MOTOR 1 A00', 'profile 0', 'set p_roll = 45', 'set d_roll = 30', 'profile 1', 'set p_roll = 50', 'rateprofile 0', 'set roll_rc_rate = 100'];
  const tuned = ['set motor_pwm_protocol = DSHOT300', 'set dyn_idle_min_rpm = 35', 'set gps_rescue_min_sats = 10', 'feature GPS',
    'resource MOTOR 1 A00', 'profile 0', 'set p_roll = 48', 'set d_roll = 33', 'profile 1', 'set p_roll = 50', 'rateprofile 0', 'set roll_rc_rate = 100'];
  freestyle.snapshots = [
    snapshot('demo-freestyle-base', 'Before PID tuning', -40, cli('STM32F405 (S405)', '4.5.1', baseline), 'Базовий ілюстративний diff all. Порівняйте з After GPS setup або Stable.'),
    snapshot('demo-freestyle-gps', 'After GPS setup', -24, cli('STM32F405 (S405)', '4.5.1', gps), 'Демо доданих і видалених з експорту параметрів; увімкнений GPS.'),
    snapshot('demo-freestyle-tuned', 'Stable · demo', -3, cli('STM32F405 (S405)', '4.5.1', tuned), 'Змінені idle та PID-параметри в profile 0. Profile 1 залишився без змін.'),
  ];
  freestyle.flights = flights(freestyle.id, [-35,-32,-28,-25,-22,-19,-16,-12,-9,-6,-3,-1], [240,300,270,330,300,360,270,330,300,240,330,330]);
  freestyle.noteCommits = [
    note('demo-freestyle-note-1', 'Завершено первинну збірку', 'Додано дрон до реєстру. Збережено початковий snapshot.', -40),
    note('demo-freestyle-note-2', 'Додано GPS до конфігурації', 'Створено окремий snapshot для порівняння. Запис ілюструє історію змін.', -24),
    note('demo-freestyle-note-3', 'Профілактика перед тренуванням', 'Перевірено кріплення та роз’єми. Новий запис не змінює попередню історію.', -3),
  ];
  const explorer = drone('demo-explorer', 'Explorer 7″', 'DEMO-002');
  Object.assign(explorer, { fc: 'Matek F722', frame:'7″', frameDiameterInches:null, motorKv: 1300, vtx: 'SKYZONE TX2501', updatedAt: stamp(-2) });
  explorer.snapshots = [
    snapshot('demo-explorer-old', 'Before firmware update · 4.4.3', -50, cli('STM32F722 (S722)', '4.4.3', ['set motor_pwm_protocol = DSHOT300', 'set dyn_idle_min_rpm = 28', 'feature GPS', 'set gps_rescue_min_sats = 8']), 'Демо старої версії. Порівняння з 4.5.1 має показати попередження про дефолти.'),
    snapshot('demo-explorer-new', 'After update · 4.5.1', -20, cli('STM32F722 (S722)', '4.5.1', ['set motor_pwm_protocol = DSHOT300', 'set dyn_idle_min_rpm = 30', 'feature GPS', 'set gps_rescue_min_sats = 10']), 'Ілюстративний фрагмент після оновлення; не сценарій міграції для реального FC.'),
    snapshot('demo-explorer-gps', 'GPS adjustments', -2, cli('STM32F722 (S722)', '4.5.1', ['set motor_pwm_protocol = DSHOT300', 'set dyn_idle_min_rpm = 30', 'feature GPS', 'set gps_rescue_min_sats = 12']), 'Для порівняння двох snapshot однакової версії виберіть After update та GPS adjustments.'),
  ];
  explorer.flights = flights(explorer.id, [-48,-43,-35,-28,-20,-12,-7,-2], [600,720,540,780,660,840,720,540]);
  explorer.noteCommits = [
    note('demo-explorer-note-1', 'Збережено конфігурацію перед оновленням', 'Залишено попередню версію в історії, щоб перевірити попередження CLI Diff.', -50),
    note('demo-explorer-note-2', 'Перевірено новий профіль', 'Тестовий запис обслуговування. Усі дані цього простору вигадані.', -2),
  ];
  const cine = drone('demo-cinewhoop', 'Cinewhoop 3.5″', 'DEMO-003');
  Object.assign(cine, { status: 'maintenance', fc: 'F7 AIO', frame:'3.5″', frameDiameterInches:null, motorKv: 3100, updatedAt: stamp(-7) });
  cine.snapshots = [
    snapshot('demo-cine-base', 'Initial setup', -30, cli('STM32F722 (S722)', '4.5.1', ['set motor_pwm_protocol = DSHOT300', 'set dyn_idle_min_rpm = 30', 'profile 0', 'set p_roll = 42']), 'Ілюстрація початкової конфігурації cinewhoop.'),
    snapshot('demo-cine-tuned', 'After bench check', -12, cli('STM32F722 (S722)', '4.5.1', ['set motor_pwm_protocol = DSHOT300', 'set dyn_idle_min_rpm = 33', 'profile 0', 'set p_roll = 44']), 'Ілюстрація змінених параметрів тієї ж версії.'),
  ];
  cine.flights = flights(cine.id, [-28,-24,-20,-16,-12,-8], [180,210,240,180,270,120]);
  cine.noteCommits = [
    note('demo-cine-note-1', 'Проведено перевірку на стенді', 'Збережено новий snapshot для порівняння з початковим.', -12),
    note('demo-cine-note-2', 'Переведено в ремонт', 'Приклад моделі зі статусом ремонту. Після цього запису польотів немає.', -7),
  ];
  const micro = drone('demo-micro', 'Micro 2.5″', 'DEMO-004');
  Object.assign(micro, { status: 'maintenance', fc: 'F411 AIO', frame:'2.5″', frameDiameterInches:null, motorKv: 4500, camera: '', createdAt: stamp(-5), updatedAt: stamp(-5) });
  micro.noteCommits = [note('demo-micro-note-1', 'Початок збірки', 'Приклад порожньої історії конфігурацій і польотів. Можна імпортувати CLI або додати перший політ.', -5)];
  freestyle.snapshots[freestyle.snapshots.length-1].verified=true;
  return { version: 3, profile: { name: owner }, drones: [freestyle, explorer, cine, micro] };
}
