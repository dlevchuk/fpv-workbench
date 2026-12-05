
export const cabinetKey='betaflight-vault:v1',placesKey='fpv-weather-places:v1',channelsKey='fpv-channels:v1';
export const documentKeys=[cabinetKey,placesKey,channelsKey] as const;
export type Change={key:string;value:string;expected:string|null};
export type RestoreExtras = {
  places: string;
  channels: string;
  expectedPlaces: string | null;
  expectedChannels: string | null;
};
