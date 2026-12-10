const test=require("node:test"),assert=require("node:assert/strict"),{previousVersion,probe,uploadedVersion}=require("../scripts/checked-deploy.cjs");
test("rollback target is the last single-version deployment",()=>{const id="01234567-1234-1234-1234-123456789012",older="11234567-1234-1234-1234-123456789012";assert.equal(previousVersion(JSON.stringify([{created_on:"2026-01-01",versions:[{version_id:older,percentage:100}]},{created_on:"2026-02-01",versions:[{version_id:id,percentage:100}]}])),id);assert.throws(()=>previousVersion("[]"));assert.throws(()=>previousVersion(JSON.stringify([{versions:[{version_id:id,percentage:50}]}])));});
test("deployment probes verify live billing, candidate version and premium isolation",async()=>{
 const version="01234567-1234-1234-1234-123456789012";
 const url="https://01234567-orbitrading.amsmzk07.workers.dev";
 assert.deepEqual(uploadedVersion("Worker Version ID: "+version+"\nVersion Preview URL: "+url),{version,url});
 assert.throws(()=>uploadedVersion("Worker Version ID: "+version+"\nVersion Preview URL: https://test.invalid"));
 const responses={
  "/healthz":JSON.stringify({ok:true,mode:"live",paywall:"enforced",version}),
  "/api/billing/preflight":JSON.stringify({ready:true}),
  "/":'<main class="landing-main">',
  "/demo/":'id="demo-root"'
 };
 const f=async u=>Object.hasOwn(responses,u.pathname)?new Response(responses[u.pathname]):new Response("forbidden",{status:403});
 await probe(url,f,version);
 await assert.rejects(()=>probe(url,f,"different"),/Unexpected production/);
 await assert.rejects(()=>probe(url,async u=>u.pathname==="/sections/firms.js"?new Response("private"):f(u),version));
 responses["/api/billing/preflight"]=JSON.stringify({ready:false});
 await assert.rejects(()=>probe(url,f,version));
});

test("sandbox explicitly clears inherited production routes and uses separate billing data",()=>{
 const c=require("../wrangler.json"),s=c.env.sandbox;
 assert.deepEqual(s.routes,[]);
 assert.deepEqual(c.routes,[{pattern:"orbitrading.org",custom_domain:true}]);
 assert.equal(c.vars.STRIPE_MODE,"live");
 assert.equal(s.vars.STRIPE_MODE,"test");
 assert.notEqual(c.d1_databases[0].database_id,s.d1_databases[0].database_id);
 assert.notEqual(c.r2_buckets[0].bucket_name,s.r2_buckets[0].bucket_name,"sandbox must not read or write the production Coding Bank bucket");
});


test("previews (Workers Builds on branches and PRs) use only sandbox billing, data and Coding Bank resources",()=>{
 const c=require("../wrangler.json"),p=c.previews,s=c.env.sandbox;
 assert.ok(p,"Workers Builds preview command requires a previews block");
 assert.equal(p.vars.STRIPE_MODE,"test");
 assert.equal(p.vars.LIVE_CHECKOUT_ENABLED,"false");
 assert.match(p.vars.STRIPE_PUBLISHABLE_KEY,/^pk_test_/);
 assert.equal(p.vars.STRIPE_PRICE_ID,s.vars.STRIPE_PRICE_ID);
 assert.equal(p.d1_databases[0].database_id,s.d1_databases[0].database_id);
 assert.notEqual(p.d1_databases[0].database_id,c.d1_databases[0].database_id);
 assert.equal(p.r2_buckets[0].bucket_name,s.r2_buckets[0].bucket_name);
 for(const k of ["routes","services","triggers","queues"])assert.equal(p[k],undefined,k+" must not target production from a preview");
});

test("offline service worker serves the correct nested entry and does not substitute dashboard for unknown pages",async()=>{
 const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
 const scope="https://example.invalid/site/",handlers={};
 const entries=["./","dashboard/index.html","legal/privacy/index.html","demo/index.html"];
 const stored=new Map(entries.map(p=>[new URL(p,scope).href,new Response(p)]));
 const code=fs.readFileSync(path.join(__dirname,"../src/sw.template.js.txt"),"utf8").replace("__CORE__",JSON.stringify(entries)).replace("__BIG__","[]").replace("__CORE_V__","test").replace("__BIG_V__","test");
 vm.runInNewContext(code,{URL,Response,Request,location:{origin:"https://example.invalid"},self:{registration:{scope},addEventListener:(name,fn)=>handlers[name]=fn},fetch:async()=>{throw Error("offline")},caches:{open:async()=>({match:async k=>stored.get(k)?.clone()})}});
 async function navigate(p){let result;handlers.fetch({request:{method:"GET",url:new URL(p,scope).href,mode:"navigate"},respondWith:v=>result=v});return await result;}
 assert.equal(await (await navigate("legal/privacy/")).text(),"legal/privacy/index.html");
 assert.equal(await (await navigate("legal/privacy/index.html?x=1")).text(),"legal/privacy/index.html");
 assert.equal(await (await navigate("demo/")).text(),"demo/index.html");
 assert.equal(await (await navigate("")).text(),"./");
 assert.equal((await navigate("not-a-page/")).type,"error");
});


