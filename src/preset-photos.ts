const prefix='fpv-workbench:preset-photo:v1:';
const maxBytes=256*1024;
const maxBase64=Math.ceil(maxBytes/3)*4;
const jpegBase64=/^\/9j\/[A-Za-z0-9+/]*={0,2}$/;
type PhotoStore=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
function key(id:string){
 if(!/^[a-z0-9-]+$/.test(id))throw new Error('Invalid preset ID');
 return prefix+id;
}
/** UI-only personal thumbnail, independent of committed drone photos. */
export function presetPhotoUrl(store:PhotoStore,id:string):string|null{
 try{
  const stored=store.getItem(key(id));
  return stored&&stored.length>=32&&stored.length<=maxBase64&&stored.length%4===0&&jpegBase64.test(stored)?'data:image/jpeg;base64,'+stored:null;
 }catch{return null;}
}
export function savePresetPhoto(store:PhotoStore,id:string,bytes:Uint8Array){
 if(bytes.length<24||bytes.length>maxBytes||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)throw new Error('Invalid preset photo');
 let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 store.setItem(key(id),btoa(raw));
}
export function removePresetPhoto(store:PhotoStore,id:string){store.removeItem(key(id));}

// Keep the specification source for the exact revision; a PDF manual is not a photo gallery.
export function manufacturerGallery(preset:{id:string;source:string}){
 if(preset.id==='mobula6-2024-serial')return 'https://www.happymodel.cn/index.php/2024/02/24/mobula6-2024-1s-65mm-ultra-light-micro-fpv-whoop-bnf/';
 if(preset.id==='mobula7-v1-nano3')return 'https://www.happymodel.cn/index.php/2022/01/20/happymodel-mobula7-1s-micro-fpv-whoop-drone/';
 return preset.source;
}
