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


function trainerBlock(s,id){const at=s.indexOf('id: "'+id+'"');return s.slice(s.lastIndexOf("(function() {",at),s.indexOf("})();",at)+5);}
function captureTrainer(id){
 let definition;const register=x=>definition=x;const identity=(x,y)=>({...x,...y});
 new Function("TIP","TIP_DRILL","TIP_KIT","TIP_TRAINERS",trainerBlock(out,id))({TH:()=>null,TF:null},{trainer:identity},{},{register});
 return definition;
}
test("Target Number generation has a guaranteed solvable fallback",()=>{
 const t=captureTrainer("target"),q=t.gen({int:(min,max)=>max},{target:"big",max:13});
 assert.ok(q);assert.equal(q.check(q.answer.split(" = ")[0]),true);
});
test("Code Match generator cannot stall on repeating random values",()=>{
 const t=captureTrainer("codematch"),q=t.gen({pick:a=>a[0],shuffle:a=>a},{length:4,options:8});
 assert.equal(q.choices.length,8);assert.equal(new Set(q.choices.map(x=>x.value)).size,8);
 assert.equal(q.choices.filter(x=>q.check(x.value)).length,1);
});
test("Pincode generator has bounded draws even with repeating random values",()=>{
 const t=captureTrainer("pincode"),q=t.gen({int:()=>0},{start:5,mode:"order",speed:1},0,[]);
 assert.equal(q.answer,"01010");assert.equal(q.check("01010"),true);
});
test("Hold Fire inverse normal quantiles are accurate across the centre and tails",()=>{
 const block=trainerBlock(out,"holdfire"),z=new Function(block.slice(block.indexOf("  const z ="),block.indexOf("  function Game("))+"return z")();
 for(const [p,want] of [[.001,-3.090232306],[.01,-2.326347874],[.05,-1.644853627],[.08,-1.40507156],[.5,0],[.95,1.644853627],[.99,2.326347874],[.999,3.090232306]])assert.ok(Math.abs(z(p)-want)<1e-6,p);
});


test("shared drill answer clock starts after memory preview; submission is single-use and late answers expire",()=>{
 const drill=out.slice(out.indexOf("var TIP_DRILL ="),out.indexOf("var TIP_G2 ="));
 // Execute the real Drill with deterministic hook, timer and element stubs.
 let state=[],refs=[],stateIndex=0,refIndex=0,now=10000,timers=[],effects=[],rendered,finished;
 const R={useState(init){const i=stateIndex++;if(!(i in state))state[i]=typeof init==="function"?init():init;return[state[i],v=>state[i]=typeof v==="function"?v(state[i]):v]},useRef(init){const i=refIndex++;return refs[i]||(refs[i]={current:init})},useEffect(fn,deps){effects.push({fn,deps})},useMemo(fn){return fn()}};
 const TH=(type,props,...children)=>({type,props:props||{},children});
 const TIP_KIT={Stage:"Stage",Banner:"Banner",Result:"Result",NumIn:"NumIn",useTick:()=>now,Choices:"Choices"};
 const fakeDate={now:()=>now};
 const D=new Function("TIP","TIP_KIT","jt","TIP_READY","Jt","localStorage","Date","setTimeout","clearTimeout",drill+"return TIP_DRILL")({R,TH,TF:"fragment",typing:()=>false},TIP_KIT,()=>()=>.5,{useErrLog:()=>[]},(done,res)=>{if(done)finished=res},{getItem:()=>null},fakeDate,(fn,ms)=>{timers.push({fn,ms});return timers.length},()=>{});
 const C=D.trainer({id:"clock-test",name:"Clock test"},{gen:()=>({text:"Remember",answer:"7",memo:"preview",memoMs:8000,prompt:"Recall",input:"num",check:x=>x==="7"}),perQSecs:()=>5,count:()=>1}).component;
 function draw(){stateIndex=0;refIndex=0;effects=[];const n=C({settings:{},onFinish:()=>{},onRestart:()=>{}});rendered=n.type(n.props);return rendered;}
 function find(n,type){if(!n||typeof n!=="object")return null;if(n.type===type)return n;for(const c of n.children||[]){const hit=find(c,type);if(hit)return hit;}return null;}
 draw();const preview=effects.find(e=>e.deps?.length===2&&e.deps[0]===true&&e.deps[1]===0);assert.ok(preview);preview.fn();assert.equal(timers[0].ms,8000);
 now+=8000;timers[0].fn();draw();assert.equal(rendered.props.clock,5);const input=find(rendered,"NumIn");assert.ok(input);
 now+=1000;input.props.onSubmit("7");input.props.onSubmit("7");assert.equal(state.find(x=>Array.isArray(x)&&x[0]?.text==="Remember").length,1);
});


test("Futures leverage answers accept the displayed multiplication suffix",()=>{
 const region=out.slice(out.indexOf("var TIP_DRILL ="),out.indexOf("var TIP_READY =")),at=region.indexOf('id: "futures"'),block=region.slice(region.lastIndexOf("(function() {",at),region.indexOf("})();",at)+5);
 let d;const TH=()=>null,course=(a,s)=>({...a,spec:s}),num=Number;
 new Function("TIP","TIP_DRILL","TIP_MM","TIP_TRAINERS","Rt",block)({TH,R:{}},{course,PART:{},num},{},{register:x=>d=x},TH);
 const rng=()=>.5;rng.int=(a,b)=>a;rng.pick=a=>a.includes("leverage")?"leverage":a[0];
 const q=d.spec.gen(rng,{topics:"trading"},0,[]);
 assert.equal(q.kind,"leverage");assert.equal(q.check(q.answer),true);assert.equal(q.check(q.answer.replace("×","x")),true);assert.equal(q.check(q.answer.replace("×","")),true);assert.equal(q.check("1×"),false);
});
