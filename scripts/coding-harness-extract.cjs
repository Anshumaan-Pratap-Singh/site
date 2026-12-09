"use strict";
// Prints the in-app Python test harness (the cooked template literal) so offline checks use the exact code.
const app=require("node:fs").readFileSync(require("node:path").join(__dirname,"../app-orbital-v21.js"),"utf8");
const start=app.indexOf("var s6=`import json, sys")+"var s6=".length;
let end=start+1;
for(;end<app.length&&app[end]!=="`";end++)if(app[end]==="\\")end++; // skip escaped characters
const literal=app.slice(start,end+1);
if(start<8||literal.includes("${"))throw Error("Python harness not found");
process.stdout.write(new Function("return "+literal)());
