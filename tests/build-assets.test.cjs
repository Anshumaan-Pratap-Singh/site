"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {mkdtempSync,mkdirSync,writeFileSync,rmSync}=require("node:fs");
const {tmpdir}=require("node:os");
const {dirname,join}=require("node:path");
const validateSite=require("../scripts/validate-site.cjs");
const compactCSS=require("../scripts/compact-css.cjs");

test("CSS compaction preserves selector boundaries, strings, escapes and data URLs",()=>{
 const css='a  b /* safe */ { content: "a /* keep */ \\"b";\nbackground: url("data:image/svg+xml,%20%20"); }';
 assert.equal(compactCSS(css),'a b { content: "a /* keep */ \\"b"; background: url("data:image/svg+xml,%20%20"); }');
 assert.equal(compactCSS('a/**/b{ color: red }'),'a/**/b{ color: red }');
 assert.throws(()=>compactCSS('a{content:"bad}'),/Unclosed CSS string/);
});

test("staging checks catch dropped assets, module targets and offline references",t=>{
 const root=mkdtempSync(join(tmpdir(),"orbi-assets-"));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 function write(file,contents=""){
  const target=join(root,file);
  mkdirSync(dirname(target),{recursive:true});
  writeFileSync(target,contents);
 }
 write("index.html",'<link rel="stylesheet" href="workspace.css"><script src="missing.js"></script>');
 write("workspace.css",'a{background:url(icons/missing.svg)}');
 write("manifest.webmanifest",JSON.stringify({start_url:"./",scope:"./",icons:[{src:"icons/manifest.png"}]}));
 write("clang/worker.js",'import { start } from "./missing-module.js";');
 write("sw.js",'const CORE = ["./","removed.html"];\nconst BIG = [];');
 assert.throws(()=>validateSite(root),error=>["missing.js","icons/missing.svg","icons/manifest.png",
  "clang/worker.js → ./missing-module.js","sw.js CORE → removed.html","sections/art.js"].every(reference=>error.message.includes(reference)));
});
