"use strict";
// Run this from a restricted environment. Only IDs and aggregate counts are logged.
const fs=require("node:fs"),path=require("node:path"),{Script}=require("node:vm");
const assert=require("node:assert/strict");
const {validate}=require("./pack-coding-bank.cjs");
const file=process.argv[2]&&fs.realpathSync(process.argv[2]);
const repo=path.resolve(__dirname,"..");
assert.ok(file&&!file.startsWith(repo+path.sep),"Use the private source outside this checkout");
assert.equal(fs.statSync(file).mode&0o077,0,"Private source must be mode 0600");
const bank=validate(JSON.parse(fs.readFileSync(file,"utf8")));
const app=fs.readFileSync(path.join(repo,"app-orbital-v21.js"),"utf8");
const a=app.indexOf("var F=class e extends Error"),b=app.indexOf(";var si=oe(Ne())",a);
assert.ok(a>=0&&b>a);
const render=new Script("(()=>{"+app.slice(a,b+1)+"return (source,displayMode)=>l6.renderToString(source,{displayMode,throwOnError:true,strict:'ignore'});})()").runInNewContext();
const delimiters=/\\\$|\$\$[\s\S]+?\$\$|\$(?:\\.|[^$\n])+?\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\]/g;
let expressions=0;
for(const q of bank){
  const strings=[q.prompt,q.constraints,q.editorial,...q.hints,q.complexity.time,q.complexity.space];
  try{
    for(const text of strings){
      const rest=text.replace(delimiters,token=>{
        if(token==="\\$")return "";
        const display=token.startsWith("$$")||token.startsWith("\\[");
        const size=display||token.startsWith("\\(")?2:1;
        render(token.slice(size,-size),display);
        expressions+=1;
        return "";
      });
      assert.ok(!/(^|[^\\])\$/.test(rest));
    }
  }catch{throw Error("Invalid math markup in "+q.id);}
}
console.log("Questions:",bank.length,"KaTeX expressions:",expressions);
