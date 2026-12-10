import type {Drone} from './inventory-store.ts';

const shortcutLinks = {
  'com.dlevchuk.fpvworkbench://shortcut/record-flight':'record-flight',
  'com.dlevchuk.fpvworkbench://shortcut/record-simulator':'record-simulator',
  'com.dlevchuk.fpvworkbench://shortcut/last-drone':'last-drone',
} as const;
export type AndroidShortcut = typeof shortcutLinks[keyof typeof shortcutLinks];
export function parseAndroidShortcut(url:unknown): AndroidShortcut|null {
  return typeof url==='string'&&Object.hasOwn(shortcutLinks,url)
    ? shortcutLinks[url as keyof typeof shortcutLinks] : null;
}
export function lastOpenedActiveDrone(drones:readonly Drone[]):Drone|undefined {
  return drones.reduce<Drone|undefined>((last,drone)=>{
    if(drone.status==='archived'||!drone.lastOpenedAt)return last;
    return !last||(Date.parse(drone.lastOpenedAt)>Date.parse(last.lastOpenedAt!))?drone:last;
  },undefined);
}
