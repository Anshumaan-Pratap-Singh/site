/* Generate separate HTML entry points without changing the shared animated runtime. */
const fs=require("node:fs"),path=require("node:path"),{execFileSync}=require("node:child_process");
const root=path.resolve(__dirname,".."),out=path.resolve(root,process.argv[2]||"_site");
const android=path.join(root,"android/app/src/main/assets/site");
if(out!==path.join(root,"_site")&&out!==android)throw Error("Unsupported output directory");
const pages={dashboard:"Dashboard",trading:"Trading Questions",coding:"Coding Bank",lessons:"Lessons",trainers:"Trainers",games:"Market Games",firms:"Firms",glossary:"Glossary"};
const read=p=>fs.readFileSync(path.join(root,p),"utf8"),write=(p,s)=>{const f=path.join(out,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s)};
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
const html=read("index.html");
const scripts=[...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m=>m[1]);
const styles=[...html.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)].map(m=>m[1]).filter(p=>!p.includes("://"));
for(const file of new Set([...scripts,...styles,"dice3d.js","manifest.webmanifest","routing.js","paywall.js"])){
 if(file.endsWith(".js")&&file!=="routing.js"&&file!=="paywall.js"){
   let s=read(file);if(file==="app-orbital-v21.js")s=require("./split-sections.cjs")(require("./improve-practice.cjs")(require("./optimise-coding.cjs")(require("./optimise-games.cjs")(s))),write);if(file==="dice3d.js")s=require("./optimise-dice.cjs")(s);const re=/\b(?:(?:window|document)\.)?location\.hash\b/g,n=(s.match(re)||[]).length;
   if(file==="app-orbital-v21.js"&&n<2)throw Error("App routing changed; review adapter");
   write(file,s.replace(re,"window.OrbiRoute.hash"));execFileSync(process.execPath,["--check",path.join(out,file)]);
   if(n)console.log(file+": adapted "+n+" route references");
 }else fs.copyFileSync(path.join(root,file),path.join(out,file));
}
execFileSync(process.execPath,["--check",path.join(out,"routing.js")]);
execFileSync(process.execPath,["--check",path.join(out,"paywall.js")]);
// Intern identical inline firm artwork once; retain the exact image bytes and cascade.
const orbitalCSS=read("orbital-v21.css"),artCounts=new Map();
for(const m of orbitalCSS.matchAll(/url\("data:image\/svg\+xml,[^"]+"\)/g))artCounts.set(m[0],(artCounts.get(m[0])||0)+1);
const artNames=new Map([...artCounts].filter(([u,n])=>n>1&&u.length>200).map(([u],i)=>[u,"--orbi-interned-art-"+i]));
const compactCSS=orbitalCSS.replace(/url\("data:image\/svg\+xml,[^"]+"\)/g,u=>artNames.has(u)?"var("+artNames.get(u)+")":u);
const compactOutput=":root{"+[...artNames].map(([u,n])=>n+":"+u).join(";")+"}\n"+compactCSS;
write("orbital-v21.css",compactOutput);console.log("Identical SVG artwork interned: "+Buffer.byteLength(orbitalCSS)+" -> "+Buffer.byteLength(compactOutput)+" bytes");
for(const dir of ["data","cards","icons","logos","clang","pyodide","legal"])fs.cpSync(path.join(root,dir),path.join(out,dir),{recursive:true,filter:p=>!p.endsWith("SOURCES.md")});
// Keep website wordmarks tied to the actual Android launcher asset.
fs.copyFileSync(path.join(root,"android/app/src/main/res/drawable-nodpi/ic_launcher_legacy.png"),path.join(out,"icons/icon-192.png"));
// Derive the transparent in-page mark from the existing launcher vector.
const launcherArt=read("icons/icon-source.svg");
const transparentArt=launcherArt.replace(/<rect width="500" height="500" fill="#081020"\s*\/>/,"");
if(transparentArt===launcherArt)throw Error("Launcher background changed; review transparent wordmark");
write("icons/icon-wordmark.svg",transparentArt);
// Preserve original cascade order; only premium workspace combines stylesheets.
 const compact=require("./compact-css.cjs"),joined=styles.map(f=>fs.readFileSync(path.join(out,f),"utf8")).join("\n");
 if(/@(?:import|charset|namespace)\b/i.test(joined))throw Error("Stylesheet ordering directive requires review");
 const combined=compact(joined);write("workspace.css",combined);
 console.log("Workspace CSS: "+styles.length+" requests -> 1; "+Buffer.byteLength(joined)+" -> "+Buffer.byteLength(combined)+" bytes");
 function entry(tab,folder){
 let page=html.replace("<head>","<head>\n<base href=\""+(folder?"../":"./")+"\">")
   .replace('<script src="app-orbital-v21.js"></script>','<script src="routing.js"></script>\n<script src="app-orbital-v21.js"></script>');
 let first=true;page=page.replace(/<link rel="stylesheet" href="([^"]+)">/g,(m,p)=>{if(!styles.includes(p))return m;if(!first)return "";first=false;return '<link rel="stylesheet" href="workspace.css">';});
 if(tab!=="dashboard")page=page.replace("<title>OrbiTrading</title>","<title>"+pages[tab]+" | OrbiTrading</title>");
 if(!page.includes('src="routing.js"')||!page.includes("<base "))throw Error("Entry template changed");
 return page;
}
write("index.html",entry("dashboard",false));
for(const file of ["landing/index.html","demo/index.html","public-site.css","public-site.js","demo-games.css","theme-control.js","theme-control.css","robots.txt","sitemap.xml"])write(file,read(file));
execFileSync(process.execPath,["--check",path.join(out,"public-site.js")]);
require("./build-demo.cjs")(root,out,html);
require("./build-landing-orbit.cjs")(root,out);
execFileSync(process.execPath,["--check",path.join(out,"landing-orbit.js")]);
// Developer-only offline Android build: keep public absolute links within the asset loader scope.
if(out===android){for(const p of ["landing/index.html","demo/index.html","legal/terms/index.html","legal/privacy/index.html","legal/subscriptions/index.html"]){const page=fs.readFileSync(path.join(out,p),"utf8").replace(/\b(href|src)="\/(?!\/)/g,'$1="/assets/');write(p,page);}}
for(const tab of Object.keys(pages))write(tab+"/index.html",entry(tab,true));
write("404.html",'<!doctype html><meta charset=utf-8><title>Page not found | OrbiTrading</title><h1>Page not found</h1><a href="/">Back to OrbiTrading</a>');
write(".nojekyll","");
const all=[];
function walk(dir){for(const f of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,f.name);if(f.isDirectory())walk(p);else if(!f.name.startsWith("."))all.push(path.relative(out,p).split(path.sep).join("/"));}}
walk(out);
const big=all.filter(p=>/^(clang|pyodide|sections)\//.test(p)||p==="dice3d.js").sort(),core=["./",...all.filter(p=>!big.includes(p)).sort()];
const crypto=require("node:crypto"),digest=files=>{const h=crypto.createHash("sha256");for(const f of files){h.update(f);h.update(fs.readFileSync(path.join(out,f)))}return h.digest("hex").slice(0,12)};
let sw=read("src/sw.template.js.txt").replace("__CORE__",JSON.stringify(core)).replace("__BIG__",JSON.stringify(big)).replace("__CORE_V__",digest(core.slice(1))).replace("__BIG_V__",digest(big));
sw=sw.replace(/    const old = await caches.match\(u\);\n    if \(old && name === CORE_CACHE\) \{ await cache.put\(u, old\); continue; \}\n/,"")
 .replace("if (req.mode === 'navigate') return e.respondWith(core(req, url('./')));",
 "if (req.mode === 'navigate') { const relative=u.pathname.slice(new URL(self.registration.scope).pathname.length); const page=relative.replace(/\\/$/,'').replace(/\\/index\\.html$/,''); const entry=page && /^[a-z]+$/.test(page) && coreSet.has(url(page+'/index.html')) ? url(page+'/index.html') : url('./'); return e.respondWith(fetch(req).catch(()=>core(req,entry))); }");
write("sw.js",sw);execFileSync(process.execPath,["--check",path.join(out,"sw.js")]);
const zlib=require("node:zlib");
 const measure=files=>files.map(p=>{const b=fs.readFileSync(path.join(out,p));return {file:p,bytes:b.length,gzipBytes:zlib.gzipSync(b,{level:9}).length,brotliBytes:zlib.brotliCompressSync(b).length}});
 console.log("Asset size report",JSON.stringify({startup:measure(["app-orbital-v21.js","workspace.css","cloud.js"]),deferred:measure(["dice3d.js","sections/art.js","sections/firms.js","sections/tracker.js"])}));
 console.log("Built "+Object.keys(pages).length+" pages in "+out);
