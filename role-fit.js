/* Role Fit: CV and optional cover letter review for a specific role (subscribers only).
   Loaded on demand from the Firms tab. The review reads documents once; the CV and letter are then saved with the review
   (R2, server side) so past results can offer them for download, and deleted with it. */
(function(){
"use strict";
if(window.OrbiRoleFit)return;
const CSS=`
.rf{--rf-1:#ef6b6b;--rf-2:#f29a5c;--rf-3:#f0c36d;--rf-4:#77d6a2;--rf-5:#6aa5ff;display:grid;gap:16px;min-width:0}
:root[data-theme=light] .rf{--rf-1:#c94545;--rf-2:#c46a26;--rf-3:#a87d0c;--rf-4:#2c8659;--rf-5:#3f6fb5}
.rf *{box-sizing:border-box}
.rf-card{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius,20px);padding:clamp(16px,2vw,22px);min-width:0}
.rf-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 28px;align-items:start}
.rf-form>.rf-field{margin:0}
.rf-wide{grid-column:1/-1}
.rf-field{display:grid;gap:8px;margin:0 0 16px;min-width:0}
.rf-field:last-child{margin-bottom:0}
.rf-lbl{display:block;font-weight:600;font-size:13px;line-height:18px;color:var(--text)}
.rf-lbl em{font-style:normal;font-weight:400;color:var(--muted)}
.rf input[type=text],.rf select,.rf textarea{width:100%;min-width:0;font:inherit;font-size:14px;color:var(--text);background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:10px 12px}
.rf input[type=text],.rf select,.rf textarea{margin:0;box-shadow:none}
.rf input[type=text],.rf select{display:block;height:42px;padding-top:0;padding-bottom:0;line-height:normal;vertical-align:top}
.rf select{appearance:none;-webkit-appearance:none;padding-right:36px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%238d92a5' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 14px center;cursor:pointer}
.rf textarea{resize:vertical;min-height:112px;line-height:1.45}
.rf input:focus-visible,.rf select:focus-visible,.rf textarea:focus-visible,.rf button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.rf-chips{display:flex;flex-wrap:wrap;gap:8px;min-height:42px;align-items:center}
.rf-chip{border:1px solid var(--line);background:transparent;color:var(--text);border-radius:999px;padding:7px 14px;font:inherit;font-size:13px;font-weight:500;cursor:pointer;min-height:34px}
.rf-chip[aria-checked=true]{border-color:var(--accent);background:var(--accent-soft)}
.rf-depth{display:flex;flex-direction:column;align-items:flex-start;gap:1px;border-radius:12px;padding:8px 14px;text-align:left;min-width:150px}
.rf-kept{border-left:3px solid var(--line);padding:2px 0 2px 10px;margin:6px 0;font-size:14px}
.rf-depth b{font-weight:600}.rf-depth span{font-size:12px;color:var(--muted)}
.rf-chip:disabled{opacity:.5;cursor:not-allowed}
.rf-redo>.rf-chips{margin-top:12px}
.rf-drop{display:flex;align-items:center;gap:12px;flex-wrap:wrap;border:1.5px dashed var(--line);border-radius:14px;padding:14px;min-width:0}
.rf-drop.has{border-style:solid}
.rf-icon{width:38px;height:38px;flex:none;border-radius:10px;display:grid;place-items:center;background:var(--accent-soft);color:var(--accent)}
.rf-drop-text{flex:1;min-width:140px;display:grid;gap:2px}
.rf-drop-text b{font-weight:600;font-size:14px;overflow-wrap:anywhere}
.rf-small{font-size:12.5px;color:var(--muted)}
.rf-link{background:none;border:0;padding:0;color:var(--text-2);font:inherit;font-size:12.5px;text-decoration:underline;cursor:pointer}
.rf-foot{display:flex;align-items:center;justify-content:space-between;gap:12px 20px;flex-wrap:wrap;margin-top:18px;padding-top:16px;border-top:1px solid var(--line)}
.rf-go{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.rf-notes{display:grid;gap:4px;max-width:520px;font-size:12.5px;color:var(--text-2)}
.rf-err{color:var(--rf-1);font-size:13px;margin:10px 0 0}
.rf-err:empty{display:none}
.rf-res{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start}
.rf-score{display:flex;align-items:center;gap:18px;margin-bottom:6px}
.rf-ring{position:relative;width:88px;height:88px;flex:none}
.rf-ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.rf-ring b{position:absolute;inset:0;display:grid;place-items:center;font-size:24px;font-weight:700}
.rf-big{font-size:28px;font-weight:700;line-height:1.1}
.rf-big small{font-size:14px;font-weight:600;color:var(--text-2)}
.rf-verdict{font-weight:600;margin:2px 0}
.rf-tabs{display:flex;background:var(--bg);border:1px solid var(--line);border-radius:999px;padding:3px;margin:14px 0 4px}
.rf-tab{flex:1;border:0;background:none;color:var(--text-2);font:inherit;font-weight:600;font-size:13.5px;border-radius:999px;padding:7px 10px;cursor:pointer}
.rf-tab[aria-selected=true]{background:var(--accent-soft);color:var(--text)}
.rf-tab span{margin-left:6px}
.rf-row{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(70px,1fr) 34px;gap:14px;align-items:center;padding:11px 0;border-bottom:1px solid var(--line)}
.rf-row:last-child{border-bottom:0}
.rf-row b{display:block;font-weight:600;font-size:14px}
.rf-row span{color:var(--muted);font-size:12px}
.rf-bar{height:6px;border-radius:9px;background:var(--empty,var(--line));overflow:hidden}
.rf-bar i{display:block;height:100%;border-radius:9px}
.rf-row em{font-style:normal;font-weight:700;text-align:right}
.rf h3{font-size:15px;font-weight:600;margin:0 0 10px}
.rf-fix{margin-top:14px}
.rf-call{display:flex;align-items:flex-start;gap:8px;margin:12px 0 0;font-size:13px;line-height:1.45}
.rf-call i{width:9px;height:9px;border-radius:50%;flex:none;margin-top:5px}
.rf-call span{color:var(--text-2)}
.rf-read{margin-top:12px;padding:12px 14px;border:1px solid var(--line);border-radius:14px;background:var(--surface-2)}
.rf-read b{display:block;font-size:13px;margin-bottom:6px}
.rf-read p,.rf-read ul{margin:0;font-size:13px;color:var(--text-2);line-height:1.45}
.rf-read ul{padding-left:18px;display:grid;gap:5px}
.rf-fix ol{margin:8px 0 0;padding-left:18px;font-size:13px;color:var(--text-2);display:grid;gap:5px}
.rf-line{padding:12px 0;border-bottom:1px solid var(--line);font-size:13px}
.rf-line:last-of-type{border-bottom:0}
.rf-tag{display:block;font-size:11.5px;font-weight:600;letter-spacing:.4px;text-transform:uppercase;color:var(--accent);margin-bottom:6px}
.rf-was,.rf-now{padding-left:10px;border-left:2px solid var(--rf-1);color:var(--muted);margin-bottom:6px;overflow-wrap:anywhere}
.rf-now{border-color:var(--rf-4);color:var(--text)}
.rf-now mark{background:none;color:var(--rf-3);font-weight:600}
.rf-why{color:var(--text-2);font-size:12.5px}
.rf-kw{display:flex;flex-wrap:wrap;gap:7px}
.rf-kw span{font-size:12.5px;border-radius:999px;padding:4px 10px;background:var(--surface-2);color:var(--text-2)}
.rf-kw span.miss{background:transparent;border:1px dashed var(--rf-3);color:var(--rf-3)}
.rf-sec{margin-top:18px}
.rf-past-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:4px}
.rf-past-head h3{margin:0}
.rf-past{display:grid}
.rf-item{display:flex;align-items:center;gap:12px;border-bottom:1px solid var(--line);min-width:0}
.rf-item:last-child{border-bottom:0}
.rf-pick{flex:1;display:flex;align-items:center;gap:14px;min-width:0;background:none;border:0;padding:12px 0;color:inherit;font:inherit;text-align:left;cursor:pointer}
.rf-badge{width:44px;height:44px;flex:none;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:15px;border:3px solid currentColor}
.rf-item-text{display:grid;gap:2px;min-width:0}
.rf-item-text b{font-weight:600;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rf-item .tip-del{flex:none}
.rf-busy{display:flex;align-items:center;gap:14px;padding:28px 6px}
.rf-spin{width:22px;height:22px;border-radius:50%;border:3px solid var(--accent-soft);border-top-color:var(--accent);animation:rf-spin 1s linear infinite;flex:none}
@keyframes rf-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.rf-spin{animation:none}}
.rf-use{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;margin-top:8px}
.rf-blank{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--text-2)}
.rf .rf-blank input[type=text]{width:112px;height:34px;font-size:13px;padding:0 10px;border-radius:10px}
.rf-used{font-size:12.5px;font-weight:600;color:var(--rf-4)}
.rf-redo{margin-top:18px;padding-top:16px;border-top:1px solid var(--line);display:grid;gap:10px}
.rf-redo h3{margin:0}
.rf .btn.ghost{border-color:var(--line);background:transparent}
.rf .btn.ghost:hover{border-color:color-mix(in srgb,var(--accent) 55%,var(--line))}
.rf-text{border:1px solid var(--line);border-radius:12px;min-width:0;overflow:hidden}
.rf-text-head{display:flex;align-items:center;gap:8px;width:100%;background:none;border:0;padding:11px 12px;color:var(--text);font:inherit;font-weight:600;font-size:13.5px;text-align:left;cursor:pointer}
.rf-text-head svg{flex:none;transition:transform .15s}
.rf-text-head[aria-expanded=true] svg{transform:rotate(90deg)}
.rf-text textarea{display:block;margin:0;border:0;border-top:1px solid var(--line);border-radius:0;min-height:260px;font-size:13px}
.rf-dl{display:flex;flex-wrap:wrap;gap:8px 10px}
.rf-drop .tip-del{flex:none;opacity:.8}
.rf-wait{display:grid;gap:0}
.rf-wait-head{display:flex;align-items:center;gap:14px}
.rf-wait-head h2{font-size:17px;font-weight:600;margin:0;line-height:1.3}
.rf-time{margin-left:auto;font-size:13px;color:var(--muted);white-space:nowrap}
.rf-time b{color:var(--text);font-weight:600;font-variant-numeric:tabular-nums}
.rf-prog{height:6px;border-radius:9px;background:var(--surface-2);margin:16px 0 14px;overflow:hidden}
.rf-prog i{display:block;height:100%;width:0;background:var(--accent);border-radius:9px;transition:width 1s linear}
.rf-wait .rf-kw span b{color:var(--text);font-weight:600}
.rf-wait-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:16px;margin-top:18px;align-items:start}
.rf-steps{list-style:none;margin:0;padding:0;display:grid;gap:2px}
.rf-steps li{display:flex;align-items:center;gap:12px;padding:8px 0;font-size:14px;color:var(--muted)}
.rf-steps li i{width:22px;height:22px;border-radius:50%;border:2px solid var(--line);flex:none;display:grid;place-items:center}
.rf-steps li.done{color:var(--text-2)}
.rf-steps li.done i{background:var(--accent);border-color:var(--accent)}
.rf-steps li.done i:after{content:"";width:9px;height:5px;border:2px solid var(--on-accent,#fff);border-top:0;border-right:0;transform:rotate(-45deg) translate(1px,-1px)}
.rf-steps li.now{color:var(--text);font-weight:600}
.rf-steps li.now i{border:3px solid var(--accent-soft);border-top-color:var(--accent);animation:rf-spin 1s linear infinite}
.rf-steps li small{margin-left:auto;font-size:12px;color:var(--muted);font-weight:400;white-space:nowrap}
.rf-tip{padding:16px 18px;border:1px solid var(--line);border-radius:14px;background:var(--surface-2);min-height:100%}
.rf-tip .rf-tag{margin-bottom:8px}
.rf-tip p{margin:0;font-size:14px;line-height:1.5;color:var(--text)}
.rf-dots{display:flex;align-items:center;gap:6px;margin-top:14px;font-size:12px;color:var(--muted)}
.rf-dots i{width:6px;height:6px;border-radius:9px;background:var(--line);transition:width .2s}
.rf-dots i.on{background:var(--accent);width:16px}
.rf-dots span{margin-left:auto}
.rf-wait-note{margin:14px 0 0}
.rf-sk{display:grid;grid-template-columns:auto minmax(0,1fr);gap:28px;align-items:center}
.rf-sk-ring{width:96px;height:96px;border-radius:50%;border:9px solid var(--surface-2)}
.rf-sk-rows{display:grid;gap:14px}
.rf-sk-row{display:grid;grid-template-columns:130px minmax(0,1fr) 30px;gap:14px;align-items:center}
.rf-sk-row i{display:block;height:10px;border-radius:9px;background:var(--surface-2)}
.rf-docs{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;margin-top:12px}
.rf-docs .rf-small{flex-basis:100%}
@media (max-width:760px){.rf-wait-head{flex-wrap:wrap}.rf-wait-head h2{flex:1;font-size:16px}.rf-time{order:3;width:100%;margin:-4px 0 0 36px}
.rf-wait-grid{grid-template-columns:1fr}.rf-sk{grid-template-columns:1fr;justify-items:center}.rf-sk-rows{width:100%}.rf-sk-row{grid-template-columns:90px minmax(0,1fr) 26px}}
@media (prefers-reduced-motion:reduce){.rf-steps li.now i{animation:none}.rf-prog i,.rf-dots i{transition:none}}
@media (prefers-reduced-motion:reduce){.rf-text-head svg{transition:none}}
.rf-delta{display:inline-block;margin-left:8px;font-size:13px;font-weight:700;vertical-align:middle}
.rf-delta.up{color:var(--rf-4)}.rf-delta.down{color:var(--rf-1)}.rf-delta.same{color:var(--muted)}
.rf-row em .rf-delta{margin-left:0;display:block;font-size:11.5px;font-weight:600}
@media (max-width:760px){.rf-form,.rf-res{grid-template-columns:1fr}.rf-form{gap:16px}
.rf-row{grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"t s" "b b";gap:8px 12px}.rf-row>div:first-child{grid-area:t}.rf-row .rf-bar{grid-area:b}.rf-row em{grid-area:s;align-self:start}
.rf-ring{width:76px;height:76px}.rf-ring b{font-size:21px}.rf-big{font-size:25px}.rf-score{align-items:flex-start;gap:14px}}
`;
const LEVELS=[["spring","Spring week"],["internship","Internship"],["graduate","Graduate"]];
const tone=v=>v<3?1:v<5?2:v<7?3:v<8.5?4:5;
const col=v=>"var(--rf-"+tone(v)+")";
function h(tag,attrs,...kids){
  const n=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs||{})){
    if(v==null||v===false)continue;
    if(k==="class")n.className=v;else if(k==="style")n.style.cssText=v;else if(k.startsWith("on"))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v===true?"":v);
  }
  for(const k of kids.flat()){if(k==null||k===false)continue;n.append(k.nodeType?k:document.createTextNode(String(k)));}
  return n;
}
const svgIcon=(d,size=20)=>{const s=document.createElementNS("http://www.w3.org/2000/svg","svg");s.setAttribute("viewBox","0 0 24 24");s.setAttribute("width",String(size));s.setAttribute("height",String(size));s.setAttribute("fill","none");s.setAttribute("stroke","currentColor");s.setAttribute("stroke-width",size<16?"1.9":"2");s.setAttribute("stroke-linecap","round");s.setAttribute("aria-hidden","true");for(const p of d){const e=document.createElementNS(s.namespaceURI,"path");e.setAttribute("d",p);s.append(e);}return s;};
const X=["M18 6 6 18","M6 6l12 12"];
const DOC=["M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z","M14 3v5h5"],PLUS=["M12 5v14","M5 12h14"];
function ensureStyle(){if(document.getElementById("rf-style"))return;const s=document.createElement("style");s.id="rf-style";s.textContent=CSS;document.head.append(s);}
// Gold blanks ([number], [x]%) that the user must fill with real figures.
function withBlanks(text){const out=[];let last=0;for(const m of text.matchAll(/\[[a-z %]{1,20}\]%?/gi)){out.push(text.slice(last,m.index),h("mark",null,m[0]));last=m.index+m[0].length;}out.push(text.slice(last));return out;}
function readFile(file){return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(",")[1]||"");r.onerror=()=>no(Error("That file couldn't be read."));r.readAsDataURL(file);});}
// Read the PDF's layout in the browser (pdf.js, loaded only when a PDF is chosen). On any failure the
// PDF itself is sent and the Worker extracts plain text instead.
let pdfLib=null;
async function readLayout(file){
  try{
    const base=document.baseURI;
    pdfLib=pdfLib||Promise.all([import(new URL("pdfjs/pdf.min.mjs",base).href),import(new URL("role-fit-pdf.mjs",base).href)]).then(([lib,mod])=>{lib.GlobalWorkerOptions.workerSrc=new URL("pdfjs/pdf.worker.min.mjs",base).href;return {lib,mod};});
    const {lib,mod}=await pdfLib;
    const layout=await mod.readPdfLayout(lib,new Uint8Array(await file.arrayBuffer()));
    const chars=layout.pages.reduce((a,p)=>a+p.lines.reduce((b,l)=>b+l.segs.reduce((c,g)=>c+g.t.length,0),0),0);
    return chars>=200?layout:null;
  }catch(e){pdfLib=null;return null;}
}

