#!/usr/bin/env node
/* Builds cloud.js from src/tip_cloud.src.js.txt (4 Dec 2026).
   The Firebase SDK (v11, firebase/firestore/lite) is bundled and minified; the adapter itself is appended verbatim so
   tests can check that the shipping bundle contains src/tip_cloud.src.js.txt unchanged.
   Needs the `firebase` (v11) and `esbuild` npm packages: NODE_PATH=/path/to/node_modules node scripts/build-cloud.cjs */
const fs=require("node:fs"),path=require("node:path"),esbuild=require("esbuild");
const root=path.join(__dirname,".."),src=fs.readFileSync(path.join(root,"src/tip_cloud.src.js.txt"),"utf8");
const start=src.indexOf("(function () {",src.indexOf("const SMALL"));
if(start<0)throw Error("adapter body not found");
const head=src.slice(0,start),body=src.slice(start).trimEnd();
const names=[...head.matchAll(/import\s*\{([^}]*)\}\s*from/g)].flatMap(m=>m[1].split(",").map(s=>s.trim()).filter(Boolean));
const consts=[...head.matchAll(/^const (\w+)\s*=/gm)].map(m=>m[1]);
const all=[...consts,...names];
const entry=head+"\nglobalThis.__orbiCloudDeps={"+all.join(",")+"};\n";
const out=esbuild.buildSync({stdin:{contents:entry,resolveDir:root,loader:"js"},bundle:true,minify:true,format:"iife",target:"es2020",write:false,
  nodePaths:(process.env.NODE_PATH||"").split(path.delimiter).filter(Boolean),legalComments:"eof"}).outputFiles[0].text.trimEnd();
const glue="(function(){const {"+all.join(",")+"}=globalThis.__orbiCloudDeps;delete globalThis.__orbiCloudDeps;\n";
fs.writeFileSync(path.join(root,"cloud.js"),out+"\n"+glue+body+"\n})();\n");
console.log("cloud.js",fs.statSync(path.join(root,"cloud.js")).size,"bytes");
