const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const raw=fs.readFileSync("app-orbital-v21.js","utf8");
const out=require("../scripts/optimise-games.cjs")(raw);
function cut(a,b){const i=out.indexOf(a),j=out.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return out.slice(i,j);}
function harness(){
 const states=[],refs=[],memos=[],effects=[];let si=0,ri=0,mi=0,ei=0,now=1000,dirty=false,tree,fn,args,finished,clock=30;
 const timers=[],intervals=[];
 const R={useState(init){const i=si++;if(!(i in states))states[i]=typeof init==="function"?init():init;return [states[i],v=>{const next=typeof v==="function"?v(states[i]):v;if(!Object.is(next,states[i]))dirty=true;states[i]=next;}]},useRef(init){const i=ri++;return refs[i]||(refs[i]={current:init});},useMemo(init,deps){const i=mi++,old=memos[i];if(!old||!same(old.deps,deps))memos[i]={deps,value:init()};return memos[i].value;},useEffect(cb,deps){const i=ei++,old=effects[i];if(!old||!same(old.deps,deps)){effects[i]={deps,cb,pending:true,cleanup:old?.cleanup};}},memo:f=>f};
 function same(a,b){return !!a&&!!b&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));}
 const TH=(type,props,...children)=>({type,props:props||{},children});
 const K={useTick:()=>now,useCountdown:()=>clock,useDelay:()=>((f,ms)=>{timers.push(f);return timers.length;}),useKeyHandler:()=>{},isTouch:()=>false,Stage:"Stage",Result:"Result",money:String,signed:String,pct:String,rankName:String,SUITS:["S","H","D","C"]};
 const TIP={TH,TF:"fragment",R,typing:()=>false};
 const fakeDate={now:()=>now},window={addEventListener(){},removeEventListener(){}},localStorage={getItem:()=>null,setItem(){}};
 function compile(code,extra={}){const values={TIP,K,TIP_KIT:K,useState:R.useState,useMemo:R.useMemo,useEffect:R.useEffect,useRef:R.useRef,TH,TF:"fragment",TIP_G2:{Etf:"Etf",Desks:"Desks",Board:"Board",Fermi:"Fermi",HiLo:"HiLo",MM:"MM",Moc:"Moc",SdGate:"SdGate",Track:"Track"},jt:()=>{const r=()=>.5;r.int=(a,b)=>a;r.pick=a=>a[0];r.normal=()=>0;r.shuffle=a=>a.slice();return r;},Jt:(d,r)=>{if(d)finished=r;},Date:fakeDate,window,localStorage,setTimeout:f=>{timers.push(f);return timers.length;},clearTimeout:()=>{},setInterval:f=>{intervals.push(f);return intervals.length;},clearInterval:()=>{},...extra};return new Function(...Object.keys(values),code)(...Object.values(values));}
 function draw(){let loops=0;do{dirty=false;si=ri=mi=ei=0;tree=fn(args);for(const e of effects){if(e.pending){e.pending=false;e.cleanup?.();e.cleanup=e.cb();}}if(++loops>30)throw Error("render loop");}while(dirty);return tree;}
 return {compile,start:(f,p)=>{fn=f;args=p;return draw();},draw,states,timers,intervals,advance:ms=>{now+=ms;},clock:v=>clock=v,finish:()=>finished};
}
test("Fermi parser rejects malformed and non-finite numbers",()=>{
 const parse=new Function(cut("  function parseN(","  function Fermi({ settings")+"return parseN")();
 for(const x of ["1.2.3","1e999","1e","..","1e308bn","NaN","Infinity"])assert.ok(Number.isNaN(parse(x)),x);
 for(const [x,v] of [["1.25m",1250000],["2,000",2000],[".5bn",500000000],["1e3",1000]])assert.equal(parse(x),v);
});
test("ETF counts real net-of-fee opportunities and permits one trade per quote",()=>{
 const h=harness(),f=h.compile(cut("  function Etf({ settings","  function Desks({ settings")+"return Etf");
 const s={duration:30,tick:1,freq:1,minGap:.02,maxGap:.02,fee:.1,units:10};
 let p=h.start(f,{settings:s}).props;assert.equal(p.stats.ops,0);p.trade("sell");p.trade("sell");p=h.draw().props;assert.equal(p.stats.bad,1);assert.equal(p.stats.hit,0);assert.equal(p.stats.ops,0);
});
test("ETF counts an untraded profitable quote at session expiry",()=>{
 const h=harness(),f=h.compile(cut("  function Etf({ settings","  function Desks({ settings")+"return Etf");
 const s={duration:30,tick:1,freq:1,minGap:1,maxGap:1,fee:.1,units:10};
 let p=h.start(f,{settings:s}).props;assert.equal(p.stats.ops,1);h.advance(31000);h.draw();const r=h.finish();assert.equal(r.ops,1);assert.equal(r.miss,1);assert.equal(r.hit,0);
});
test("Betting Board timeouts are not counted as correct passes and bad stakes do not settle",()=>{
 const h=harness(),f=h.compile(cut("  function Board({ settings","  const fmtN =")+"return Board");
 const s={arbShare:0,edge:5,budget:100,markets:1,time:30};
 let p=h.start(f,{settings:s}).props;assert.equal(p.m.arb,false);p.answer(true,[-10,110]);p=h.draw().props;assert.equal(p.fb,null);
 h.clock(0);p=h.draw().props;assert.equal(p.fb.timeout,true);assert.equal(p.fb.ok,false);p.next();h.draw();assert.equal(h.finish().correct,0);
});
test("Fermi timeout awards zero, including when a point estimate is accurate",()=>{
 const h=harness(),f=h.compile(cut("  function parseN(","  function HiLo({ settings")+"return Fermi",{Ff:[["x","Estimate",100,"units"]],fmtN:String});
 let p=h.start(f,{settings:{rounds:1,time:30}}).props;p.setPt("100");h.draw();h.clock(0);p=h.draw().props;assert.equal(p.fb.timeout,true);assert.equal(p.fb.pts,0);
});
test("Higher or Lower prevents duplicate bets before the next render",()=>{
 const h=harness(),f=h.compile(cut("  function HiLo({ settings","  const mmStats =")+"return HiLo");
 let p=h.start(f,{settings:{bankroll:100,odds:1,cards:3}}).props;p.setStake("10");p=h.draw().props;p.bet("hi");p.bet("hi");p=h.draw().props;assert.equal(p.hist.length,1);assert.equal(p.bank,110);
});
test("Card arbitrage quotes from non-mispriced desks always straddle fair",()=>{
 const h=harness(),f=h.compile(cut("  function Desks({ settings","  function Board({ settings")+"return Desks",{jt:()=>{const r=()=>.9;r.int=(a,b)=>a;r.pick=a=>a[0];r.normal=()=>20;r.shuffle=a=>a.slice();return r;}});
 const p=h.start(f,{settings:{n:4,offShare:0,time:30}}).props;assert.equal(p.q.ans,"none");assert.ok(p.q.desks.every(d=>d.bid<=p.q.f&&d.ask>=p.q.f));
});


