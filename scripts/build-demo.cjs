/* Produce a standalone game-only demo from the current premium bundle.
 * Never ship the full premium bundle to an unauthenticated browser. */
const fs=require("node:fs"),path=require("node:path"),{execFileSync}=require("node:child_process");
module.exports=function buildDemo(root,out,html){
 const src=require("./improve-practice.cjs")(require("./optimise-coding.cjs")(require("./optimise-games.cjs")(fs.readFileSync(path.join(root,"app-orbital-v21.js"),"utf8"))));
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
 // Extract the actual shared UI, not the rest of the premium app or its data.
 const coreStart=src.indexOf("var TIP =");
 const core=between("const fmtDate","function adaptGames",coreStart);
 let setup=between("let touchSeen = false;","const FILTERS =",coreStart);
 const swap=(s,a,b)=>{if(s.split(a).length!==2)throw Error("Demo UI marker changed: "+a);return s.replace(a,b)};
 setup=swap(setup,'const choose = (d) => {','const choose = (d) => { if(d!=="Easy")return;');
 setup=swap(setup,'onClick: () => choose(d) }, d)','disabled: d!=="Easy", title:d!=="Easy"?"Available with Premium":undefined, onClick: () => choose(d) }, d)');
 setup=swap(setup,'edit: true, onChange: (v) => setCfg','edit: false, onChange: (v) => setCfg');
 setup=swap(setup,'edit: f.type !== "info" && (editAll || f.always)','edit: false');
 setup=swap(setup,'const clean = useMemo(() => clampCfg(game, cfg, diff), [game, cfg, diff]);','const clean = useMemo(() => clampCfg(game, game.presets.Easy, "Easy"), [game]);');
 setup=setup.replaceAll('window.scrollTo({ top: 0 });','document.querySelector(\'[data-public-view-pane="demo"]\')?.scrollTo(0,0);');
 const filterUI=between("const FILTERS =","(function fitMath()",coreStart);
 const art=between("var TIP_ART =","var TIP_TRAINERS =");
 const catalogueStart=src.indexOf("var TIP_TRAINERS =");
 const sections=between("const GAME_SECTIONS =","const SECTIONS =",catalogueStart);
 const catalogue=between("function Card({ name, blurb","function View({ sub, go })",catalogueStart);
 const iconUI="const se=(()=>{"+between("var d0=oe(vt()),R=oe(Ne()),zv=","function yt(")+"return se;})();";
 const numberUI=between("function Be(","function jt(");
 // The optimized statistics helper owns a WeakMap cache and its empty-array sentinel.
 const statsUI=between("const orbiStats=new WeakMap()","function $f(");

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
 const stub='const R=oe(vt()),TH=R.createElement,TF=R.Fragment,oi=R;const {useState,useEffect,useMemo,useRef,useLayoutEffect}=R;const still=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;';
 const finish=between("function Jt(","function Zt(");
 const ui=fs.readFileSync(path.join(root,"demo-runtime.js"),"utf8");
 const withLazyDice=source=>source.replaceAll('window.TIP_DICE3D ? TH(window.TIP_DICE3D.Row,','TH(demoDice,')
   .replaceAll('height: 150 }) : flat','height: 150 })').replaceAll('height: 128 }) : flat','height: 128 })');
 const runtime=[react,math,rng,fermi,stub,numberUI,iconUI,core,textHelpers,setup,filterUI,'const TIP={R,TH,TF,still,typing,Tex,FT,Setup,LineChart,Bars,FilterBar,Filter,useFilters,inSel,anySel,matches,pending:null};window.TIP=TIP;',finish,kit,art,withLazyDice(easyOnly(engines)),withLazyDice(easyOnly(extra)),sections,catalogue,statsUI,ui,"\n})();"].join("\n").replaceAll("tip-seen-fermi","orbi-demo-seen-fermi");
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