import {t} from './i18n.ts';
export function validatePhoto(bytes:Uint8Array){
 if(bytes.length>2*1024*1024||bytes.length<24)throw new Error(t("Фото: JPEG або PNG до 2 MiB."));const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let width=0,height=0,mime='';
 if(v.getUint32(0)===0x89504e47&&v.getUint32(4)===0x0d0a1a0a&&v.getUint32(8)===13&&v.getUint32(12)===0x49484452){width=v.getUint32(16);height=v.getUint32(20);mime='image/png';}
 else if(v.getUint16(0)===0xffd8){mime='image/jpeg';let p=2;while(p+4<=bytes.length){if(bytes[p++]!==255)throw new Error(t("Некоректний JPEG."));let marker=bytes[p++];while(marker===255)marker=bytes[p++];if(marker===0xd9||marker===0xda)break;const length=v.getUint16(p);if(length<2||p+length>bytes.length)break;if([0xc0,0xc1,0xc2].includes(marker)&&length>=8){height=v.getUint16(p+3);width=v.getUint16(p+5);break;}p+=length;}}
 if(!width||!height||width>8192||height>8192||width*height>24000000)throw new Error(t("Фото має непідтримуваний формат або завеликі розміри."));return {mime,width,height};
}
export async function preparePhoto(bytes:Uint8Array,maxEdge=1024){
 const {mime}=validatePhoto(bytes);
 return encodePhoto(new Blob([new Uint8Array(bytes)],{type:mime}),maxEdge);
}
export function prepareBundledIllustration(bytes:ArrayBuffer){
 return encodePhoto(new Blob([bytes],{type:'image/webp'}),192);
}
async function encodePhoto(source:Blob,maxEdge:number){const image=await createImageBitmap(source);try{const scale=Math.min(1,maxEdge/Math.max(image.width,image.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));const context=canvas.getContext('2d');if(!context)throw new Error(t("Фото недоступне."));context.drawImage(image,0,0,canvas.width,canvas.height);const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error(t("Не вдалося обробити фото."))),'image/jpeg',.85));return new Uint8Array(await blob.arrayBuffer());}finally{image.close();}}