test("cloud adapter pins document references to the originating account and rejects stale reads",async()=>{
 const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
 const source=fs.readFileSync(path.join(__dirname,"../src/tip_cloud.src.js.txt"),"utf8");
 const code=source.slice(source.indexOf("(function () {",source.indexOf("const SMALL")));
 const bundle=fs.readFileSync(path.join(__dirname,"../cloud.js"),"utf8");assert.ok(bundle.includes(code.trim()));
 class Storage {getItem(k){return Object.hasOwn(this,k)?this[k]:null}setItem(k,v){this[k]=String(v)}removeItem(k){delete this[k]}get length(){return Object.keys(this).length}key(i){return Object.keys(this)[i]}}
 const localStorage=new Storage(),window={addEventListener(){}},document={addEventListener(){}};
 let changed,release,reads=[],writes=[],reloads=0;
 const empty={exists:()=>false,data:()=>null};
 const context={window,document,Storage,localStorage,navigator:{onLine:false},location:{reload(){reloads++}},indexedDBLocalPersistence:{},browserLocalPersistence:{},browserPopupRedirectResolver:{},CONFIG:{},LOCAL:"tradermath:",SMALL:/^tip-/,initializeApp:()=>({}),initializeAuth:()=>({}),getFirestore:()=>({}),getRedirectResult:async()=>null,onAuthStateChanged:(_a,fn)=>changed=fn,doc:(_db,...parts)=>parts.join("/"),getDoc:async ref=>{reads.push(ref);return ref.endsWith("/progress")?new Promise(resolve=>release=resolve):empty;},setDoc:async(ref)=>writes.push(ref),deleteDoc:async(ref)=>writes.push(ref),runTransaction:async(_db,fn)=>fn({get:async()=>empty,set:(ref)=>writes.push(ref)}),setTimeout,clearTimeout};
 vm.runInNewContext(code,context);
 const account=uid=>({uid,emailVerified:true,providerData:[]});
 changed(account("a"));const a=await window.tipCloud.conn();const pending=a.db.doc("progress").get();assert.ok(release);
 localStorage.setItem("tradermath:progress","old account");changed(account("b"));assert.equal(reloads,1);assert.equal(localStorage.getItem("tradermath:progress"),null);assert.equal(localStorage.getItem("tip-cloud-owner"),"b");release(empty);await assert.rejects(pending,/Account changed/);
 await assert.rejects(a.db.doc("progress").set({}),/Account changed/);
 const b=await window.tipCloud.conn();assert.equal(b.uid,"b");await b.db.doc("draft").set({});
 assert.ok(reads.includes("users/a/docs/progress"));assert.ok(writes.includes("users/b/docs/draft"));assert.ok(!writes.includes("users/b/docs/progress"));
});

test("C++ worker survives invalid requests and processes later warm and compile requests",async()=>{
 const vm=require("node:vm"),fs=require("node:fs");
 const messages=[],self={};
 const code=fs.readFileSync(require.resolve("../clang/worker.js"),"utf8").replace(/^import .*;$/m,"");
 const sandbox={self,postMessage:m=>messages.push(m),runClang:async args=>{if(args.includes("--version"))return {};throw Error("compiler test");},performance,TextDecoder};
 vm.runInNewContext(code,sandbox);
 self.onmessage({data:null});self.onmessage({data:{warm:"yes"}});self.onmessage({data:{warm:true}});self.onmessage({data:{code:"int main(){}"}});
 await vm.runInNewContext("chain",sandbox);
 assert.equal(messages.filter(m=>m.fatal==="Invalid compiler request").length,2);
 assert.ok(messages.some(m=>m.t==="ready"));
 assert.ok(messages.some(m=>m.compile_error==="compiler test"));
});
test("Python worker ignores malformed messages and can retry failed initialisation",async()=>{
 const vm=require("node:vm"),fs=require("node:fs"),messages=[],self={location:{href:"https://example.invalid/pyodide/runner-worker.js"}};
 let attempts=0;
 const sandbox={self,postMessage:m=>messages.push(m),URL,performance,importScripts(){},loadPyodide:async()=>{if(++attempts===1)throw Error("temporary failure");return {runPython(){},globals:{get:()=>()=>JSON.stringify({results:[]})}}}};
 vm.runInNewContext(fs.readFileSync(require.resolve("../pyodide/runner-worker.js"),"utf8"),sandbox);
 await self.onmessage({data:null});
 const harness="def tm_run():\n    buf = io.StringIO()";
 await self.onmessage({data:{t:"init",harness}});assert.equal(messages.at(-1).t,"fatal");
 await self.onmessage({data:{t:"init",harness}});assert.equal(messages.at(-1).t,"ready");
 await self.onmessage({data:{t:"run",id:1,spec:null,code:""}});assert.equal(messages.at(-1).t,"error");
 await self.onmessage({data:{t:"run",id:2,spec:"{}",code:""}});assert.equal(messages.at(-1).t,"done");assert.equal(messages.at(-1).id,2);
});