// Fix and recheck: rewrites are placed into the person's own text by matching the quoted line loosely
// (spacing, quote marks and hyphens differ between the PDF text and the review's quote).
const BLANK=/\[(?:number|name|x|[a-z ]{1,20})\]%?/gi,HAS_BLANK=/\[(?:number|name|x|[a-z ]{1,20})\]%?/i;
function looseFind(text,quote){
  const words=String(quote||"").trim().split(/\s+/).filter(Boolean);if(!words.length)return null;
  const re=new RegExp(words.map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&").replace(/['\u2018\u2019]/g,"['\u2018\u2019]").replace(/["\u201c\u201d]/g,'["\u201c\u201d]').replace(/[-\u2010-\u2015\u2212]/g,"[-\u2010-\u2015\u2212]")).join("\\s+"),"i");
  const m=re.exec(text);return m?{at:m.index,len:m[0].length}:null;
}
function fillBlanks(rewrite,vals){let i=0;return rewrite.replace(BLANK,m=>{const v=(vals||[])[i++];return v&&v.trim()?(m.endsWith("%")&&!/%$/.test(v.trim())?v.trim()+"%":v.trim()):m;});}
// Writing edits back into the original PDF or Word file (role-fit-edit.mjs, pdf-lib), loaded only when needed.
let editLib=null;
function loadEdit(withPdf){
  const base=document.baseURI;
  editLib=editLib||import(new URL("role-fit-edit.mjs",base).href);
  return Promise.all([editLib,withPdf?import(new URL("pdfjs/pdf-lib.min.mjs",base).href):null]).then(([edit,pdf])=>({edit,pdf})).catch(e=>{editLib=null;throw e;});
}
const b64=bytes=>{let s="";for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(s);};
const unb64=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
// The same per-segment text that role-fit-edit.mjs edits (kept here so the draft appears without loading it).
const layoutLines=l=>(l?.pages||[]).flatMap(p=>p.lines.flatMap(x=>x.segs.map(s=>s.t))).join("\n");
const kindOf=d=>d?.docx?"docx":d?.layout&&d?.pdf?"pdf":"text";
function save(blob,name){const a=h("a",{href:URL.createObjectURL(blob),download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);}
const stem=n=>String(n||"document").replace(/\.[a-z0-9]+$/i,"").slice(0,60);
// What can be downloaded later: the uploaded PDF or Word file, or the pasted text.
function snap(d){
  if(!d)return null;
  if(d.paste!=null)return d.paste.trim()?{text:d.paste}:null;
  if(d.docx&&d.bytes)return {name:d.name,type:"docx",data:b64(d.bytes)};
  if(d.pdf)return {name:d.name,type:"pdf",data:d.pdf};
  if(d.docx)return {name:stem(d.name)+".txt",text:d.docx.text};
  return null;
}
// Shown while a review runs. Times match the "Takes about" hint on the form.
const EXPECT={deep:[40,60],quick:[15,30]};
const GENERAL_TIPS=["Screeners skim a CV in under a minute, so lead each line with the result and a number.","Put your grades where they're seen first: degree marks, A-levels or IB, and any ranking.","Cut responsibilities that don't show an outcome. \u201cLed\u201d, \u201cbuilt\u201d and \u201cwon\u201d beat \u201chelped with\u201d.","Keep it to one page if you can, with consistent dates, fonts and spacing."];
function mount(root,opts){
  ensureStyle();
  const firms=(opts.firms||[]).slice().sort((a,b)=>a.name.localeCompare(b.name));
  const state={role:"",level:"graduate",firm:opts.firm&&firms.some(f=>f.id===opts.firm)?opts.firm:"",other:"",office:"",jobAd:"",cv:null,letter:null,status:null,depth:null,busy:false,wait:null,result:null,tab:"cv",past:null,draft:null,used:{},fills:{},showText:{},files:null};
  let alive=true,tick=null;const controller=new AbortController();
  const box=h("div",{class:"rf","data-nofrac":""});root.replaceChildren(box);
  async function token(){const u=window.tipCloud?.user;if(!u)throw Object.assign(Error("Sign in again to use the Application Rater."),{status:401});return u.getIdToken();}
  async function call(path,body,raw){
    let r;
    try{r=await fetch("/api/role-fit/"+path,{method:"POST",signal:controller.signal,credentials:"same-origin",cache:"no-store",headers:{authorization:"Bearer "+await token(),"content-type":"application/json"},body:JSON.stringify(body||{})});}
    catch(e){
      if(e.name==="AbortError")throw e;
      // Safari says "Load failed", Chrome "Failed to fetch": the connection dropped, often because the tab was put away.
      throw Error(path==="review"?"The connection dropped before your review came back. Keep this page open while it runs, then try again.":"Couldn't reach OrbiTrading. Check your connection and try again.");
    }
    if(raw&&r.ok)return r;
    const d=await r.json().catch(()=>({}));
    if(!r.ok)throw Object.assign(Error(d.error||(r.status===403?"The Application Rater is for subscribers.":"The Application Rater is unavailable right now.")),{status:r.status});
    return d;
  }
  call("status").then(s=>{state.status=s;if(alive&&!state.result&&!state.busy)render();}).catch(()=>{});
  const loadPast=()=>call("history").then(d=>{state.past=d.items||[];if(alive&&!state.result&&!state.busy)render();}).catch(()=>{});
  loadPast();
  // Deep (more thinking, 2 a day) or quick (5 a day). Defaults to deep while any are left.
  const can=d=>{const p=state.status?.[d];return !p||(p.remaining>0&&p.available!==false);};
  const depth=()=>state.depth&&can(state.depth)?state.depth:can("deep")?"deep":"quick";
  const leftText=s=>s.deep?s.deep.remaining+" of "+s.deep.limit+" deep and "+s.quick.remaining+" of "+s.quick.limit+" quick reviews left today":s.remaining+" of "+s.limit+" reviews left today";
  function depthPicker(){
    const s=state.status,cur=depth();
    const opt=(v,name,hint)=>{const p=s?.[v],off=!can(v);
      return h("button",{type:"button",class:"rf-chip rf-depth",role:"radio","aria-checked":String(cur===v),disabled:off?true:null,onclick:()=>{state.depth=v;render();}},
        h("b",null,name),h("span",null,off&&p?.available===false?"Busy today":p?p.remaining+" of "+p.limit+" left today":hint));};
    return h("div",{class:"rf-chips",role:"radiogroup","aria-label":"Thinking"},opt("deep","Deep","Sharper, slower"),opt("quick","Quick","Faster"));
  }
  const company=()=>state.firm&&state.firm!=="other"?firms.find(f=>f.id===state.firm)?.name||"":state.other.trim();

  function docPicker(kind,label,required){
    const cur=state[kind],input=h("input",{type:"file",accept:"application/pdf,.pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document",hidden:true,onchange:async e=>{
      const f=e.target.files[0];e.target.value="";if(!f)return;
      if(f.size>2e6)return fail("Files must be under 2 MB. Paste the text instead.");
      const docx=/\.docx$/i.test(f.name)||/wordprocessingml/.test(f.type);
      if(!docx&&!/pdf$/i.test(f.type)&&!/\.pdf$/i.test(f.name))return fail("Upload a PDF or Word (.docx) file, or paste the text instead.");
      try{
        if(docx){
          const bytes=new Uint8Array(await f.arrayBuffer()),{edit}=await loadEdit(false),d=await edit.readDocx(bytes);
          if(d.text.replace(/\s/g,"").length<150)return fail("We couldn't read enough text from that Word file. Paste the text instead.");
          state[kind]={name:f.name,docx:d,bytes};
        }else{const [pdf,layout]=await Promise.all([readFile(f),readLayout(f)]);state[kind]={name:f.name,pdf,layout};}
        fail("");render();
      }catch(err){fail(docx?"That Word file couldn't be read. Save it as .docx or PDF, or paste the text.":err.message);}
    }});
    const pick=()=>input.click();
    let body;
    if(cur?.paste!=null){
      const area=h("textarea",{"aria-label":label+" text",placeholder:"Paste your "+label.toLowerCase()+" here",maxlength:"14000",oninput:e=>{state[kind].paste=e.target.value;}});area.value=cur.paste;
      body=h("div",{class:"rf-field",style:"margin:0"},area,h("div",null,h("button",{type:"button",class:"rf-link",onclick:()=>{state[kind]=null;render();}},"Upload a PDF instead")));
    }else if(cur){
      body=h("div",{class:"rf-drop has"},h("div",{class:"rf-icon"},svgIcon(DOC)),h("div",{class:"rf-drop-text"},h("b",null,cur.name),h("span",{class:"rf-small"},cur.docx?"Word document ready":"PDF ready")),h("button",{type:"button",class:"tip-del","aria-label":"Remove "+label.toLowerCase(),title:"Remove",onclick:()=>{state[kind]=null;render();}},svgIcon(X,14)),input);
    }else{
      body=h("div",{class:"rf-drop",ondragover:e=>e.preventDefault(),ondrop:e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f){const dt=new DataTransfer();dt.items.add(f);input.files=dt.files;input.dispatchEvent(new Event("change"));}}},
        h("div",{class:"rf-icon"},svgIcon(required?DOC:PLUS)),
        h("div",{class:"rf-drop-text"},h("b",null,required?"Upload your CV":"Add a cover letter"),h("span",{class:"rf-small"},"PDF or Word, up to 2 MB")),
        h("button",{type:"button",class:"btn sm",onclick:pick},"Choose file"),
        h("button",{type:"button",class:"rf-link",onclick:()=>{state[kind]={paste:""};render();}},"Paste text"),input);
    }
    return h("div",{class:"rf-field"},h("span",{class:"rf-lbl"},label,h("em",null,required?" · PDF, Word or pasted text, up to 2 pages":" · optional, adds a letter score and cross-checks")),body);
  }
  let errNode=null;
  function fail(msg){if(errNode)errNode.textContent=msg||"";}

  function form(){
    const roleIn=h("input",{type:"text",id:"rf-role",maxlength:"120",placeholder:"e.g. Graduate Trader",autocomplete:"off",oninput:e=>{state.role=e.target.value;}});roleIn.value=state.role;
    const levels=h("div",{class:"rf-chips",role:"radiogroup","aria-labelledby":"rf-level-l"},LEVELS.map(([v,l])=>h("button",{type:"button",class:"rf-chip",role:"radio","aria-checked":String(state.level===v),onclick:()=>{state.level=v;render();}},l)));
    const sel=h("select",{id:"rf-firm",onchange:e=>{state.firm=e.target.value;render();}},h("option",{value:""},"Choose a company"),firms.map(f=>h("option",{value:f.id},f.name)),h("option",{value:"other"},"Other company…"));sel.value=state.firm;
    const other=state.firm==="other"?(()=>{const i=h("input",{type:"text",maxlength:"80","aria-label":"Company name",placeholder:"Company name",oninput:e=>{state.other=e.target.value;}});i.value=state.other;return i;})():null;
    const office=h("input",{type:"text",id:"rf-office",maxlength:"60",placeholder:"e.g. London",oninput:e=>{state.office=e.target.value;}});office.value=state.office;
    const ad=h("textarea",{id:"rf-ad",maxlength:"6000",placeholder:"Paste the job description. The more detail, the more tailored the review.",oninput:e=>{state.jobAd=e.target.value;}});ad.value=state.jobAd;
    const s=state.status;
    errNode=h("p",{class:"rf-err",role:"alert"});
    const submit=h("button",{type:"submit",class:"btn primary",disabled:s&&(!can(depth())||s.busy)?true:null},"Check my fit");
    return h("form",{class:"rf-card",novalidate:true,onsubmit:e=>{e.preventDefault();run();}},
      h("div",{class:"rf-form"},
        h("div",{class:"rf-field"},h("label",{class:"rf-lbl",for:"rf-role"},"Role",h("em",null," · job title as advertised")),roleIn),
        h("div",{class:"rf-field"},h("label",{class:"rf-lbl",for:"rf-firm"},"Company"),sel,other),
        h("div",{class:"rf-field"},h("span",{class:"rf-lbl",id:"rf-level-l"},"Level"),levels),
        h("div",{class:"rf-field"},h("label",{class:"rf-lbl",for:"rf-office"},"Office",h("em",null," · optional")),office),
        h("div",{class:"rf-field rf-wide"},h("label",{class:"rf-lbl",for:"rf-ad"},"Role description",h("em",null," · paste the job ad")),ad),
        docPicker("cv","CV",true),docPicker("letter","Cover letter",false),
        h("div",{class:"rf-field rf-wide"},h("span",{class:"rf-lbl"},"Thinking",h("em",null," · deep reads more carefully and gives sharper advice")),depthPicker())),
      errNode,
      h("div",{class:"rf-foot"},
        h("div",{class:"rf-go"},submit,h("span",{class:"rf-small"},depth()==="deep"?"Takes about 40 to 60 seconds":"Takes about 15 to 30 seconds")),
        h("div",{class:"rf-notes"},
          h("span",null,"Your documents are used only for your review and never for training. Reviews are saved under Past results with the documents you checked, so you can download them again, until you delete them."),
          s?h("span",{class:"rf-small"},s.busy?"The Application Rater has reached today's limit. Try again tomorrow.":leftText(s)):null)));
  }
  function remember(r,cached){
    const f=firms.find(x=>x.id===state.firm);
    if(r.id&&!cached)state.past=[{id:r.id,at:r.at,role:state.role.trim(),company:company(),level:state.level,office:state.office.trim(),firmId:f?.id||"",overall:r.overall,cv:r.cv.score,letter:r.letter?.score??null},...(state.past||[])].slice(0,30);
  }
  function show(r){
    state.result=r;state.tab="cv";state.used={};state.fills={};
    // A PDF read in the browser, or a Word file, is edited in its own format; otherwise the extracted text is.
    const text=k=>{const d=state[k];return kindOf(d)==="pdf"?layoutLines(d.layout):kindOf(d)==="docx"?d.docx.text:r.docs?.[k]||"";};
    state.draft=r.docs&&r.id?{cv:text("cv"),letter:r.docs.letter||state.letter?text("letter"):"",base:{cv:text("cv"),letter:r.docs.letter||state.letter?text("letter"):""}}:null;
    state.showText={};
    if(state.status&&r.left)state.status={...state.status,deep:{...state.status.deep,remaining:r.left.deep},quick:{...state.status.quick,remaining:r.left.quick},remaining:r.left.deep+r.left.quick};
  }
  async function recheck(){
    const d=state.draft,r=state.result;if(state.busy||!d||!r?.id)return;
    const f=firms.find(x=>x.id===state.firm);
    startWait("recheck");
    try{
      const next={},body={};
      for(const k of ["cv","letter"]){
        const src=state[k],same=d[k]===d.base[k];
        if(k==="letter"&&!d[k].trim()){body[k]=null;continue;}
        if(same&&src){body[k]=docBody(src);continue;}
        const kind=kindOf(src);
        if(kind==="pdf"){
          const {edit,pdf}=await loadEdit(true),out=await edit.editPdf(pdf,unb64(src.pdf),src.layout,d[k]);
          const layout=await readLayout(new Blob([out.bytes]));
          next[k]={name:src.name,pdf:b64(out.bytes),layout};body[k]=layout?{layout}:{pdf:next[k].pdf};
        }else if(kind==="docx"){
          const {edit}=await loadEdit(false),bytes=await edit.editDocx(src.docx,d[k]),docx=await edit.readDocx(bytes);
          next[k]={name:src.name,docx,bytes};body[k]={text:docx.text};
        }else{next[k]={paste:d[k]};body[k]={text:d[k]};}
      }
      const n=await call("review",{role:state.role.trim(),level:state.level,company:company(),office:state.office.trim(),jobAd:state.jobAd.trim(),firm:f?.context||"",firmId:f?.id||"",cv:body.cv,letter:body.letter,recheckOf:r.id,depth:depth(),
        // What changed: the earlier text and the rewrites taken from the review, so it doesn't flag them again.
        base:{cv:r.docs?.cv||"",letter:r.docs?.letter||""},
        applied:Object.entries(state.used).map(([i,u])=>({doc:r.lines[i]?.doc||"cv",text:u.text})).filter(a=>d[a.doc==="letter"?"letter":"cv"].includes(a.text))});
      // The edited file becomes the one the next recheck starts from.
      Object.assign(state,next);
      show(n);remember(n,n.cached);keepDocs(n);
    }catch(e){if(e.name==="AbortError")return;state.busy=false;render();redoErr(e.message);return;}
    state.busy=false;if(alive){render();(root.closest(".view")||box).scrollIntoView?.({block:"start"});}
  }
  let redoNode=null;
  function redoErr(msg){if(redoNode)redoNode.textContent=msg||"";}
  function startWait(kind){
    const f=firms.find(x=>x.id===state.firm),w={kind,start:Date.now(),depth:depth(),tips:null};
    state.wait=w;state.busy=true;render();
    // The firm's screen profile, for tips while it runs. Falls back to general tips if it is slow or fails.
    call("tips",{firmId:f?.id||"",company:company(),role:state.role.trim(),jobAd:state.jobAd.slice(0,1500)}).then(d=>{if(state.wait===w&&Array.isArray(d.tips)&&d.tips.length){w.tips=d.tips;w.tipAt=Date.now();}}).catch(()=>{});
  }
  // Saves the documents this review was run on, so the past result can offer them for download.
  function keepDocs(r){
    if(!r?.id)return;
    const id=r.id,v={id,cv:snap(state.cv),letter:snap(state.letter)};
    if(!v.cv&&!v.letter)return;
    state.files={id,pending:true};
    call("save-docs",v).then(d=>{state.files={id,...d.files};}).catch(()=>{state.files={id,failed:true};}).finally(()=>{if(alive&&state.result?.id===id&&!state.busy&&!document.activeElement?.closest?.(".rf-text"))render();});
  }
  function docBody(d){if(!d)return null;return d.paste!=null?{text:d.paste}:d.docx?{text:d.docx.text}:d.layout?{layout:d.layout}:{pdf:d.pdf};}
  async function run(){
    if(state.busy)return;
    if(state.role.trim().length<2)return fail("Add the role you're applying for.");
    if(!company())return fail("Choose the company, or pick Other and type its name.");
    if(!state.cv||(state.cv.paste!=null&&state.cv.paste.trim().length<150))return fail("Add your CV as a PDF or pasted text.");
    if(state.letter?.paste!=null&&!state.letter.paste.trim())state.letter=null;
    const f=firms.find(x=>x.id===state.firm);
    startWait("review");
    try{
      const r=await call("review",{role:state.role.trim(),level:state.level,company:company(),office:state.office.trim(),jobAd:state.jobAd.trim(),firm:f?.context||"",firmId:f?.id||"",cv:docBody(state.cv),letter:docBody(state.letter),depth:depth()});
      show(r);remember(r,r.cached);keepDocs(r);
    }catch(e){if(e.name==="AbortError")return;state.busy=false;render();fail(e.message);return;}
    state.busy=false;if(alive){render();(root.closest(".view")||box).scrollIntoView?.({block:"start"});}
  }

  function ring(v){
    const c=2*Math.PI*40,s=document.createElementNS("http://www.w3.org/2000/svg","svg");s.setAttribute("viewBox","0 0 96 96");s.setAttribute("aria-hidden","true");
    const mk=(stroke,dash)=>{const e=document.createElementNS(s.namespaceURI,"circle");e.setAttribute("cx","48");e.setAttribute("cy","48");e.setAttribute("r","40");e.setAttribute("fill","none");e.setAttribute("stroke-width","8");e.setAttribute("stroke",stroke);if(dash){e.setAttribute("stroke-linecap","round");e.setAttribute("stroke-dasharray",String(c));e.setAttribute("stroke-dashoffset",String(c*(1-v/100)));}return e;};
    s.append(mk("var(--empty,var(--line))"),mk(col(v/10),true));
    return h("div",{class:"rf-ring"},s,h("b",{style:"color:"+col(v/10)},v));
  }
  function delta(now,before,scale){
    if(before==null||!Number.isFinite(Number(before)))return null;
    const d=Math.round((now-before)*10)/10,txt=d>0?"+"+(scale?d.toFixed(1):d):d<0?"\u2212"+(scale?Math.abs(d).toFixed(1):Math.abs(d)):"\u00b10";
    return h("span",{class:"rf-delta "+(d>0?"up":d<0?"down":"same"),title:"Was "+before},txt);
  }
  function rows(part,doc){const prev=state.result?.prev?.criteria||{};return part.criteria.map(c=>h("div",{class:"rf-row"},h("div",null,h("b",null,c.label),h("span",null,c.reason)),h("div",{class:"rf-bar",role:"img","aria-label":c.label+": "+c.score+" out of 10"+(prev[doc+":"+c.id]!=null?", was "+prev[doc+":"+c.id]:"")},h("i",{style:"width:"+c.score*10+"%;background:"+col(c.score)})),h("em",{style:"color:"+col(c.score)},c.score.toFixed(1),delta(c.score,prev[doc+":"+c.id],true))));}
  function useLine(i,l){
    const d=state.draft;if(!d)return;
    const key=l.doc==="letter"?"letter":"cv",used=state.used[i];
    if(used){
      const at=d[key].indexOf(used.text);
      delete state.used[i];
      if(at<0){render();redoErr("You've edited that line since, so change it back in the text below.");return;}
      d[key]=d[key].slice(0,at)+used.quote+d[key].slice(at+used.text.length);render();return;
    }
    const spot=looseFind(d[key],l.quote);
    if(!spot){redoErr("That line has changed in your text, so the rewrite couldn't be placed. Edit the text below instead.");return;}
    const text=fillBlanks(l.rewrite,state.fills[i]),quote=d[key].slice(spot.at,spot.at+spot.len);
    d[key]=d[key].slice(0,spot.at)+text+d[key].slice(spot.at+spot.len);
    state.used[i]={text,quote};render();
  }
  function lineItem(l,i){
    if(l.keep)return h("div",{class:"rf-line"},h("span",{class:"rf-tag"},(l.doc==="letter"?"Letter":"CV")+" · "+l.criterion+" · keep as is"),h("div",{class:"rf-kept"},l.quote),h("div",{class:"rf-why"},l.why));
    const used=state.used[i],blanks=[...l.rewrite.matchAll(BLANK)].map(m=>m[0]);
    const tools=state.draft?h("div",{class:"rf-use"},
      !used?blanks.map((b,j)=>{const inp=h("input",{type:"text",maxlength:"40",placeholder:b.replace(/[\[\]]/g,"").trim()||"value","aria-label":"Your figure for "+b,oninput:e=>{(state.fills[i]=state.fills[i]||[])[j]=e.target.value;}});inp.value=(state.fills[i]||[])[j]||"";return h("label",{class:"rf-blank"},inp);}):null,
      h("button",{type:"button",class:"btn sm"+(used?" ghost":""),"aria-pressed":String(!!used),onclick:()=>useLine(i,l)},used?"Undo":"Use this"),
      used?h("span",{class:"rf-used"},"Added to your "+(l.doc==="letter"?"letter":"CV")+(HAS_BLANK.test(used.text)?" · fill the blanks in the text below":"")):null):null;
    return h("div",{class:"rf-line"},h("span",{class:"rf-tag"},(l.doc==="letter"?"Letter":"CV")+" · "+l.criterion),h("div",{class:"rf-was"},l.quote),h("div",{class:"rf-now"},withBlanks(l.rewrite)),h("div",{class:"rf-why"},l.why),tools);
  }
  function redo(r){
    const d=state.draft;
    if(!d)return r.id?h("p",{class:"rf-small rf-sec"},"To fix and recheck an earlier review, run the check again with your CV."):null;
    const changed=d.cv!==d.base.cv||d.letter!==d.base.letter,used=Object.keys(state.used).length>0;
    const chev=svgIcon(["M9 6l6 6-6 6"],14);
    // A plain toggle rather than <details>, which some browsers animate and collapse while it re-renders.
    const area=(key,label)=>{
      const open=!!state.showText[key],id="rf-text-"+key;
      const t=open?h("textarea",{id,"aria-label":label+" text",maxlength:"14000",spellcheck:"true",oninput:e=>{d[key]=e.target.value;sync();}}):null;if(t)t.value=d[key];
      return h("div",{class:"rf-text"},h("button",{type:"button",class:"rf-text-head","aria-expanded":String(open),"aria-controls":open?id:null,onclick:()=>{state.showText[key]=!open;render();if(!open)setTimeout(()=>document.getElementById(id)?.focus({preventScroll:true}),0);}},chev.cloneNode(true),"Edit "+(label==="CV"?label:label.toLowerCase())+" text"),t);
    };
    redoNode=h("p",{class:"rf-err",role:"alert"});
    const go=h("button",{type:"button",class:"btn primary",onclick:()=>{
      if(HAS_BLANK.test(d.cv)||HAS_BLANK.test(d.letter)){return redoErr("Replace the [number], [x]% or [name] blanks with your real figures first.");}
      if(d.cv.trim().length<150)return redoErr("Your CV text looks too short to review.");
      recheck();
    }},"Recheck");
    const note=h("span",{class:"rf-small"});
    const sync=()=>{const c=d.cv!==d.base.cv||d.letter!==d.base.letter;go.disabled=!c||state.busy||!can(depth());note.textContent=!can(depth())?"No "+depth()+" reviews left today":c?"Uses one of today's "+depth()+" reviews":"Use a rewrite or edit the text first";};
    sync();
    // Downloads come back in the format that was uploaded: PDF, Word, or text for pasted documents.
    const download=(key,label)=>{
      const src=state[key],kind=kindOf(src);if(!src&&key==="letter")return null;
      const what=kind==="pdf"?"PDF":kind==="docx"?"Word file":"text";
      const b=h("button",{type:"button",class:"btn ghost",onclick:async()=>{
        b.disabled=true;redoErr("");
        try{
          if(kind==="pdf"){
            const {edit,pdf}=await loadEdit(true),out=await edit.editPdf(pdf,unb64(src.pdf),src.layout,d[key],bytes=>readLayout(new Blob([bytes])));
            save(new Blob([out.bytes],{type:"application/pdf"}),stem(src.name)+"-edited.pdf");
            if(out.long.length||out.covered.length)redoErr((out.long.length?"A rewrite is longer than the lines it replaces and runs past them. ":"")+(out.covered.length?"Some old text could only be covered, not removed. ":"")+"Check the PDF before sending it.");
          }else if(kind==="docx"){
            const {edit}=await loadEdit(false),bytes=await edit.editDocx(src.docx,d[key]);
            save(new Blob([bytes],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"}),stem(src.name)+"-edited.docx");
          }else save(new Blob([d[key].replace(/\n/g,"\r\n")],{type:"text/plain;charset=utf-8"}),key==="cv"?"cv-edited.txt":"cover-letter-edited.txt");
        }catch(e){redoErr("That file couldn't be written. Download the text instead, or edit your own copy.");}
        finally{b.disabled=false;}
      }},"Download edited "+label+(what==="text"?" text":" ("+what+")"));
      return b;
    };
    const kind=kindOf(state.cv);
    const how=kind==="pdf"?"Your edits are written into your own PDF, so its layout and formatting are rescored too. Edited lines use a standard typeface matched to yours.":
      kind==="docx"?"Your edits are written into your Word file, keeping each paragraph's style. Formatting keeps its earlier score.":
      "Formatting keeps its earlier score, since pasted text has no layout.";
    return h("div",{class:"rf-redo"},
      h("h3",null,"Fix and recheck"),
      h("p",{class:"rf-small",style:"margin:0"},"Use the rewrites you agree with, fill in your real figures, or edit the text directly, then rescore it against the same bar. "+how),
      area("cv","CV"),d.base.letter?area("letter","Cover letter"):null,redoNode,
      depthPicker(),
      h("div",{class:"rf-go"},go,note),
      changed||used?h("div",{class:"rf-dl"},download("cv","CV"),d.letter!==d.base.letter?download("letter","cover letter"):null):null);
  }
  function results(){
    const r=state.result,f=firms.find(x=>x.id===state.firm),lvl=LEVELS.find(l=>l[0]===state.level)[1];
    const tabs=r.letter?h("div",{class:"rf-tabs",role:"tablist"},[["cv","CV",r.cv.score],["letter","Cover letter",r.letter.score]].map(([k,l,v])=>h("button",{type:"button",role:"tab",class:"rf-tab","aria-selected":String(state.tab===k),onclick:()=>{state.tab=k;render();}},l,h("span",{style:"color:"+col(v/10)},v)))):null;
    const part=state.tab==="letter"&&r.letter?r.letter:r.cv;
    const links=(f?.links?.length?f.links:defaultLinks()).slice(0,5);
    const left=h("section",{class:"rf-card"},
      h("div",{class:"rf-score"},ring(r.overall),h("div",null,h("div",{class:"rf-small"},"Overall"),h("div",{class:"rf-big"},r.overall,h("small",null," of 100"),delta(r.overall,r.prev?.overall)),r.prev?h("div",{class:"rf-small"},"Was "+r.prev.overall+" before your edits"):null,h("div",{class:"rf-verdict"},r.verdict),h("div",{class:"rf-small"},[company(),state.role.trim(),lvl,r.depth==="deep"?"Deep review":r.depth==="quick"?"Quick review":""].filter(Boolean).join(" · ")))),
      savedDocs(r),
      r.call?h("div",{class:"rf-call"},h("i",{style:"background:"+col(r.call==="invite"?8:r.call==="borderline"?6:2)}),h("div",null,h("b",null,CALLS[r.call]||r.call),r.callReason?h("span",null," · "+r.callReason):null)):null,
      tabs,h("div",{role:tabs?"tabpanel":null},rows(part,part===r.letter?"letter":"cv")),
      r.skim?h("div",{class:"rf-read"},h("b",null,"Recruiter's first read"),h("p",null,r.skim)):null,
      r.flags?.length?h("div",{class:"rf-read"},h("b",null,"Red flags for this screen"),h("ul",null,r.flags.map(x=>h("li",null,x)))):null,
      r.missing?.length?h("div",{class:"rf-read"},h("b",null,"What they'll look for that isn't there"),h("ul",null,r.missing.map(x=>h("li",null,x)))):null,
      r.fixes.length?h("div",{class:"box rd-weak rf-fix"},h("b",null,"Fix these first"),h("ol",null,r.fixes.map(x=>h("li",null,x)))):null,
      h("p",{class:"rf-small",style:"margin:14px 0 0"},r.cached?"You've already checked these exact documents for this role on "+when(r.at)+", so this is that same review. It didn't use one of today's reviews. Change something to get a fresh one.":"Scored against this firm's bar by AI, to guide edits. Not a hiring prediction. Your documents are saved with this review until you delete it"+(r.at?"; this review was saved "+when(r.at)+".":".")));
    const items=[...r.crosschecks.map(c=>h("div",{class:"rf-line"},h("span",{class:"rf-tag"},"Cross-check · CV and letter"),h("div",{class:"rf-was"},"Letter: “"+c.letter+"”"),h("div",{class:"rf-was"},"CV: “"+c.cv+"”"),h("div",{class:"rf-why"},c.issue))),
      ...r.lines.map(lineItem)];
    const right=h("section",{class:"rf-card"},
      h("h3",null,"Line by line"),items.length?items:h("p",{class:"rf-small"},"No line-level changes suggested."),
      r.lines.some(l=>/\[[a-z %]+\]/i.test(l.rewrite))?h("p",{class:"rf-small",style:"margin:6px 0 0"},"Fill the highlighted blanks with your real figures."):null,
      redo(r),
      r.keywords.length?h("div",{class:"rf-sec"},h("h3",null,"Job ad keywords"),h("div",{class:"rf-kw"},r.keywords.map(k=>h("span",{class:k.present?null:"miss"},k.term))),h("p",{class:"rf-small",style:"margin:6px 0 0"},"Dashed ones are in the ad but in neither document.")):null,
      links.length?h("div",{class:"rf-sec"},h("h3",null,"Practise for this role"),h("div",{class:"rd-links"},links.map(l=>h("button",{type:"button",class:"btn sm",onclick:()=>opts.go(l.go[0],l.go[1])},l.label)))):null,
      h("div",{class:"rf-go rf-sec"},h("button",{type:"button",class:"btn ghost",onclick:()=>{state.result=null;state.draft=null;render();}},"Change details"),h("button",{type:"button",class:"btn ghost",onclick:()=>{Object.assign(state,{result:null,draft:null,role:"",firm:"",other:"",office:"",jobAd:""});render();}},"Try another role")),
      state.status?.deep?h("p",{class:"rf-small",style:"margin:10px 0 0"},leftText(state.status)):r.remaining!=null?h("p",{class:"rf-small",style:"margin:10px 0 0"},r.remaining+" reviews left today"):null);
    return h("div",{class:"rf-res"},left,right);
  }
  // The documents this review was run on, saved with it.
  function savedDocs(r){
    const f=r.id&&(state.files?.id===r.id?state.files:r.files?{id:r.id,...r.files}:null);
    if(!f||f.pending||f.failed)return f?.failed?h("p",{class:"rf-small",style:"margin:12px 0 0"},"Your documents couldn't be saved with this review."):null;
    if(!f.cv&&!f.letter)return r.files?h("p",{class:"rf-small",style:"margin:12px 0 0"},"Documents weren't saved with reviews made before 10 December 2026."):null;
    const what=t=>/pdf/.test(t)?"PDF":/word/.test(t)?"Word":"text";
    const btn=(d,key,label)=>{if(!d)return null;const b=h("button",{type:"button",class:"btn sm ghost",onclick:async()=>{
      b.disabled=true;errNode2("");
      try{const res=await call("doc",{id:r.id,doc:key},true);save(await res.blob(),d.name);}catch(e){if(e.name!=="AbortError")errNode2(e.message);}finally{b.disabled=false;}
    }},svgIcon(["M12 4v11","M7 10l5 5 5-5","M5 20h14"],15)," "+label+" ("+what(d.type)+")");return b;};
    docErr=h("p",{class:"rf-err",role:"alert"});
    return h("div",{class:"rf-docs"},h("span",{class:"rf-small"},"Documents you checked"),btn(f.cv,"cv","CV"),btn(f.letter,"letter","Cover letter"),docErr);
  }
  let docErr=null;const errNode2=m=>{if(docErr)docErr.textContent=m||"";};
  const CALLS={invite:"Likely invite to the next stage",borderline:"Borderline at the CV screen",reject:"Likely reject at the CV screen"};
  function when(at){return new Date(at).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});}
  async function openPast(item){
    state.wait={kind:"open"};state.busy=true;render();
    try{
      const r=await call("result",{id:item.id}),m=r.meta||item;
      const known=firms.some(x=>x.id===m.firmId);
      Object.assign(state,{role:m.role||"",level:LEVELS.some(l=>l[0]===m.level)?m.level:"graduate",firm:known?m.firmId:"other",other:known?"":m.company||"",office:m.office||"",result:r,tab:"cv",draft:null,used:{},fills:{}});
    }catch(e){state.busy=false;render();if(e.status===404){state.past=(state.past||[]).filter(x=>x.id!==item.id);render();}fail(e.message);return;}
    state.busy=false;if(alive){render();(root.closest(".view")||box).scrollIntoView?.({block:"start"});}
  }
  // Same confirm dialog as deleting a session in the trainers' setup page.
  function askDelete(item){
    const lvl=(LEVELS.find(l=>l[0]===item.level)||[,""])[1];
    let scrim;
    const close=()=>{document.removeEventListener("keydown",onKey,true);scrim.remove();};
    const onKey=e=>{if(e.key==="Escape"){e.preventDefault();close();}};
    const del=h("button",{type:"button",class:"start danger-btn",onclick:()=>{close();removePast(item);}},"Delete");
    scrim=h("div",{class:"tm-scrim",onclick:close},
      h("div",{class:"modal-in danger",role:"dialog","aria-modal":"true","aria-label":"Delete this review?",onclick:e=>e.stopPropagation()},
        h("h3",{class:"h small"},"Delete this review?"),
        h("div",{class:"del-summary"},h("div",null,[when(item.at),item.company,lvl].filter(Boolean).join(" · ")),h("div",{class:"big-line"},item.role+" · "+item.overall)),
        h("p",{class:"note"},"This permanently removes the review from your past results. It can't be undone."),
        h("div",{class:"start-row"},del,h("button",{type:"button",class:"ghost",onclick:close},"Cancel"),h("span",{class:"hint"},h("kbd",null,"Esc")," cancels"))));
    document.addEventListener("keydown",onKey,true);
    document.body.append(scrim);del.focus();
  }
  async function removePast(item){
    const before=state.past;state.past=before.filter(x=>x.id!==item.id);render();
    try{await call("delete",{id:item.id});}catch(e){state.past=before;render();fail(e.message);}
  }
  function past(){
    if(!state.past)return null;
    const lvl=v=>(LEVELS.find(l=>l[0]===v)||[,""])[1];
    return h("section",{class:"rf-card","aria-labelledby":"rf-past-h"},
      h("div",{class:"rf-past-head"},h("h3",{id:"rf-past-h"},"Past results"),h("span",{class:"rf-small"},"Your newest 30 are kept")),
      state.past.length?h("div",{class:"rf-past"},state.past.map(it=>h("div",{class:"rf-item"},
        h("button",{type:"button",class:"rf-pick",onclick:()=>openPast(it),"aria-label":"Open "+it.role+" at "+it.company+", scored "+it.overall},
          h("span",{class:"rf-badge",style:"color:"+col(it.overall/10)},it.overall),
          h("span",{class:"rf-item-text"},h("b",null,it.role+" · "+it.company),h("span",{class:"rf-small"},[lvl(it.level),it.office,when(it.at),"CV "+it.cv,it.letter!=null?"Letter "+it.letter:null].filter(Boolean).join(" · ")))),
        h("button",{type:"button",class:"tip-del","aria-label":"Delete this review",title:"Delete this review",onclick:()=>askDelete(it)},svgIcon(X,14))))):
        h("p",{class:"rf-small",style:"margin:6px 0 0"},"Your reviews will appear here, so you can compare drafts over time."));
  }
  function defaultLinks(){const d=opts.defaults||{},r=state.role.toLowerCase();return (/develop|engineer|software|\bdev\b/.test(r)?d.dev:/research|scien|statist/.test(r)?d.research:d.trader)||[];}
  function render(){
    if(!alive)return;
    clearInterval(tick);tick=null;
    if(state.busy&&state.wait&&state.wait.kind!=="open")box.replaceChildren(...waiting());
    else if(state.busy)box.replaceChildren(h("div",{class:"rf-card"},h("div",{class:"rf-busy",role:"status"},h("div",{class:"rf-spin"}),h("div",null,h("b",null,"Opening your review…")))));
    else box.replaceChildren(...(state.result?[results()]:[form(),past()].filter(Boolean)));
  }
  // The waiting screen: a timer and progress bar timed to the chosen depth, steps that tick off as time
  // passes (estimates: the model answers in one go), the firm's screen tips, and a results skeleton.
  function waiting(){
    const w=state.wait,[lo,hi]=EXPECT[w.depth]||EXPECT.quick,E=(lo+hi)/2,name=company()||"the firm";
    const lvl=(LEVELS.find(l=>l[0]===state.level)||[,""])[1];
    const file=(d,l)=>d?h("span",null,l+" · "+(d.paste!=null?"pasted text":d.name)):null;
    const time=h("b",null,"0s"),usual=h("span",null," · usually "+lo+" to "+hi+"s"),bar=h("i");
    const steps=[[0,w.kind==="recheck"?"Reading your edits":"Reading your "+(state.letter?"CV and cover letter":"CV")],[.15,"Matching it to "+name+"'s screen"],[.35,"Checking every line"],[.75,"Scoring and writing your fixes"]];
    const items=steps.map(([,t])=>h("li",null,h("i",{"aria-hidden":"true"}),h("span",null,t),h("small")));
    const tipTag=h("span",{class:"rf-tag"}),tipText=h("p"),dots=h("div",{class:"rf-dots","aria-hidden":"true"});
    let shown=-1,tipsFor=null;
    const update=()=>{
      if(!alive||state.wait!==w){clearInterval(tick);return;}
      const t=(Date.now()-w.start)/1000,p=t<E?.9*t/E:.9+.08*(1-Math.exp(-(t-E)/E));
      time.textContent=Math.floor(t)+"s";bar.style.width=(p*100).toFixed(1)+"%";
      usual.textContent=t>hi*1.25?" · taking longer than usual, still working":" · usually "+lo+" to "+hi+"s";
      let cur=0;steps.forEach(([s],i)=>{if(t/E>=s)cur=i;});
      items.forEach((li,i)=>{li.className=i<cur?"done":i===cur?"now":"";li.lastChild.textContent=i<cur?"done":i===cur?(E-t>4?"about "+Math.round(E-t)+"s left":"almost done"):"";});
      const tips=w.tips||GENERAL_TIPS;
      if(tipsFor!==tips){tipsFor=tips;shown=-1;tipTag.textContent=w.tips?"What "+(company()?name+"'s screeners":"screeners")+" look for":"While you wait";}
      const k=Math.floor((Date.now()-(w.tipAt||w.start))/9000)%tips.length;
      if(k!==shown){shown=k;tipText.textContent=tips[k];dots.replaceChildren(...tips.map((_,i)=>h("i",{class:i===k?"on":null})),h("span",null,"Tip "+(k+1)+" of "+tips.length));}
    };
    const card=h("section",{class:"rf-card rf-wait","aria-busy":"true"},
      h("div",{class:"rf-wait-head",role:"status"},h("div",{class:"rf-spin","aria-hidden":"true"}),h("h2",null,(w.kind==="recheck"?"Rechecking against ":"Reviewing against ")+name+"'s bar"),h("div",{class:"rf-time"},time,usual)),
      h("div",{class:"rf-prog","aria-hidden":"true"},bar),
      h("div",{class:"rf-kw"},h("span",null,h("b",null,name)),state.role.trim()?h("span",null,state.role.trim()):null,h("span",null,lvl),h("span",null,w.depth==="deep"?"Deep review":"Quick review"),file(state.cv,"CV"),file(state.letter,"Letter")),
      h("div",{class:"rf-wait-grid"},h("ol",{class:"rf-steps"},items),h("div",{class:"rf-tip","aria-live":"polite"},tipTag,tipText,dots)),
      h("p",{class:"rf-small rf-wait-note"},"Keep this page open until your review is ready."));
    const row=w=>h("div",{class:"rf-sk-row"},h("i",{style:"width:"+w+"%"}),h("i"),h("i"));
    const sk=h("section",{class:"rf-card","aria-hidden":"true"},h("span",{class:"rf-tag",style:"color:var(--muted)"},"Your results will appear here"),
      h("div",{class:"rf-sk"},h("div",{class:"rf-sk-ring"}),h("div",{class:"rf-sk-rows"},[80,60,90,70,55].map(row))));
    update();tick=setInterval(update,1000);
    return [card,sk];
  }
  render();
  return {destroy(){alive=false;clearInterval(tick);controller.abort();}};
}
window.OrbiRoleFit={mount};
})();
