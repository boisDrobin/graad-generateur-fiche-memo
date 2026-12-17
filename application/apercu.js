import {charte as C} from '../moteur/charte.js';
import {rendreFiche,placerPhoto} from '../moteur/rendu.js';
import {pourRendu,controles,valeurs,sansMacaronVC} from './modele.js';
import {decoder} from './stockage.js';
import {$,btn} from './ui.js';

const ressource=path=>{const img=new Image();img.src='assets/'+path;return img;};
const masque=ressource(C.image.cache);
const macarons=Object.fromEntries(Object.entries(C.macarons).map(([id,[path]])=>[id,ressource('macarons/'+path)]));
function choix(d){return sansMacaronVC(d)?'':valeurs(d).macaron;}
export async function composer(d){
  const image=await decoder(d.photo);
  const resultat=await rendreFiche(pourRendu(d,image),d.commun);
  // En cas de macaron manquant, ôter le repère du brouillon non exportable.
  if(!choix(d)){
    const ctx=resultat.canvas.getContext('2d');
    await masque.decode();
    const [,x,y]=C.macarons.CV;
    ctx.fillStyle='white';ctx.fillRect(x,y,macarons.CV.width,macarons.CV.height);
    placerPhoto(ctx,image,masque,d.photo??{});
  }
  return {...resultat,image,problemes:controles(d,resultat.journal)};
}
const cadre=$('#feuille'),page=$('#page'),panneau=$('#apercu');
let zoom=0,ratio=1,courant;
const {w,h}=C.page;
const surface=document.createElement('canvas');
surface.setAttribute('aria-label','Aperçu de la fiche A4');
page.append(surface);
export function initApercu(){
  $('#outils').innerHTML=`<div class="ligne"><h3>Aperçu</h3><button data-act="etat" id="validite">Composition…</button></div>
  <div class="ligne commandes">${btn('moins','moins','','','Zoom arrière')}${btn('cent','', '100 %','','Afficher à 100 %','id="echelle"')}
  ${btn('plus','plus','','','Zoom avant')}<span class="trait"></span>${btn('fit','ajuster','','','Ajuster à la fenêtre')}
  ${btn('fullscreen','plein','','','Plein écran')}</div>`;
}
function peindre(){
  if(!courant)return;
  // Le Canvas de production reste immuable. Seul l'écran est rééchantillonné.
  const largeur=Math.min(w,Math.round(w*ratio*devicePixelRatio));
  surface.width=largeur;surface.height=Math.round(largeur*h/w);
  const ctx=surface.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(courant.canvas,0,0,surface.width,surface.height);
}
function redimensionner(reset=false){
  if(!cadre.clientHeight||!$('#echelle'))return;
  const old=ratio,prev=page.getBoundingClientRect(),box=cadre.getBoundingClientRect();
  const x=(box.x+box.width/2-prev.x)/old,y=(box.y+box.height/2-prev.y)/old;
  ratio=zoom||Math.max(.05,Math.min((cadre.clientWidth-48)/w,(cadre.clientHeight-34)/h));
  page.style.width=Math.round(w*ratio)+'px';page.style.height=Math.round(h*ratio)+'px';
  $('#echelle').textContent=Math.round(100*ratio)+' %';
  $('[data-act="fit"]').classList.toggle('actif',!zoom);
  cadre.classList.toggle('pan',!!zoom);
  peindre();
  if(!zoom||reset)cadre.scrollTo(0,0);
  else{
    const rect=page.getBoundingClientRect();
    cadre.scrollBy(rect.x+x*ratio-box.x-box.width/2,rect.y+y*ratio-box.y-box.height/2);
  }
}
new ResizeObserver(()=>redimensionner()).observe(cadre);
export function echelle(act){
  if(act==='fullscreen'){
    panneau.classList.toggle('plein');
    const on=panneau.classList.contains('plein');
    $('[data-act=fullscreen]').outerHTML=btn('fullscreen',on?'reduire':'plein','','',on?'Quitter le plein écran (Échap)':'Plein écran');
  }
  zoom=act==='fit'?0:act==='cent'?1:act==='fullscreen'?zoom:Math.min(2,Math.max(.1,ratio*(act==='plus'?1.3:1/1.3)));
  redimensionner();
}
export function rafraichir(result){
  courant=result;
  if(!result){surface.width=0;return;}
  if(!page.style.width)redimensionner(true);
  else peindre();
  photo(result);
}
export function photo(r){
  const c=$('#cadre');
  if(!c||c.hidden||!r)return;
  const {x,y}=C.image;
  const {width:w,height:h}=c;
  c.getContext('2d').drawImage(r.canvas,x,y,w,h,0,0,w,h);
  const {scale}=r.journal.cadrage;
  const low=scale>1.001;
  $('#resolution').className=low?'note attention':'aide';
  $('#resolution').textContent=`${r.image.width} × ${r.image.height} px · ${Math.round(300/scale)} ppp utiles${low?' · Résolution insuffisante pour 300 ppp. Réduisez le zoom ou choisissez une image plus grande.':''}`;
}
let animation;
export function photoDirecte(d,r){
  cancelAnimationFrame(animation);
  animation=requestAnimationFrame(()=>{
    const c=$('#cadre');
    if(!c||!d.photo||!masque.naturalWidth||r!==courant)return;
    const ctx=c.getContext('2d'),key=choix(d);
    ctx.save();ctx.clearRect(0,0,c.width,c.height);ctx.translate(-C.image.x,-C.image.y);
    placerPhoto(ctx,r.image,masque,d.photo);
    if(key&&macarons[key]?.naturalWidth)ctx.drawImage(macarons[key],...C.macarons[key].slice(1));
    ctx.restore();
  });
}
export function glisser(el,fn){
  let ref;
  el.onpointerdown=e=>{
    if(e.button!==0)return;
    e.preventDefault();el.focus({preventScroll:true});el.setPointerCapture(e.pointerId);
    ref=[e.clientX,e.clientY];
  };
  el.onpointermove=e=>{
    if(!ref||!el.hasPointerCapture(e.pointerId))return;
    fn(e.clientX-ref[0],e.clientY-ref[1]);ref=[e.clientX,e.clientY];
  };
  el.onlostpointercapture=()=>ref=null;
}
glisser(cadre,(x,y)=>cadre.scrollBy(-x,-y));
cadre.ondblclick=()=>echelle(zoom?'fit':'cent');
cadre.addEventListener('wheel',e=>{
  if(!e.ctrlKey)return;
  e.preventDefault();echelle(e.deltaY<0?'plus':'moins');
},{passive:false});
export function cadrer(d,img,dx,dy,niveau){
  if(!d.photo||!img)return;
  const p=d.photo;
  const z=Math.min(5,Math.max(1,niveau??p.zoom));
  const calc=z=>Math.max(797/img.width,796/img.height,p.taillePlacee?1:0)*z;
  const old=calc(p.zoom),scale=calc(z);
  for(const [key,a,b,delta] of [['dx',797,img.width,dx],['dy',796,img.height,dy]]){
    const avant=p.taillePlacee?p[key]:p[key]+(a-b*old)/2;
    const min=a-b*scale;
    const cible=a/2+(avant-a/2)*scale/old+delta;
    p[key]=Math.max(min,Math.min(0,cible))-(p.taillePlacee?0:min/2);
  }
  p.zoom=z;
}