test("Market of Cards enforces the position limit synchronously across fills and repeated clicks",()=>{
 const h=harness(),f=h.compile(cut("  function Cards({ settings: s, onFinish, onRestart })","  const EVENTS =")+"return Cards",{BOTS:["Ava","Ben","Cleo"],half:x=>Math.round(x*2)/2,f1:String});
 let p=h.start(f,{settings:{center:2,time:30,limit:2,width:4,noise:0}}).props;
 p.setBid("1");p.setAsk("2");p=h.draw().props;
 p.submitQuote(false);p.submitQuote(false);p=h.draw().props;
 assert.equal(p.phase,"take");assert.equal(p.pos,-2);
 p.take(0,1);p.take(0,1);p=h.draw().props;
 assert.equal(p.pos,-1);
 p.take(1,-1);p.take(2,-1);p=h.draw().props;assert.equal(p.pos,-2);
 p.next();p.next();p=h.draw().props;assert.equal(p.ri,1);assert.equal(p.phase,"quote");
});
test("Dice product uncertainty matches the independent second moment and vanishes at settlement",()=>{
 const start=out.indexOf("  const PIPS = 35 / 12;",out.indexOf("var TIP_MM ="));
 const end=out.indexOf("  const cards = {",start);
 const d=new Function(out.slice(start,end)+"return dice")();
 const st={d:[2,5,6],prod:true};
 assert.ok(Math.abs(d.sd(st,2)-10*Math.sqrt(35/12))<1e-10);
 assert.equal(d.sd(st,3),0);
 assert.equal(d.ev(st,3),60);
 assert.equal(d.value(st),60);
 const expected=Math.sqrt(Math.pow(91/6,3)-Math.pow(3.5,6));
 assert.ok(Math.abs(d.sd(st,0)-expected)<1e-10);
});
test("Market-making accepts no malformed quote and only settles one quote per window",()=>{
 const h=harness(),region=cut("var TIP_MM =","var TIP_GAMES =");
 const inst={tick:1,steps:()=>1,start:()=>({}),ev:()=>10,sd:()=>1,value:()=>13,reveal:()=>"news",info:()=>null,explain:()=>""};
 const g=h.compile(region.replace("if (I === cards && take || (I === dice || I === binary) && !take)","if (true)")+"return TIP_MM").Game;
 let p=h.start(g,{inst,mode:"make",title:"test",settings:{rounds:1,width:4,time:30,size:1,sharp:1}}).props;
 p.setBid("9junk");p.setAsk("11");p=h.draw().props;p.submitQuote(false);p=h.draw().props;assert.equal(p.phase,"quote");assert.ok(p.err);
 p.setBid("9");p=h.draw().props;p.submitQuote(false);p.submitQuote(false);p=h.draw().props;assert.equal(p.rows.length,1);assert.equal(p.phase,"fill");assert.equal(p.pos,-1);
});

