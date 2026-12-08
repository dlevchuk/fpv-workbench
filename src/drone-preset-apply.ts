import type {DronePreset} from './drone-catalog';
import type {Drone} from './inventory-store';

export const presetKeys=['name','model','frame','fc','receiver','vtx','camera','motorKv'] as const;
export type PresetKey=typeof presetKeys[number];

function values(preset:DronePreset){
 return {name:preset.model,model:preset.model+' · '+preset.variant,frame:'',fc:'',receiver:'',vtx:'',camera:'',motorKv:null,...preset.fields};
}

/** On a preset switch update only untouched values that originated in the editor, never an existing card's manual values. */
export function applyDronePreset(draft:Drone,next:DronePreset,previous:DronePreset|null,touched:ReadonlySet<PresetKey>){
 const nextValues=values(next),old=previous?values(previous):null;
 const changes:Record<string,string|number|null>={};
 let preserved=false;
 for(const key of presetKeys){
  if(touched.has(key)||(old?draft[key]!==old[key]:draft[key]!==''&&draft[key]!==null)){
   preserved||=draft[key]!==nextValues[key];continue;
  }
  changes[key]=nextValues[key];
 }
 return {drone:{...draft,...changes},preserved};
}
