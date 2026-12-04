import {t} from './i18n.ts';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
export const zipLimit=25*1024*1024;
function crc(bytes:Uint8Array){let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=c>>>1^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function path(name:string){if(!/^(manifest\.json|cabinet\.json|places\.json|channels\.json|photos\/[a-f0-9-]{36})$/.test(name))throw new Error(t("Некоректний шлях ZIP."));}
function join(parts:Uint8Array[]){const size=parts.reduce((n,p)=>n+p.length,0);if(size>zipLimit)throw new Error(t("ZIP перевищує 25 MiB."));const out=new Uint8Array(size);let n=0;for(const part of parts){out.set(part,n);n+=part.length;}return out;}
export function writeZip(entries:Record<string,Uint8Array>){
 const parts:Uint8Array[]=[],central:Uint8Array[]=[];let offset=0;
 if(Object.keys(entries).length>1000)throw new Error(t("Забагато файлів."));
 for(const [name,bytes] of Object.entries(entries)){
  path(name);if(bytes.length>10*1024*1024)throw new Error(t("ZIP перевищує ліміт."));const n=enc.encode(name),sum=crc(bytes),header=new Uint8Array(30+n.length),v=new DataView(header.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,sum,true);v.setUint32(18,bytes.length,true);v.setUint32(22,bytes.length,true);v.setUint16(26,n.length,true);header.set(n,30);
  const c=new Uint8Array(46+n.length),w=new DataView(c.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,0x800,true);w.setUint32(16,sum,true);w.setUint32(20,bytes.length,true);w.setUint32(24,bytes.length,true);w.setUint16(28,n.length,true);w.setUint32(42,offset,true);c.set(n,46);central.push(c);parts.push(header,bytes);offset+=header.length+bytes.length;
 }
 const directory=join(central),end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,central.length,true);v.setUint16(10,central.length,true);v.setUint32(12,directory.length,true);v.setUint32(16,offset,true);return join([...parts,directory,end]);
}
export function readZip(bytes:Uint8Array){
 if(bytes.length>zipLimit||bytes.length<22)throw new Error(t("Некоректний ZIP або розмір."));const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),end=bytes.length-22;
 if(v.getUint32(end,true)!==0x06054b50||v.getUint16(end+4,true)||v.getUint16(end+6,true)||v.getUint16(end+20,true))throw new Error(t("Непідтримуваний ZIP."));
 const count=v.getUint16(end+10,true),directory=v.getUint32(end+16,true);if(count>1000||count!==v.getUint16(end+8,true)||directory+v.getUint32(end+12,true)!==end)throw new Error(t("Некоректний каталог ZIP."));
 const entries:Record<string,Uint8Array>=Object.create(null);let pos=directory,total=0,localEnd=0;
 for(let i=0;i<count;i++){
  if(pos+46>end||v.getUint32(pos,true)!==0x02014b50)throw new Error(t("Пошкоджений ZIP."));const flags=v.getUint16(pos+8,true),method=v.getUint16(pos+10,true),size=v.getUint32(pos+24,true),packed=v.getUint32(pos+20,true),nl=v.getUint16(pos+28,true),extra=v.getUint16(pos+30,true),comment=v.getUint16(pos+32,true),start=v.getUint32(pos+42,true);
  if((flags&~0x800)||method!==0||size!==packed||pos+46+nl+extra+comment>end||size>10*1024*1024)throw new Error(t("Непідтримуване стиснення або розмір ZIP."));
  const name=dec.decode(bytes.subarray(pos+46,pos+46+nl));path(name);if(Object.hasOwn(entries,name)||start!==localEnd||start+30>directory||v.getUint32(start,true)!==0x04034b50)throw new Error(t("Повторний або пошкоджений файл ZIP."));
  const ln=v.getUint16(start+26,true),le=v.getUint16(start+28,true),data=start+30+ln+le;
  if(data+size>directory||dec.decode(bytes.subarray(start+30,start+30+ln))!==name||v.getUint16(start+6,true)!==flags||v.getUint16(start+8,true)!==method||v.getUint32(start+18,true)!==size||v.getUint32(start+22,true)!==size||v.getUint32(start+14,true)!==v.getUint32(pos+16,true))throw new Error(t("Пошкоджений запис ZIP."));
  const content=bytes.slice(data,data+size);if(crc(content)!==v.getUint32(pos+16,true))throw new Error(t("Контрольна сума ZIP не збігається."));total+=size;if(total>zipLimit)throw new Error(t("ZIP перевищує ліміт."));entries[name]=content;localEnd=data+size;pos+=46+nl+extra+comment;
 }
 if(pos!==end||localEnd!==directory)throw new Error(t("Некоректний каталог ZIP."));return entries;
}
