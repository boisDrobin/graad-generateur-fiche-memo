import { charte as C } from './charte.js';
import { verifierPolices } from './typographie.js';

const encode=s=>new TextEncoder().encode(s);
function entier(n){
  const u=new Uint8Array(4);
  new DataView(u.buffer).setUint32(0,n);
  return u;
}
function pngChunk(type,data){
  const name=encode(type);
  let crc=-1;
  for(const block of [name,data])for(const octet of block){
    crc^=octet;
    for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  return [entier(data.length),name,data,entier(~crc)];
}

// Même flux RVB sans perte dans le PNG et le PDF HD. Filtre Sub du format PNG.
const flux=new WeakMap();
function rvb(canvas){
  if(!flux.has(canvas))flux.set(canvas,(async()=>{
    const {width:w,height:h}=canvas;
    const rgba=canvas.getContext('2d').getImageData(0,0,w,h).data;
    const sub=new Uint8Array((1+3*w)*h);
    let p=0,k=0;
    for(let y=0;y<h;y++){
      sub[k++]=1;
      for(let x=0;x<w;x++,p+=4){
        for(let c=0;c<3;c++)sub[k++]=rgba[p+c]-(x?rgba[p+c-4]:0);
      }
    }
    const zipped=new Blob([sub]).stream().pipeThrough(new CompressionStream('deflate'));
    return new Uint8Array(await new Response(zipped).arrayBuffer());
  })());
  return flux.get(canvas);
}
async function png(canvas){
  const header=new Uint8Array([...entier(canvas.width),...entier(canvas.height),8,2,0,0,0]);
  const ppm=entier(Math.round(C.page.dpi/0.0254));
  return new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),...pngChunk('IHDR',header),
    ...pngChunk('pHYs',new Uint8Array([...ppm,...ppm,1])),...pngChunk('IDAT',await rvb(canvas)),
    ...pngChunk('IEND',new Uint8Array())],{type:'image/png'});
}

async function pdf(canvas,leger,qualite){
  let image,filter,w=canvas.width,h=canvas.height;
  if(leger){
    const small=document.createElement('canvas');
    const scale=C.export.dpiOptimise/C.page.dpi;
    small.width=w=Math.round(w*scale);
    small.height=h=Math.round(h*scale);
    const ctx=small.getContext('2d',{alpha:false});
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(canvas,0,0,w,h);
    const jpg=await new Promise(resolve=>small.toBlob(resolve,'image/jpeg',qualite));
    if(!jpg||jpg.type!=='image/jpeg')throw Error('Échec de la compression JPEG.');
    image=new Uint8Array(await jpg.arrayBuffer());
    filter='/DCTDecode';
  } else {
    image=await rvb(canvas);
    filter='/FlateDecode /DecodeParms << /Predictor 15 /Colors 3 /BitsPerComponent 8 /Columns '+w+' >>';
  }
  const [W,H]=C.page.mm.map(v=>(v*72/25.4).toFixed(6));
  const content=encode(`q\n${W} 0 0 ${H} 0 0 cm\n/Im Do\nQ\n`);
  // PDF monopage, dimensions physiques indépendantes du zoom et des options d'impression.
  const pieces=[],offsets=[0];
  let length=0;
  function add(data){
    const buf=typeof data==='string'?encode(data):data;
    pieces.push(buf);
    length+=buf.length;
  }
  function obj(dict,stream){
    const id=offsets.length;
    offsets.push(length);
    add(id+' 0 obj\n<< '+dict+(stream?' /Length '+stream.length:'')+' >>\n');
    if(stream){add('stream\n');add(stream);add('\nendstream\n');}
    add('endobj\n');
  }
  add('%PDF-1.4\n%âãÏÓ\n');
  obj('/Type /Catalog /Pages 2 0 R');
  obj('/Type /Pages /Kids [3 0 R] /Count 1');
  obj(`/Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im 4 0 R >> >> /Contents 5 0 R`);
  obj(`/Type /XObject /Subtype /Image /ColorSpace /DeviceRGB /Width ${w} /Height ${h} /BitsPerComponent 8 /Filter ${filter}`,image);
  obj('',content);
  const xref=length;
  add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
  offsets.slice(1).forEach(n=>add(String(n).padStart(10,'0')+' 00000 n \n'));
  add(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(pieces,{type:'application/pdf'});
}

export async function exporter(result,type,qualite=C.export.qualite){
  await verifierPolices();
  if(result.journal.depassements.length)throw Error('Export bloqué — contenu hors zone.');
  if(type==='png')return png(result.canvas);
  if(type==='hd'||type==='leger')return pdf(result.canvas,type==='leger',qualite);
  throw Error('Format non reconnu.');
}
