// Role Fit: reads a CV PDF with pdf.js (vendored under /pdfjs/) and returns positioned lines,
// so the Worker can score the real layout and get the text in reading order.
// Shared by the browser (role-fit.js) and the Node tests.
export const MAX_PAGES=4,MAX_LINES=220,MAX_SEGS=12;
const r1=n=>Math.round(n*10)/10;
export async function readPdfLayout(lib,data){
  const doc=await lib.getDocument({data,isEvalSupported:false,disableFontFace:true,useSystemFonts:false,stopAtErrors:false,fontExtraProperties:true}).promise;
  try{
    const pages=[],fonts=new Map();
    for(let i=1;i<=Math.min(doc.numPages,MAX_PAGES);i++){
      const page=await doc.getPage(i),vp=page.getViewport({scale:1}),tc=await page.getTextContent();
      try{await page.getOperatorList();}catch{}
      const items=[];
      for(const t of tc.items){
        if(!t.str||!t.str.trim()||!t.transform)continue;
        const [a,b,c,d,e,f]=t.transform,size=Math.hypot(c,d)||Math.hypot(a,b);
        if(!(size>1)||Math.abs(b)>Math.abs(a)*.2)continue; // skip rotated text
        const [x,y]=vp.convertToViewportPoint(e,f);
        if(!fonts.has(t.fontName))fonts.set(t.fontName,fonts.size);
        items.push({x,y,w:Math.max(0,t.width||0),size,font:fonts.get(t.fontName),it:Math.abs(c)>Math.abs(d)*.12,t:t.str});
      }
      pages.push({w:r1(vp.width),h:r1(vp.height),lines:toLines(items)});
    }
    // Real font names (e.g. "ABCDEF+CMBX10") need the operator list, which loads each font.
    // Style flags are kept for "fix and recheck", which redraws edited lines in a matching standard typeface.
    const names=[],styles=[];
    for(const [id,ix] of fonts){let n="",o=null;try{const p=await doc.getPage(1);o=p.commonObjs.has(id)?p.commonObjs.get(id):null;n=String(o?.name||"");}catch{}names[ix]=n.slice(0,60);styles[ix]={serif:!!o?.isSerifFont,mono:!!o?.isMonospace,bold:!!o?.bold,italic:!!o?.italic};}
    return {numPages:doc.numPages,fonts:names,styles,pages};
  }finally{(doc.destroy||doc.cleanup)?.call(doc);}
}
// Items on one baseline form a line; a gap wider than ~2.5 em splits it into segments
// (e.g. a title on the left and a date on the right).
export function toLines(items){
  items.sort((p,q)=>p.y-q.y||p.x-q.x);
  const rows=[];
  for(const it of items){
    const row=rows.find(r=>Math.abs(r.y-it.y)<=Math.min(r.size,it.size)*.45);
    if(row){row.items.push(it);row.size=Math.max(row.size,it.size);}else rows.push({y:it.y,size:it.size,items:[it]});
  }
  rows.sort((p,q)=>p.y-q.y);
  return rows.slice(0,MAX_LINES).map(r=>{
    const its=r.items.sort((p,q)=>p.x-q.x),segs=[];
    for(const it of its){
      const s=segs[segs.length-1];
      if(s&&it.x-s.x1<=it.size*2.5){const gap=it.x-s.x1;s.t+=(gap>it.size*.12&&!/\s$/.test(s.t)&&!/^\s/.test(it.t)?" ":"")+it.t;s.x1=Math.max(s.x1,it.x+it.w);s.items.push(it);}
      else segs.push({x0:it.x,x1:it.x+it.w,t:it.t,items:[it]});
    }
    // Size and font that cover most characters on the line.
    const tally=(key,list=its)=>{const m=new Map();for(const it of list)m.set(key(it),(m.get(key(it))||0)+it.t.length);return [...m].sort((p,q)=>q[1]-p[1])[0][0];};
    // Per segment: f = font index, sz = size, it = slanted (synthetic italic).
    return {y:r1(r.y),size:r1(tally(it=>r1(it.size))),font:tally(it=>it.font),
      segs:segs.slice(0,MAX_SEGS).map(s=>({x0:r1(s.x0),x1:r1(s.x1),t:s.t.replace(/\s+/g," ").trim(),f:tally(it=>it.font,s.items),sz:r1(tally(it=>r1(it.size),s.items)),...(tally(it=>it.it,s.items)?{it:true}:{})})).filter(s=>s.t)};
  }).filter(l=>l.segs.length);
}
