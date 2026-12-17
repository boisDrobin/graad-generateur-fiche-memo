import { charte as C, px } from './charte.js';
import {chartePour} from './organismes.js';
import { typographie, verifierPolices } from './typographie.js';

const cache=new Map();
async function lireImage(url){
  if(typeof url!=='string')return url;
  if(!cache.has(url)){
    const img=new Image();
    img.crossOrigin='anonymous';
    img.src=url;
    cache.set(url,img.decode().then(()=>img).catch(()=>{
      cache.delete(url);
      throw Error('Image non disponible — '+url);
    }));
  }
  return cache.get(url);
}
const asset=nom=>lireImage(new URL('../assets/'+nom,import.meta.url).href);
async function ressources(d,C){
  const mac=C.macarons[d.macaron];
  if(!mac||!C.financeurs[d.financeur])throw Error('Financeur ou macaron non documenté.');
  const images={fond:asset(C.fond),coin:asset(C.financeurs[d.financeur]),macaron:asset('macarons/'+mac[0]),
    pastille:asset(C.entete.cache),puce:asset(C.colonnes.puce),surlignage:asset(C.infos.surlignage),
    masque:asset(C.image.cache),photo:lireImage(d.photo.source)};
  const result={};
  await Promise.all(Object.entries(images).map(async ([name,value])=>{result[name]=await value;}));
  return result;
}

export function placerPhoto(ctx,image,masque,{zoom=1,dx,dy,taillePlacee=false}={}){
  const {width:w,height:h}=masque;
  const layer=document.createElement('canvas');
  layer.width=w; layer.height=h;
  const g=layer.getContext('2d');
  const scale=Math.max(w/image.width,h/image.height,taillePlacee?1:0)*Math.max(1,zoom);
  const W=image.width*scale,H=image.height*scale;
  const calc=(v,delta)=>Math.max(delta,Math.min(0,taillePlacee&&v!=null?v:delta/2+(v??0)));
  const x=calc(dx,w-W),y=calc(dy,h-H);
  g.imageSmoothingQuality='high';
  g.drawImage(image,x,y,W,H);
  g.globalCompositeOperation='destination-in';
  g.drawImage(masque,0,0);
  ctx.drawImage(layer,C.image.x,C.image.y);
  return {x,y,W,H,scale};
}

