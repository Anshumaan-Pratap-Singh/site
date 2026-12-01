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
 function compile(code,extra={}){const values={TIP,K,TIP_KIT:K,useState:R.useState,useMemo:R.useMemo,useEffect:R.useEffect,useRef:R.useRef,TH,TF:"fragment",TIP_G2:{Etf:"Etf",Desks:"Desks",Board:"Board",Fermi:"Fermi",HiLo:"HiLo",MM:"MM"},jt:()=>{const r=()=>.5;r.int=(a,b)=>a;r.pick=a=>a[0];r.normal=()=>0;r.shuffle=a=>a.slice();return r;},Jt:(d,r)=>{if(d)finished=r;},Date:fakeDate,window,localStorage,setTimeout:f=>{timers.push(f);return timers.length;},clearTimeout:()=>{},setInterval:f=>{intervals.push(f);return intervals.length;},clearInterval:()=>{},...extra};return new Function(...Object.keys(values),code)(...Object.values(values));}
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
