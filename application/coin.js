import {charte} from '../moteur/charte.js';
import {dialogue, message, $} from './ui.js';
import {ic} from './icones.js';

// Conserver la base, le magasin et la clé ODPC de la première version web.
const base='graad-memo-v1-coin-dpc';
const logos=[
  {id:'dpc',financeur:'DPC',nom:'ODPC',empreinte:'891ae0ead7dcb72dee4601a23a81222341e02b473f9370c3986fa7dcecd98b31'},
  {id:'fif',financeur:'FIF PL',nom:'FIF PL',empreinte:'c56c9399bad5bce2ef085f9901dccebabad409cde6092d2a83661f6a04c894db'}
];
const actifs=new Map();

async function decoder(cible,fichier){
  if(!fichier)return null;
  const png=fichier.slice(0,fichier.size,'image/png');
  const bytes=new DataView(await png.slice(0,24).arrayBuffer());
  if(bytes.byteLength!==24||bytes.getUint32(0)!==0x89504e47||bytes.getUint32(4)!==0x0d0a1a0a||
     bytes.getUint32(12)!==0x49484452)throw Error('Choisissez un fichier PNG valide.');
  if(bytes.getUint32(16)!==550||bytes.getUint32(20)!==440)
    throw Error('Le PNG doit mesurer 550 × 440 px, ombre comprise. Utilisez le dossier « Logos à importer ».');
  const digest=await crypto.subtle.digest('SHA-256',await png.arrayBuffer());
  const empreinte=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  const connu=logos.find(item=>item.empreinte===empreinte);
  if(connu&&connu!==cible)throw Error('Ce logo correspond à '+connu.nom+'. Sélectionnez '+cible.nom+'.png.');
  const image=new Image(),url=URL.createObjectURL(png);
  try{
    image.src=url;
    await image.decode();
    if(connu===cible)image.dataset.origine='temoin';
    return {image,png,original:connu===cible};
  }catch{throw Error('Image illisible. Choisissez un autre PNG.');}
  finally{URL.revokeObjectURL(url);}
}

