import {paragraphe,professions,actions,modes,centimes,minutes} from './modele.js';
export const html=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function ajouter(p,t,b){
  const n=p.texte.length;
  p.texte+=t;
  if(!t||!b)return;
  if(p.gras.at(-1)?.[1]===n)p.gras.at(-1)[1]+=t.length;
  else p.gras.push([n,n+t.length]);
}
export function marque(source){
  const {texte:s,gras}=typeof source==='string'?paragraphe(source):source;
  const p=paragraphe();
  // Conserver le gras collé en dehors des **marques** saisies au clavier.
  function copier(a,b){
    for(const [x,y] of gras){
      if(x>=b||y<=a)continue;
      ajouter(p,s.slice(a,x),false);
      ajouter(p,s.slice(Math.max(a,x),Math.min(y,b)),true);
      a=Math.min(y,b);
    }
    ajouter(p,s.slice(a,b),false);
  }
  let i=0;
  for(const m of s.matchAll(/\*\*(.+?)\*\*/g)){
    copier(i,m.index);
    ajouter(p,m[1],true);i=m.index+m[0].length;
  }
  copier(i,s.length);
  return p;
}
// La fenêtre de collage est un champ texte. Reporter les plages de gras du
// presse-papiers à chaque modification, y compris si une ligne est insérée.
export function modifierListe(ps,texte,curseur){
  const avant=ps.map(p=>p.texte).join('\n');
  let debut=0,fin=avant.length,apres=texte.length;
  while(debut<curseur&&debut<fin&&avant[debut]===texte[debut])debut++;
  while(fin>debut&&apres>debut&&avant[fin-1]===texte[apres-1]){fin--;apres--;}
  const plages=[];
  let pos=0;
  for(const p of ps){
    for(const [a,b] of p.gras){
      const x=pos+a,y=pos+b;
      if(y<=debut)plages.push([x,y]);
      else if(x>=fin)plages.push([x+apres-fin,y+apres-fin]);
      else if(x<debut&&y>fin)plages.push([x,y+apres-fin]);
      else if(x<debut)plages.push([x,debut]);
      else if(y>fin)plages.push([apres,y+apres-fin]);
    }
    pos+=p.texte.length+1;
  }
  pos=0;
  return texte.split('\n').map(s=>{
    const gras=plages.map(([x,y])=>[Math.max(0,x-pos),Math.min(s.length,y-pos)]).filter(([x,y])=>x<y);
    pos+=s.length+1;
    return {texte:s,gras};
  });
}
export function texteHTML(p){
  let s='',i=0;
  for(const [a,b] of p.gras){
    s+=html(p.texte.slice(i,a))+'<b>'+html(p.texte.slice(a,b))+'</b>';i=b;
  }
  return s+html(p.texte.slice(i));
}
export const affiche=ps=>ps.map(p=>'<div>'+(texteHTML(p)||'<br>')+'</div>').join('');
export function nettoyerPuce(p){
  // Ne pas confondre un signe négatif ou le début d'un décimal avec une puce.
  const prefix=p.texte.match(/^\s*(?:(?:[•⁃◦▪●○∙‣◆▶✓✔*]|[–—-](?!\s*[.,]?\p{N})|\d{1,3}\.(?=\s|$)|(?:\d{1,3}|[a-zA-Z])\))[\t \u00a0\u202f]*)+/u);
  const a=prefix?.[0].length??0;
  const texte=p.texte.slice(a).trimEnd();
  return {texte,gras:p.gras.map(([x,y])=>[Math.max(x-a,0),Math.min(y-a,texte.length)]).filter(([x,y])=>x<y)};
}
export function fusion(ps){
  const p=paragraphe();
  for(const q of ps){
    if(p.texte&&q.texte)p.texte+=' ';
    const i=p.texte.length;p.texte+=q.texte;
    p.gras.push(...q.gras.map(([x,y])=>[i+x,i+y]));
  }
  return p;
}
// Ne réinjecter que le texte et les intervalles en gras. Le DOM Office reste inerte.
export function depuisDOM(el,collage=false){
  const ps=[];
  let p=null;
  function fin(force=false){if(p||force)ps.push(p||paragraphe());p=null;}
  function visite(n,b=false){
    if(n.nodeType===3){
      const t=n.data.replace(/[\u200b\ufeff]/g,'');
      if(!t||collage&&!t.trim()&&/[\n\r\t]/.test(t))return;
      const lines=collage?[t.replace(/[\n\r]+/g,' ')]:t.split(/\r?\n/);
      lines.forEach((s,i)=>{if(i)fin(true);ajouter(p??=paragraphe(),s,b);});
      return;
    }
    if(n.nodeType!==1||/^(STYLE|SCRIPT|HEAD|IMG|IFRAME|OBJECT|SVG|NOSCRIPT|META|LINK|TEMPLATE)$/.test(n.tagName))return;
    if(n.tagName==='BR'){fin(true);return;}
    const block=/^(DIV|P|LI|H[1-6]|TR|BLOCKQUOTE|PRE)$/.test(n.tagName);
    if(block)fin();
    const idx=ps.length;
    const weight=n.style.fontWeight;
    const bold=weight?weight==='bold'||Number(weight)>=600:b||['B','STRONG'].includes(n.tagName);
    for(const child of n.childNodes)visite(child,bold);
    if(block)fin(ps.length===idx);
  }
  for(const n of el.childNodes)visite(n);
  fin();
  return ps.length?ps:[paragraphe()];
}
export function pressePapier(data){
  const source=data.getData('text/html');
  if(source){
    const t=document.createElement('template');t.innerHTML=source;
    const ps=depuisDOM(t.content,true);
    if(ps.some(p=>p.texte.trim()))return ps;
  }
  return data.getData('text/plain').replace(/\r\n?/g,'\n').split('\n').map(marque);
}
export function inserer(ps){
  const s=ps.length===1?texteHTML(ps[0]):affiche(ps);
  document.execCommand('insertHTML',false,s);
}
export const importables={nom:'Nom de fiche',titre:'Intitulé',publics:'Public cible',professions:'Professions',reference:'Référence',
  financeur:'Financeur',modalite:'Modalité',action:'Action',heures:'Durée',jours:'Journées',heuresFC:'Heures FC',heuresEPP:'Heures EPP',
  annee:'Millésime',msu:'MSU initiale',sigle:'Sigle',numeroCourt:'Identifiant court',code:'Code',typeTarif:'Affichage financier',
  montant:'Indemnité (€)',cout:'Coût',financement:'Financement',reserve:'Réserve',intituleFormat:'Intitulé du format',descriptionFormat:'Description du format',
  descriptionDuree:'Description de durée',objectifs:'Objectifs',resume:'Résumé'};
