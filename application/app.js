import {initialiserCoin,gererCoin} from './coin.js';
import {ic} from './icones.js';
import {$,$$,btn,fermer,dialogue,menu,confirmer,message,erreur,note,entree} from './ui.js';
import {rubriques,actions,modes,index,professions,grille,modele,vierge,nomFiche,nomExport,nettoyerNom,champsAuto,contexte,valeurs,calcul,centimes,euro,mesure,total,compter,paragraphe} from './modele.js';
import {html,depuisDOM,pressePapier,nettoyerPuce,inserer,fusion,analyser,importables,affiche,marque} from './texte.js';
import {formulaire,budget,origine} from './formulaire.js';
import {initApercu,composer,echelle,rafraichir,glisser,cadrer,photo,photoDirecte} from './apercu.js';
import {catalogue,ouvrir,inscrire,copie,vignette,identifiant,decoder,sauvegarde,relire} from './stockage.js';
import {formats,sortie,telecharger} from './telecharger.js';

let d,uid,rev,section=0,vue='editeur',result,version=0,painted=-1,modifie=false,probleme='',busy=false;
let renduTimer,saveTimer,serial=Promise.resolve(),historique=[],futur=[],groupe='',dernier=0,cartes=[],tri='recent',recherche='';
const racine=$('#formulaire'),modale=$('#dialogue'),lib=$("#liste");
const tabIcons=['fichier','cours','euro','cible','texte','photo'];
const set=(key,v)=>{
  if(champsAuto.includes(key))d.custom[key]=v;
  else{
    const path=key.split('.'),k=path.pop();
    path.reduce((acc,k)=>acc[k],d)[k]=v;
  }
};
const stocker=id=>{
  try{if(id)localStorage.setItem('graad-memo-v1-derniere',id);else localStorage.removeItem('graad-memo-v1-derniere');}catch{}
};
const afficherBibliotheque=false;
function barre(){
  $('#barre').innerHTML=`<div class="marque"><img src="assets/logos/graad-sante-place-d7e169a4.png" alt="GRAAD Santé"><span>Fiches mémo</span></div>
    <nav aria-label="Navigation principale">${[['editeur','editer','Éditeur'],['bibliotheque','dossier','Bibliothèque'],['modeles','grille','Modèles']].filter(([key])=>afficherBibliotheque||key!=='bibliotheque').map(([key,i,texte])=>btn(key,i,texte,vue===key?'actif':'','',vue===key?'aria-current="page"':'')).join('')}</nav>
    <div class="ligne actions">${btn('aide','aide','','','Aide et raccourcis')}<span class="trait"></span>${btn('nouvelle','plus','Nouvelle fiche','secondaire')}
    ${vue==='editeur'?`<div class="split">${btn('exporter','exporter','Exporter','primaire','Exporter en PDF 150 ppp','id="exporter"')+btn('exports','descendant','','primaire','Formats et nom du fichier')}</div>`:''}</div>`;
  validite();
}
function entete(){
  document.title='Fiches mémo · GRAAD Santé';
  $('#fiche').innerHTML=`<div class="identite"><div class="nom">${btn('renommer','',`<span>${html(nomFiche(d))}</span>${ic('editer',15)}`,'','Renommer la fiche')}</div>
    <button id="sauvegarde" data-act="enregistrer"></button></div>
    <div class="ligne outils">${btn('undo','annuler','','','Annuler (Ctrl+Z)')}${btn('redo','retablir','','','Rétablir (Ctrl+Y)')}
    <span class="trait"></span>${btn('import','importer','Importer','secondaire compact','Importer du contenu ChatGPT ou JSON')}
    ${btn('options','menu','','','Actions de la fiche')}</div>`;
  etat();
}
function etat(){
  const s=$('#sauvegarde');
  if(!s)return;
  s.className=probleme?'rouge-texte':'';
  s.title=probleme||'Enregistrer (Ctrl+S)';
  s.innerHTML=probleme?ic('alerte',14)+'Échec de la sauvegarde':!uid?ic('cadenas',13)+'Modèle protégé · copie à la première modification':
    modifie?ic('horloge',14)+'Enregistrement…':ic('valider',14)+'Enregistrée sur cet appareil';
  $('[data-act=undo]').disabled=!historique.length;
  $('[data-act=redo]').disabled=!futur.length;
}
function onglets(){
  $('#rubriques').innerHTML=rubriques.map((t,i)=>btn('rubrique',tabIcons[i],t,i===section?'actif':'','',`data-index="${i}" aria-pressed="${i===section}"`)).join('');
  $('#suite').innerHTML=btn('precedent','avant','Précédent','discret','',!section?'disabled':'')+
    `<span>${section+1} sur 6</span>`+(section===5?btn('exports','exporter','Exporter la fiche','primaire'):btn('suivant','',rubriques[section+1]+ic('suivant',16),'primaire'));
}
function afficherSection(n=section,garder=false){
  const scroll=garder?racine.scrollTop:0;
  section=n;groupe='';
  onglets();
  racine.innerHTML=formulaire(d,n);
  racine.scrollTop=scroll;
  if(n===5)brancherPhoto();
  majChamps();
  validite();
}
function majChamps(){
  const a=valeurs(d);
  for(const el of $$('[data-k]',racine)){
    if(champsAuto.includes(el.dataset.k)&&el!==document.activeElement)el.value=a[el.dataset.k]??'';
  }
  for(const badge of $$('[data-origine]',racine))badge.innerHTML=origine(d,badge.dataset.origine);
  if($('#budget')){
    $('#budget').innerHTML=budget(d);
    $('#f-revoir').hidden=!d.revoir;
  }
  if($('#ventilation'))$('#ventilation').textContent=calcul(d).motif;
  if($('#nomExport'))$('#nomExport').textContent=nomExport(d);
  const p=$('#professions summary span');
  if(p)p.textContent=d.professions.map(k=>professions[k]).join(', ')||'Choisir les professions';
  for(const [i,t] of d.objectifs.entries()){
    const s=$('#stat-objectif'+i);
    if(s)s.textContent=compter(t.texte);
  }
  for(const z of ['titre','publics','objectifs','resume']){
    const el=$('#stat-'+z);if(!el)continue;
    const size=typeof d[z]==='string'?compter(d[z]):total(d[z]);
    el.textContent=size+' car.';
    if(!result||version!==painted)continue;
    const m=mesure(result.journal,z);
    el.textContent+=` · ${m.n} ligne${m.n>1?'s':''}`;
    const j=$('#j-'+z);
    if(!j)continue;
    $('i',j).style.width=m.taux+'%';
    j.className='jauge '+(m.trop?'erreur':m.taux>=90?'limite':'');
    const desc=$('#libre-'+z);
    desc.className='aide '+(m.trop?'rouge-texte':m.taux>=90?'orange':'');
    const commun=['titre','publics'].includes(z);
    desc.textContent=m.trop?'Dépassement détecté':(m.taux>=90?'Peu de place · ':'')+`${m.libre} px libres${commun?' dans l’en-tête partagé':''}`;
  }
  if($('#niveau')&&d.photo){
    $('#zoomPhoto').value=d.photo.zoom;$('#niveau').textContent=Math.round(d.photo.zoom*100)+' %';
  }
}
function listeErreurs(list){
  return list.map(r=>btn('corriger',r.dep?'alerte':'suivant',html(r.texte),'probleme '+(r.dep?'fort':''),'',`data-section="${r.section}" data-focus="${r.cle}"`)).join('');
}
function validite(){
  const zone=$('#validite');
  if(!zone)return;
  const enCours=version!==painted;
  const erreurs=result?.problemes??[];
  const deb=erreurs.some(e=>e.dep);
  zone.className=!result||deb?'invalide':erreurs.length?'attention':'valide';
  if(!enCours||!result)zone.innerHTML=!result?(enCours?'Composition…':'Rendu indisponible'):erreurs.length?
    ic(deb?'alerte':'info',15)+(deb?'Débordement':'À compléter')+' · '+erreurs.length:ic('valider',15)+'Prête à exporter';
  const exp=$('#exporter');
  if(exp){
    exp.dataset.pret=String(!erreurs.length&&!!result&&!busy&&!enCours);
    exp.title=erreurs.length?'Consulter les points à corriger avant export':'Exporter en PDF 150 ppp';
    exp.disabled=busy;
    exp.innerHTML=busy?'Génération…':ic('exporter')+'Exporter';
  }
  if(!enCours){
    for(const t of $$('#rubriques button'))t.classList.toggle('signal',erreurs.some(r=>r.section===+t.dataset.index));
    const s=$('#erreurs-section');
    if(s){
      const issues=erreurs.filter(r=>r.section===section);
      s.innerHTML=listeErreurs(issues);
      s.hidden=!issues.length;
    }
  }
}
let travail;
async function rendu(){
  clearTimeout(renduTimer);
  const token=version;
  if(travail?.token===token)return travail.promise;
  const item=copie(d);
  const process=(async()=>{
    try{
      const r=await composer(item);
      if(token!==version)return;
      result=r;painted=token;
      $('#erreurRendu').hidden=true;
      rafraichir(result);
    }catch(e){
      if(token!==version)return;
      painted=token;result=null;rafraichir(null);
      $('#erreurRendu').hidden=false;$('#erreurRendu').textContent=e.message;
    }finally{if(token===version){validite();majChamps();}}
  })();
  travail={token,promise:process};
  return process;
}
function differer(){
  version++;clearTimeout(renduTimer);
  renduTimer=setTimeout(rendu,90);
  majChamps();validite();etat();
}
function sauver(){
  clearTimeout(saveTimer);
  const op=async()=>{
    if(!uid||!modifie)return;
    const id=uid,token=version,doc=copie(d);
    if(painted!==token)await rendu();
    const thumb=token===painted&&result?vignette(result.canvas):undefined;
    await inscrire([{id,d:doc,rev,thumb}]);
    if(uid!==id)return;
    rev++;probleme='';
    if(token===version)modifie=false;
    stocker(id);etat();
  };
  serial=serial.catch(()=>{}).then(op).catch(e=>{probleme=e.message;etat();throw e;});
  return serial;
}
function apres(){
  if(!uid){uid=identifiant();rev=0;}
  modifie=true;probleme='';
  differer();clearTimeout(saveTimer);
  saveTimer=setTimeout(()=>sauver().catch(erreur),550);
}
function changer(key,fn,refresh=false){
  if(groupe!==key||!key||Date.now()-dernier>850){
    historique.push({d:copie(d),section});
    if(historique.length>80)historique.shift();
  }
  const contexteAvant=JSON.stringify(contexte.map(k=>d[k]));
  groupe=key;dernier=Date.now();futur=[];
  fn();
  if(contexteAvant!==JSON.stringify(contexte.map(k=>d[k]))){
    if(d.typeTarif==='COÛT'&&d.cout||['montant','financement','reserve','emphasis'].some(k=>k in d.custom))d.revoir=true;
  }
  apres();
  if(refresh)afficherSection(section,true);
}
function historiqueVers(de,vers){
  if(!de.length)return;
  vers.push({d:copie(d),section});
  const old=de.pop();d=old.d;
  apres();entete();afficherSection(old.section,section===old.section);
}
async function charger(doc,id=null,revision=0,nouveau=false){
  clearTimeout(saveTimer);clearTimeout(renduTimer);
  uid=id;rev=revision;d=copie(doc);historique=[];futur=[];groupe='';probleme='';modifie=false;
  result=null;version++;vue='editeur';section=0;
  lib.hidden=true;$('#editeur').hidden=false;$('#apercu').classList.remove('plein');
  initApercu();barre();entete();afficherSection(0);rafraichir(null);echelle('fit');
  if(nouveau){apres();await sauver();}
  else{stocker(uid);await rendu();}
}
async function creer(doc){
  await sauver();
  await charger(doc,identifiant(),0,true);
}
async function renommer(){
  dialogue('Renommer la fiche',entree('Nom dans la bibliothèque','nom',nomFiche(d),{attr:'autofocus'})+note('Ce nom reste dans la bibliothèque. L’intitulé imprimé se modifie dans Général.'),'Renommer',async()=>{
    const s=$('#f-nom').value.trim();if(!s)throw Error('Indiquez un nom.');
    changer('',()=>d.nom=s);entete();await sauver();
  });
}
function optionsFiche(){
  return btn('renommer','editer','Renommer')+btn('enregistrer','sauver','Enregistrer maintenant')+btn('dupliquer','copie','Dupliquer')+
    btn('portable','exporter','Sauvegarde portable')+btn('restaurer','importer','Restaurer une sauvegarde')+'<hr>'+
    btn('coin','photo','Gestion des logos')+btn('reset','reset','Revenir au modèle initial')+(uid?btn('supprimer','supprimer','Supprimer la fiche','supprimer'):'');
}
function etatDetail(){
  const p=result?.problemes;
  dialogue(p?.length?'Points à corriger':'État de la fiche',p?.length?listeErreurs(p):!result?note($('#erreurRendu').textContent||'Composition en cours…','danger'):
    `<p>Aucun débordement. Les cinq polices sont chargées.</p>${['titre','publics','objectifs','resume'].map((k,i)=>{
      const m=mesure(result.journal,k);return `<p class="ligne"><b>${['Titre','Public','Objectifs','Résumé'][i]}</b><span>${m.n} ligne(s) · ${m.libre} px libres</span></p>`;
    }).join('')}${note('Titre et public partagent la hauteur de l’en-tête. Les conditions de financement sont à vérifier séparément.')}`);
}
function brancherPhoto(){
  photo(result);
  const c=$('#cadre');
  if(c.hidden)return;
  glisser(c,(x,y)=>bougerPhoto(x*797/c.clientWidth,y*796/c.clientHeight));
  c.onwheel=e=>{e.preventDefault();bougerPhoto(0,0,d.photo.zoom+(e.deltaY<0?.08:-.08));};
  c.onkeydown=e=>{
    const v={ArrowUp:[0,-5],ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowDown:[0,5]}[e.key];
    if(v){e.preventDefault();bougerPhoto(...v);}
  };
}
function bougerPhoto(dx,dy,z){
  if(!result||!d.photo)return;
  changer('cadrage',()=>cadrer(d,result.image,dx,dy,z));
  photoDirecte(d,result);
}
async function importerPhoto(file){
  if(!file)return;
  const token=version;
  const p={fichier:file,dx:0,dy:0,zoom:1,taillePlacee:false};
  await decoder(p);
  if(version!==token)throw Error('La fiche a changé. Sélectionnez à nouveau la photo.');
  changer('',()=>d.photo=p,true);await rendu();
  message('Photo intégrée');
}


