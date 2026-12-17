import {ic} from './icones.js';
import {html} from './texte.js';
export const $=(s,el=document)=>el.querySelector(s);
export const $$=(s,el=document)=>Array.from(el.querySelectorAll(s));
export const btn=(act,icon,text='',cls='',title='',attrs='')=>`<button type="button" class="${cls}${text?'':' icon'}" data-act="${act}" ${title?`title="${html(title)}" aria-label="${html(title)}"`:''} ${attrs}>${icon?ic(icon):''}${text}</button>`;
export const option=(options,val)=>Object.entries(options).map(([v,t])=>`<option value="${html(v)}" ${String(val)===v?'selected':''}>${html(t)}</option>`).join('');
export const entree=(label,key,value,{type='text',hint='',extra='',help='',choix=null,placeholder='',attr='',classe=''}={})=>{
  const id='f-'+key;
  const props=`id="${id}" data-k="${key}" placeholder="${html(placeholder)}" ${attr}`;
  const ctrl=choix?`<select ${props}>${option(choix,value)}</select>`:type==='area'?`<textarea ${props} rows="2">${html(value)}</textarea>`:`<input ${props} type="${type}" value="${html(value)}">`;
  return `<div class="champ ${classe}" data-champ="${key}"><div class="ligne label"><label for="${id}">${label}</label>${extra}</div>${ctrl}${hint?`<div class="indication">${hint}</div>`:''}${help}</div>`;
};
export function note(t,level=''){return `<div class="note ${level}">${ic(level==='danger'?'alerte':'info',17)}<div>${t}</div></div>`;}
let timer;
export function message(text,error=false){
  clearTimeout(timer);
  const el=$('#message');
  el.innerHTML=ic(error?'alerte':'valider')+html(text);
  el.className=error?'danger':'';
  el.hidden=false;
  timer=setTimeout(()=>el.hidden=true,error?7000:3300);
}
export const erreur=e=>message(e?.message||String(e),true);
export function fermer(){const el=$('#dialogue');el.close();el.replaceChildren();$('#menu').hidden=true;}
export function dialogue(titre,body,ok='',fn=null,options={}){
  const el=$('#dialogue');
  el.className=options.large?'large':'';
  el.innerHTML=`<div class="ligne mod-head"><h2 id="titreDialogue">${html(titre)}</h2>${btn('fermer','fermer','','','Fermer')}</div>
    <div class="mod-content">${body}</div><div class="ligne mod-foot"><span id="err-dialogue" role="alert"></span>
    ${btn('fermer','',ok?'Annuler':'Fermer','secondaire')}${ok?btn('confirmer',options.icon||'',ok,options.danger?'rouge':'primaire'):''}</div>`;
  if(!el.open)el.showModal();
  const action=$('[data-act=confirmer]',el);
  if(action)action.onclick=async()=>{
    action.disabled=true;
    try{if(await fn()!==false && el.contains(action))fermer();}
    catch(e){$('#err-dialogue').textContent=e.message||String(e);}
    finally{action.disabled=false;}
  };
  const input=$('[autofocus]',el);
  if(input){input.focus();if(input.select)input.select();}
}
export function confirmer(titre,txt,label,fn,danger=true){
  dialogue(titre,`<p>${html(txt)}</p>`,label,fn,{danger});
}
export function menu(anchor,content){
  const el=$('#menu');
  if(!el.hidden&&el.anchor===anchor){el.hidden=true;return;}
  el.anchor=anchor;
  el.innerHTML=content;
  el.hidden=false;
  const box=anchor.getBoundingClientRect();
  el.style.left=Math.max(9,Math.min(innerWidth-el.offsetWidth-9,box.right-el.offsetWidth))+'px';
  el.style.top=(box.bottom+el.offsetHeight+12>innerHeight?box.top-el.offsetHeight-6:box.bottom+6)+'px';
  $('button',el)?.focus({preventScroll:true});
}
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#menu')&&!$('#menu').anchor?.contains(e.target))$('#menu').hidden=true;
});
document.addEventListener('keydown',e=>{
  const el=$('#menu');
  if(el.hidden)return;
  if(e.key==='Escape'){el.hidden=true;el.anchor.focus();}
  if(['ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault();
    const opts=$$('button',el);
    opts[(opts.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1)+opts.length)%opts.length]?.focus();
  }
});
