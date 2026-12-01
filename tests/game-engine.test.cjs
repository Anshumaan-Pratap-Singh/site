const assert=require("node:assert/strict"),fs=require("node:fs"),test=require("node:test");
const raw=fs.readFileSync("app-orbital-v21.js","utf8"),optimise=require("../scripts/optimise-games.cjs"),out=optimise(raw);
const cut=s=>s.slice(s.indexOf("  function solve(nums, target)"),s.indexOf("  function gen(",s.indexOf("  function solve(nums, target)")));
const engine=new Function(cut(out)+";return {solve,check}")();
test("Target Number solver generates correctly parenthesised, valid expressions",()=>{
 const oldSolve=new Function(raw.slice(raw.indexOf("  function solve(nums, target)"),raw.indexOf("  function check(expr, nums, target)"))+";return solve")();
 let seed=2468;const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 const cases=Array.from({length:1000},()=>[Array.from({length:4},()=>1+Math.floor(random()*13)),10+Math.floor(random()*191)]);
 for(const [nums,target] of cases){
  const before=oldSolve(nums,target),after=engine.solve(nums,target);
  assert.equal(!!after,!!before,JSON.stringify({nums,target}));
  if(after){
   assert.equal(engine.check(after,nums,target).ok,true,after);
   assert.equal(engine.check(after.replace(/^\((.*)\)$/,"$1"),nums,target).ok,true,after);
  }
 }
});
test("Target Number rejects unsupported operators and malformed input",()=>{
 assert.equal(engine.check("(8 − 2) × 4 × 1",[8,2,4,1],24).ok,true);
 assert.equal(engine.check("1 + 2 * 3 + 4",[1,2,3,4],11).ok,true);
 for(const expression of ["2**3+1+1","2 / / 3 + 1 + 1","2/*3*/+1+1","2 3+1+1","2++3+1+1","2+3+1+1)","2/ (3-3)+1"])
  assert.equal(engine.check(expression,[2,3,1,1],10).ok,false,expression);
});
test("Target Number source and production arithmetic engines stay in sync",()=>{
 const source=fs.readFileSync("src/tr_target.jsx.txt","utf8");
 assert.equal(cut(out),cut(source));
});
test("Production bundle remains syntactically valid",()=>{assert.doesNotThrow(()=>new Function(out));});