// Un seul commit IndexedDB pour les changements confirmés. Ne réécrire que les clés modifiées.
function stockage(changements){
  return new Promise((ok,ko)=>{
    const req=indexedDB.open(base,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('image');
    req.onerror=()=>ko(Error('Stockage local des logos inaccessible.'));
    req.onsuccess=()=>{
      const db=req.result;
      const tx=db.transaction('image',changements?'readwrite':'readonly');
      const s=tx.objectStore('image'),lecture=new Map();
      tx.oncomplete=()=>{db.close();ok(lecture);};
      tx.onabort=()=>{db.close();ko(Error('Les logos n’ont pas pu être enregistrés dans ce navigateur.'));};
      if(changements){
        for(const [id,val] of changements)val?s.put(val.png,id):s.delete(id);
      }else{
        for(const {id} of logos)s.get(id).onsuccess=e=>lecture.set(id,e.target.result);
      }
    };
  });
}
function appliquer({id,financeur},val){
  actifs.set(id,val);
  charte.financeurs[financeur]=val?.image??null;
}
export async function initialiserCoin(){
  try{
    const fichiers=await stockage();
    for(const cible of logos){
      try{appliquer(cible,await decoder(cible,fichiers.get(cible.id)));}
      catch{message('Logo '+cible.nom+' illisible. Ouvrez « Gestion des logos ».',true);}
    }
  }catch(e){message(e.message,true);}
}

export function gererCoin(actualiser){
  const modifications=new Map();
  const carte=({id,nom,financeur})=>`<section class="logo-carte" id="logo-${id}">
    <h3>${nom}</h3><span class="aide">Fiches ${financeur}</span>
    <div class="logo-apercu">
      <canvas width="550" height="440" role="img" aria-label="Logo ${nom}"></canvas>
      <div>${ic('photo',26)}<span>Aucun logo</span></div>
    </div>
    <div class="logo-etat" role="status"></div>
    <input id="f-${id}" type="file" accept="image/png" aria-label="Fichier PNG ${nom}" hidden>
    <div class="logo-actions"><button type="button" class="secondaire compact choisir"></button>
      <button type="button" class="supprimer compact retirer">Supprimer</button></div>
  </section>`;
  dialogue('Gestion des logos',`<p>Le financeur sélectionné détermine le logo affiché sur la fiche et dans les exports.</p>
    <div class="logo-grille">${logos.map(carte).join('')}</div>
    <p class="logo-info">${ic('cadenas',16)}<span>Choisissez les PNG du dossier <b>Logos à importer</b>. Ils restent dans ce profil de navigateur, y compris après les mises à jour du site.</span></p>
    <p class="aide" id="logo-usage" hidden>Le PNG FIF PL d’origine rétablit la mention historique « prise en charge à 100 % » sur les nouvelles copies du modèle Kinésithérapie FIF PL. Usage interne uniquement. Vérifiez vos droits avant diffusion.</p>`,
    'Enregistrer',async()=>{
      if(!modifications.size)return false;
      await stockage(modifications);
      for(const cible of logos)if(modifications.has(cible.id))appliquer(cible,modifications.get(cible.id));
      await actualiser();
      message('Logos enregistrés sur cet appareil');
    },{large:true});
  const modale=$('#dialogue'),valider=$('[data-act=confirmer]',modale),erreur=$('#err-dialogue');
  const enCours=new Set();
  const valeur=id=>modifications.has(id)?modifications.get(id):actifs.get(id);
  function afficher(){
    for(const {id,nom} of logos){
      const section=$('#logo-'+id,modale),val=valeur(id),modifie=modifications.has(id);
      const canvas=$('canvas',section),texte=$('.logo-etat',section);
      const bouton=$('.choisir',section),retrait=$('.retirer',section);
      canvas.hidden=!val;
      $('.logo-apercu div',section).hidden=!!val;
      const ctx=canvas.getContext('2d');
      ctx.clearRect(0,0,550,440);
      if(val)ctx.drawImage(val.image,0,0);
      bouton.innerHTML=ic('importer',16)+(val?'Remplacer':'Importer');
      bouton.setAttribute('aria-label',(val?'Remplacer':'Importer')+' le logo '+nom);
      retrait.hidden=!val&&!modifie;
      retrait.textContent=modifie?'Annuler':'Supprimer';
      retrait.setAttribute('aria-label',(modifie?'Annuler la modification du logo ':'Supprimer le logo ')+nom);
      bouton.disabled=retrait.disabled=enCours.has(id);
      texte.classList.toggle('rouge-texte',modifie&&!val);
      texte.textContent=enCours.has(id)?'Vérification…':val?
        (modifie?'À enregistrer':'Enregistré')+' · '+(val.original?'Original':'550 × 440 px'):
        modifie?'Suppression à confirmer':'PNG · 550 × 440 px';
    }
    $('#logo-usage',modale).hidden=!valeur('fif')?.original;
    valider.disabled=!modifications.size||enCours.size>0;
    valider.textContent=[...modifications.values()].includes(null)?'Confirmer les changements':'Enregistrer';
  }
  for(const cible of logos){
    const {id}=cible,section=$('#logo-'+id),input=$('input',section);
    $('.choisir',section).onclick=()=>input.click();
    $('.retirer',section).onclick=()=>{
      erreur.textContent='';
      if(modifications.has(id))modifications.delete(id);
      else modifications.set(id,null);
      afficher();
    };
    input.onchange=async()=>{
      const f=input.files[0];if(!f)return;
      input.value='';erreur.textContent='';
      enCours.add(id);afficher();
      try{modifications.set(id,await decoder(cible,f));}
      catch(e){erreur.textContent=e.message;}
      finally{enCours.delete(id);if(modale.contains(valider))afficher();}
    };
  }
  afficher();
}
