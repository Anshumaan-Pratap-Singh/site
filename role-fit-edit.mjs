// Role Fit "fix and recheck" in the original file format (9 Dec 2026).
// PDF: the edited lines are written into the uploaded PDF itself with pdf-lib (vendored in /pdfjs/):
//   each changed line is covered with white and the new wording is drawn at the same position, size and
//   a matching standard typeface, so everything that was not edited stays exactly as it was.
// DOCX: the changed paragraphs' text is replaced inside word/document.xml, keeping each paragraph's
//   style and its first run's formatting, and the file is zipped again.
// Shared by the browser (role-fit.js) and the Node tests. No network access, nothing is uploaded here.

// ---- line diff ---------------------------------------------------------------------------------
// Hunks of original lines [a0,a1) replaced by edited lines [b0,b1).
export function diffLines(a,b){
  const n=a.length,m=b.length,L=Array.from({length:n+1},()=>new Uint16Array(m+1));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)L[i][j]=a[i]===b[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
  const hunks=[];let i=0,j=0,cur=null;
  const open=()=>{if(!cur)cur={a0:i,a1:i,b0:j,b1:j};};
  while(i<n||j<m){
    if(i<n&&j<m&&a[i]===b[j]){if(cur){hunks.push(cur);cur=null;}i++;j++;continue;}
    open();
    if(j<m&&(i>=n||L[i][j+1]>=L[i+1][j])){j++;cur.b1=j;}else{i++;cur.a1=i;}
  }
  if(cur)hunks.push(cur);
  // A pure insertion joins the line before it (or after it, at the start), so it has somewhere to go.
  return hunks.map(h=>h.a0<h.a1?h:h.a0>0?{a0:h.a0-1,a1:h.a1,b0:h.b0-1,b1:h.b1}:{a0:0,a1:Math.min(1,n),b0:h.b0,b1:h.b1+(n?1:0)});
}
const lines=t=>String(t).replace(/\r/g,"").split("\n").map(s=>s.replace(/\s+/g," ").trim());