function apercuImport(){
  const o=analyser($('#json').value);
  const c=$('#controleImport');
  const absent=o.absents.length?note('Champs absents ou vides, valeurs existantes conservées · '+o.absents.join(', ')):'';
  const warning=o.erreurs.length?note(o.erreurs.map(html).join('<br>'),'attention'):'';
  const choix=Object.entries(o.ok).map(([k,v])=>{
    const recap=k==='professions'?v.map(p=>professions[p]).join(', '):Array.isArray(v)?v.map(p=>p.texte).join('\n'):typeof v==='boolean'?(v?'Oui':'Non'):v;
    return `<label class="revision"><input type="checkbox" checked data-import="${k}"><span><b>${importables[k]}</b>${html(recap)}</span></label>`;
  }).join('');
  c.innerHTML=warning+absent+(choix?'<h3>Champs à remplacer</h3>'+choix:note('Aucun champ compatible.','danger'));
  c.donnees=o.ok;
  $('[data-act=confirmer]',modale).disabled=!choix;
  c.scrollIntoView({block:'nearest'});
}
function importJSON(){
  dialogue('Importer depuis ChatGPT',`<p>Collez un JSON ou choisissez un fichier. Vous pourrez sélectionner les champs à remplacer.</p>
    <div class="ligne gauche">${btn('fichier-json','dossier','Ouvrir un JSON','secondaire compact')+btn('prompt','copie','Copier le prompt','lien')}
    <input id="json-file" type="file" accept=".json,application/json" hidden></div>
    <textarea id="json" aria-label="Contenu JSON" spellcheck="false" rows="7" placeholder='{"version": 1, "titre": "…", "objectifs": ["…"]}'></textarea>
    ${btn('analyser','valider','Vérifier le contenu','secondaire')}<div id="controleImport"></div>`,'Appliquer la sélection',()=>{
    const checked=$$('[data-import]:checked',modale);
    if(!checked.length)throw Error('Sélectionnez au moins un champ.');
    const data=$('#controleImport').donnees;
    changer('',()=>{
      for(const el of checked){
        const key=el.dataset.import;
        set(key,data[key]);
        if(key==='cout')d.grasCout=[];
      }
    },true);
    entete();message('Import appliqué · Ctrl+Z pour annuler');
  },{large:true});
  $('[data-act=confirmer]',modale).disabled=true;
  const reset=()=>{
    $('#controleImport').replaceChildren();$('#err-dialogue').textContent='';
    $('[data-act=confirmer]',modale).disabled=true;
  };
  $('#json').oninput=reset;
  $('#json-file').onchange=async e=>{
    if(!e.target.files[0])return;
    reset();
    try{$('#json').value=await e.target.files[0].text();apercuImport();}
    catch(e){$('#err-dialogue').textContent=e.message;}
  };
}
function collerObjectifs(){
  let ps;
  dialogue('Coller plusieurs objectifs',`<p>Un objectif par ligne. Les puces et la numérotation seront retirées.</p>
    <textarea id="blocObj" aria-label="Liste des objectifs" rows="9" autofocus></textarea>
    <label class="check"><input type="checkbox" id="remplacer">Remplacer la liste existante</label>`,'Intégrer les objectifs',()=>{
    const rows=(ps??$('#blocObj').value.split('\n').map(marque)).map(nettoyerPuce).filter(p=>p.texte);
    if(!rows.length)throw Error('Collez au moins un objectif.');
    changer('',()=>d.objectifs=$('#remplacer').checked?rows:[...d.objectifs,...rows],true);
  });
  const a=$('#blocObj');
  a.oninput=()=>ps=null;
  a.onpaste=e=>{
    if(a.value&&a.selectionEnd-a.selectionStart!==a.value.length)return;
    e.preventDefault();ps=pressePapier(e.clipboardData);
    a.value=ps.map(p=>p.texte).join('\n');
  };
}
async function sauvegardePortable(documents,filename){
  const fichier=await sauvegarde(documents);
  telecharger(fichier,(nettoyerNom(filename)||'Fiches')+'.graad.json');
  message('Sauvegarde portable téléchargée');
}
function restaurer(){
  let fiches;
  dialogue('Restaurer une sauvegarde',`<p>Choisissez une sauvegarde GRAAD contenant une ou plusieurs fiches. Chaque fiche sera ajoutée en tant que copie.</p>
    <input id="archive" type="file" accept=".json,application/json"><div id="resume-archive"></div>`,'Restaurer',async()=>{
    if(!fiches?.length)throw Error('Choisissez une sauvegarde valide.');
    await sauver();
    const records=[];
    for(const doc of fiches){
      const r=await composer(doc);
      records.push({d:doc,id:identifiant(),rev:0,thumb:vignette(r.canvas)});
    }
    await inscrire(records);
    if(records.length===1)await charger(records[0].d,records[0].id,1);
    else await aller('bibliotheque');
    message('Restauration terminée');
  });
  const action=$('[data-act=confirmer]',modale);
  action.disabled=true;
  $('#archive').onchange=async e=>{
    const f=e.target.files[0];if(!f)return;
    const caption=$('#resume-archive');
    fiches=null;action.disabled=true;
    caption.textContent='Vérification des photos et des contenus…';
    try{
      const data=await relire(f);
      if(e.target.files[0]!==f||!modale.contains(action))return;
      fiches=data;
      caption.innerHTML=`<p>${data.length} fiche(s)</p>`+data.map(d=>`<p>${html(nomFiche(d))}</p>`).join('');
      action.disabled=false;
    }catch(e){caption.innerHTML=note(html(e.message),'danger');}
  };
}
async function exporterFiche(type='leger',nom=nomExport(d)){
  if(busy)return false;
  nom=nettoyerNom(nom);
  if(!nom||nom.length>210)throw Error('Choisissez un nom de fichier valide de 1 à 210 caractères.');
  busy=true;
  const token=version;
  const action=$('[data-act=confirmer]',modale);
  if(action)action.textContent='Génération…';
  validite();
  try{
    await rendu();
    if(token!==version)throw Error('La fiche a changé. Relancez l’export.');
    if(!result||result.problemes.length){etatDetail();return false;}
    const files=await sortie(result,type,nom);
    if(token!==version)throw Error('La fiche a changé. Relancez l’export.');
    telecharger(...files);message('Téléchargement lancé · '+files[1]);
  }finally{busy=false;validite();if(action)action.textContent='Télécharger';}
}
function choixExport(){
  const options=Object.entries(formats).map(([key,[format,res,titre]])=>`<label class="choix-format">
    <input type="radio" name="typeExport" value="${key}" ${key==='leger'?'checked':''}>
    ${ic(key==='png'?'photo':key==='zip'?'dossier':'fichier',24)}
    <div><b>${format} ${res}</b><small>${titre}</small></div></label>`).join('');
  dialogue('Exporter la fiche',`<div class="format-grid">${options}</div>${entree('Nom du fichier','sortie',nomExport(d),{hint:'L’extension sera ajoutée automatiquement.'})}
    <p class="aide">A4 portrait · Les PDF sont des images, le texte ne peut pas être sélectionné.</p>`,'Télécharger',()=>exporterFiche($('input[name=typeExport]:checked').value,$('#f-sortie').value),{icon:'exporter'});
}
const dateFR=n=>new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(n);
function grilleFiches(){
  const normal=s=>s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');
  const items=cartes.filter(t=>normal([t.nom,t.titre,t.reference,t.publics,modes[t.modalite],t.action].join(' ')).includes(normal(recherche.trim())));
  if(tri==='nom')items.sort((a,b)=>a.nom.localeCompare(b.nom,'fr'));
  else if(vue==='bibliotheque')items.sort((a,b)=>tri==='recent'?b.date-a.date:a.date-b.date);
  $('#nombre').textContent=items.length;
  $('#cartes').innerHTML=items.map(t=>{
    const model=t.index!=null;
    return `<article class="carte" data-id="${t.id}">
      <button class="ouvrir" data-act="ouvrir">
       <div class="miniature">${t.thumb?`<img src="${t.thumb}" alt="" loading="lazy">`:ic('fichier',64)}
       ${model?`<span class="badge">${ic('cadenas',13)} Modèle</span>`:''}</div>
       <div class="desc"><div class="meta">${modes[t.modalite]} · ${html(t.reference||'Sans référence')}</div>
       <h3>${html(t.nom)}</h3><span class="lignes-carte">${html(t.titre||'Sans intitulé')}</span>
       <small>${html(t.publics||'Public à préciser')}</small></div></button>
       <div class="bas-carte">${model?btn('ouvrir','copie','Utiliser ce modèle','lien'):`<small>${dateFR(t.date)}</small>${btn('menu-carte','menu','','','Actions de la fiche')}`}</div>
      </article>`;
  }).join('')||`<div class="aucun">${ic('dossier',42)}<h2>${cartes.length?'Aucun résultat':'Votre bibliothèque est vide'}</h2>
  <p>${cartes.length?'Essayez une autre recherche.':'Créez une fiche ou partez d’un modèle existant.'}</p>${cartes.length?'':btn('modeles','grille','Parcourir les modèles','primaire')}</div>`;
}
async function aller(dest){
  if(vue===dest&&dest==='editeur')return;
  if(dest!=='editeur')await sauver();
  const model=dest==='modeles';
  if(dest!=='editeur')cartes=model?index.map((m,i)=>({...modele(i),id:m.id,index:i,thumb:'application/donnees/'+m.id+'.webp'})):await catalogue();
  vue=dest;barre();lib.hidden=dest==='editeur';$('#editeur').hidden=!lib.hidden;
  if(lib.hidden)return;
  recherche='';tri='recent';
  lib.innerHTML=`<div class="collection"><div class="ligne"><div><h1>${model?'Modèles':'Bibliothèque'} <span id="nombre"></span></h1>
   <p>${model?'Choisissez un modèle pour créer une copie modifiable.':'Fiches enregistrées dans ce navigateur sur cet appareil.'}</p></div>
   <div class="ligne">${model?'':btn('restaurer','importer','Restaurer','secondaire')+btn('backup','exporter','Tout sauvegarder','secondaire','Sauvegarder la bibliothèque',cartes.length?'':'disabled')}</div></div>
   <div class="ligne filtre"><label>${ic('chercher')}<input type="search" id="recherche" aria-label="Rechercher" placeholder="Rechercher un titre, un public, une référence…"></label>
   <select id="tri" aria-label="Trier les fiches"><option value="recent">${model?'Ordre des modèles':'Dernières modifications'}</option>
   <option value="nom">Nom de A à Z</option>${model?'':'<option value="ancien">Les plus anciennes</option>'}</select></div>
   <div id="cartes"></div></div>`;
  grilleFiches();lib.scrollTop=0;
  $('#recherche').oninput=e=>{recherche=e.target.value;grilleFiches();};
  $('#tri').onchange=e=>{tri=e.target.value;grilleFiches();};
}
async function supprimer(id,nom,revision){
  confirmer('Supprimer cette fiche ?',`« ${nom} » sera définitivement retirée de la bibliothèque de ce navigateur.`,'Supprimer',async()=>{
    clearTimeout(saveTimer);
    await sauver();
    await inscrire([{id,rev:id===uid?rev:revision,supprimer:true}]);
    if(id===uid)await charger(modele(0));
    if(afficherBibliotheque||vue==='bibliotheque')await aller('bibliotheque');
    message('Fiche supprimée');
  });
}
async function carteAction(act,id,btnEl){
  const row=cartes.find(t=>t.id===id);
  if(row.index!=null)return creer(modele(row.index));
  if(act==='menu-carte'){
    menu(btnEl,`<div data-id="${id}">${btn('ouvrir','editer','Ouvrir')+btn('nom-carte','fichier','Renommer')+btn('copie-carte','copie','Dupliquer')+btn('archive-carte','exporter','Sauvegarde portable')+btn('sup-carte','supprimer','Supprimer','supprimer')}</div>`);
    return;
  }
  const doc=await ouvrir(id);
  if(!doc)throw Error('Cette fiche n’existe plus. Rouvrez la bibliothèque.');
  if(act==='ouvrir')return charger(doc.d,id,doc.rev);
  if(act==='sup-carte')return supprimer(id,row.nom,doc.rev);
  if(act==='copie-carte')return creer({...doc.d,nom:row.nom+' · Copie'});
  if(act==='archive-carte')return sauvegardePortable([doc.d],row.nom);
  if(act==='nom-carte')dialogue('Renommer la fiche',entree('Nom dans la bibliothèque','nom',row.nom,{attr:'autofocus'}),'Renommer',async()=>{
    const nom=$('#f-nom').value.trim();if(!nom)throw Error('Indiquez un nom.');
    doc.d.nom=nom;await inscrire([doc]);
    if(uid===id){d.nom=nom;rev=doc.rev+1;entete();}
    await aller('bibliotheque');
  });
}


