const test=require("node:test"),assert=require("node:assert/strict"),{previousVersion,probe}=require("../scripts/checked-deploy.cjs");
test("rollback target is the last single-version deployment",()=>{const id="01234567-1234-1234-1234-123456789012",older="11234567-1234-1234-1234-123456789012";assert.equal(previousVersion(JSON.stringify([{created_on:"2026-01-01",versions:[{version_id:older,percentage:100}]},{created_on:"2026-02-01",versions:[{version_id:id,percentage:100}]}])),id);assert.throws(()=>previousVersion("[]"));assert.throws(()=>previousVersion(JSON.stringify([{versions:[{version_id:id,percentage:50}]}])));});
test("health probe checks public and protected assets",async()=>{const f=async u=>new Response(u.pathname==="/healthz"?'{"ok":true}':u.pathname==="/"?"Prepare with":u.pathname==="/demo/"?'id="demo-root"':"forbidden",{status:["/healthz","/","/demo/"].includes(u.pathname)?200:403});await probe("https://test.invalid",f);await assert.rejects(()=>probe("https://test.invalid",async u=>u.pathname==="/sections/firms.js"?new Response("private",{status:200}):f(u)));});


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