// ---- PDF ---------------------------------------------------------------------------------------
// One editable unit per text segment of the layout read by role-fit-pdf.mjs (viewport points, y = baseline from top).
export function pdfUnits(layout){
  const out=[];
  (layout?.pages||[]).forEach((pg,p)=>{
    const right=Math.max(0,...pg.lines.flatMap(l=>l.segs.map(s=>s.x1)));
    pg.lines.forEach((l,li)=>l.segs.forEach((s,si)=>out.push({p,li,y:l.y,size:s.sz||l.size,font:s.f??l.font,it:!!s.it,x0:s.x0,x1:s.x1,t:s.t,last:si===l.segs.length-1,next:l.segs[si+1]?.x0,right})));
  });
  return out;
}
export const pdfText=layout=>pdfUnits(layout).map(u=>u.t).join("\n");
function fontFor(lib,name,style={},slanted=false){
  const n=String(name||"").replace(/^[A-Z]{6}\+/,"");
  const bold=!!style?.bold||/bold|black|heavy|semibold|demi|cmbx|-b\b|,b\b/i.test(n),italic=slanted||!!style?.italic||/italic|oblique|cmti|-i\b|,i\b/i.test(n);
  const F=lib.StandardFonts;
  if(style?.mono||/mono|courier|cmtt|consol|menlo|inconsolata/i.test(n))return bold?(italic?F.CourierBoldOblique:F.CourierBold):italic?F.CourierOblique:F.Courier;
  if((style?.serif||/times|serif|cmr|cmbx|cmti|lmroman|garamond|georgia|cambria|libertin|palatino|minion|charter|book|baskerville|caslon|didot|computer ?modern|sabon|crimson|merriweather|tinos/i.test(n))&&!/sans/i.test(n))return bold?(italic?F.TimesRomanBoldItalic:F.TimesRomanBold):italic?F.TimesRomanItalic:F.TimesRoman;
  return bold?(italic?F.HelveticaBoldOblique:F.HelveticaBold):italic?F.HelveticaOblique:F.Helvetica;
}
const SWAP={"−":"-","‐":"-","‑":"-"," ":" "," ":" ","→":"->","≈":"~","≤":"<=","≥":">=","×":"x","✓":"","▪":"•","●":"•","◦":"•","·":"•"};
function encodable(font,s){
  let out="";
  for(const ch of String(s)){const c=SWAP[ch]??ch;try{font.widthOfTextAtSize(c,1);font.encodeText(c);out+=c;}catch{out+="";}}
  return out;
}
function wrap(font,text,size,widths){
  const words=text.split(/\s+/).filter(Boolean),rows=[];let row="";
  for(const w of words){
    const lim=widths[Math.min(rows.length,widths.length-1)],next=row?row+" "+w:w;
    if(!row||font.widthOfTextAtSize(next,size)<=lim)row=next;else{rows.push(row);row=w;}
  }
  if(row)rows.push(row);
  return rows;
}
// lib = the pdf-lib module; bytes = original PDF; layout = what role-fit-pdf.mjs read from it.
// read (optional) = bytes => layout, used to check that no unedited text went missing.
// The old text of each edited segment is removed from the page's content stream and the new wording is
// drawn in its place: same position and size, a matching standard typeface squeezed to the original
// letter width, wrapped into the lines it replaces. Everything else on the page is left as it was.
export async function editPdf(lib,bytes,layout,editedText,read){
  const units=pdfUnits(layout),before=units.map(u=>u.t),after=lines(editedText);
  const hunks=diffLines(before,after),changed=new Set();
  for(const h of hunks)for(let i=h.a0;i<h.a1;i++)changed.add(i);
  const doc=await lib.PDFDocument.load(bytes,{ignoreEncryption:true,updateMetadata:false});
  const pages=doc.getPages(),fonts=new Map(),long=[],covered=[];
  const embed=async key=>{if(!fonts.has(key))fonts.set(key,await doc.embedFont(key));return fonts.get(key);};
  const fontOf=u=>embed(fontFor(lib,layout.fonts?.[u.font],layout.styles?.[u.font],u.it));
  // Letter width of the original typeface relative to the standard one, so lines keep their length.
  const squeeze=async u=>{const f=await fontOf(u);let w=0;try{w=f.widthOfTextAtSize(encodable(f,u.t),u.size);}catch{}return w>0?Math.max(.8,Math.min(1.2,(u.x1-u.x0)/w)):1;};
  // 1. Plan each edit: wrap it into the lines it replaces; if it is longer, let it flow into the
  //    paragraph's following lines (as a word processor would), up to three of them.
  const plans=[];
  for(const h of hunks){
    const old=units.slice(h.a0,h.a1).filter((u,_,a)=>u.p===a[0].p);if(!old.length)continue;
    const first=old[0],font=await fontOf(first),sq=await squeeze(first);
    const parts=[after.slice(h.b0,h.b1).filter(Boolean).join(" ")];
    const colRight=Math.max(...units.filter(u=>u.p===first.p&&Math.abs(u.x0-first.x0)<=first.size*3).map(u=>u.x1));
    let size=first.size,rows,rowsAt;
    const fit=sz=>{
      const clean=encodable(font,parts.filter(Boolean).join(" "));
      rowsAt=[];for(const u of old)if(!rowsAt.some(r=>Math.abs(r.y-u.y)<1))rowsAt.push({y:u.y,x:u.x0});
      const right=Math.max(...old.map(u=>u.last?Math.max(u.x1,u.right):Math.max(u.x1,u.next-u.size*1.5)));
      rows=clean.trim()?wrap(font,clean,sz,rowsAt.map(r=>Math.max(20,(right-r.x)/sq))):[];
      return rows.length<=rowsAt.length;
    };
    for(let extra=0;!fit(size)&&extra<3;extra++){
      // The next line of the same paragraph: just below, same column, and the line above it ran to the margin.
      const last=old.at(-1),j=units.findIndex(u=>u.p===first.p&&u.y>last.y+first.size*.8&&u.y<last.y+first.size*1.9&&u.x0>=first.x0-1&&u.x0<=first.x0+first.size*3);
      const u=units[j];
      if(!u||changed.has(j)||!u.last||last.x1<colRight-first.size*2.5||Math.abs(u.size-first.size)>.6||/^[\u2022\u25aa\u25cf\u25e6\u00b7*\-\u2013]/.test(u.t))break;
      old.push(u);parts.push(u.t);changed.add(j);
    }
    for(let k=1;k<=5&&!fit(size);k++)size=first.size*(1-k*.04);
    if(rows.length>rowsAt.length)long.push(rows.join(" ").slice(0,60));
    plans.push({first,rows,rowsAt,size,sq,lead:rowsAt.length>1?(rowsAt.at(-1).y-rowsAt[0].y)/(rowsAt.length-1):first.size*1.25});
  }
  // 2. Remove the old text of every changed segment.
  for(let p=0;p<pages.length;p++){
    const boxes=units.filter((u,i)=>u.p===p&&changed.has(i));
    if(!boxes.length)continue;
    const page=pages[p],box=page.getCropBox();
    let removed=0;try{removed=await stripText(lib,doc,page,boxes,box);}catch{removed=0;}
    if(!removed){
      // Text we could not find in the page stream (e.g. inside a form XObject): cover it instead.
      for(const u of boxes)page.drawRectangle({x:box.x+u.x0-.6,y:box.y+box.height-u.y-u.size*.3,width:u.x1-u.x0+1.2,height:u.size*1.25,color:lib.rgb(1,1,1),borderWidth:0});
      covered.push(p+1);
    }
  }
  const draw=async(u,text,x,y,size,sq)=>{
    const page=pages[u.p],box=page.getCropBox(),font=await fontOf(u),clean=encodable(font,text);if(!clean.trim())return;
    const key=page.node.newFontDictionary(font.name,font.ref);
    page.pushOperators(lib.pushGraphicsState(),lib.beginText(),lib.setFillingRgbColor(0,0,0),lib.setFontAndSize(key,size),lib.setCharacterSqueeze(Math.round(sq*100)),lib.moveText(box.x+x,box.y+box.height-y),lib.showText(font.encodeText(clean)),lib.endText(),lib.popGraphicsState());
  };
  // 3. Draw the new wording (a wrapped bullet keeps its hanging indent).
  for(const {first,rows,rowsAt,size,sq,lead} of plans)
    for(let i=0;i<rows.length;i++){const at=rowsAt[i]||{y:rowsAt.at(-1).y+lead*(i-rowsAt.length+1),x:rowsAt.at(-1).x};await draw(first,rows[i],at.x,at.y,size,sq);}
  let out=await doc.save({useObjectStreams:false});
  // 3. If removing an operator took unedited words with it, draw those segments again.
  if(read&&changed.size){
    const check=await read(out.slice()).catch(()=>null);
    if(check){
      const now=pdfUnits(check),have=new Set(now.map(u=>u.p+":"+u.t));
      const near=units.filter((u,i)=>!changed.has(i)&&[...changed].some(j=>units[j].p===u.p&&Math.abs(units[j].y-u.y)<units[j].size*.6));
      const lost=near.filter(u=>!have.has(u.p+":"+u.t)&&!now.some(v=>v.p===u.p&&Math.abs(v.y-u.y)<1&&v.t.includes(u.t)));
      if(lost.length){for(const u of lost)await draw(u,u.t,u.x0,u.y,u.size,await squeeze(u));out=await doc.save({useObjectStreams:false});}
    }
  }
  return {bytes:out,long,covered,changed:hunks.length};
}