export function analyser(source){
  let o;
  try{o=JSON.parse(source.trim().replace(/^```(?:json)?\s*/i,'').replace(/```\s*$/,''));}
  catch{throw Error('JSON illisible. Vérifiez les guillemets, les virgules et les accolades.');}
  if(!o||Array.isArray(o)||typeof o!=='object')throw Error('Un objet JSON est attendu.');
  if(o.format==='graad-sante')throw Error('Utilisez « … → Restaurer une sauvegarde » pour ce fichier.');
  if(o.version!=null&&o.version!==1)throw Error('Version incompatible. Utilisez la version 1.');
  const ok={},erreurs=[];
  for(const [cle,val] of Object.entries(o)){
    if(cle==='version')continue;
    if(!Object.hasOwn(importables,cle)){erreurs.push('Champ inconnu ignoré · '+cle);continue;}
    if(val==null||typeof val==='string'&&!val.trim())continue;
    let v=val;
    const texte=t=>typeof t==='string'&&t.trim();
    const numeric=['heures','heuresFC','heuresEPP','annee','jours','montant'].includes(cle);
    let valid=!!texte(v)||numeric&&typeof v==='number'&&Number.isFinite(v);
    if(['objectifs','resume'].includes(cle)){
      const rows=typeof v==='string'?[v]:v;
      valid=Array.isArray(rows)&&rows.every(s=>typeof s==='string')&&rows.some(texte);
      if(valid){
        v=rows.flatMap(s=>s.replace(/\r\n?/g,'\n').split('\n')).map(marque);
        if(cle==='objectifs')v=v.map(nettoyerPuce).filter(p=>p.texte);
        valid=v.length>0;
      }
    }else if(cle==='msu')valid=typeof v==='boolean';
    else if(cle==='professions')valid=Array.isArray(v)&&v.length&&v.every(s=>typeof s==='string'&&Object.hasOwn(professions,s));
    else if(valid){
      v=String(v).trim();
      const sets={financeur:['DPC','FIF PL'],modalite:Object.keys(modes),action:Object.keys(actions),typeTarif:['INDEM','COÛT']};
      valid=!/[\r\n]/.test(v);
      if(sets[cle])valid=sets[cle].includes(v);
      if(cle.startsWith('heures'))valid=!!minutes(v);
      if(cle==='montant')valid=centimes(v)!=null;
      if(cle==='jours')valid=/^[1-9]\d*$/.test(v);
      if(cle==='annee')valid=/^\d{4}$/.test(v);
    }
    if(valid)ok[cle]=v;
    else erreurs.push(importables[cle]+' · valeur incompatible, champ ignoré.');
  }
  const absents=['titre','publics','reference','heures','objectifs','resume'].filter(k=>!(k in ok)).map(k=>importables[k]);
  return {ok,erreurs,absents};
}
