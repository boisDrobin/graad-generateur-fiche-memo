import {chartePour} from '../moteur/organismes.js';

export const rubriques=['Général','Formation','Financement','Objectifs','Résumé','Photo'];
export const actions={'FC':'Formation continue','EPP-AC':'EPP · Audit clinique','PI-AC':'Programme intégré · Audit clinique',
  'EPP-VC':'EPP · Vignettes cliniques','PI-VC':'Programme intégré · Vignettes cliniques'};
export const modes={CV:'Classe virtuelle',EL:'E-learning'};
export const badges={CV:'Classe virtuelle',DPC:'Formation continue DPC',PI:'Programme intégré',AC:'Audit clinique EPP'};
export const json=async path=>{
  const r=await fetch(path+(document.documentElement.dataset.ressources||''));
  if(!r.ok)throw Error('Fichier indisponible — '+path);
  return r.json();
};
export const [commun,index,grille]=await Promise.all(['temoins/commun.json','temoins/index.json','application/donnees/forfaits-2026.json'].map(json));
export const sources=await Promise.all(index.map(m=>json('temoins/'+m.id+'.json')));
const coordonnees={ 'GRAAD Santé':commun };
if(index.some(m=>m.organisme==='AFMC'))coordonnees.AFMC=await json('assets/afmc/coordonnees.json');
export const professions=Object.fromEntries(Object.entries(grille.professions).map(([k,p])=>[k,p.nom]));
export const choixPhoto=new Set(sources.map(d=>d.photo.source));
// Le catalogue fournit des textes et des visuels. Il ne valide aucun droit à financement.
const initiale=(s,i)=>s.msu===true||index[i].id==='MIXTE_CV_FC_16H_003_XXX';
function exemple(d,msu=d.msu&&d.action==='FC'){
  return sources.find((s,i)=>(index[i].organisme??'GRAAD Santé')===(d.organisme??'GRAAD Santé')&&s.financeur===d.financeur&&s.modalite===d.modalite&&
    (s.action==='PI'?'PI-AC':s.action)===d.action&&initiale(s,i)===msu);
}
export const offreMSU=d=>d.action==='FC'&&!!exemple(d,true);
if(sources.some(s=>s.macaron==='VC'))badges.VC='Vignettes cliniques EPP';
if(sources.some(s=>s.macaron==='FIFPL'))badges.FIFPL='Formation continue FIF PL';
export const sansMacaronVC=d=>d.action.endsWith('VC')&&!exemple(d);
export const champsAuto=['labelReference','pastille','macaron','intituleFormat','descriptionFormat','texteDuree','descriptionDuree','montant','financement','reserve','emphasis'];
export const contexte=['financeur','action','heures','jours','professions','modalite','msu','annee','heuresFC','heuresEPP'];
export const euro=c=>c==null?'—':(c/100).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' €';
export const decimal=s=>Number(String(s??'').trim().replace(',','.'));
export function minutes(s){
  const n=decimal(s)*60;
  return n>0 && Number.isSafeInteger(Math.round(n)) && Math.abs(n-Math.round(n))<1e-6?Math.round(n):null;
}
export function centimes(s){
  const t=String(s).trim();
  return /^\d+(?:[.,]\d{1,2})?$/.test(t)&&Number.isSafeInteger(Math.round(decimal(s)*100))?Math.round(decimal(s)*100):null;
}
export const arrondir=s=>String(s).replace('.',',');
export const compter=t=>Array.from(t.replace(/[\n\r]/g,'')).length;
export const total=ps=>ps.reduce((s,p)=>s+compter(p.texte),0);
export const paragraphe=(texte='')=>({texte,gras:[]});
export function vierge(organisme='GRAAD Santé'){
  return {organisme,nom:'',titre:'',publics:'',professions:[],reference:'',financeur:'DPC',action:'FC',modalite:'CV',heures:'',jours:'',
    annee:String(new Date().getFullYear()),msu:false,heuresFC:'',heuresEPP:'',sigle:'',numeroCourt:'',code:'',typeTarif:'INDEM',
    cout:'',grasCout:[],phrase:'Recevez jusqu’à {montant} d’indemnités',labelFormat:'FORMAT',labelDuree:'DURÉE',labelPublic:'Publics concernés',
    commun:structuredClone(coordonnees[organisme]),composition:{},custom:{},objectifs:[],resume:[paragraphe()],photo:null,modele:'',revoir:false};
}
// Grille en centimes et temps en minutes. Aucun droit individuel déduit du barème.
export function calcul(d){
  const non=motif=>({ps:null,odpc:null,motif});
  if(d.financeur!=='DPC')return non('FIF PL · renseignez la prise en charge manuellement.');
  if(String(d.annee)!==String(grille.annee))return non('Aucune grille validée pour ce millésime.');
  if(!d.professions.length)return non('Sélectionnez une profession pour estimer les montants.');
  if(!minutes(d.heures))return non('Renseignez une durée valide.');
  if(d.msu && (d.action!=='FC'||d.modalite!=='CV'||d.professions.join()!=='medecins'))return non('Cas MSU hors du périmètre documenté.');
  if(sansMacaronVC(d) || (d.action==='EPP-AC'&&d.modalite==='CV'))return non('Combinaison non documentée.');
  let parts=[[d.action==='FC'?'fc':'epp',minutes(d.heures)]];
  if(d.action.startsWith('PI')){
    const fc=minutes(d.heuresFC),epp=minutes(d.heuresEPP);
    if(!fc||!epp||fc+epp!==minutes(d.heures))return non('Ventilez la durée entre FC et EPP pour obtenir le total indiqué.');
    parts=[['pi_fc',fc],['pi_epp_gdr',epp]];
  }
  const valeurs=[];
  for(const p of d.professions){
    const metier=grille.professions[p];
    if(!metier?.[d.modalite])return non('Profession sans barème disponible.');
    if(!d.msu&&minutes(d.heures)>metier.quota*60)return non('Durée supérieure au quota annuel de la grille. Vérifiez le financement.');
    let ps=0,odpc=0;
    for(const [type,minutesPart] of parts){
      const taux=metier[d.modalite][type];
      if(!taux || taux.odpc==null)return non('Forfait non documenté.');
      ps+=(taux.ps??0)*minutesPart;
      odpc+=taux.odpc*minutesPart;
    }
    if(ps%60||odpc%60)return non('Arrondi nécessaire. Confirmez le montant manuellement.');
    valeurs.push({ps:ps/60,odpc:odpc/60,quota:metier.quota,nom:metier.nom});
  }
  const premier=valeurs[0];
  if(valeurs.some(v=>v.ps!==premier.ps||v.odpc!==premier.odpc))return {...non('Montants différents selon la profession. Vérifiez le montant à afficher.'),valeurs};
  return {...premier,valeurs,motif:d.msu?'MSU initiale · hors quota.':premier.ps===0?'Aucune indemnité PS prévue. Vérifiez séparément le coût.':'Estimation avant vérification des droits.'};
}
export function suggestions(d){
  const cv=d.modalite==='CV',fif=d.financeur==='FIF PL';
  const ex=exemple(d),connu=!!ex;
  const estimation=calcul(d);
  const duree=d.organisme==='AFMC'?sources.find((s,i)=>index[i].organisme==='AFMC'&&s.modalite===d.modalite&&(!cv||s.jours===Number(d.jours))):null;
  return {
    labelReference:fif?'Référence NACPRO':'Référence DPC',pastille:cv?'CLASSE VIRTUELLE':'100% E-LEARNING',
    macaron:connu?ex.macaron:'',intituleFormat:connu?ex.intituleFormat:'',descriptionFormat:connu?ex.descriptionFormat:'',
    texteDuree:minutes(d.heures)?arrondir(d.heures)+' heure'+(decimal(d.heures)>1?'s':''):'',
    descriptionDuree:duree?.descriptionDuree??(!cv?sources[1].descriptionDuree:Number(d.jours)===1?sources[0].descriptionDuree:Number(d.jours)===2?sources[2].descriptionDuree:''),
    montant:estimation.ps>0?arrondir(estimation.ps/100):'',
    financement:connu?ex.tarif.financement:'',reserve:connu?ex.tarif.reserve:'',emphasis:connu?ex.tarif.emphasis:''
  };
}
export function modele(i){
  const src=structuredClone(sources[i]),{id,nom}=index[i],pieces=id.split('_');
  const d={...vierge(index[i].organisme),modele:id,nom,titre:src.titre,publics:src.publics,financeur:src.financeur,reference:src.reference,
    heures:String(src.heures),jours:String(src.jours??''),annee:'2026',msu:initiale(src,i),professions:src.professions??[pieces[0]==='KINE'?'masseurs_kinesitherapeutes':'medecins'],
    sigle:pieces[0],numeroCourt:pieces[4],code:pieces[5]||'',action:src.action==='PI'?'PI-AC':src.action,modalite:src.modalite,
    typeTarif:src.tarif.libelle,photo:src.photo,objectifs:src.objectifs,resume:src.resume,composition:src.composition};
  if(index[i].generique)d.sigle=d.numeroCourt=d.code='';
  if(src.tarif.libelle==='COÛT'){d.cout=src.tarif.texte;d.grasCout=src.tarif.gras??[];}
  const props=suggestions(d);
  for(const key of champsAuto){
    const val=key==='montant'?(src.tarif.centimes==null?'':arrondir(src.tarif.centimes/100)):src[key]??src.tarif[key];
    if(val!=null&&val!==props[key])d.custom[key]=val;
  }
  return d;
}
export const valeurs=d=>({...suggestions(d),...d.custom});
export const nomFiche=d=>d.nom.trim()||d.titre.trim()||'Nouvelle fiche';
export const codeAction=d=>d.action==='PI-AC'?'PI':d.action;
export const nettoyerNom=s=>s.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').replace(/[. ]+$/g,'').replace(/^(con|nul|prn|aux|com\d|lpt\d)(\.|$)/i,'_$1$2');
export function nomExport(d){
  const sigle=d.sigle.trim()||d.professions.length>1&&'MIXTE'||d.publics.trim().split(/\s+/)[0]||'GRAAD';
  return nettoyerNom([sigle.toUpperCase(),d.modalite,codeAction(d),d.heures&&d.heures+'H',d.numeroCourt||d.reference,d.code].filter(Boolean).join('_').replace(/\s+/g,'_'));
}
export function pourRendu(d,image){
  const a=valeurs(d),indem=d.typeTarif==='INDEM';
  const source=sources[index.findIndex(m=>m.id===d.modele)];
  const placement=source?.placement&&{...source.placement};
  const montant=centimes(a.montant);
  // Les dimensions relevées sur les originaux ne contraignent pas les nouvelles saisies.
  if(placement){
    if(source.titre!==d.titre)delete placement.largeurTitre;
    if(source.tarif.centimes!==montant||source.tarif.texte!==d.phrase)delete placement.largeurSurlignage;
    if(source.objectifs.length!==d.objectifs.length||source.objectifs.some((p,i)=>p.texte!==d.objectifs[i].texte))
      delete placement.decalagesPuces;
  }
  const tarif={libelle:d.typeTarif,centimes:montant,texte:indem?(montant==null?'':d.phrase):d.cout,
    financement:a.financement,reserve:a.reserve,emphasis:a.emphasis,gras:indem?[]:d.grasCout};
  const objectifs=d.objectifs.filter(p=>p.texte.trim()).map(p=>{
    // La préférence de césure du document cesse de s’appliquer à tout objectif modifié.
    if(placement?.cesureInterneObjectifs&&source.objectifs.some(o=>o.texte===p.texte&&JSON.stringify(o.gras)===JSON.stringify(p.gras)))
      return {...p,cesureInterne:true};
    return p;
  });
  return {...d,...a,placement,macaron:badges[a.macaron]?a.macaron:'CV',tarif,photo:{...d.photo,source:image},objectifs};
}
export const parZone={reference:0,publics:0,titre:0,pastille:1,duree:1,format:1,tarif:2,objectifs:3,resume:4,inscriptions:0,mentions:0,objectifsTitre:3,resumeTitre:4};
export const zones={reference:'Référence',titre:'Titre',publics:'Public cible',pastille:'Titre et public',duree:'Durée',format:'Format',tarif:'Financement',objectifs:'Objectifs',resume:'Résumé',inscriptions:'Inscriptions',mentions:'Pied de page',objectifsTitre:'Titre des objectifs',resumeTitre:'Titre du résumé'};
export function controles(d,j){
  const a=valeurs(d),erreurs=[];
  function ajouter(section,texte,cle,dep=false){erreurs.push({section,texte,cle,dep});}
  const manque=(section,cle,nom,s)=>{if(!s?.trim())ajouter(section,nom+' à renseigner.',cle);};
  manque(0,'titre','Intitulé',d.titre);manque(0,'publics','Public cible',d.publics);
  manque(0,'reference','Référence',d.reference);manque(0,'labelReference','Libellé de la référence',a.labelReference);
  if(!minutes(d.heures))ajouter(1,'Durée positive en heures requise.','heures');
  if(d.modalite==='CV'&&d.jours&&(!Number.isInteger(+d.jours)||+d.jours<1))ajouter(1,'Nombre de journées invalide.','jours');
  if(d.action==='EPP-AC'&&d.modalite==='CV'&&!exemple(d))ajouter(1,'Aucun modèle d’audit clinique en classe virtuelle disponible.','action');
  if(sansMacaronVC(d))ajouter(1,'Macaron vignettes cliniques indisponible pour cette action.','action');
  else if(!badges[a.macaron])ajouter(1,'Choisissez le macaron adapté.','macaron');
  if(d.msu&&!offreMSU(d))ajouter(1,'Choisissez une formation continue avec une variante MSU initiale.','msu');
  if(d.msu&&d.financeur==='DPC'&&d.modalite==='CV'&&d.professions.join()!=='medecins'&&
     (d.professions.length||!sources.some((s,i)=>s.msu&&index[i].id===d.modele)))
    ajouter(1,'Vérifiez la profession du modèle MSU initial en classe virtuelle DPC.','msu');
  for(const [k,l] of Object.entries({pastille:'Pastille',intituleFormat:'Intitulé du format',descriptionFormat:'Description du format',texteDuree:'Libellé de durée',descriptionDuree:'Description de durée'}))manque(1,k,l,a[k]);
  if(d.typeTarif==='INDEM'){
    if(centimes(a.montant)==null)ajouter(2,'Indiquez le montant à afficher ou sélectionnez « Coût ».','montant');
    if(d.phrase.split('{montant}').length!==2)ajouter(2,'La phrase doit contenir une fois {montant}.','phrase');
  }else manque(2,'cout','Texte de coût',d.cout);
  manque(2,'financement','Mention du financement',a.financement);
  if(d.revoir)ajouter(2,'Vérifiez les mentions et montants conservés après le changement de contexte.','revoir');
  if(!d.objectifs.length||d.objectifs.some(p=>!p.texte.trim()))ajouter(3,'Complétez les objectifs vides ou retirez-les.','objectifs');
  if(!d.resume.some(p=>p.texte.trim()))ajouter(4,'Résumé à renseigner.','resume');
  if(!d.photo)ajouter(5,'Ajoutez une photographie.','photo');
  const maxima=new Map();
  for(const r of j?.depassements??[]){
    const k=r.zone+' '+r.axe;
    if(!maxima.has(k)||maxima.get(k).px<r.px)maxima.set(k,r);
  }
  for(const {zone,axe,px} of maxima.values())ajouter(parZone[zone]??0,`${zones[zone]??zone} · ${axe} · dépassement de ${arrondir(px)} px.`,zone,true);
  return erreurs;
}
export function mesure(j,z,d={}){
  const C=chartePour(d);
  const lignes=j.lignes.filter(l=>l.zone===z),h=C.entete,b=C.colonnes;
  const haut=['titre','publics'].includes(z);
  const place=haut?h.bas-h.basReference:b.bas-b.haut;
  const libre=haut?j.lignes.find(l=>l.zone==='pastille').y-h.pastille[2]-h.basReference:
    j.bas[z]?b.bas-j.bas[z]:place;
  const trop=j.depassements.some(p=>p.zone===z||haut&&p.zone==='pastille');
  return {n:lignes.length,libre:Math.floor(libre),trop,taux:Math.min(100,Math.max(0,100-100*libre/place))};
}