function detailBareme(){
  const c=calcul(d);
  dialogue('Détail du financement',budget(d).replace(/<button.*?<\/button>/s,'')+
    (c.valeurs??[]).map(v=>`<p><b>${html(v.nom)}</b><br>PS · ${euro(v.ps)} &nbsp; ODPC · ${euro(v.odpc)}<br>${d.msu?'MSU initiale hors quota':'Quota annuel de référence · '+v.quota+' h'}</p>`).join('')+
    note('Seule l’indemnité PS est proposée sur la fiche. Ces montants théoriques dépendent du conventionnement, des droits disponibles et des conditions de l’action. Aucune prise en charge intégrale n’est présumée.')+
    `<small>${grille.revision} · calcul en minutes et centimes.</small>`);
}
function aide(){
  dialogue('Utiliser les fiches mémo',`<p>Commencez par un modèle ou une fiche vierge. Les modifications créent une copie dans la bibliothèque de ce navigateur.</p>
    <p>Le bouton Exporter lance le PDF commercial. Sa flèche propose la HD, le PNG, le ZIP et le nom du fichier. Cliquez sur l’état de l’aperçu pour retrouver les points à corriger.</p>
    <div class="raccourcis">${[['Ctrl+S','Enregistrer'],['Ctrl+Z / Ctrl+Y','Annuler / Rétablir'],['Ctrl+B','Mettre en gras'],['Ctrl+V','Coller une image dans Photo'],['Échap','Quitter le plein écran']].map(([k,t])=>`<p class="ligne"><kbd>${k}</kbd>${t}</p>`).join('')}</div>
    ${note('La suppression des données du navigateur peut effacer les fiches. Utilisez régulièrement « Sauvegarde portable » dans le menu …')}
    <div class="ligne"><a href="application/guide.html" target="_blank" rel="noopener">Guide utilisateur</a>${btn('prompt','copie','Copier le prompt ChatGPT','lien')}</div>`);
}
async function promptChat(){
  const r=await fetch('application/donnees/prompt.txt');
  if(!r.ok)throw Error('Prompt indisponible.');
  const t=await r.text();
  try{await navigator.clipboard.writeText(t);$('#err-dialogue').textContent='Prompt copié.';}
  catch{
    const textarea=document.createElement('textarea');textarea.value=t;textarea.rows=7;
    $('.mod-content',modale).append(textarea);textarea.select();
    $('#err-dialogue').textContent='Appuyez sur Ctrl+C pour copier.';
  }
}
function focusCle(key){
  let el=document.getElementById('f-'+key);
  if(key==='objectifs')el=$('.obj-text')||$('[data-act=ajouter]');
  if(key==='photo')el=$('#depot');
  if(!el&&['format','duree','tarif','inscriptions','mentions','objectifsTitre','resumeTitre'].includes(key)){
    const ref={format:'intituleFormat',duree:'texteDuree',tarif:d.typeTarif==='INDEM'?'montant':'cout',
      inscriptions:'commun.inscription',mentions:'commun.legales.0',objectifsTitre:'commun.titreObjectifs',resumeTitre:'commun.titreResume'};
    el=document.getElementById('f-'+ref[key]);
  }
  if(!el)return;
  const detail=el.closest('details');if(detail)detail.open=true;
  el.scrollIntoView({block:'center'});el.focus({preventScroll:true});
}
async function traiter(b){
  const k=b.dataset.act;
  if(!k||k==='confirmer')return;
  if(k!=='options'&&k!=='menu-carte')$('#menu').hidden=true;
  if(b.closest('[data-id]'))return carteAction(k,b.closest('[data-id]').dataset.id,b);
  if(['editeur','bibliotheque','modeles'].includes(k))return aller(k);
  if(['plein','fullscreen','plus','moins','fit','cent'].includes(k))return echelle(k);
  if(k==='fermer')return fermer();
  if(k==='aide')return aide();
  if(k==='prompt')return promptChat();
  if(k==='nouvelle')return creer(vierge());
  if(k==='coin')return gererCoin(async()=>{version++;await rendu();});
  if(k==='options')return menu(b,optionsFiche());
  if(k==='renommer')return renommer();
  if(k==='enregistrer'){
    if(!uid)apres();await sauver();message('Fiche enregistrée dans la bibliothèque');return;
  }
  if(k==='dupliquer'){
    const doc=copie(d);doc.nom=nomFiche(doc)+' · Copie';
    if(probleme){clearTimeout(saveTimer);await charger(doc,identifiant(),0,true);}
    else await creer(doc);
    return message('Copie créée');
  }
  if(k==='supprimer')return supprimer(uid,nomFiche(d),rev);
  if(k==='reset')return confirmer('Réinitialiser la fiche ?','Le contenu actuel sera remplacé par le modèle de départ ou une fiche vierge. Vous pourrez annuler cette opération.','Réinitialiser',()=>{
    const i=index.findIndex(x=>x.id===d.modele);
    changer('',()=>d={...(i<0?vierge():modele(i)),nom:d.nom},true);entete();
  });
  if(k==='portable')return sauvegardePortable([d],nomFiche(d));
  if(k==='restaurer')return restaurer();
  if(k==='backup'){
    const all=await ouvrir();
    if(!all.length)throw Error('La bibliothèque est vide.');
    return sauvegardePortable(all.map(r=>r.d),'GRAAD-bibliotheque-'+new Date().toISOString().slice(0,10));
  }
  if(k==='undo')return historiqueVers(historique,futur);
  if(k==='redo')return historiqueVers(futur,historique);
  if(k==='rubrique')return afficherSection(+b.dataset.index);
  if(k==='precedent'||k==='suivant')return afficherSection(section+(k==='suivant'?1:-1));
  if(k==='etat'){await rendu();return etatDetail();}
  if(k==='corriger'){
    const {section:dest,focus}=b.dataset;
    fermer();
    if($('#apercu').classList.contains('plein'))echelle('fullscreen');
    if(+dest!==section)afficherSection(+dest);
    focusCle(focus);return;
  }
  if(k==='exporter')return exporterFiche();
  if(k==='exports')return choixExport();
  if(k==='import')return importJSON();
  if(k==='fichier-json')return $('#json-file').click();
  if(k==='analyser'){$('#err-dialogue').textContent='';return apercuImport();}
  if(k==='auto')return changer('',()=>{
    delete d.custom[b.dataset.auto];
    if(d.typeTarif==='INDEM'&&!['montant','financement','reserve','emphasis'].some(x=>x in d.custom))d.revoir=false;
  },true);
  if(k==='bareme')return detailBareme();
  if(k==='verifier-finance')return changer('',()=>d.revoir=false,true);
  if(k==='coller-obj')return collerObjectifs();
  if(k==='ajouter'){
    changer('',()=>d.objectifs.push(paragraphe()),true);
    return focusCle('objectif'+(d.objectifs.length-1));
  }
  if(['monter','descendre','retirer'].includes(k)){
    const i=+b.closest('[data-idx]').dataset.idx;
    if(k==='retirer'){
      const remove=()=>changer('',()=>d.objectifs.splice(i,1),true);
      return d.objectifs[i].texte?confirmer('Retirer cet objectif ?',d.objectifs[i].texte,'Retirer',remove):remove();
    }
    const j=i+(k==='monter'?-1:1);
    changer('',()=>{const t=d.objectifs;[t[i],t[j]]=[t[j],t[i]];},true);
    return focusCle('objectif'+j);
  }
  if(k==='gras'||k==='effacer-gras'){
    groupe='';
    const key=b.dataset.editor,el=$('#f-'+key);
    el.focus();
    if(k==='gras'){document.execCommand('bold');groupe='';return;}
    const range=document.createRange(),selection=window.getSelection();
    if(selection.isCollapsed){range.selectNodeContents(el);selection.removeAllRanges();selection.addRange(range);}
    document.execCommand('removeFormat');groupe='';return;
  }
  if(k==='parcourir')return $('#f-photo').click();
  if(k==='supprimer-photo')return confirmer('Supprimer la photo ?','La photo et son cadrage seront retirés de la fiche.','Supprimer',()=>changer('',()=>d.photo=null,true));
  if(k==='p-plus'||k==='p-moins')return bougerPhoto(0,0,d.photo.zoom+(k==='p-plus'?.1:-.1));
  if(k==='p-reset')return changer('',()=>{
    const base=index.findIndex(t=>t.id===d.modele);
    const original=base<0?null:modele(base).photo;
    if(original&&original.source===d.photo.source)d.photo=original;
    else Object.assign(d.photo,{zoom:1,dx:0,dy:0,taillePlacee:false});
  },true);
}
function signal(e){
  if(modale.open)$('#err-dialogue').textContent=e.message;
  else erreur(e);
}
document.addEventListener('pointerdown',e=>{
  if(e.target.closest('.rich-bar'))e.preventDefault();
});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(b&&!b.disabled)traiter(b).catch(signal);
  const el=$('#professions');if(el&&!el.contains(e.target))el.open=false;
});
racine.addEventListener('input',e=>{
  const el=e.target,k=el.dataset.k,r=el.dataset.rich;
  const isole=e.inputType?.startsWith('format')||e.inputType==='insertFromPaste'||e.inputType==='insertParagraph'||e.data?.length>1||el.type==='checkbox'||el.tagName==='SELECT';
  if(isole)groupe='';
  if(el.id==='zoomPhoto'){bougerPhoto(0,0,Number(el.value));return;}
  if(el.dataset.prof){
    changer('professions',()=>d.professions=$$('[data-prof]:checked').map(q=>q.dataset.prof));return;
  }
  if(k){
    const val=el.type==='checkbox'?el.checked:el.value;
    changer(k,()=>set(k,val),el.tagName==='SELECT'||el.type==='checkbox');
    if(k==='titre'&&!d.nom)entete();
  }else if(r){
    const ps=depuisDOM(el);
    changer(r,()=>{
      if(r==='resume')d.resume=ps;
      else if(r==='cout'){const p=fusion(ps);d.cout=p.texte;d.grasCout=p.gras;}
      else d.objectifs[+el.closest('[data-idx]').dataset.idx]=fusion(ps);
    });
  }
  if(isole)groupe='';
});
racine.addEventListener('focusout',()=>groupe='');
racine.addEventListener('change',e=>{
  if(e.target.id==='f-photo')importerPhoto(e.target.files[0]).catch(signal);
});
racine.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target.dataset.rich&&e.target.dataset.rich!=='resume'){
    e.preventDefault();
    if(e.target.classList.contains('obj-text')){
      const i=+e.target.closest('[data-idx]').dataset.idx;
      changer('',()=>d.objectifs.splice(i+1,0,paragraphe()),true);
      focusCle('objectif'+(i+1));
    }
  }
  if(e.key==='Enter'&&e.target.tagName==='TEXTAREA'&&e.target.dataset.k)e.preventDefault();
});
document.addEventListener('paste',e=>{
  if(modale.open||vue!=='editeur')return;
  groupe='';queueMicrotask(()=>groupe='');
  const data=e.clipboardData;
  if(data.files.length&&section===5){e.preventDefault();importerPhoto(data.files[0]).catch(signal);return;}
  const el=e.target.closest('[data-rich]');
  if(el){
    e.preventDefault();
    const ps=pressePapier(data);
    if(el.classList.contains('obj-text')){
      const rows=ps.map(nettoyerPuce).filter(p=>p.texte);
      if(!rows.length)return;
      if(rows.length===1)return inserer(rows);
      const i=+el.closest('[data-idx]').dataset.idx;
      const replace=!d.objectifs[i].texte||window.getSelection().toString().trim()===d.objectifs[i].texte.trim();
      changer('',()=>d.objectifs.splice(replace?i:i+1,replace?1:0,...rows),true);
      message('Objectifs intégrés · Ctrl+Z pour annuler');return;
    }
    inserer(el.dataset.rich==='cout'?[fusion(ps)]:ps);return;
  }
  if(e.target.tagName==='TEXTAREA'&&e.target.dataset.k){
    e.preventDefault();document.execCommand('insertText',false,data.getData('text/plain').replace(/[\r\n]+/g,' '));
  }
});
document.addEventListener('dragover',e=>{
  if(e.dataTransfer.types.includes('Files')){
    e.preventDefault();$('#depot')?.classList.add('survol');
  }
});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('#depot')?.classList.remove('survol');});
document.addEventListener('drop',e=>{
  e.preventDefault();$('#depot')?.classList.remove('survol');
  if(e.dataTransfer.files.length&&vue==='editeur'&&!modale.open){
    if(section!==5)afficherSection(5);
    importerPhoto(e.dataTransfer.files[0]).catch(signal);
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!modale.open&&$('#apercu').classList.contains('plein'))echelle('fullscreen');
  if(!(e.ctrlKey||e.metaKey)||modale.open||vue!=='editeur')return;
  const key=e.key.toLowerCase();
  if(key==='b'&&e.target.dataset.rich){e.preventDefault();groupe='';document.execCommand('bold');groupe='';}
  if(['z','y','s'].includes(key)){
    e.preventDefault();
    if(key==='s')traiter($('#sauvegarde')).catch(signal);
    else if(key==='y'||e.shiftKey)historiqueVers(futur,historique);
    else historiqueVers(historique,futur);
  }
});
window.addEventListener('beforeunload',e=>{
  if(modifie){e.preventDefault();e.returnValue='';}
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&modifie)sauver().catch(signal);
});
async function demarrer(){
  await initialiserCoin();
  let last;
  try{
    const id=localStorage.getItem('graad-memo-v1-derniere');
    if(id)last=await ouvrir(id);
  }catch(e){erreur(e);}
  if(last)await charger(last.d,last.id,last.rev);
  else await charger(modele(0));
  $('#attente').hidden=true;
}
demarrer().catch(e=>{$('#attente').textContent='Impossible de démarrer. '+e.message;});
