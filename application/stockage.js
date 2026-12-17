import {actions,professions,choixPhoto,vierge,champsAuto,badges,nomFiche,valeurs} from './modele.js';

export function copie(d){
  const {photo,...data}=d;
  return {...structuredClone(data),photo:photo?{...photo}:null};
}
export function vignette(canvas){
  const c=document.createElement('canvas');
  c.width=360;c.height=509;
  const g=c.getContext('2d');
  g.imageSmoothingQuality='high';
  g.drawImage(canvas,0,0,c.width,c.height);
  return c.toDataURL('image/webp',.87);
}
export const formatsPhoto=['image/png','image/jpeg','image/webp'];
const cachePhotos=new Map();
export async function decoder(photo){
  const key=photo?.fichier||photo?.source;
  if(!key){
    const c=document.createElement('canvas');c.width=797;c.height=796;
    const g=c.getContext('2d');g.fillStyle='#eeeae2';g.fillRect(0,0,c.width,c.height);
    return c;
  }
  if(cachePhotos.has(key))return cachePhotos.get(key);
  if(!choixPhoto.has(key)&&(!(key instanceof Blob)||!formatsPhoto.includes(key.type)))throw Error('Choisissez une image PNG, JPEG ou WebP.');
  const url=typeof key==='string'?key:URL.createObjectURL(key);
  const image=new Image();image.src=url;
  try{await image.decode();}
  catch{throw Error('Photo illisible. Essayez un fichier PNG, JPEG ou WebP valide.');}
  finally{if(typeof key!=='string')URL.revokeObjectURL(url);}
  if(cachePhotos.size>=3)cachePhotos.delete(cachePhotos.keys().next().value);
  cachePhotos.set(key,image);
  return image;
}
const versURI=file=>new Promise((resolve,reject)=>{
  const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(file);
});
export async function sauvegarde(ds){
  const fiches=[],automatiques=[];
  for(const row of ds){
    const d=copie(row);
    // Hors des fiches pour rester lisible par les anciens lecteurs de la version 1.
    const affichage=valeurs(d);
    automatiques.push(Object.fromEntries(champsAuto.filter(k=>!Object.hasOwn(d.custom,k)).map(k=>[k,affichage[k]])));
    if(d.photo){
      const blob=d.photo.fichier||await (await fetch(d.photo.source)).blob();
      d.photo.image=await versURI(blob);
      delete d.photo.source;delete d.photo.fichier;
    }
    fiches.push(d);
  }
  return new Blob([JSON.stringify({format:'graad-sante',version:1,fiches,automatiques})],{type:'application/json'});
}
function valide(test){if(!test)throw Error('Sauvegarde incomplète ou incompatible. Aucune fiche importée.');}
const objet=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const chaine=v=>typeof v==='string';
function riche(p){
  valide(objet(p)&&chaine(p.texte)&&Array.isArray(p.gras));
  for(const r of p.gras)valide(Array.isArray(r)&&r.length===2&&r.every(Number.isInteger)&&r[0]>=0&&r[0]<r[1]&&r[1]<=p.texte.length);
}
export async function relire(fichier){
  let b;
  try{b=JSON.parse((await fichier.text()).replace(/^\uFEFF/,''));}catch{throw Error('Le fichier de sauvegarde est illisible.');}
  valide(b?.format==='graad-sante'&&b.version===1&&Array.isArray(b.fiches)&&b.fiches.length);
  if(b.automatiques!==undefined)valide(Array.isArray(b.automatiques)&&b.automatiques.length===b.fiches.length);
  for(const [index,d] of b.fiches.entries()){
    valide(objet(d));
    if(!Object.hasOwn(d,'organisme'))d.organisme='GRAAD Santé';
    valide(['GRAAD Santé','AFMC'].includes(d.organisme));
    valide(typeof d.modele==='string'&&(!d.modele||d.modele.startsWith('AFMC_')===(d.organisme==='AFMC')));
    const ex=vierge(d.organisme);
    valide(objet(d)&&Object.keys(d).every(k=>Object.hasOwn(ex,k)));
    for(const [k,v] of Object.entries(ex))valide(typeof v===typeof d[k]);
    valide(Object.hasOwn(actions,d.action)&&['DPC','FIF PL'].includes(d.financeur)&&['EL','CV'].includes(d.modalite)&&['COÛT','INDEM'].includes(d.typeTarif));
    valide(Array.isArray(d.professions)&&d.professions.every(p=>Object.hasOwn(professions,p)));
    valide(objet(d.custom)&&Object.entries(d.custom).every(([k,s])=>champsAuto.includes(k)&&chaine(s)));
    if(b.automatiques){
      const saved=b.automatiques[index];
      valide(objet(saved)&&Object.entries(saved).every(([k,s])=>champsAuto.includes(k)&&chaine(s)));
      const propositions=valeurs(d);
      // Garder les automatismes actifs sauf si une évolution altère le rendu enregistré.
      for(const [k,s] of Object.entries(saved)){
        if(!Object.hasOwn(d.custom,k)&&s!==propositions[k])d.custom[k]=s;
      }
    }
    valide(!d.custom.macaron||Object.hasOwn(badges,d.custom.macaron));
    valide(objet(d.commun)&&Object.keys(ex.commun).every(k=>k==='legales'?Array.isArray(d.commun[k])&&d.commun[k].length===2&&d.commun[k].every(chaine):chaine(d.commun[k])));
    valide(objet(d.composition)&&Object.entries(d.composition).every(([k,v])=>['cesureResume','cesureObjectifs'].includes(k)?typeof v==='boolean':
      ['margePublic','espaceTitrePublic','ecartPastille','espaceObjectifs','interligneObjectifs','espaceResume','retraitObjectifs'].includes(k)&&Number.isFinite(v)&&v>0&&v<500));
    valide(Array.isArray(d.objectifs)&&Array.isArray(d.resume));
    [...d.objectifs,...d.resume,{texte:d.cout,gras:d.grasCout}].forEach(riche);
    if(d.photo!==null){
      const p=d.photo;
      valide(objet(p)&&chaine(p.image)&&/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(p.image));
      valide([p.zoom,p.dx,p.dy].every(Number.isFinite)&&p.zoom>=1&&p.zoom<=20);
      d.photo={zoom:p.zoom,dx:p.dx,dy:p.dy,taillePlacee:!!p.taillePlacee,fichier:await (await fetch(p.image)).blob()};
      await decoder(d.photo);
    }
  }
  return b.fiches;
}
