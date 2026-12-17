import { charte as C, px } from './charte.js';

const dictionary = new Map();
let ready;
export function chargerPolices() {
  if (!ready) ready = Promise.all([
    ...Object.entries(C.polices).map(async ([id,name])=>{
      const local = id==='G700';
      const source = local ? 'local("Georgia Bold"), local("Georgia-Bold")'
        : 'url("'+new URL('../assets/fonts/montserrat-7.200/Montserrat-'+name+'.otf',import.meta.url)+'") format("opentype")';
      try {
        const font = await new FontFace(id,source).load();
        document.fonts.add(font);
        const loaded=await document.fonts.load('50px '+id,'Mémo éèà œ 123 €');
        if(!loaded.includes(font) || font.status!=='loaded') throw Error();
        return font;
      } catch {
        throw Error('Police indisponible — '+(local?'Georgia Bold (installation Windows requise)':'Montserrat '+name)+'. Rendu et exports suspendus.');
      }
    }),
    fetch(new URL('./dictionnaire/hyph-fr.tex',import.meta.url)).then(async r=>{
      if(!r.ok) throw Error('Dictionnaire de césure introuvable.');
      const text=(await r.text()).replace(/%.*/g,'').split('\\patterns{')[1].split('}')[0];
      for(const token of text.trim().split(/\s+/)){
        const key=token.replace(/\d/g,'');
        const scores=[0];
        for (const ch of token) {
          if (/\d/.test(ch)) scores[scores.length-1]=Number(ch);
          else scores.push(0);
        }
        dictionary.set(key,scores);
      }
    })
  ]).then(async results=>{await document.fonts.ready;return results.slice(0,-1)});
  return ready;
}
export async function verifierPolices(){
  const fonts=await chargerPolices();
  for(const font of fonts) if(!document.fonts.has(font)||font.status!=='loaded')
    throw Error('Police déchargée — '+C.polices[font.family]+'. Rechargez la page.');
  return fonts.map(f=>C.polices[f.family]);
}

