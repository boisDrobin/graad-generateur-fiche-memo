import {exporter} from '../moteur/export.js';
export const formats={leger:['PDF','150 ppp','Diffusion commerciale'],hd:['PDF','300 ppp','Impression haute définition'],png:['PNG','300 ppp','Image haute définition'],zip:['ZIP','','Les trois formats']};
export function telecharger(blob,nom){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=nom;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
// Archive ZIP sans recompression des flux PDF/PNG déjà comprimés. Noms en UTF-8.
const table=Uint32Array.from({length:256},(_,i)=>{
  let v=i;
  for(let n=0;n<8;n++)v=(v>>>1)^((v&1)?0xedb88320:0);
  return v;
});
function crc32(data){
  let x=0xffffffff;
  for(const n of data)x=(x>>>8)^table[(x^n)&255];
  return ~x;
}
const le=(v,n=2)=>Array.from({length:n},(_,i)=>(v>>>(8*i))&255);
export async function zip(entries){
  let pos=0,taille=0;
  const files=[],directory=[],today=new Date();
  const day=(today.getFullYear()-1980)*512+(today.getMonth()+1)*32+today.getDate();
  const hour=today.getHours()*2048+today.getMinutes()*32+(today.getSeconds()>>1);
  for(const [nom,blob] of entries){
    const bytes=new Uint8Array(await blob.arrayBuffer()),name=new TextEncoder().encode(nom);
    const common=[20,0,0,8,0,0,...le(hour),...le(day),...le(crc32(bytes),4),...le(bytes.length,4),...le(bytes.length,4),...le(name.length),0,0];
    const head=new Uint8Array([80,75,3,4,...common,...name]);
    const pointer=new Uint8Array([80,75,1,2,20,0,...common,...le(0,10),...le(pos,4),...name]);
    files.push(head,bytes);directory.push(pointer);
    taille+=pointer.length;pos+=head.length+bytes.length;
  }
  const end=new Uint8Array([80,75,5,6,0,0,0,0,...le(entries.length),...le(entries.length),...le(taille,4),...le(pos,4),0,0]);
  return new Blob([...files,...directory,end],{type:'application/zip'});
}
export async function sortie(result,type,nom){
  if(type==='zip'){
    const files=[];
    for(const [key,ext] of [['leger','-150.pdf'],['hd','-300.pdf'],['png','-300.png']])files.push([nom+ext,await exporter(result,key)]);
    return [await zip(files),nom+'.zip'];
  }
  return [await exporter(result,type),nom+(type==='png'?'.png':'.pdf')];
}