// ---- removing the old text from the page -------------------------------------------------------
// Covering old words with white would leave them in the file, where screening software still reads them.
// So the page's content stream is parsed, and every text-showing operator whose start lies on a changed
// line is dropped. Only positions are tracked (q/Q/cm, BT, Td/TD/Tm/T*, TL, Ts), which is all that is needed
// to find each operator's baseline. Text drawn inside form XObjects is not touched; such lines are covered
// with white instead and reported.
const WS=new Set([0,9,10,12,13,32]),DELIM=new Set([40,41,60,62,91,93,123,125,47,37]);
export function tokens(b){
  const out=[];let i=0;const n=b.length;
  while(i<n){
    const c=b[i];
    if(WS.has(c)){i++;continue;}
    if(c===37){while(i<n&&b[i]!==10&&b[i]!==13)i++;continue;}
    const s=i;
    if(c===40){let depth=0;for(;i<n;i++){if(b[i]===92){i++;continue;}if(b[i]===40)depth++;else if(b[i]===41&&--depth===0){i++;break;}}out.push({k:"str",s,e:i});continue;}
    if(c===60&&b[i+1]===60){out.push({k:"<<",s,e:i+2});i+=2;continue;}
    if(c===62&&b[i+1]===62){out.push({k:">>",s,e:i+2});i+=2;continue;}
    if(c===60){while(i<n&&b[i]!==62)i++;i++;out.push({k:"str",s,e:i});continue;}
    if(c===91||c===93||c===123||c===125){out.push({k:String.fromCharCode(c),s,e:i+1});i++;continue;}
    if(c===47){i++;while(i<n&&!WS.has(b[i])&&!DELIM.has(b[i]))i++;out.push({k:"name",s,e:i});continue;}
    while(i<n&&!WS.has(b[i])&&!DELIM.has(b[i]))i++;
    if(i===s){i++;continue;}
    let t="";for(let j=s;j<i;j++)t+=String.fromCharCode(b[j]);
    if(/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t))out.push({k:"num",v:Number(t),s,e:i});
    else{
      out.push({k:"op",v:t,s,e:i});
      // Inline image data is binary: skip to its EI.
      if(t==="ID"){i++;while(i<n&&!(b[i]===69&&b[i+1]===73&&(i+2>=n||WS.has(b[i+2]))&&WS.has(b[i-1])))i++;i+=2;}
    }
  }
  return out;
}
const mul=(m,n)=>[m[0]*n[0]+m[1]*n[2],m[0]*n[1]+m[1]*n[3],m[2]*n[0]+m[3]*n[2],m[2]*n[1]+m[3]*n[3],m[4]*n[0]+m[5]*n[2]+n[4],m[4]*n[1]+m[5]*n[3]+n[5]];
const I=[1,0,0,1,0,0];
// Returns byte ranges [start,end) of text-showing operators (with their operands) and each one's start point in user space.
export function textShows(bytes){
  const tk=tokens(bytes),shows=[],stack=[];let ctm=I,tm=I,tlm=I,TL=0,rise=0,args=[],argStart=-1,depth=0;
  for(const t of tk){
    if(t.k==="["||t.k==="<<"){if(argStart<0)argStart=t.s;depth++;args.push(t);continue;}
    if(t.k==="]"||t.k===">>"){depth--;args.push(t);continue;}
    if(t.k!=="op"||depth>0){if(argStart<0)argStart=t.s;args.push(t);continue;}
    const nums=args.filter(a=>a.k==="num").map(a=>a.v),op=t.v,start=argStart<0?t.s:argStart;
    const td=(x,y)=>{tlm=mul([1,0,0,1,x,y],tlm);tm=tlm;};
    switch(op){
      case "q":stack.push(ctm);break;
      case "Q":ctm=stack.pop()||I;break;
      case "cm":if(nums.length>=6)ctm=mul(nums.slice(-6),ctm);break;
      case "BT":tm=tlm=I;break;
      case "Td":if(nums.length>=2)td(nums.at(-2),nums.at(-1));break;
      case "TD":if(nums.length>=2){TL=-nums.at(-1);td(nums.at(-2),nums.at(-1));}break;
      case "Tm":if(nums.length>=6){tlm=nums.slice(-6);tm=tlm;}break;
      case "TL":if(nums.length)TL=nums.at(-1);break;
      case "Ts":if(nums.length)rise=nums.at(-1);break;
      case "T*":td(0,-TL);break;
      case "'":case '"':td(0,-TL);/* falls through */
      case "Tj":case "TJ":{
        const m=mul(mul([1,0,0,1,0,rise],tm),ctm);
        shows.push({s:start,e:t.e,x:m[4],y:m[5]});break;
      }
    }
    args=[];argStart=-1;
  }
  return shows;
}
async function stripText(lib,doc,page,bands,box){
  const raw=page.node.Contents();if(!raw)return 0;
  const list=raw instanceof lib.PDFArray?raw.asArray().map(r=>doc.context.lookup(r)):[raw];
  const parts=list.map(s=>s instanceof lib.PDFRawStream?lib.decodePDFRawStream(s).decode():s?.getContents?.()||new Uint8Array());
  const len=parts.reduce((a,p)=>a+p.length+1,0),all=new Uint8Array(len);let at=0;for(const p of parts){all.set(p,at);at+=p.length;all[at++]=10;}
  // An operator belongs to a segment when it starts on that segment's baseline, between its ends.
  const drop=textShows(all).filter(sh=>{const vx=sh.x-box.x,vy=box.y+box.height-sh.y;return bands.some(b=>Math.abs(vy-b.y)<=b.size*.45&&vx>=b.x0-b.size*.6&&vx<=b.x1+.5);});
  if(!drop.length)return 0;
  const keep=[];let from=0;for(const d of drop){keep.push(all.subarray(from,d.s));from=d.e;}keep.push(all.subarray(from));
  const size=keep.reduce((a,k)=>a+k.length,0),out=new Uint8Array(size);at=0;for(const k of keep){out.set(k,at);at+=k.length;}
  page.node.set(lib.PDFName.of("Contents"),doc.context.register(doc.context.flateStream(out)));
  return drop.length;
}

