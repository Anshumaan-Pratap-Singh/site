const assert=require("node:assert/strict"),fs=require("node:fs"),{chromium}=require("playwright");
(async()=>{const b=await chromium.launch({headless:true});try{
 const p=await b.newPage();await p.route("**/cloud.js",r=>r.fulfill({body:"",contentType:"application/javascript"}));await p.route("**/auth.js",r=>r.fulfill({body:"",contentType:"application/javascript"}));
 const bundle=fs.readFileSync("_site/app-orbital-v21.js","utf8");
 const marker='(0,d6.createRoot)(document.getElementById("root"))';
 assert.ok(bundle.includes(marker));assert.ok(!bundle.includes("Runner settings"));
 await p.route("**/app-orbital-v21.js",r=>r.fulfill({contentType:"application/javascript",body:bundle.replace(marker,'window.__codingTest={python:o6,cpp:TIP.cpp};'+marker)}));
 await p.goto("http://127.0.0.1:8765/coding/",{waitUntil:"domcontentloaded"});await p.waitForFunction(()=>window.__codingTest);
 const result=await p.evaluate(async()=>{
   const runner=window.__codingTest;
   const q={python:{entry:"solve",tests:[{args:[2],expected:4},{args:[3],expected:6,hidden:true}]}};
   const t=performance.now();const a=await runner.python(q,"def solve(x): return x*2",false);const cold=performance.now()-t;
   const t2=performance.now();const b=await runner.python(q,"def solve(x): return x*2",true);const warm=performance.now()-t2;
   const origin=await runner.python({python:{entry:"read_origin",tests:[{args:[],expected:"null"}]}},
     "from js import location\ndef read_origin(): return location.origin",false);
   const c=await runner.python(q,"def solve(x): return x*3",true);
   const d=await runner.python(q,"def solve(:",true);
   const output=await runner.python(q,"def solve(x):\n print('x'*1000000)\n return x*2",false);
   const fresh=await runner.python(q,"counter=0\ndef solve(x):\n global counter\n counter+=1\n return x*2 if counter==1 else -1",false);
   const freshAgain=await runner.python(q,"counter=0\ndef solve(x):\n global counter\n counter+=1\n return x*2 if counter==1 else -1",false);
   const largeInput=Array.from({length:160000},()=>[1,2,3]);
   const setup=await runner.python({python:{entry:"count",tests:[{args:[largeInput],expected:160000}]}},
     "def count(rows): return len(rows)",false);
   let heartbeats=0;const heartbeat=setInterval(()=>heartbeats++,100);
   let recovered=false;
   try{await runner.python(q,"while True: pass",false)}catch(e){recovered=/timed out/i.test(e.message)}
   clearInterval(heartbeat);
   const afterTimeout=await runner.python(q,"def solve(x): return x*2",false);
   const cpp=code=>new Promise(resolve=>runner.cpp.run(code,()=>{},resolve));
   const code='#include <iostream>\nint main(){std::cout<<"PASS hello\\n";}';
   const first=await cpp(code),second=await cpp(code),changed=await cpp('#include <iostream>\nint main(){std::cout<<"PASS changed\\n";}');
   return {a,b,c,d,origin,cold,warm,first,second,changed,outputLength:output.stdout.length,outputOk:output.results[0].ok,fresh:fresh.results[0].ok,freshAgain:freshAgain.results[0].ok,setup:setup.results[0].ok,heartbeats,recovered,afterTimeout:afterTimeout.results[0].ok};
 });
 console.log(JSON.stringify(result));assert.ok(result.origin.results[0].ok,"Python has an opaque origin");assert.equal(result.a.results.length,1);assert.equal(result.b.results.length,2);assert.ok(result.b.results.every(t=>t.ok));assert.ok(result.c.results.some(t=>!t.ok));assert.ok(result.d.compile_error);assert.ok(result.outputLength<=4000&&result.outputOk);assert.ok(result.fresh&&result.freshAgain&&result.setup);assert.ok(result.recovered&&result.heartbeats>20&&result.afterTimeout);
 assert.equal(result.first.exit,0);assert.equal(result.second.exit,0);assert.equal(result.second.cached,true);assert.equal(result.changed.cached,false);assert.match(result.changed.stdout,/changed/);
 assert.equal(await p.getByText("Runner settings",{exact:true}).count(),0);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
