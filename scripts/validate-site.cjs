"use strict";
const fs=require("node:fs");
const path=require("node:path");

module.exports=function validateSite(site,{android=false}={}){
 const origin="https://orbi-build.invalid";
 const missing=new Set();
 function asset(value,base,owner){
  if(!value||value.startsWith("#"))return;
  const url=new URL(value,base);
  if(url.origin!==origin)return;
  const pathname=android?url.pathname.replace(/^\/assets\//,"/"):url.pathname;
  const relative=decodeURIComponent(pathname).slice(1);
  const file=path.resolve(site,relative);
  if(file!==site&&!file.startsWith(site+path.sep))throw Error(owner+" escapes staging: "+value);
  const candidates=url.pathname.endsWith("/")?[path.join(file,"index.html")]:[file,path.join(file,"index.html")];
  if(!candidates.some(p=>fs.statSync(p,{throwIfNoEntry:false})?.isFile()))missing.add(owner+" → "+value);
 }
 const text=file=>fs.readFileSync(path.join(site,file),"utf8");
 function walk(directory){
  for(const entry of fs.readdirSync(path.join(site,directory),{withFileTypes:true})){
   const file=directory+entry.name;
   if(entry.isDirectory()){walk(file+"/");continue;}
   if(file.endsWith(".html")){
    const html=text(file);
    const base=new URL(html.match(/<base href="([^"]+)"/)?.[1]||"",origin+"/"+file);
    for(const tag of html.matchAll(/<(?:script|link|a|img|source)\b[^>]*>/gi)){
     const match=tag[0].match(/\b(?:src|href)\s*=\s*["']([^"']+)["']/i);
     if(match)asset(match[1],base,file);
    }
   }
   if(file.endsWith(".css")){
    for(const url of text(file).matchAll(/\burl\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/gi)){
     asset(url[1]??url[2]??url[3],origin+"/"+file,file);
    }
   }
  }
 }
 walk("");
 const manifest="manifest.webmanifest";
 const {icons,start_url,scope}=JSON.parse(text(manifest));
 for(const value of [start_url,scope,...icons.map(icon=>icon.src)])asset(value,origin+"/"+manifest,manifest);
 // These URLs are constructed in JavaScript and are invisible to HTML/CSS scanning.
 const runtime={
  "workspace":["data/trading.json","data/coding.json","sections/art.js","sections/firms.js","sections/tracker.js","dice3d.js"],
  "public demo":["demo/games.js","demo/dice3d.js",...[..."JQK"].flatMap(rank=>[..."SHDC"].map(suit=>"cards/court/"+rank+suit+".svg"))],
  "Python":["runner-worker.js","isolation.js","pyodide.js","pyodide.asm.js","pyodide.asm.wasm","python_stdlib.wasm","pyodide-lock.json"].map(file=>"pyodide/"+file),
  "C++":["worker.js","bundle.js","llvm.core.gz.1.wasm","llvm.core.gz.2.wasm","llvm-resources.gz.wasm","llvm.core2.wasm","llvm.core3.wasm","llvm.core4.wasm"].map(file=>"clang/"+file)
 };
 for(const [owner,files] of Object.entries(runtime))for(const file of files)asset(file,origin,owner);
 const compilerWorker="clang/worker.js";
 const imports=[...text(compilerWorker).matchAll(/^import\s+[^;]*?\s+from\s+["']([^"']+)["']/gm)];
 if(!imports.length)throw Error("Compiler worker module import is missing");
 for(const [,value] of imports)asset(value,origin+"/"+compilerWorker,compilerWorker);
 const worker=text("sw.js");
 for(const name of ["CORE","BIG"]){
  const list=worker.match(new RegExp("const "+name+" = (.+);"));
  if(!list)throw Error("Missing offline asset list: "+name);
  for(const file of JSON.parse(list[1]))asset(file,origin,"sw.js "+name);
 }
 if(missing.size)throw Error("Missing generated references:\n"+[...missing].join("\n"));
};
