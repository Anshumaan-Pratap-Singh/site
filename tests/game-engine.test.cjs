const assert=require("node:assert/strict"),fs=require("node:fs"),test=require("node:test");
const raw=fs.readFileSync("app-orbital-v21.js","utf8"),optimise=require("../scripts/optimise-games.cjs"),out=optimise(raw);
test("Target Number search preserves exact solutions for a deterministic sample",()=>{
 const cut=s=>s.slice(s.indexOf("  function solve(nums, target)"),s.indexOf("  function check(expr, nums, target)"));
 const a=new Function(cut(raw)+";return solve")(),b=new Function(cut(out)+";return solve")();
 let seed=2468;const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 const cases=Array.from({length:250},()=>[Array.from({length:4},()=>1+Math.floor(random()*12)),10+Math.floor(random()*100)]);
 const start=performance.now(),before=cases.map(([n,t])=>a(n,t)),mid=performance.now(),after=cases.map(([n,t])=>b(n,t)),end=performance.now();
 assert.deepEqual(after,before);
 console.log("Target solver, 250 exact comparisons:",{beforeMs:mid-start,afterMs:end-mid});
});
test("Production bundle remains syntactically valid",()=>{assert.doesNotThrow(()=>new Function(out));});