// Motifs de Liang, chiffres pairs inhibiteurs. Le trait d’union lexical est conservé.
export function cesures(mot, config=C.typo){
  const points=[];
  for(const match of mot.matchAll(/[\p{L}’']+/gu)){
    const word=match[0].toLowerCase().replaceAll('’',"'");
    if(word.length<config.seuilCesure)continue;
    const padded='.'+word+'.', scores=new Uint8Array(padded.length+1);
    for(let i=0;i<padded.length;i++){
      for(let j=i+1;j<=padded.length;j++){
        const weights=dictionary.get(padded.slice(i,j));
        if(weights)weights.forEach((v,k)=>scores[i+k]=Math.max(scores[i+k],v));
      }
    }
    // Garder le digramme « gn » solidaire et autoriser la coupure de la double
    // consonne dans -eill-. La liste de motifs TeX est conservée intacte.
    for(let i=config.bord;i<=word.length-config.bord;i++){
      if(scores[i+1]%2)points.push(match.index+(word.slice(i-1,i+1)==='gn'?i-1:i));
      else if(word.slice(i-3,i+1)==='eill')points.push(match.index+i);
    }
  }
  return points;
}

export function typographie(ctx, options={}, charteActive=C){
  const param={...C.typo,...options};
  const styles={};
  for(const [key,[font,pt,couleur,approche=0]] of Object.entries(charteActive.styles)){
    styles[key]={font,size:px(pt),color:charteActive.couleurs[couleur],tracking:px(pt)*approche/1000};
  }
  function appliquer(style){
    ctx.font=style.size+'px '+style.font;
    ctx.fontKerning='normal';
    ctx.letterSpacing=style.tracking+'px';
    ctx.textRendering='geometricPrecision';
    ctx.fillStyle=style.color;
    ctx.textBaseline='alphabetic';
    ctx.textAlign='left';
  }
  const metrics=new Map();
  function largeur(txt,s){
    const key=[s.font,s.size,s.tracking,txt].join('/');
    if(!metrics.has(key)){
      appliquer(s);
      metrics.set(key,ctx.measureText(txt).width);
    }
    return metrics.get(key);
  }
  function segment(txt,s,props={}){
    const style={...s,...props};
    if(style.faux && param.graisseTest) style.font=param.graisseTest;
    else if(style.faux)style.tracking+=param.avanceGras;
    return {txt,style,w:largeur(txt,style)};
  }
  function peindre(item,x,y){
    const {style,txt}=item;
    appliquer(style);
    if(style.faux && param.fauxGras>0 && !param.graisseTest){
      ctx.strokeStyle=style.color;
      ctx.lineWidth=param.fauxGras;
      ctx.lineJoin='round';
      ctx.strokeText(txt,x,y);
    }
    ctx.fillText(txt,x,y);
  }
  // Texte ponctuel : coupures sur les blancs ou les tirets existants, sans césure ajoutée.
  function simple(text,style,limit){
    const lines=[];
    let line='';
    // Les espaces insécables ordinaires et fines appartiennent au groupe mesuré.
    for(const word of text.match(/(?:[^\s-]|[\u00a0\u202f])+-?|-|(?:(?![\u00a0\u202f])\s)+/gu)||[]){
      const candidate=line+word;
      if(line.trim() && word.trim() && !/^[?!:;,]/.test(word) && largeur(candidate,style)>limit){
        lines.push(line.trimEnd());
        line='';
      }
      line+=word;
    }
    if(line.trim())lines.push(line.trimEnd());
    // Éviter la conjonction isolée à droite d'un titre.
    if(style===styles.titre)for(let k=0;k<lines.length-1;k++){
      const last=lines[k].split(' ').at(-1);
      if(k===lines.length-2 && largeur(lines[k+1],style)<limit*0.3 && lines[k+1].includes(' ') && lines[k].includes(' ') &&
         largeur(last+' '+lines[k+1],style)<=limit){
        lines[k+1]=last+' '+lines[k+1];
        lines[k]=lines[k].slice(0,-last.length-1);
      }else if(/ et$/i.test(lines[k]) && largeur('et '+lines[k+1],style)<=limit){
        lines[k+1]=lines[k].slice(-2)+' '+lines[k+1];
        lines[k]=lines[k].slice(0,-3);
      }
    }
    return lines;
  }
  // Mesurer et restituer les portions de gras par intervalle, y compris au milieu d’un mot.
  function portions(p,a,b,style,tiret=false){
    const spans=[];
    const cuts=[a,...(p.gras||[]).flat().filter(i=>i>a&&i<b),b].sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i++){
      const lo=cuts[i-1],hi=cuts[i];
      if(lo===hi)continue;
      const faux=(p.gras||[]).some(([start,end])=>lo>=start&&lo<end);
      spans.push(segment(p.texte.slice(lo,hi)+(tiret&&hi===b?'-':''),style,{faux}));
    }
    return spans;
  }
  function composer(p,limit,hyphen,exclue=-1,espaceMini){
    const style=styles.corps;
    const space=largeur(' ',style);
    const words=Array.from(p.texte.matchAll(/(?:\S|[\u00a0\u202f])+/gu),m=>({
      start:m.index,end:m.index+m[0].length,
      cuts:[...Array.from(m[0].matchAll(/-/g),q=>({end:m.index+q.index+1,tiret:false})),
            ...(hyphen?cesures(m[0],param).map(i=>({end:m.index+i,tiret:true})):[])]
    }));
    let i=0,start=words[0]?.start,consecutives=0;
    const lines=[];
    while(i<words.length){
      let used=0,spaces=0,best=null;
      const chunks=[];
      for(let j=i;j<words.length;j++){
        const word=words[j],a=j===i?start:word.start;
        if(j>i)spaces+=a-words[j-1].end;
        const compute=(end,tiret)=>portions(p,a,end,style,tiret);
        const items=compute(word.end,false);
        const width=items.reduce((sum,q)=>sum+q.w,0);
        const court=limit<20*style.size;
        const final=j===words.length-1;
        const prevGap=best?.spaces?(limit-best.sum)/best.spaces/space:Infinity;
        const min=espaceMini??(!final && !hyphen && prevGap<3.5?1:param.espaceMini);
        const finCourte=j>i && !court && j>=words.length-3 && words.at(-1).end-words.at(-1).start<10 && /^et$/i.test(p.texte.slice(a,word.end))
          && used+spaces*space+largeur(p.texte.slice(a).trimEnd(),style)>limit;
        const fits=!finCourte && used+width+spaces*space*min<=limit;
        if(!fits){
          const candidates=word.cuts.filter(c=>c.end!==exclue && c.end>a && c.end<word.end && (!c.tiret||consecutives<param.maxCesures));
          // Pour les composés, certains originaux privilégient une césure syllabique
          // au trait d’union lexical. Seules les coupures déjà autorisées sont proposées.
          candidates.sort((a,b)=>(p.cesureInterne && a.tiret!==b.tiret ? Number(b.tiret)-Number(a.tiret) : b.end-a.end));
          for(const cut of candidates){
            const partial=compute(cut.end,cut.tiret);
            const sum=used+partial.reduce((t,q)=>t+q.w,0);
            // Une ligne déjà ample convient mieux qu'une césure très serrée.
            const cutMin=court||prevGap>2.5?param.espaceMini:0.9;
            if(sum+spaces*space*cutMin<=limit){
              best={items:[...chunks,{a,parts:partial,end:cut.end}],end:cut.end,tiret:cut.tiret,next:j,sum,spaces};
              break;
            }
          }
          if(best)break;
        }
        used+=width;
        chunks.push({a,parts:items,end:word.end});
        best={items:chunks.slice(),end:word.end,tiret:false,next:j+1,sum:used,spaces};
        if(!fits)break;
      }
      const last=best.next===words.length;
      const gap=!best.spaces ? space : last ? Math.min(space,(limit-best.sum)/best.spaces) : (limit-best.sum)/best.spaces;
      let x=0,prev=start;
      const elements=[];
      for(const {a,parts,end} of best.items){
        x+=gap*(a-prev);
        for(const it of parts){elements.push({...it,offset:x});x+=it.w;}
        prev=end;
      }
      lines.push({text:p.texte.slice(start,best.end)+(best.tiret?'-':''),fin:best.end,tiret:best.tiret,largeur:x,
        espace:gap,ratio:gap/space,segments:elements});
      consecutives=best.tiret?consecutives+1:0;
      i=best.next;
      start=i<words.length?Math.max(best.end,words[i].start):undefined;
    }
    return lines;
  }
  function paragraphe(p,limit,hyphen=true,espaceMini){
    const lines=composer(p,limit,hyphen,-1,espaceMini);
    // Un dernier groupe de lignes très inégal peut venir d'une césure tardive.
    // Essayer la coupure précédente. Garder la hauteur, éviter de nouvelles
    // césures et préférer une fin plus pleine si elle soulage l'avant-dernière.
    const [a,b,c]=lines.slice(-3);
    if(c && a.tiret && a.ratio>param.espaceMax && b.ratio<1 && !b.tiret){
      const alt=composer(p,limit,hyphen,a.fin,espaceMini);
      const [x,y,z]=alt.slice(-3);
      if(alt.length===lines.length && x.tiret && !y.tiret && y.ratio>=1 &&
        Math.max(x.ratio,y.ratio)<2*param.espaceMax && z.largeur>c.largeur && z.largeur<=limit)return alt;
    }
    return lines;
  }
  return {styles,largeur,segment,peindre,simple,paragraphe,portions};
}