function cognitive(h,id,extra={}){
 const at=out.indexOf('id: "'+id+'"'),a=out.lastIndexOf("(function() {",at),b=out.indexOf("})();",at)+5;
 let def;
 const K={versioned:()=>()=>true,Stage:"Stage",Result:"Result",Art:"Art",Choices:"Choices",money:String,useDelay:()=>((fn)=>{h.timers.push(fn);return h.timers.length;}),useKeyHandler(){}};
 return h.compile(out.slice(a,b)+"return null",{TIP_KIT:K,TIP_TRAINERS:{register:d=>def=d},...extra})||def.component;
}
function button(tree,predicate){
 if(!tree||typeof tree!=="object")return null;
 if(Array.isArray(tree)){for(const t of tree){const found=button(t,predicate);if(found)return found;}return null;}
 if(tree.type==="button"&&predicate(tree.props))return tree.props;
 return button(tree.children,predicate);
}
test("Pump counts rapid pumps and banks a balloon only once",()=>{
 const h=harness(),rng=()=>.5;rng.int=(a,b)=>b;rng.pick=a=>a[0];
 const f=cognitive(h,"pump",{jt:()=>rng});
 let tree=h.start(f,{settings:{balloons:1,value:.1,colours:"one"}});
 const pump=button(tree,p=>p.className==="start"),cash=button(tree,p=>p.className==="btn");
 assert.ok(pump&&cash);pump.onClick();pump.onClick();cash.onClick();cash.onClick();
 assert.equal(h.timers.length,1);h.timers[0]();h.draw();
 assert.equal(h.finish().score,.2);assert.equal(h.finish().risk,2);
});
test("Box Search always creates the requested number of reachable boxes",()=>{
 const at=out.indexOf('id: "boxsearch"'),a=out.lastIndexOf("  function layout(",at),b=out.indexOf("  function Game(",a);
 const layout=new Function(out.slice(a,b)+"return layout")();
 const rng={int:()=>10,shuffle:a=>a.slice()};
 for(const n of [3,4,5,6,8,10]){const pts=layout(rng,n);assert.equal(pts.length,n);assert.equal(new Set(pts.map(p=>p.join(","))).size,n);for(let i=0;i<n;i++)for(let j=0;j<i;j++)assert.ok(Math.hypot(pts[i][0]-pts[j][0],(pts[i][1]-pts[j][1])*.75)>17);}
});
test("Box Search duplicate token clicks settle once and same-render repeats count as errors",()=>{
 const h=harness(),rng=()=>.5;rng.int=(a,b)=>a;rng.pick=a=>a[0];rng.shuffle=a=>a.slice();
 const f=cognitive(h,"boxsearch",{jt:()=>rng});
 let tree=h.start(f,{settings:{sizes:[3]}});
 const box=n=>button(tree,p=>p["aria-label"]==="box "+n);
 box(2).onClick();box(2).onClick();box(1).onClick();box(1).onClick();
 assert.equal(h.timers.length,3);
 h.timers[0]();h.timers[1]();h.timers[2]();tree=h.draw();
 box(2).onClick();h.timers[3]();tree=h.draw();box(3).onClick();h.timers[4]();h.draw();
 assert.equal(h.finish().within,1);assert.equal(h.finish().between,0);assert.equal(h.finish().score,98);
});
test("Grid Recall preserves rapid sequence taps and records one final result",()=>{
 const h=harness(),f=cognitive(h,"gridrecall");
 let tree=h.start(f,{settings:{trials:1,grid:4,start:3,speed:.1,decoys:false}});
 h.timers.slice().forEach(fn=>fn());tree=h.draw();
 const cells=[];function visit(n){if(!n||typeof n!=="object")return;if(Array.isArray(n)){n.forEach(visit);return;}if(n.type==="button"&&n.props.className.startsWith("gr-cell"))cells.push(n.props);visit(n.children);}
 visit(tree);assert.equal(cells.length,16);cells[0].onClick();cells[1].onClick();cells[2].onClick();cells[2].onClick();
 h.timers.at(-1)();h.draw();assert.equal(h.finish().correct,1);assert.equal(h.finish().total,1);assert.equal(h.finish().score,3);
});
test("Trust Game accepts at most one move before feedback advances",()=>{
 const h=harness(),f=cognitive(h,"trust");
 let tree=h.start(f,{settings:{rivals:1,rounds:1}});
 function findChoices(n){if(!n||typeof n!=="object")return null;if(Array.isArray(n)){for(const c of n){const hit=findChoices(c);if(hit)return hit;}return null;}return n.type==="Choices"?n.props:findChoices(n.children);}
 const move=findChoices(tree);
 assert.ok(move);move.onPick("H");move.onPick("L");assert.equal(h.timers.length,1);
 h.timers[0]();h.draw();assert.equal(h.finish().rivals.length,1);
});

