/* Produce a standalone game-only demo from the current premium bundle.
 * Never ship the full premium bundle to an unauthenticated browser. */
const fs=require("node:fs"),path=require("node:path"),{execFileSync}=require("node:child_process");
module.exports=function buildDemo(root,out,html){
 const src=require("./optimise-games.cjs")(fs.readFileSync(path.join(root,"app-orbital-v21.js"),"utf8"));
 const between=(a,b,from=0)=>{const i=src.indexOf(a,from),j=src.indexOf(b,i+a.length);if(i<0||j<0)throw Error("Demo source marker changed: "+a+" / "+b);return src.slice(i,j)};
 const react=between("(()=>{","var m6=oe(vt())");
 const math=between("var Qf=oe(vt());","function Zo(");
 const rng=between("function jt(","function xl(");
 const fullFermi=between("var Ff=",";var pe=oe(Ne());");
 // Keep the production Easy game, but do not distribute the full paid pool.
 const sampleEnd=fullFermi.indexOf('["thames"');
 if(sampleEnd<0)throw Error("Demo Fermi sample marker changed");
 const fermi=fullFermi.slice(0,sampleEnd).replace(/,\s*$/,"")+"];";
 if((fermi.match(/\[\s*"/g)||[]).length!==23)throw Error("Expected 23 public Fermi sample questions");
 const textHelpers=between("const Tex =","const cpp =",src.indexOf("var TIP ="));
 const kit=between("var TIP_KIT =","var TIP_ART =");
 const engines=between("var TIP_G2 =","var TIP_SHAPES =");
 const extraFrom=src.lastIndexOf("(function() {",src.indexOf("const EVENTS ="));
 const extraBody=between("(function() {","const STAGES = [",extraFrom);
 const extraDefsStart=src.indexOf("const base = ",src.indexOf("function Superday(",extraFrom));
 if(extraFrom<0||extraDefsStart<0)throw Error("Demo extended games markers changed");
 let extraDefs=between("const base = ","      id: \"superday\"",extraDefsStart);
 // End before the third (Superday) definition; it remains premium.
 extraDefs=extraDefs.slice(0,extraDefs.lastIndexOf("    {"));
 if(!extraDefs.includes('id: "cardmarket"')||!extraDefs.includes('id: "oddsbet"'))throw Error("Extended game definitions changed");
 const extra=extraBody+extraDefs+" ];\n window.OrbiDemoExtra=defs;\n})();";
 // Remove non-Easy preset values from the public runtime; all UI sessions use Easy.
 const easyOnly=s=>s.replace(/presets:\s*\{\s*Easy:\s*(\{[^{}]*\})\s*,\s*Medium:\s*\{[^{}]*\}\s*,\s*Hard:\s*\{[^{}]*\}\s*\}/g,"presets: { Easy: $1 }");
 const stub='const R=oe(vt()),TH=R.createElement,TF=R.Fragment,oi=R;const still=()=>matchMedia("(prefers-reduced-motion: reduce)").matches,typing=e=>/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target?.tagName||"");';
 const finish=between("function Jt(","function Zt(");
 const ui=fs.readFileSync(path.join(root,"demo-runtime.js"),"utf8");
 const runtime=[react,math,rng,fermi,stub,textHelpers,'const TIP={R,TH,TF,still,typing,Tex,FT};window.TIP=TIP;',finish,kit,easyOnly(engines),easyOnly(extra),ui,"\n})();"].join("\n").replaceAll("tip-seen-fermi","orbi-demo-seen-fermi");
 if(runtime.includes("tip-seen-fermi")||runtime.includes("Year of the first Moon landing")||/presets:\s*\{\s*Easy:\s*\{[^{}]*\}\s*,\s*Medium:/.test(runtime))throw Error("Demo contains protected settings, questions or storage keys");
 if(!runtime.includes("id: \"trading\"")||!runtime.includes("id: \"oddsbet\"")||runtime.includes("presets: { Easy:")===false)throw Error("Demo game extraction failed");
 const dir=path.join(out,"demo");fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,"games.js"),runtime);
 execFileSync(process.execPath,["--check",path.join(dir,"games.js")]);
 fs.writeFileSync(path.join(dir,"dice3d.js"),require("./optimise-dice.cjs")(fs.readFileSync(path.join(root,"dice3d.js"),"utf8")));
 const links=[...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m=>'<link rel="stylesheet" href="/'+m[1]+'">').join("\n");
 const demoHtml=fs.readFileSync(path.join(root,"demo/index.html"),"utf8").replace("<!-- APP_STYLES -->",links);
 fs.writeFileSync(path.join(dir,"index.html"),demoHtml);
 console.log("Generated game-only demo from production game components");
};