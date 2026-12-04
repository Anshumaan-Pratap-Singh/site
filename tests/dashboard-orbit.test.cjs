"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"../src/dashboard-orbit.js"),"utf8");
function model(w,h,core,side){
 const keys=[[],[],[]],layers=[[],[],[]],ring=[],attrs=new Set();
 const animation=()=>({currentTime:0,playState:"running",cancel(){},pause(){this.playState="paused"},play(){this.playState="running"}});
 const nodes=[core,side,side,side].map((d,i)=>({offsetWidth:d,offsetHeight:d,dataset:{},animate(k){if(i)(k[0]?.transform?keys:layers)[i-1].push(...k);return animation()}}));
 const grid={clientWidth:w,clientHeight:h,querySelectorAll(){return nodes},append(){},hasAttribute(k){return attrs.has(k)},setAttribute(k){attrs.add(k)},toggleAttribute(){},removeAttribute(k){attrs.delete(k)},contains(){return true}};
 const root={querySelector(){return grid},addEventListener(){}};
 const document={getElementById(){return root},createElement(){return {style:{},setAttribute(){},animate(k){ring.push(...k);return animation()}}},addEventListener(){},hidden:false};
 const Observer=class{observe(){} disconnect(){}};
 vm.runInNewContext(source,{document,matchMedia:()=>({matches:false,addEventListener(){}}),IntersectionObserver:Observer,ResizeObserver:Observer,MutationObserver:Observer,requestAnimationFrame:()=>0,cancelAnimationFrame:()=>{}});
 return {keys,layers,ring,nodes};
}
const parse=k=>{const m=/translate3d\(([-.\d]+)px,([-.\d]+)px,0\) scale\(([-.\d]+)\)/.exec(k.transform);return [+m[1],+m[2],+m[3]]};
test("true circular track preserves perspective, full clearance and viewport fit",()=>{
 for(const [w,h,core,side] of [[630,700,380,730],[540,600,350,650],[450,570,320,520],[345,345,200,385],[300,300,210,350]]){
  const {keys,layers,ring,nodes}=model(w,h,core,side);
  assert.ok(ring.length>=100,"missing circular track");
  const m=ring.map(k=>/matrix3d\(([^)]+)\)/.exec(k.transform)[1].split(",").map(Number));
  for(const k of [3,7])assert.ok(Math.max(...m.map(a=>a[k]))-Math.min(...m.map(a=>a[k]))>=.000015,"insufficient 3D rotation");
  for(let i=0;i<3;i++){
   const frames=keys[i].map(parse),growth=Number(nodes[i+1].dataset.orbiSatelliteGrowth),baseline=Number(nodes[i+1].dataset.orbiSatelliteBaseline);
   assert.ok(growth>=1.05-1e-4&&growth<=1.5001,"unexpected size fit");
   for(const [x,y,s] of frames)assert.ok(Math.min(w/2-Math.abs(x)-side*s/2,h/2-Math.abs(y)-side*s/2)>0,"edge clipping");
   let switches=0;
   for(let k=1;k<layers[i].length;k++){
    const a=layers[i][k-1],b=layers[i][k];if((+a.zIndex>4)===(+b.zIndex>4))continue;
    switches++;
    const at=b.offset*(frames.length-1),p=frames[Math.round(at)];
    assert.ok(Math.abs(side*p[2]/baseline-growth)<.035,"satellite size jump");
    for(const delta of [-64,0,64]){
     const pos=Math.max(0,Math.min(frames.length-1,at+delta/64000*(frames.length-1))),lo=Math.floor(pos),hi=Math.ceil(pos),f=pos-lo;
     const [x,y,s]=frames[lo].map((v,j)=>v*(1-f)+frames[hi][j]*f);
     assert.ok(Math.hypot(x,y)-core/2-side*s/2>=1,"depth switch intersects core");
    }
   }
   assert.ok(switches>=2,"missing depth changes");
  }
 }
});
