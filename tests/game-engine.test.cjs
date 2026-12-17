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

test("seeded trainer generator audit: valid questions and unique correct choices across 25 drill trainers",()=>{
 const region=out.slice(out.indexOf("var TIP_DRILL ="),out.indexOf("var TIP_READY ="));
 const TH=(type,props,...children)=>({type,props,children}),TIP={TH,TF:"fragment",R:{memo:x=>x},FT:x=>x};
 const K=new Proxy({money:(v,d)=>"$"+v.toFixed(d||0),signed:(v,d)=>v.toFixed(d||0),pct:v=>Math.round(v*100)+"%",rankName:v=>String(v),SUITS:["♠","♥","♦","♣"]},{get:(o,k)=>o[k]??(()=>null)});
 const rng=new Function(raw.slice(raw.indexOf("function jt("),raw.indexOf("function xl("))+"return jt")();
 const yv=new Function(raw.slice(raw.indexOf("function yv("),raw.indexOf("function m5("))+"return yv")();
 const D=new Function("TIP","TIP_KIT","yv",region.slice(0,region.indexOf("var TIP_G2 ="))+"return TIP_DRILL")(TIP,K,yv);
 const ids=["codematch","conflict","cube","frac","futures","inductive","options","pattern","pincode","pred","prob","scale","seq","signal","target","taskswitch","bto","likelihood","intervals","orderbook","shapeshift","lengths","change","numreason","diagram"];
 const defs=new Map(),blocks=new Set();
 const math=Object.create(Math);math.random=rng(2231);
 for(const id of ids){
  const match=[...region.matchAll(new RegExp('TIP_TRAINERS\\.register\\((?:trainer|course)\\(\\{[\\s\\S]{0,120}?id:\\s*"'+id+'"','g'))].at(-1);
  assert.ok(match,id+" registration");
  const a=region.lastIndexOf("(function() {",match.index),b=region.indexOf("})();",match.index)+5;
  if(blocks.has(a))continue;blocks.add(a);
  new Function("TIP","TIP_KIT","TIP_DRILL","TIP_TRAINERS","TIP_MM","Rt","jt","yv","Math","window",region.slice(a,b))(TIP,K,D,{register:x=>defs.set(x.id,x)},{Game:TH},TH,rng,yv,math,{});
 }
 let tested=0;
 for(const id of ids){
  const d=defs.get(id);assert.ok(d?.spec?.gen,id);
  for(const [preset,settings] of Object.entries(d.presets)){
   const r=rng(7123),hist=[];
   for(let i=0;i<30;i++){
    const q=d.spec.gen(r,settings,i,hist),label=id+"/"+preset+"/"+i+": "+q?.text;
    assert.ok(q&&typeof q.check==="function",label);
    if(q.input==="choice"){
     assert.equal(q.choices.filter(c=>q.check(c.value)).length,1,label);
     if(id==="prob")assert.equal(q.choices.length,5,label);
    }else if(q.input==="num"){
     const candidates=String(q.answer).split(" ≈ ");
     assert.ok(candidates.some(v=>q.check(v)),label+" (displayed "+q.answer+")");
    }else if(id==="target")assert.ok(q.check(q.answer.split(" = ")[0]),label);
    hist.push({ok:i%2===0,kind:q.kind,text:q.text,answer:q.answer});tested++;
   }
  }
 }
 assert.equal(tested,2250);
});