// ---- DOCX --------------------------------------------------------------------------------------
const W="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
let crcTable=null;
function crc32(b){
  if(!crcTable){crcTable=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;crcTable[n]=c>>>0;}}
  let c=0xffffffff;for(let i=0;i<b.length;i++)c=crcTable[(c^b[i])&255]^(c>>>8);return (c^0xffffffff)>>>0;
}
async function inflate(data){
  const s=new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
// Minimal zip reader: central directory, stored or deflated entries.
export async function unzip(bytes){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let e=bytes.length-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;
  if(e<0)throw Error("Not a zip file");
  const count=v.getUint16(e+10,true);let p=v.getUint32(e+16,true);const files=[];
  for(let i=0;i<count;i++){
    if(v.getUint32(p,true)!==0x02014b50)throw Error("Bad zip directory");
    const method=v.getUint16(p+10,true),size=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),off=v.getUint32(p+42,true);
    const name=new TextDecoder().decode(bytes.subarray(p+46,p+46+nl));
    const start=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true),raw=bytes.subarray(start,start+size);
    files.push({name,data:method===0?raw.slice():method===8?await inflate(raw):null});
    p+=46+nl+xl+cl;
  }
  if(files.some(f=>!f.data))throw Error("Unsupported zip compression");
  return files;
}
// Stored (uncompressed) zip; Word and every docx reader accept it.
export function zip(files){
  const enc=new TextEncoder(),parts=[],dir=[];let off=0;
  for(const f of files){
    const name=enc.encode(f.name),crc=crc32(f.data),h=new Uint8Array(30+name.length),v=new DataView(h.buffer);
    v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x0800,true);v.setUint32(14,crc,true);v.setUint32(18,f.data.length,true);v.setUint32(22,f.data.length,true);v.setUint16(26,name.length,true);h.set(name,30);
    const c=new Uint8Array(46+name.length),w=new DataView(c.buffer);
    w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,0x0800,true);w.setUint32(16,crc,true);w.setUint32(20,f.data.length,true);w.setUint32(24,f.data.length,true);w.setUint16(28,name.length,true);w.setUint32(42,off,true);c.set(name,46);
    parts.push(h,f.data);dir.push(c);off+=h.length+f.data.length;
  }
  const size=dir.reduce((a,c)=>a+c.length,0),end=new Uint8Array(22),v=new DataView(end.buffer);
  v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,size,true);v.setUint32(16,off,true);
  const out=new Uint8Array(off+size+22);let at=0;for(const p of [...parts,...dir,end]){out.set(p,at);at+=p.length;}
  return out;
}
// Paragraphs of the main document, in order, skipping the duplicate fallback copies of text boxes.
function paragraphs(xml){
  return [...xml.getElementsByTagNameNS(W,"p")].filter(p=>{for(let n=p.parentNode;n;n=n.parentNode)if(n.localName==="Fallback")return false;return true;});
}
function paraText(p){
  let t="";
  const walk=n=>{for(const c of n.childNodes){if(c.namespaceURI===W&&c.localName==="t")t+=c.textContent;else if(c.namespaceURI===W&&(c.localName==="tab"))t+=" ";else if(c.namespaceURI===W&&c.localName==="br")t+=" ";else if(c.namespaceURI===W&&c.localName==="p")continue;else if(c.childNodes?.length)walk(c);}};
  walk(p);return t.replace(/\s+/g," ").trim();
}
// DOMParser is passed in so Node tests can supply one.
export async function readDocx(bytes,Parser=globalThis.DOMParser){
  const files=await unzip(bytes),main=files.find(f=>f.name==="word/document.xml");
  if(!main)throw Error("That isn't a Word document.");
  const xml=new Parser().parseFromString(new TextDecoder().decode(main.data),"application/xml");
  const paras=paragraphs(xml).map(paraText);
  return {files,paras,text:paras.filter(Boolean).join("\n")};
}
// The editable text is the non-empty paragraphs, one per line.
export async function editDocx(docx,editedText,Parser=globalThis.DOMParser,Serializer=globalThis.XMLSerializer){
  const main=docx.files.find(f=>f.name==="word/document.xml");
  const xml=new Parser().parseFromString(new TextDecoder().decode(main.data),"application/xml");
  const all=paragraphs(xml),filled=all.filter(p=>paraText(p));
  const before=filled.map(paraText),after=lines(editedText);
  for(const h of diffLines(before,after)){
    const text=after.slice(h.b0,h.b1).filter(Boolean).join(" ");
    filled.slice(h.a0,h.a1).forEach((p,k)=>{
      const ts=[...p.getElementsByTagNameNS(W,"t")];
      for(const n of [...p.getElementsByTagNameNS(W,"tab"),...p.getElementsByTagNameNS(W,"br")])n.parentNode.removeChild(n);
      ts.forEach((t,i)=>{t.textContent=i===0&&k===0?text:"";if(i===0)t.setAttributeNS("http://www.w3.org/XML/1998/namespace","xml:space","preserve");});
      if(!ts.length&&k===0&&text){const r=xml.createElementNS(W,"w:r"),t=xml.createElementNS(W,"w:t");t.textContent=text;r.appendChild(t);p.appendChild(r);}
    });
  }
  const out=new TextEncoder().encode(new Serializer().serializeToString(xml));
  return zip(docx.files.map(f=>f.name==="word/document.xml"?{name:f.name,data:out}:f));
}
