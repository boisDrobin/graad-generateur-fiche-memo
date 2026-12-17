import {charte} from './charte.js';

// Les deux chartes partagent la grille A4, les financeurs et les règles de composition.
// Les coordonnées propres à AFMC proviennent des calques de ses six documents de référence.
const afmc={
  ...charte,
  couleurs:{...charte.couleurs,or:'#313f57'},
  fond:'afmc/fond.png',
  macarons:{
    CV:['afmc-cv.png',228,1094], PI:['afmc-pi.png',224,1090],
    DPC:['afmc-dpc.png',222,1088], AC:['afmc-ac.png',231,1095],
    FIFPL:['afmc-fifpl.png',222,1088,210,210], VC:['afmc-vc.png',231,1095,192,192]
  },
  entete:{...charte.entete,reference:[1238.132,453.309,1860],basReference:474,
    cache:'afmc/pastille-cv.png',pastille:[190,437.488,48.21,460],decalageCache:-2},
  infos:{...charte.infos,surlignage:'afmc/montant.png'},
  colonnes:{...charte.colonnes,puce:'afmc/puce.png'},
  pied:{...charte.pied,inscription:[763.717,3237.494,337],telephone:[1226.706,3239.226,374],
    courriel:[1732.056,3237.226,426],telephoneEnCouleur:true}
};
const enLigne={...afmc,entete:{...afmc.entete,cache:'afmc/pastille-el.png',decalageCache:-1}};
export function chartePour(d){
  if(!d.organisme||d.organisme==='GRAAD Santé')return charte;
  if(d.organisme==='AFMC')return d.modalite==='EL'?enLigne:afmc;
  throw Error('Organisme inconnu. Vérifiez la fiche importée.');
}
