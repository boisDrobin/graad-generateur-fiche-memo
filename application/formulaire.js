import {ic} from './icones.js';
import {html,affiche,texteHTML} from './texte.js';
import {btn,entree as field,option,note} from './ui.js';
import {valeurs,calcul,professions,modes,actions,badges,grille,euro,nomExport,offreMSU} from './modele.js';

const duo=(a,b)=>`<div class="duo">${a}${b}</div>`;
const bloc=(title,body,show=false)=>`<details ${show?'open':''}><summary>${title}${ic('descendant',16)}</summary><div class="developpe">${body}</div></details>`;
const check=(k,val,txt)=>`<label class="check"><input type="checkbox" data-k="${k}" id="f-${k}" ${val?'checked':''}>${txt}</label>`;
const stat=k=>`<span class="stat" id="stat-${k}"></span>`;
const jauge=k=>`<div class="jauge" id="j-${k}"><i></i></div><div class="aide" id="libre-${k}"></div>`;
const outilsTexte=(key,large=true)=>`<div class="rich-bar">
 ${btn('gras','',`<b>G</b>`,'mini','Gras (Ctrl+B)',`data-editor="${key}"`)}
 ${large?btn('effacer-gras','nettoyer','Effacer le format','mini','Retirer le gras',`data-editor="${key}"`):''}</div>`;
export function riche(id,titre,content){return `<div class="champ"><div class="ligne label"><label id="lab-${id}">${titre}</label>${stat(id)}</div>
  <div class="rich-wrap">${outilsTexte(id)}<div class="rich" data-rich="${id}" role="textbox" aria-multiline="true" aria-labelledby="lab-${id}" contenteditable="true" spellcheck="false" id="f-${id}">${affiche(content)}</div></div>${jauge(id)}</div>`;}
