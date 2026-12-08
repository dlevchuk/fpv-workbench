import type {Drone} from './inventory-store';

// Bundled presets describe only the named hardware revision.
export type DronePreset = {
 id:string;
 model:string;
 variant:string;
 manufacturer:string;
 source:string;
 checked:string;
 fields:Partial<Pick<Drone,'frame'|'fc'|'receiver'|'vtx'|'camera'|'motorKv'>>;
};
const manufacturer='BETAFPV',checked='2026-12-05';
const air65='https://betafpv.com/products/air65-brushless-whoop-quadcopter';
const air75='https://betafpv.com/products/air75-brushless-whoop-quadcopter';
const air65Hardware={frame:'Air65 Frame',fc:'Air Brushless Flight Controller (5IN1)',camera:'C03 Camera'};
const meteor='https://betafpv.com/products/meteor75-brushless-whoop-quadcopter-1s-hd-digital-vtx';
export const droneCatalog:readonly DronePreset[]=[
 {id:'air65-racing',model:'Air65',variant:'Racing',manufacturer,checked,source:air65,fields:{...air65Hardware,motorKv:27000}},
 {id:'air65-freestyle',model:'Air65',variant:'Freestyle',manufacturer,checked,source:air65,fields:{...air65Hardware,motorKv:23000}},
 {id:'air75-elrs-5in1',model:'Air75',variant:'ELRS 2.4G · 5IN1',manufacturer,checked,source:air75,fields:{frame:'75 мм',fc:'Air Brushless Flight Controller (5IN1)',receiver:'Serial ELRS 2.4G',vtx:'Onboard 5.8G 25–400 mW',camera:'C03 Camera',motorKv:23000}},
 ...['Walksnail','HDZero'].map(video=>({
  id:'meteor75-hd-'+video.toLowerCase(),model:'Meteor75',variant:'1S HD · '+video+' · ELRS 2.4G',
  manufacturer,checked,source:meteor,fields:{receiver:'ELRS 2.4G',vtx:video},
 })),
];