test("card-sum uncertainty reflects the remaining deck and reaches zero at settlement",()=>{
 const start=out.indexOf("  const cards = {",out.indexOf("var TIP_MM ="));
 const end=out.indexOf("  const binary = {",start);
 const cards=new Function(out.slice(start,end)+"return cards")();
 const state={c:[{v:13},{v:13},{v:1},{v:2}]};
 assert.ok(Math.abs(cards.sd(state,0)-Math.sqrt(4*14*48/51))<1e-12);
 const remaining=Array.from({length:52},(_,i)=>i%13+1);
 remaining.splice(remaining.indexOf(13),1);
 remaining.splice(remaining.indexOf(13),1);
 const sums=remaining.flatMap((v,i)=>remaining.slice(i+1).map(w=>v+w));
 const avg=sums.reduce((a,v)=>a+v,0)/sums.length;
 const sd=Math.sqrt(sums.reduce((a,v)=>a+(v-avg)**2,0)/sums.length);
 assert.ok(Math.abs(cards.sd(state,2)-sd)<1e-12);
 assert.equal(cards.sd(state,4),0);
});
test("Market Making Dice settles after the last uncertain quote instead of asking for a fully revealed one",()=>{
 const h=harness(),region=cut("var TIP_MM =","var TIP_GAMES =");
 const g=h.compile(region+"return TIP_MM").Game;
 const n=3;
 let p=h.start(g,{inst:"dice",mode:"make",title:"test",settings:{n,target:"sum",rounds:1,width:8,time:30,size:1,sharp:0}}).props;
 assert.equal(p.steps,n-1);
 let quotes=0;
 while(p.phase==="quote"){
  assert.ok(p.k<n,"asked to quote with every die revealed");
  p.setBid(String(p.k*3.5));p.setAsk(String(p.k*3.5+4));p=h.draw().props;
  p.submitQuote(false);quotes++;p=h.draw().props;
  assert.equal(p.phase,"fill");h.timers.shift()();p=h.draw().props;
 }
 assert.equal(quotes,n);
 assert.equal(p.phase,"settle");
 assert.equal(p.k,n);
 assert.match(p.tape[0].txt,new RegExp("^Die "+n+" shows"));
});
test("Card-sum Trading Game settles once the last card turns instead of opening a fully revealed window",()=>{
 const h=harness(),region=cut("var TIP_MM =","var TIP_GAMES =");
 const g=h.compile(region+"return TIP_MM").Game;
 const n=4;
 let p=h.start(g,{inst:"cards",mode:"take",title:"test",settings:{n,rounds:1,time:30,size:1,limit:10,bots:4}}).props;
 assert.equal(p.steps,n-1);
 let windows=0;
 while(p.phase==="quote"){
  assert.ok(p.k<n,"trading window opened with every card face up");
  windows++;p.afterFill();p=h.draw().props;h.timers.shift()();p=h.draw().props;
 }
 assert.equal(windows,n);
 assert.equal(p.phase,"settle");
 assert.equal(p.k,n);
 assert.match(p.tape[0].txt,new RegExp("^Card "+n+" is"));
});