// Toutes les mesures sont en pixels à 300 ppp. Aucune lecture des documents de référence.
export async function rendreFiche(d,commun,options={}){
  const C=chartePour(d);
  const [polices,img]=await Promise.all([verifierPolices(),ressources(d,C)]);
  const canvas=document.createElement('canvas');
  canvas.width=C.page.w; canvas.height=C.page.h;
  const ctx=canvas.getContext('2d');
  const t=typographie(ctx,options.typo,C);
  const S=t.styles;
  const layout=d.composition??{};
  const journal={polices,lignes:[],depassements:[],puces:[],alertes:[]};
  const signaler=(zone,axe,px)=>{
    if(px>0.05)journal.depassements.push({zone,axe,px:Math.ceil(px*100)/100});
  };
  function ligne(zone,x,y,parts,limit,center=false,details={}){
    let advance=0;
    for(const part of parts){
      if(part.offset==null)part.offset=advance;
      advance=part.offset+part.w;
    }
    // Canvas compte une approche supplémentaire après le dernier glyphe.
    const left=center?x-(advance-(parts.at(-1)?.style.tracking??0))/2:x;
    signaler(zone,'largeur',advance-limit);
    signaler(zone,'bord gauche',-left);
    signaler(zone,'bord droit',left+advance-C.page.w);
    signaler(zone,'bas de page',y-C.page.h);
    journal.lignes.push({zone,x:left,y,largeur:advance,limite:limit,
      texte:parts.map(p=>p.txt).join(''),segments:parts,...details});
  }
  function fixe(zone,txt,s,coords,center=true){
    ligne(zone,coords[0],coords[1],[t.segment(txt,s)],coords[2],center);
  }
  ctx.drawImage(img.fond,0,0);
  ctx.drawImage(img.coin,...C.coin);
  journal.cadrage=placerPhoto(ctx,img.photo,img.masque,d.photo);
  ctx.drawImage(img.macaron,...C.macarons[d.macaron].slice(1));

  // Construction de bas en haut. La hauteur du titre ne déplace jamais la photo.
  const h=C.entete;
  const label=d.labelReference??('Référence '+(d.financeur==='DPC'?'DPC':'NACPRO'));
  ligne('reference',h.reference[0],h.reference[1],[t.segment(label,S.reference,{font:'M700'}),
    t.segment(' : '+d.reference,S.reference)],h.reference[2],true);
  const largeurTitre=d.placement?.largeurTitre??h.largeur;
  const title=t.simple(d.titre,S.titre,largeurTitre);
  const audience=(d.labelPublic??'Publics concernés')+' : '+(Array.isArray(d.publics)?d.publics.join(', '):d.publics);
  const long=t.largeur(audience,S.publics)>h.publicLargeur;
  const ps=long?S.publicsLongs:S.publics, step=long?h.pasLong:h.pasPublic;
  const publics=t.simple(audience,ps,h.publicLargeur);
  const py=h.bas-(layout.margePublic??h.margePublic)-(publics.length-1)*step;
  const ty=py-(layout.espaceTitrePublic??h.espaceTitrePublic)-(title.length-1)*h.pas;
  const top=ty-(layout.ecartPastille??h.ecartPastille);
  signaler('pastille','collision avec la référence',h.basReference-top);
  ctx.drawImage(img.pastille,h.pastille[0],Math.round(top)+(h.decalageCache??-1));
  fixe('pastille',d.pastille,S.pastille,[h.pastille[1],top+h.pastille[2],h.pastille[3]]);
  const b=C.colonnes;
  const indent=layout.retraitObjectifs??b.retraitObjectifs;
  const large=indent>=b.seuilLarge;
  const titreX=d.placement?.titreX??(large?h.titreLarge:h.titreX);
  title.forEach((s,i)=>fixe('titre',s,S.titre,[titreX,ty+i*h.pas,largeurTitre],false));
  publics.forEach((s,i)=>fixe('publics',s,ps,[h.publicX,py+i*step,h.publicLargeur],false));

  const info=C.infos;
  function bloc(zone,label,headline,description){
    const [base,x,y,a,b,bottom]=info[zone];
    fixe(zone,label,S.etiquette,[info.axes,base,info.largeurLabel]);
    fixe(zone,headline,S.accroche,[x,y,info.droite-x],false);
    const lines=t.simple(description,S.description,info.largeurDescription);
    lines.forEach((v,i)=>fixe(zone,v,S.description,[a,b+i*info.pas,info.droite-a],false));
    signaler(zone,'hauteur',b+(lines.length-1)*info.pas+S.description.size*0.25-bottom);
  }
  bloc('format',d.labelFormat??'FORMAT',d.intituleFormat,d.descriptionFormat);
  bloc('duree',d.labelDuree??'DURÉE',d.texteDuree??(d.heures+' heure'+(d.heures===1?'':'s')),d.descriptionDuree);

  const [base,x,y,a,f]=info.tarif,fee=d.tarif;
  fixe('tarif',fee.libelle,S.etiquette,[info.axes,base,info.largeurLabel]);
  if(fee.libelle==='INDEM'&&fee.texte.includes('{montant}')){
    if(!Number.isSafeInteger(fee.centimes)||fee.centimes<0)throw Error('Montant en centimes manquant ou invalide.');
    const amount=(fee.centimes/100).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' €';
    const [before,after]=fee.texte.split('{montant}');
    const pre=t.segment(before.trimEnd(),S.indem),post=t.segment(after.trimStart(),S.accroche);
    const blanc={color:C.couleurs.blanc};
    const somme=[t.segment(before.slice(pre.txt.length),S.indem,blanc),t.segment(amount,S.accroche,blanc),
      t.segment(after.slice(0,after.length-post.txt.length),S.indem,blanc)];
    const width=somme[1].w;
    const rect=[Math.round(x+pre.w+somme[0].w+info.decalage[0]),Math.round(y+info.decalage[1]),d.placement?.largeurSurlignage??Math.round(width+info.margeFond),img.surlignage.height];
    ctx.drawImage(img.surlignage,...rect);
    journal.montant=rect;
    ligne('tarif',x,y,[pre,...somme,post],info.droite-x);
  }else{
    ligne('tarif',x,y,t.portions({texte:fee.texte,gras:fee.gras},0,fee.texte.length,S.accroche),info.droite-x);
  }
  const end=fee.emphasis&&fee.financement.endsWith(fee.emphasis)?fee.emphasis:'';
  ligne('tarif',a,f,[t.segment(fee.financement.slice(0,fee.financement.length-end.length),S.description),
      t.segment(end,S.description,{font:'M700'})],info.droite-a);
  fixe('tarif',fee.reserve,S.reserve,[...info.reserve,info.droite-info.reserve[0]],false);

  fixe('objectifsTitre',commun.titreObjectifs,S.objectifsTitre,b.objectifTitre);
  fixe('resumeTitre',commun.titreResume,S.resumeTitre,b.resumeTitre);
  function corps(zone,p,index,xx,yy,maxW){
    if(p.ratio>C.typo.espaceMax)journal.alertes.push({zone,paragraphe:index,ratio:p.ratio});
    ligne(zone,xx,yy,p.segments,maxW,false,{texte:p.text,cesure:p.tiret,espace:p.espace,paragraphe:index});
  }
  const ow=indent===b.retraitEtendu?b.largeurEtendue:b.largeur;
  const objs=d.objectifs.map(p=>t.paragraphe(p,ow,layout.cesureObjectifs??true));
  const n=objs.reduce((n,ls)=>n+Math.max(1,ls.length),0)+Math.max(0,objs.length-1);
  const dy=px(layout.interligneObjectifs??b.interligneObjectifs);
  const topObj=Math.max(b.haut+b.minMarge,layout.espaceObjectifs==null?b.centre-n*dy/2:
    Math.min(b.haut+layout.espaceObjectifs,b.bas-(n-1)*dy-b.premiereBase-S.corps.size*0.25));
  let oy=topObj+b.premiereBase;
  objs.forEach((ls,i)=>{
    const point=[large?b.xPuceLarge:b.xPuce,Math.round(oy-b.avancePuce)+(d.placement?.decalagesPuces?.[i]??0)];
    ctx.drawImage(img.puce,...point);
    journal.puces.push(point);
    ls.forEach((p,k)=>corps('objectifs',p,i,b.debut+indent,oy+k*dy,ow));
    oy+=dy*(Math.max(1,ls.length)+1);
  });
  const rx=d.placement?.resumeX??(large?b.resumeLarge:b.resumeX);
  const rw=b.fin-rx;
  let ry=b.haut+(layout.espaceResume??b.espaceResume)+b.premiereBase;
  d.resume.forEach((p,i)=>{
    const lines=t.paragraphe(p,rw,layout.cesureResume??true,d.placement?.espaceMiniResume);
    lines.forEach((line,k)=>corps('resume',line,i,rx,ry+k*px(b.pasResume),rw));
    ry+=Math.max(1,lines.length)*px(b.pasResume);
  });

  const foot=C.pied;
  for(const key of ['inscription','telephone','courriel'])
    fixe('inscriptions',commun[key],key==='inscription'?S.inscription:S.contact,foot[key]);
  commun.legales.forEach((s,i)=>{
    const cut=i===0?s.indexOf(' - '):0;
    const runs=cut>0?[t.segment(s.slice(0,cut),S.legales,{font:'M600'}),t.segment(s.slice(cut),S.legales)]:[t.segment(s,S.legales)];
    // Dans le pied AFMC seul le numéro de téléphone original est en bleu.
    const tel=commun.telephone, pos=i===0&&foot.telephoneEnCouleur&&tel?s.indexOf(tel,cut):-1;
    if(pos>cut&&cut>0){
      runs.splice(1,1,t.segment(s.slice(cut,pos),S.legales),
        t.segment(tel,S.legales,{color:S.contact.color}),t.segment(s.slice(pos+tel.length),S.legales));
    }
    ligne('mentions',foot.legales[0],foot.legales[1]+i*px(foot.interligne),runs,foot.legales[2],true);
  });

  // Le banc d’essai peut isoler les graphismes pour comparer une impression typographique.
  const graphics=options.isolerGraphismes?canvas.toDataURL():undefined;
  const bottoms={objectifs:0,resume:0};
  for(const line of journal.lignes){
    for(const run of line.segments){
      const x=line.x+run.offset;
      t.peindre(run,x,line.y);
      const m=ctx.measureText(run.txt);
      const bounds=[x-m.actualBoundingBoxLeft,line.y-m.actualBoundingBoxAscent,x+m.actualBoundingBoxRight,line.y+m.actualBoundingBoxDescent];
      if(!line.encre)line.encre=bounds;
      else line.encre=line.encre.map((v,k)=>(k<2?Math.min:Math.max)(v,bounds[k]));
    }
    if(Object.hasOwn(bottoms,line.zone))bottoms[line.zone]=Math.max(bottoms[line.zone],line.encre[3]);
  }
  for(const [zone,bottom] of Object.entries(bottoms))signaler(zone,'hauteur',bottom-b.bas);
  journal.bas=bottoms;
  return {canvas,journal,graphics,macaron:img.macaron};
}
