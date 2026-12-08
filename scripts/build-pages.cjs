/* Generate separate HTML entry points without changing the shared animated runtime. */
const fs=require("node:fs"),path=require("node:path"),{Script}=require("node:vm"),{performance}=require("node:perf_hooks");
const root=path.resolve(__dirname,".."),out=path.resolve(root,process.argv[2]||"_site");
const android=path.join(root,"android/app/src/main/assets/site");
if(out!==path.join(root,"_site")&&out!==android)throw Error("Unsupported output directory");
let stageStart=performance.now();
function stage(name){const now=performance.now();console.log(name+": "+Math.round(now-stageStart)+" ms");stageStart=now}
const pages={dashboard:"Dashboard",trading:"Trading Questions",coding:"Coding Bank",lessons:"Lessons",trainers:"Trainers",games:"Market Games",firms:"Firms"};
const read=p=>fs.readFileSync(path.join(root,p),"utf8"),write=(p,s)=>{const f=path.join(out,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s)};
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
const html=read("index.html");
const scripts=[...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m=>m[1]);
const styles=[...html.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)].map(m=>m[1]).filter(p=>!p.includes("://"));
const check=(file,source=read(file))=>new Script(source,{filename:file});
const codingIndex=JSON.parse(read("data/coding.json"));
const codingManifest=JSON.parse(read("data/coding-manifest.json"));
require("./pack-coding-bank.cjs").validatePublic(codingIndex,codingManifest);
const rawApp=read("app-orbital-v21.js");
// Reuse the application's bundled KaTeX version without mounting React on admin pages.
const mathStart=rawApp.indexOf("var F=class e extends Error"),mathEnd=rawApp.indexOf(";var si=oe(Ne())",mathStart);
if(mathStart<0||mathEnd<mathStart||!rawApp.slice(mathStart,mathEnd).includes("renderToString:"))throw Error("KaTeX module boundaries changed");
const mathLibrary=rawApp.slice(mathStart,mathEnd+1);
const mathCheck=new Script("(()=>{"+mathLibrary+"return l6.renderToString("+JSON.stringify(String.raw`\frac{1}{2}`)+",{output:'mathml',trust:false});})()").runInNewContext();
if(!mathCheck.includes("<mfrac>"))throw Error("Admin KaTeX failed to render");
const mathPreview=String.raw`window.OrbiAdminMath=function(element,value){
 const source=String(value),re=/(\\\$|\$\$[\s\S]+?\$\$|\$(?:\\.|[^$\n])+?\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\])/g;let last=0;
 for(const m of source.matchAll(re)){element.append(document.createTextNode(source.slice(last,m.index)));const token=m[0];if(token==="\\$"){element.append(document.createTextNode("$"));}else{const display=token.startsWith("$$")||token.startsWith("\\["),size=token.startsWith("$$")||token.startsWith("\\(")||token.startsWith("\\[")?2:1;const target=document.createElement("span");try{l6.render(token.slice(size,-size),target,{displayMode:display,output:"mathml",trust:false,throwOnError:false,strict:"ignore"});element.append(target);}catch{element.append(document.createTextNode(token));}}last=m.index+token.length;}element.append(document.createTextNode(source.slice(last)));
};`;
const adminMath="(()=>{"+mathLibrary+mathPreview+"})();";
new Script(adminMath,{filename:"admin-math.js"});write("admin-math.js",adminMath);
const optimizedApp=require("./optimise-app.cjs")(rawApp);
const demoDice=require("./optimise-dice.cjs")(read("dice3d.js"));
const workspaceApp=require("./practice-presets.cjs")(require("./lesson-overlays.cjs")(optimizedApp,write));
for(const file of new Set([...scripts,"dice3d.js","manifest.webmanifest","routing.js","paywall.js"])){
 if(!file.endsWith(".js")){
  fs.copyFileSync(path.join(root,file),path.join(out,file));
  continue;
 }
 let source=file==="dice3d.js"?demoDice:read(file);
 if(file==="app-orbital-v21.js")source=require("./split-sections.cjs")(workspaceApp,write);
 if(file==="orbital-v21.js")source+="\n"+read("src/dashboard-orbit.js");
 if(file!=="routing.js"&&file!=="paywall.js"){
  const route=/\b(?:(?:window|document)\.)?location\.hash\b/g;
  if(file==="app-orbital-v21.js"&&(source.match(route)||[]).length<2)throw Error("App routing changed; review adapter");
  source=source.replace(route,"window.OrbiRoute.hash");
 }
 check(file,source);
 write(file,source);
}
for(const section of ["art","firms","tracker"])check("sections/"+section+".js",fs.readFileSync(path.join(out,"sections",section+".js"),"utf8"));
stage("Workspace JavaScript");
// Intern identical inline firm artwork once; retain the exact image bytes and cascade.
const orbitalTemplate=read("orbital-v21.css");
const markers=["/* DASHBOARD_ORBIT_STYLES */","/* DASHBOARD_PATH_STYLES */"];
const dashboardStyles=read("src/dashboard-orbit.css").split(markers[1]);
if(dashboardStyles.length!==2||markers.some(marker=>orbitalTemplate.split(marker).length!==2)){
 throw Error("Dashboard stylesheet insertion points changed");
}
const {rules,selectors}=require("./css-rules.cjs");
function checkDashboardScope(source){
 if(/(?:^|[;{}])\s*@(?!media\b)/m.test(source))throw Error("Dashboard styles must use scoped rules or media queries");
 for(const [head,body] of rules(source)){
  if(/^@media\b/.test(head)){checkDashboardScope(body);continue;}
  if(!selectors(head).every(selector=>selector.startsWith("#root .app>.view:has(>.hero) .hero .grid4")||
     selector.startsWith("#root .app .dash-orbit-track>svg"))||/[{}]/.test(body)){
   throw Error("Dashboard styles contain a shared selector: "+head);
  }
 }
}
dashboardStyles.forEach(checkDashboardScope);
const orbitalCSS=markers.reduce((css,marker,i)=>css.replace(marker,()=>dashboardStyles[i].trim()),orbitalTemplate),artCounts=new Map();
for(const m of orbitalCSS.matchAll(/url\("data:image\/svg\+xml,[^"]+"\)/g))artCounts.set(m[0],(artCounts.get(m[0])||0)+1);
const artNames=new Map([...artCounts].filter(([u,n])=>n>1&&u.length>200).map(([u],i)=>[u,"--orbi-interned-art-"+i]));
const compactCSS=orbitalCSS.replace(/url\("data:image\/svg\+xml,[^"]+"\)/g,u=>artNames.has(u)?"var("+artNames.get(u)+")":u);
const compactOutput=":root{"+[...artNames].map(([u,n])=>n+":"+u).join(";")+"}\n"+compactCSS;
console.log("Identical SVG artwork interned: "+Buffer.byteLength(orbitalCSS)+" -> "+Buffer.byteLength(compactOutput)+" bytes");
// Keep the existing direct stylesheet URLs used by the public demo and tracker.
const workspaceStyles=styles.map(file=>file==="orbital-v21.css"?compactOutput:read(file));
styles.forEach((file,i)=>write(file,workspaceStyles[i]));
// Preserve original cascade order; only premium workspace combines stylesheets.
const compact=require("./compact-css.cjs"),joined=workspaceStyles.join("\n");
if(/@(?:import|charset|namespace)\b/i.test(joined))throw Error("Stylesheet ordering directive requires review");
const combined=compact(joined);
write("workspace.css",combined);
console.log("Workspace CSS: "+styles.length+" requests -> 1; "+Buffer.byteLength(joined)+" -> "+Buffer.byteLength(combined)+" bytes");
function entry(tab,folder){
 let page=html.replace("<head>","<head>\n<base href=\""+(folder?"../":"./")+"\">")
  .replace('<script src="app-orbital-v21.js"></script>','<script src="routing.js"></script>\n<script src="app-orbital-v21.js"></script>');
 let first=true;
 page=page.replace(/<link rel="stylesheet" href="([^"]+)">/g,(match,file)=>{
  if(!styles.includes(file))return match;
  if(!first)return "";
  first=false;
  return '<link rel="stylesheet" href="workspace.css">';
 });
 if(tab!=="dashboard")page=page.replace("<title>OrbiTrading</title>","<title>"+pages[tab]+" | OrbiTrading</title>");
 if(!page.includes('src="routing.js"')||!page.includes("<base "))throw Error("Entry template changed");
 return page;
}
write("index.html",entry("dashboard",false));
for(const file of ["landing/index.html","demo/index.html","public-site.css","public-site.js","demo-games.css","theme-control.js","theme-control.css","robots.txt","sitemap.xml"])write(file,read(file));
check("public-site.js");
stage("Workspace CSS");
for(const dir of ["data","cards","icons","logos","clang","pyodide","legal"])fs.cpSync(path.join(root,dir),path.join(out,dir),{recursive:true,mode:fs.constants.COPYFILE_FICLONE,filter:p=>!p.endsWith("SOURCES.md")});
// Keep website wordmarks tied to the actual Android launcher asset.
fs.copyFileSync(path.join(root,"android/app/src/main/res/drawable-nodpi/ic_launcher_legacy.png"),path.join(out,"icons/icon-192.png"));
// Derive the transparent in-page mark from the existing launcher vector.
const launcherArt=read("icons/icon-source.svg");
const transparentArt=launcherArt.replace(/<rect width="500" height="500" fill="#081020"\s*\/>/,"");
if(transparentArt===launcherArt)throw Error("Launcher background changed; review transparent wordmark");
write("icons/icon-wordmark.svg",transparentArt);
stage("Static assets");
require("./build-demo.cjs")(root,out,html,optimizedApp,demoDice);
require("./build-landing-orbit.cjs")(root,out);
for(const file of ["landing-orbit.js","demo/games.js","demo/dice3d.js"])check(file,fs.readFileSync(path.join(out,file),"utf8"));
stage("Public shell and demo");
// Developer-only offline Android build: keep public absolute links within the asset loader scope.
if(out===android){for(const p of ["landing/index.html","demo/index.html","legal/terms/index.html","legal/privacy/index.html","legal/subscriptions/index.html"]){const page=fs.readFileSync(path.join(out,p),"utf8").replace(/\b(href|src)="\/(?!\/)/g,'$1="/assets/');write(p,page);}}
for(const tab of Object.keys(pages))write(tab+"/index.html",entry(tab,true));
write("404.html",'<!doctype html><meta charset=utf-8><title>Page not found | OrbiTrading</title><h1>Page not found</h1><a href="/">Back to OrbiTrading</a>');
write(".nojekyll","");
const all=[];
function walk(dir){for(const f of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,f.name);if(f.isDirectory())walk(p);else if(!f.name.startsWith("."))all.push(path.relative(out,p).split(path.sep).join("/"));}}
walk(out);
const isBig=p=>/^(clang|pyodide|sections)\//.test(p)||p==="dice3d.js";
const big=all.filter(isBig).sort(),core=["./",...all.filter(p=>!isBig(p)).sort()];
const crypto=require("node:crypto"),digest=files=>{const h=crypto.createHash("sha256");for(const f of files){h.update(f);h.update(fs.readFileSync(path.join(out,f)))}return h.digest("hex").slice(0,12)};
let sw=read("src/sw.template.js.txt").replace("__CORE__",JSON.stringify(core)).replace("__BIG__",JSON.stringify(big)).replace("__CORE_V__",digest(core.slice(1))).replace("__BIG_V__",digest(big));
// Never populate a new content-hashed release cache with stale core assets.
sw=sw.replace(/    const old = await caches.match\(u\);\n    if \(old && name === CORE_CACHE\) \{ await cache.put\(u, old\); continue; \}\n/,"");
check("sw.js",sw);write("sw.js",sw);
require("./validate-site.cjs")(out,{android:out===android});
stage("Offline manifest and asset validation");
if(process.argv.includes("--asset-sizes")){
 const zlib=require("node:zlib");
 const measure=files=>files.map(p=>{const b=fs.readFileSync(path.join(out,p));return {file:p,bytes:b.length,gzipBytes:zlib.gzipSync(b,{level:9}).length,brotliBytes:zlib.brotliCompressSync(b).length}});
 console.log("Asset size report",JSON.stringify({startup:measure(["app-orbital-v21.js","workspace.css","cloud.js"]),deferred:measure(["dice3d.js","sections/art.js","sections/firms.js","sections/tracker.js"])}));
 stage("Optional compression report");
}
console.log("Built "+Object.keys(pages).length+" pages in "+out);