test("cold cloud sign-in never overwrites progress before the workspace merger is available",async()=>{
 const fs=require("node:fs"),vm=require("node:vm");
 const source=fs.readFileSync(require.resolve("../cloud.js"),"utf8");
 // Use the shared unbundled adapter, which the earlier regression verifies
 // matches the shipping implementation.
 const adapter=fs.readFileSync(require.resolve("../src/tip_cloud.src.js.txt"),"utf8");
 const entry=adapter.slice(adapter.indexOf("(function () {",adapter.indexOf("const SMALL")));
 assert.ok(source.includes(entry.trim()));
 class Storage{
  getItem(k){return this[k]??null}
  setItem(k,v){this[k]=String(v)}
  removeItem(k){delete this[k]}
  get length(){return Object.keys(this).length}
  key(i){return Object.keys(this)[i]}
 }
 const localStorage=new Storage(),window={addEventListener(){}},document={addEventListener(){}};
 localStorage.setItem("tip-cloud-owner","fixture");
 localStorage.setItem("tradermath:progress",JSON.stringify({solvedT:{local:1}}));
 const docs=new Map([["users/fixture/docs/progress",{json:JSON.stringify({solvedT:{remote:2}}),ts:2}]]);
 let transactionsWritten=0;
 const snapshot=ref=>({exists:()=>docs.has(ref),data:()=>docs.get(ref)});
 let changed;
 vm.runInNewContext(entry,{window,document,localStorage,Storage,navigator:{onLine:true},CONFIG:{},LOCAL:"tradermath:",SMALL:/^tip-lessons-/,
   indexedDBLocalPersistence:{},browserLocalPersistence:{},browserPopupRedirectResolver:{},initializeApp:()=>({}),initializeAuth:()=>({}),
   getFirestore:()=>({}),getRedirectResult:async()=>null,onAuthStateChanged:(_,fn)=>changed=fn,doc:(_, ...parts)=>parts.join("/"),
   getDoc:async ref=>snapshot(ref),setDoc:async(ref,data)=>docs.set(ref,data),
   runTransaction:async(_,fn)=>fn({get:async ref=>snapshot(ref),set:(ref,data)=>{transactionsWritten++;docs.set(ref,data);}}),setTimeout,clearTimeout});
 changed({uid:"fixture",emailVerified:true,providerData:[]});
 await new Promise(setImmediate);
 const path="users/fixture/docs/progress";
 assert.deepEqual(JSON.parse(docs.get(path).json),{solvedT:{remote:2}});
 window.__tipMerge=(mine,remote)=>({solvedT:{...remote.solvedT,...mine.solvedT}});
 await window.tipCloud.resync();
 assert.deepEqual(JSON.parse(docs.get(path).json),{solvedT:{remote:2,local:1}});
 const before=transactionsWritten,stamp=docs.get(path).ts;
 await window.tipCloud.resync();
 assert.deepEqual(JSON.parse(docs.get(path).json),{solvedT:{remote:2,local:1}});
 assert.equal(transactionsWritten,before,"unchanged progress and small docs must not be written");
 assert.equal(docs.get(path).ts,stamp);
});

test("pricing recovery permits only the old serving version's known billing failure, never a broken candidate",async()=>{
 const url="https://orbitrading.example",version="01234567-1234-1234-1234-123456789012";
 const f=async u=>u.pathname==="/healthz"?Response.json({ok:true,mode:"live",paywall:"enforced",version}):u.pathname==="/api/billing/preflight"?Response.json({ready:false,reason:"plan_unavailable"},{status:503}):u.pathname==="/"?new Response('<main class="landing-main">'):u.pathname==="/demo/"?new Response('id="demo-root"'):new Response("forbidden",{status:403});
 await probe(url,f,undefined,{allowStaleBilling:true});
 await assert.rejects(()=>probe(url,f,version,{allowStaleBilling:true}));
 await assert.rejects(()=>probe(url,f));
 await assert.rejects(()=>probe(url,async u=>u.pathname==="/app-orbital-v21.js"?new Response("private"):f(u),undefined,{allowStaleBilling:true}));
 await assert.rejects(()=>probe(url,async u=>u.pathname==="/api/billing/preflight"?Response.json({ready:false,reason:"invalid_key"},{status:503}):f(u),undefined,{allowStaleBilling:true}));
});
test("eight admin navigation nodes have distinct desktop and mobile fallback centres",()=>{
 const css=require("node:fs").readFileSync(require("node:path").join(__dirname,"../orbital-v21.css"),"utf8");
 const scoped=css.slice(css.indexOf("/* Admin has eight nodes;"));
 for(const prop of ["nav-y","orb-x"]){const a=[...scoped.matchAll(new RegExp("--"+prop+":([0-9.]+)%","g"))].map(m=>Number(m[1]));assert.equal(a.length,8);assert.equal(new Set(a).size,8);assert.ok(a.every((x,i)=>i===0||x>a[i-1]));}
});