test("Sequence Trainer number types: integer, decimal and fraction series are valid, answerable and evenly mixed",()=>{
 const region=out.slice(out.indexOf("var TIP_DRILL ="),out.indexOf("var TIP_READY ="));
 const TH=(type,props,...children)=>({type,props,children}),TIP={TH,TF:"fragment",R:{memo:x=>x},FT:x=>x};
 const K=new Proxy({},{get:(o,k)=>o[k]??(()=>null)});
 const rng=new Function(raw.slice(raw.indexOf("function jt("),raw.indexOf("function xl("))+"return jt")();
 const yv=new Function(raw.slice(raw.indexOf("function yv("),raw.indexOf("function m5("))+"return yv")();
 const D=new Function("TIP","TIP_KIT","yv",region.slice(0,region.indexOf("var TIP_G2 ="))+"return TIP_DRILL")(TIP,K,yv);
 const match=[...region.matchAll(/TIP_TRAINERS\.register\(trainer\(\{\s*id: "seq"/g)].at(-1);
 const a=region.lastIndexOf("(function() {",match.index),b=region.indexOf("})();",match.index)+5;
 let def;const math=Object.create(Math);math.random=rng(99);
 new Function("TIP","TIP_KIT","TIP_DRILL","TIP_TRAINERS","Math",region.slice(a,b))(TIP,K,D,{register:x=>def=x},math);
 assert.deepEqual(def.fields.find(f=>f.key==="types").choices.map(c=>c.label),["Integers","Decimals","Fractions"]);
 const frac=/^-?\d+\/\d+$/,dec=/^-?\d+\.\d+$/;
 for(const types of [["dec"],["frac"],["int","dec","frac"],["dec","frac"]])for(const [preset,base] of Object.entries(def.presets)){
  const s={...base,types},r=rng(4242),count={int:0,dec:0,frac:0};
  for(let i=0;i<60;i++){
   const q=def.spec.gen(r,s,i,[]),label=types+"/"+preset+"/"+i+": "+q.text+" -> "+q.answer;
   const kind=String(q.kind).startsWith("fr-")?"frac":String(q.kind).startsWith("dc-")?"dec":"int";count[kind]++;
   assert.ok(types.includes(kind),label);
   const terms=q.text.replace(/, \?$/,"").split(", ");
   if(kind==="frac"){assert.ok(terms.filter(t=>frac.test(t)).length>=2,label);assert.ok(terms.every(t=>/^-?\d+(\/\d+)?$/.test(t)),label);}
   if(kind==="dec")assert.ok(terms.filter(t=>dec.test(t)).length>=2,label);
   if(q.input==="choice"){
    assert.equal(q.choices.length,5,label);assert.equal(new Set(q.choices.map(c=>c.value)).size,5,label);
    assert.equal(q.choices.filter(c=>q.check(c.value)).length,1,label);
   }else{
    assert.ok(q.check(q.answer),label);
    assert.equal(q.check("12345"),false,label);
    if(kind==="frac"&&frac.test(q.answer)){const [n,d]=q.answer.split("/").map(Number);assert.ok(q.check(String(n/d)),label);assert.equal(q.check(n+1+"/"+d),false,label);}
   }
  }
  const on=types.map(t=>count[t]);
  assert.ok(Math.max(...on)-Math.min(...on)<=1,types+"/"+preset+" split "+JSON.stringify(count));
 }
});
test("Beat the Odds presets match Optiver timing and penalty; Intervals never gets an infinite answer",()=>{
 const block=raw.slice(raw.lastIndexOf("(function() {",raw.indexOf('id: "bto"')),raw.indexOf("})();",raw.indexOf('id: "bto"'))+5);
 const defs={};const identity=(x,y)=>({...x,spec:y});
 const rng=new Function(raw.slice(raw.indexOf("function jt("),raw.indexOf("function xl("))+"return jt")();
 new Function("TIP","TIP_DRILL","TIP_KIT","TIP_TRAINERS","window",block)({TH:()=>null,TF:null,R:{useState:x=>[x,()=>{}]}},{trainer:identity,options:()=>[]},{},{register:x=>defs[x.id]=x},{});
 assert.deepEqual(defs.bto.presets,{Easy:{count:10,time:120,pen:0},Medium:{count:20,time:105,pen:1},Hard:{count:30,time:90,pen:1}});
 for(let s=0;s<200;s++){const r=rng(s+1),hist=[];for(let i=0;i<30;i++){const q=defs.intervals.spec.gen(r,{},i,hist);hist.push({kind:q.kind});assert.ok(!/until they have the same number of boys|paid \\\$2\^n\. What|symmetric random walk starts/.test(q.text),q.text);}}
 const texts=new Set();const r=rng(3),hist=[];for(let i=0;i<30;i++){const q=defs.bto.spec.gen(r,defs.bto.presets.Hard,i,hist);hist.push({kind:q.kind});assert.ok(!texts.has(q.text),"repeat: "+q.text);texts.add(q.text);}
});
test("Typed answers accept factorials (trading questions and typed probability)",()=>{
 const yv=new Function(raw.slice(raw.indexOf("function yv("),raw.indexOf("function m5("))+"return yv")();
 assert.equal(yv("5!"),120);assert.equal(yv("5!/(2!3!)"),10);assert.equal(yv("2^3!"),64);assert.equal(yv("-3!"),-6);assert.equal(yv("0!"),1);
 assert.ok(Math.abs(yv("6!/6^6")-720/46656)<1e-12);assert.ok(Number.isNaN(yv("2.5!")));assert.ok(Number.isNaN(yv("171!")));assert.ok(Number.isNaN(yv("!3")));
});