function objectif(p,i,n){
  const key='objectif'+i;
  return `<div class="objectif" data-idx="${i}"><span class="rang">${i+1}</span>
    <div role="textbox" class="rich obj-text" contenteditable="true" data-rich="${key}" id="f-${key}" aria-label="Objectif ${i+1}" spellcheck="false">${texteHTML(p)}</div>
    <div class="obj-actions">${stat(key)}${outilsTexte(key,false)}
    ${btn('monter','haut','','mini','Monter',i?'':'disabled')}${btn('descendre','descendant','','mini','Descendre',i<n-1?'':'disabled')}
    ${btn('retirer','supprimer','','mini supprimer','Retirer l’objectif')}</div></div>`;
}
export function budget(d){
  const c=calcul(d);
  return `<div class="analyse"><div class="ligne"><h3>Estimation ANDPC · ${html(d.annee)}</h3>
    ${btn('bareme','info','Détail','lien')}</div>
    <div class="calcul"><div><small>Indemnité du professionnel</small><strong>${euro(c.ps)}</strong></div>
    <div><small>Part de l’organisme</small><strong>${euro(c.odpc)}</strong></div></div>
    <p>${html(c.motif)}</p></div>`;
}
export function origine(d,key){
  return Object.hasOwn(d.custom,key)?btn('auto','reset','Rétablir','lien','Rétablir la proposition automatique',`data-auto="${key}"`):'<small>Automatique</small>';
}
export function formulaire(d,section){
  const a=valeurs(d);
  const input=(k,label,o)=>field(label,k,d[k],o);
  const auto=(k,label,o={})=>field(label,k,a[k],{...o,extra:`<span data-origine="${k}">${origine(d,k)}</span>`});
  const titles=['Informations générales','Caractéristiques de la formation','Financement et indemnisation','Objectifs pédagogiques','Résumé de la formation','Photographie'];
  let s=`<div class="ligne section-head"><h2>${titles[section]}</h2>${section===3?btn('coller-obj','coller','Coller une liste','secondaire compact'):''}</div><div id="erreurs-section"></div>`;
  if(section===0){
    const metiers=Object.entries(professions).map(([v,t])=>`<label class="check"><input type="checkbox" data-prof="${v}" ${d.professions.includes(v)?'checked':''}>${t}</label>`).join('');
    s+=input('titre','Intitulé de la formation',{type:'area',placeholder:'Saisir le titre de la formation',extra:stat('titre')});
    s+=input('publics','Public cible',{type:'area',placeholder:'Professions, spécialités ou conditions d’accès',extra:stat('publics'),help:jauge('publics'),classe:'public'});
    s+=duo(`<div class="champ"><div class="label">Profession du public</div><details id="professions"><summary>${ic('cours',17)}<span>${html(d.professions.map(k=>professions[k]).join(', ')||'Choisir les professions')}</span>${ic('descendant',16)}</summary><div class="metiers">${metiers}</div></details></div>`,
      input('financeur','Financeur',{choix:{DPC:'DPC', 'FIF PL':'FIF PL'}}));
    s+=input('reference',d.financeur==='DPC'?'Numéro d’action DPC':'Référence NACPRO',{placeholder:'Saisir la référence complète'});
    s+=bloc('Nom des fichiers et références',duo(input('sigle','Sigle du public'),input('numeroCourt','Identifiant court'))+input('code','Code formation')+
      `<p class="aide" id="nomExport">${html(nomExport(d))}</p>`+auto('labelReference','Libellé de la référence')+input('labelPublic','Libellé du public'));
    const txt=(k,label)=>field(label,'commun.'+k,d.commun[k]);
    s+=bloc('Coordonnées et pied de page',duo(txt('inscription','Bouton'),txt('telephone','Téléphone'))+txt('courriel','Adresse e-mail')+
      d.commun.legales.map((str,i)=>field('Mention légale '+(i+1),'commun.legales.'+i,str,{type:'area'})).join(''));
  }
  if(section===1){
    s+=duo(input('action','Type d’action',{choix:actions}),input('modalite','Modalité pédagogique',{choix:modes}));
    s+=duo(input('heures','Durée en heures',{attr:'inputmode="decimal"',placeholder:'Ex. 7'}),d.modalite==='CV'?input('jours','Nombre de journées',{attr:'inputmode="numeric"',placeholder:'Ex. 1'}):auto('texteDuree','Texte de durée'));
    if(d.action.startsWith('PI'))s+=duo(input('heuresFC','Composante FC (h)',{attr:'inputmode="decimal"'}),input('heuresEPP','Composante EPP (h)',{attr:'inputmode="decimal"'}))+`<div class="aide" id="ventilation"></div>`;
    if(d.msu||offreMSU(d))s+=check('msu',d.msu,d.financeur==='DPC'?'Formation initiale MSU hors quota':'Formation initiale MSU');
    s+=duo(auto('pastille','Pastille supérieure'),auto('macaron','Macaron de la photo',{choix:{'':'À sélectionner',...badges}}));
    s+=auto('intituleFormat','Intitulé du format')+auto('descriptionFormat','Présentation du format',{type:'area'});
    if(d.modalite==='CV')s+=auto('texteDuree','Texte de durée');
    s+=auto('descriptionDuree','Description de la durée',{type:'area'});
    s+=bloc('Libellés des pictogrammes',duo(input('labelFormat','Format'),input('labelDuree','Durée')));
  }
  if(section===2){
    s+=duo(input('typeTarif','Bloc à afficher',{choix:{INDEM:'Indemnisation', 'COÛT':'Coût / prise en charge'}}),
      input('annee','Année du barème',{attr:'inputmode="numeric"'}));
    s+=`<div id="budget">${budget(d)}</div>`;
    if(d.typeTarif==='INDEM'){
      s+=auto('montant','Indemnité à afficher (€)',{attr:'inputmode="decimal"',placeholder:'Montant manuel',hint:'Vous pouvez remplacer la proposition ou rétablir le calcul.'});
      s+=input('phrase','Phrase d’indemnisation',{hint:'Conservez {montant} à l’emplacement des chiffres.'});
    }else s+=`<div class="champ"><div class="label" id="lab-cout">Texte du coût ou de la prise en charge</div><div class="rich-wrap">${outilsTexte('cout')}
      <div id="f-cout" contenteditable="true" class="rich" role="textbox" aria-labelledby="lab-cout" data-rich="cout">${texteHTML({texte:d.cout,gras:d.grasCout})}</div></div></div>`;
    s+=auto('financement','Mention de financement')+auto('reserve','Réserve')+auto('emphasis','Fin de mention en gras',{hint:'Le suffixe doit correspondre exactement à la fin de la mention.'});
    s+=btn('verifier-finance','valider','J’ai vérifié les montants et mentions','primaire','','id="f-revoir"');
  }
  if(section===3){
    s+=`<div class="ligne label"><span>${d.objectifs.length} objectif${d.objectifs.length>1?'s':''}</span>${stat('objectifs')}</div>${jauge('objectifs')}
      <p class="aide">Repère éditorial de 295 à 300 caractères, hors puces et retours. Seul l’espace réel détermine la capacité.</p>
      <div id="f-objectifs">${d.objectifs.map((p,i)=>objectif(p,i,d.objectifs.length)).join('')}</div>
      ${btn('ajouter','plus','Ajouter un objectif','ajouter')}`;
    s+=bloc('Titre de la colonne',field('Intitulé','commun.titreObjectifs',d.commun.titreObjectifs));
  }
  if(section===4)s+=riche('resume','Texte du résumé',d.resume)+`<p class="aide">Sélectionnez un passage et appuyez sur Ctrl+B pour le mettre en gras. Entrée crée un paragraphe.</p>`+
    bloc('Titre de la colonne',field('Intitulé','commun.titreResume',d.commun.titreResume));
  if(section===5){
    s+=`<div id="depot" tabindex="0" role="group" aria-label="Déposer une photo">
       <canvas id="cadre" width="797" height="796" tabindex="0" aria-label="Déplacer la photo avec les flèches" ${d.photo?'':'hidden'}></canvas>
       <div id="vide" ${d.photo?'hidden':''}>${ic('photo',36)}<h3>Déposez une photo ici</h3><span>ou collez une image avec Ctrl+V</span></div>
       <input id="f-photo" type="file" accept="image/jpeg,image/png,image/webp" hidden>
       <div class="ligne photo-btn">${btn('parcourir','importer',d.photo?'Remplacer':'Importer une photo','secondaire')}
       ${d.photo?btn('supprimer-photo','supprimer','Supprimer','discret supprimer'):''}</div>
       <small>PNG, JPEG ou WebP · 797 × 796 px minimum conseillés</small></div>`;
    if(d.photo)s+=`<div class="ligne zoom-photo">${btn('p-moins','moins','','','Réduire')}<input aria-label="Zoom de la photo" id="zoomPhoto" type="range" min="1" max="5" step=".01" value="${d.photo.zoom}">
      ${btn('p-plus','plus','','','Agrandir')}<output id="niveau"></output>${btn('p-reset','reset','Réinitialiser','lien')}</div>
      <p id="resolution"></p><p class="aide">Faites glisser la photo dans le cadre. Le zoom conserve le fichier d’origine.</p>`;
  }
  return s;
}
