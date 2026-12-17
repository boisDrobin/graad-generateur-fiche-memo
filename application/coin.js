import {charte} from '../moteur/charte.js';
import {dialogue, note, message} from './ui.js';

// Seule l'empreinte du coin approuvé est fournie. Le fichier reste sur l'appareil.
const attendu='891ae0ead7dcb72dee4601a23a81222341e02b473f9370c3986fa7dcecd98b31';
const cle='graad-memo-v1-coin-dpc';

async function ouvrir(png){
  if(!png)return null;
  if(png.size!==64298)throw Error('Choisissez le PNG de placement ODPC d’origine.');
  const digest=await crypto.subtle.digest('SHA-256',await png.arrayBuffer());
  const valeur=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  if(valeur!==attendu)throw Error('Ce fichier ne correspond pas au coin ODPC de la charte.');
  const img=new Image();
  const url=URL.createObjectURL(png);
  try{img.src=url;await img.decode();return img;}finally{URL.revokeObjectURL(url);}
}

function enregistrer(valeur){
  return new Promise((ok,ko)=>{
    const req=indexedDB.open(cle,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('image');
    req.onerror=()=>ko(Error('Stockage du logo inaccessible.'));
    req.onsuccess=()=>{
      const db=req.result;
      const tx=db.transaction('image',valeur===undefined?'readonly':'readwrite');
      const s=tx.objectStore('image');
      const oper=valeur===undefined?s.get('dpc'):valeur?s.put(valeur,'dpc'):s.delete('dpc');
      tx.oncomplete=()=>{db.close();ok(oper.result);};
      tx.onabort=()=>{db.close();ko(Error('Le navigateur n’a pas pu mémoriser le logo.'));};
    };
  });
}
export async function initialiserCoin(){
  try{charte.financeurs.DPC=await ouvrir(await enregistrer());}
  catch{message('Logo DPC indisponible sur cet appareil. Vérifiez le réglage dans le menu …',true);}
}

export function gererCoin(actualiser){
  const actif=!!charte.financeurs.DPC;
  dialogue('Logo ODPC sur cet appareil',`<p>La version web est livrée sans les logos des financeurs. Le coin ODPC de la V1 peut être utilisé pour vos fiches DPC si vous disposez des droits nécessaires.</p>
    ${note('Le fichier reste dans ce profil de navigateur. Les exports l’incluront. Les sauvegardes de bibliothèque ne contiennent pas ce réglage.')}
    ${actif?'<p>Le logo est actif. Le retirer affectera les prochains rendus DPC dans ce profil.</p>':
    '<p>Dans le dossier du projet, ouvrez <b>assets → logos</b> et choisissez <b>coin-odpc-ombre-891ae0ea.png</b>.</p><input type="file" id="f-coin" accept="image/png">'}`,
    actif?'Retirer le logo':'Utiliser ce logo',async()=>{
      const fichier=actif?null:document.getElementById('f-coin').files[0];
      if(!actif&&!fichier)throw Error('Sélectionnez le PNG de la charte.');
      const image=await ouvrir(fichier);
      await enregistrer(fichier);
      charte.financeurs.DPC=image;
      await actualiser();
      message(actif?'Logo retiré de ce profil':'Logo enregistré sur cet appareil');
    },{danger:actif});
}
