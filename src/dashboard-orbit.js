/* Precomputed 3D transforms, interpolated by the browser. No per-frame JS,
   layout changes or SVG path generation. One smooth, seamless 64s cycle. */
const OrbiOrbitMotion=(()=>{
 const TAU=Math.PI*2,duration=64000,samples=256;
 const frames=fn=>Array.from({length:samples+1},(_,i)=>fn(i/samples));
 const cache=new Map();
 function cached(key,build){if(cache.has(key)){const value=cache.get(key);cache.delete(key);cache.set(key,value);return value}const value=build();cache.set(key,value);if(cache.size>8)cache.delete(cache.keys().next().value);return value}
 function project(theta,o,focal){
  const a=Math.cos(theta),b=Math.sin(theta),y=b*o.cp,z=b*o.sp;
  const xx=a*o.cy+z*o.sy,zz=z*o.cy-a*o.sy;
  return {x:xx*o.cr-y*o.sr,y:xx*o.sr+y*o.cr,z:zz,p:focal/(focal-zz)};
 }
 function ring(o,rx,ry,focal){
  const {cp,sp,cy,sy,cr,sr}=o;
  const m=[cr*cy,ry/rx*sr*cy,0,sy/(focal*rx),rx/ry*(cr*sp*sy-sr*cp),sr*sp*sy+cr*cp,0,-sp*cy/(focal*ry),0,0,1,0,0,0,0,1];
  return "translate(-50%,-50%) matrix3d("+m.map(v=>v.toFixed(7)).join(",")+")";
 }
 function animate(el,keys){return el.animate(keys,{duration,iterations:Infinity,easing:"linear",fill:"both"})}
 function depth(el,keys){
  const changes=keys.filter((k,i)=>i===0||i===keys.length-1||k.zIndex!==keys[i-1].zIndex);
  return animate(el,changes.map(k=>({...k,easing:"steps(1,end)"})));
 }
 function running(list,run){for(const a of list){if(run&&a.playState==="paused")a.play();else if(!run&&a.playState!=="paused")a.pause()}}
 function synchronize(list,clock){for(const a of list)a.currentTime=clock%duration}
 return {TAU,project,ring,frames,animate,depth,running,synchronize,cached};
})();
/* Dashboard: reuse the same compositor-driven 3D motion; keep the original
   statistics, dimensions and centre. Rebuild only for actual size changes. */
(function(){
"use strict";
const root=document.getElementById("root");if(!root)return;
const selector=".app > .view:has(> .hero) .hero .grid4",media=matchMedia("(prefers-reduced-motion: reduce)"),M=OrbiOrbitMotion;
let grid=null,track=null,animations=[],signature="",clock=0,onscreen=true,focused=false,nodes=[];
function cancel(){if(animations[0])clock=Number(animations[0].currentTime)||0;for(const a of animations)a.cancel();animations=[]}
function running(){const visible=onscreen&&!document.hidden;grid?.toggleAttribute("data-orbit-offscreen",!visible);M.running(animations,visible&&!focused&&!media.matches)}
const intersection=new IntersectionObserver(entries=>{onscreen=entries[0]?.isIntersecting??true;running()});
let resizeFrame=0;
const observer=new ResizeObserver(()=>{
 if(!resizeFrame)resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;measure()});
});
function measure(){
 if(!grid||!track)return;
 const current=[...grid.querySelectorAll(":scope > .stat")];
 if(current.length!==4)return;
 const w=grid.clientWidth,h=grid.clientHeight,core=current[0].offsetWidth/2,side=Math.max(...current.slice(1).map(n=>Math.max(n.offsetWidth,n.offsetHeight)))/2;
 if(!w||!h||!core||!side)return;
 if(!grid.hasAttribute("data-dashboard-3d"))grid.setAttribute("data-dashboard-3d","");
 const sig=[w,h,core,side].join("|");
 if(sig===signature&&nodes.every((n,i)=>n===current[i]))return;
 cancel();signature=sig;nodes=current;
 const D=Math.min(w,h),cx=w/2,cy=h/2,gap=Math.max(4,D*.014),radius=D*.375;
 const narrow=D<300;
 track.style.width=track.style.height=2*radius+"px";
 const {ringFrames,series,baselineDiameters,fit,growth}=M.cached("dashboard-round-v6|"+sig,()=>{
  const ringFrames=[],series=[[],[],[]];
  // Plan one smooth periodic orbit for the entire viewport. Its plane
  // precesses at a constant rate; a broad Gaussian envelope expands the
  // common ring before a satellite crosses the core's depth plane.
  const area=(R,S,d)=>{
   if(d>=R+S)return 0;if(d<=Math.abs(R-S))return Math.PI*Math.min(R,S)**2;
   const ac=x=>Math.acos(Math.max(-1,Math.min(1,x)));
   return R*R*ac((d*d+R*R-S*S)/(2*d*R))+S*S*ac((d*d+S*S-R*R)/(2*d*S))-.5*Math.sqrt(Math.max(0,(-d+R+S)*(d+R-S)*(d-R+S)*(d+R+S)));
  };
  const make=(tilt,focal)=>M.frames(t=>{
   const phase=t*M.TAU,pitch=Math.asin(Math.sin(tilt)*Math.sin(phase)),yaw=Math.atan2(Math.sin(tilt)*Math.cos(phase),Math.cos(tilt)),roll=.16*Math.sin(phase+.6);
   const o={pitch,yaw,roll,cp:Math.cos(pitch),sp:Math.sin(pitch),cy:Math.cos(yaw),sy:Math.sin(yaw),cr:Math.cos(roll),sr:Math.sin(roll)};
   const pts=Array.from({length:3},(_,i)=>{const p=M.project(-Math.PI/2+t*M.TAU*3+i*M.TAU/3,o,focal),x=p.x*p.p,y=p.y*p.p;return {z:p.z,p:p.p,x,y,q:Math.hypot(x,y)}});
   return {o,pts,expand:1-pts.reduce((v,p)=>v*(1-Math.exp(-((p.z/.23)**2))),1)};
  });
  let best=null,fallback=null;
  const compact=core*2/D>.54;
  for(const focal of compact?[5.5,7,9,12]:[5.5])for(const tilt of [.85,.80,.75,.70,.65,.60,.55,.50,.45,.40,.35,.30,.25]){
   const frames=make(tilt,focal);
   for(const sizeScale of Array.from({length:94},(_,i)=>(94-i)/100)){
    for(const amplitude of compact?[.07,.05,.035,.025,.015,.008]:[.035,.025,.015,.008]){
     const amp=D*amplitude,score=sizeScale*14+tilt+Math.min(amplitude,.035)*5-(focal-5.5)*.015;
     if(best&&score<=best.score)continue;
     let lo=0,hi=Math.hypot(cx,cy);
     bounds: for(const frame of frames){const extra=amp*frame.expand;
      for(const p of frame.pts){const s=side*sizeScale*p.p;
       // Only the satellite changing depth needs full clearance.
       // All others retain their ordinary partial overlaps.
       const clear=Math.abs(p.z)<.065;
       lo=Math.max(lo,(core+(clear?1:narrow?.45:.20)*s+2.5)/p.q-extra);
       hi=Math.min(hi,(cx-gap-s*1.04)/Math.max(1e-5,Math.abs(p.x))-extra,(cy-gap-s*1.04)/Math.max(1e-5,Math.abs(p.y))-extra);
       if(hi-lo<D*.002)break bounds;
      }
     }
     if(hi-lo<D*.002)continue;
     const base=lo+D*.002;
     const crossings=Array.from({length:3},()=>[0,0]),points=[[],[],[]];let safe=true;
     for(let j=0;j<frames.length;j++){const frame=frames[j],r=base+amp*frame.expand;let covered=0;
      frame.pts.forEach((p,i)=>{const s=side*sizeScale*p.p,d=r*p.q,A=area(core,s,d);
       if(p.z>=0)covered+=A;else if(1-A/(Math.PI*s*s)<(narrow?.80:.62))safe=false;
       if(d<core+s-2)crossings[i][p.z>=0?0:1]++;
       points[i].push([r*p.x,r*p.y]);
       if(j>0&&(p.z<0)!==(frames[j-1].pts[i].z<0)&&d-core-s<2)safe=false;
      });
      if(covered/(Math.PI*core*core)>.18)safe=false;
     }
     if(!safe)continue;
     for(const pts of points){const n=pts.length-1;for(let j=0;j<n;j++){
      const a=pts[(j+n-1)%n],b=pts[j],c=pts[(j+1)%n],u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]],s=Math.hypot(...u),t=Math.hypot(...v);
      if(Math.atan2(b[0]*c[1]-b[1]*c[0],b[0]*c[0]+b[1]*c[1])<=0||Math.abs(Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]))>.20||Math.max(s/t,t/s)>1.18){safe=false;break}
     }if(!safe)break}
     if(!safe)continue;
     const candidate={score,frames,base,amp,sizeScale,focal};
     if(!fallback||score>fallback.score)fallback=candidate;
     if(crossings.every(x=>x[0]&&x[1])&&(!best||score>best.score))best=candidate;
    }
   }
  }
  // Exceptionally constrained sizes prefer a clear orbit to unsafe overlap.
  const plan=best||fallback||{frames:make(.65,5.5),base:D*.39,amp:0,sizeScale:Math.min(.25,D*.055/side),focal:5.5};
  // Keep the previous satellite size unless the available geometry makes
  // full clearance impossible. In that case prefer a small uniform fit
  // adjustment to a visible depth-order jump or clipped satellite.
  const nominalScale=2*.70*plan.sizeScale;
  const clearance=Math.max(3,D*.009);
  const switchingCache=new WeakMap();
  function fitOrbit(frames,focal,scale,large=false){
   const n=frames.length-1,at=(a,i)=>a[(i+n)%n];
   let cached=switchingCache.get(frames);
   if(!cached){cached={cycle:frames.slice(0,n)};switchingCache.set(frames,cached)}
   const cycle=cached.cycle,key=large?"wide":"normal";
   const switching=cached[key]??=cycle.map((f,j)=>f.pts.map((p,i)=>{
    for(let k=large?-1:-2;k<=(large?1:2);k++){
     const a=at(cycle,j+k-1).pts[i],b=at(cycle,j+k).pts[i];
     if((a.z<0)!==(b.z<0))return true;
    }
    return Math.abs(p.z)<(large?.035:.085);
   }));
   const lower=new Float64Array(n),upper=new Float64Array(n);
   const halfDiagonal=Math.hypot(cx,cy);
   for(let j=0;j<n;j++){
    let lo=0,hi=halfDiagonal;
    for(let i=0;i<3;i++){
     const p=frames[j].pts[i],s=side*scale*p.p;
     lo=Math.max(lo,(core+(switching[j][i]?s+clearance:large?-.35*s:.24*s+1))/p.q);
     hi=Math.min(hi,(cx-gap-s*1.04)/Math.max(1e-5,Math.abs(p.x)),(cy-gap-s*1.04)/Math.max(1e-5,Math.abs(p.y)));
    }
    if(lo>hi)return null;
    lower[j]=lo;upper[j]=hi;
   }
   function assess(rs){
    let overlap=0,mean=0,minYaw=Infinity,maxYaw=-Infinity,minPitch=Infinity,maxPitch=-Infinity;
    for(let j=0;j<n;j++){
     const o=frames[j].o,yaw=o.sy/(focal*rs[j]),pitch=-o.sp*o.cy/(focal*rs[j]);
     minYaw=Math.min(minYaw,yaw);maxYaw=Math.max(maxYaw,yaw);
     minPitch=Math.min(minPitch,pitch);maxPitch=Math.max(maxPitch,pitch);
    }
    if(maxYaw-minYaw<.000017||maxPitch-minPitch<.000017)return null;
    for(let j=0;j<n;j++){
     if(rs[j]<lower[j]-1e-6||rs[j]>upper[j]+1e-6)return null;
     let covered=0;
     for(let i=0;i<3;i++){
      const p=frames[j].pts[i],s=side*scale*p.p,d=rs[j]*p.q,A=area(core,s,d);
      if(p.z>=0)covered+=A;else if(A/(Math.PI*s*s)>(large?.78:.38))return null;
      if(!switching[j][i]&&d<core+s-2)overlap++;
      if(large)for(let k=i+1;k<3;k++){const q=frames[j].pts[k];if(rs[j]*Math.hypot(p.x-q.x,p.y-q.y)<s+side*scale*q.p+1)return null;}
      const a=at(frames,j-1).pts[i],r=at(rs,j-1);
      if((p.z<0)!==(a.z<0)){
       if(Math.abs(p.p-1)*1.5>.030)return null;
       // Both bounding keyframes and every intervening interpolated
       // position must be disjoint before the discrete z-index flips.
       for(const t of [0,.25,.5,.75,1]){
        const x=r*a.x*(1-t)+rs[j]*p.x*t,y=r*a.y*(1-t)+rs[j]*p.y*t,sz=side*scale*(a.p*(1-t)+p.p*t);
        if(Math.hypot(x,y)-core-sz<2)return null;
       }
      }
     }
     if(covered/(Math.PI*core*core)>(large?.52:.22))return null;
     mean+=rs[j]/n;
    }
    for(let i=0;i<3;i++){
     const pts=frames.slice(0,n).map((f,j)=>[rs[j]*f.pts[i].x,rs[j]*f.pts[i].y]);
     for(let j=0;j<n;j++){
      const a=at(pts,j-1),b=pts[j],c=at(pts,j+1),u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]],s=Math.hypot(...u),t=Math.hypot(...v);
      if(!s||!t||Math.atan2(b[0]*c[1]-b[1]*c[0],b[0]*c[0]+b[1]*c[1])<=0||Math.abs(Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]))>.19||Math.max(s/t,t/s)>1.17)return null;
     }
    }
    return {frames,focal,scale,radial:rs,score:overlap*2-mean/D};
   }
   let best=null;
   const consider=rs=>{const c=assess(rs);if(c&&(!best||c.score>best.score))best=c};
   // Expand the shared ring smoothly around each depth crossing, then
   // contract it again; choose a feasible base radius without a jump.
   for(const a of [.025,.04,.055,.07,.09,.115,.14,.18,0]){
    const amp=D*a,extra=frames.slice(0,n).map(f=>amp*f.expand);
    const lo=Math.max(...lower.map((v,j)=>v-extra[j])),hi=Math.min(...upper.map((v,j)=>v-extra[j]));
    if(lo<=hi)for(const mix of [0,.25,.6,1])consider(extra.map(v=>lo+(hi-lo)*mix+v));
   }
   // For asymmetric viewports, fit a smooth conservative upper envelope
   // and blend it toward the required clearance envelope.
   function extrema(values,w,max){
    const out=new Float64Array(n),queue=new Int32Array(n+2*w);let head=0,tail=0;
    for(let k=-w;k<n+w;k++){
     const v=at(values,k);
     while(tail>head&&(max?at(values,queue[tail-1])<=v:at(values,queue[tail-1])>=v))tail--;
     queue[tail++]=k;
     while(tail>head&&queue[head]<k-2*w)head++;
     if(k>=w)out[k-w]=at(values,queue[head]);
    }
    return out;
   }
   function triangular(values,w){
    // Convolution of two length-(w+1) box filters, one centred to each side.
    const first=new Float64Array(n),out=new Float64Array(n),m=w+1;
    let sum=0;for(let k=0;k<=w;k++)sum+=at(values,k);
    for(let i=0;i<n;i++){first[i]=sum;sum+=at(values,i+w+1)-values[i]}
    sum=0;for(let k=-w;k<=0;k++)sum+=at(first,k);
    for(let i=0;i<n;i++){out[i]=sum/(m*m);sum+=at(first,i+1)-at(first,i-w)}
    return out;
   }
   for(const window of [3,5,8,12,18,26,40,64]){
    const high=triangular(extrema(upper,window,false),window),low=triangular(extrema(lower,window,true),window);
    for(const mix of [0,.25,.5,.75,1])consider(low.map((v,j)=>v*(1-mix)+high[j]*mix));
   }
   return best;
  }
  const diagonal=(tilt,focal,axis,wiggle)=>M.frames(t=>{
   const phase=axis+wiggle*Math.sin(t*M.TAU*2+.3);
   const pitch=Math.asin(Math.sin(tilt)*Math.sin(phase)),yaw=Math.atan2(Math.sin(tilt)*Math.cos(phase),Math.cos(tilt)),roll=.06*Math.sin(t*M.TAU*2+.6);
   const o={pitch,yaw,roll,cp:Math.cos(pitch),sp:Math.sin(pitch),cy:Math.cos(yaw),sy:Math.sin(yaw),cr:Math.cos(roll),sr:Math.sin(roll)};
   const pts=Array.from({length:3},(_,i)=>{const p=M.project(-Math.PI/2+t*M.TAU*3+i*M.TAU/3,o,focal),x=p.x*p.p,y=p.y*p.p;return {z:p.z,p:p.p,x,y,q:Math.hypot(x,y)}});
   return {o,pts,expand:1-pts.reduce((v,p)=>v*(1-Math.exp(-((p.z/.23)**2))),1)};
  });
  let fitted=fitOrbit(plan.frames,plan.focal,nominalScale);
  // Prefer the existing perspective. Try alternative tilts before any
  // reduction in size, including on short landscape and narrow phones.
  if(!fitted){
   // Materialise each alternative at most once, when the search reaches it.
   const variants=[{frames:plan.frames,focal:plan.focal}];
   for(const focal of [5.5,7,9,12])for(const tilt of [.75,.65,.55,.45,.35,.25])variants.push({focal,build:()=>make(tilt,focal)});
   for(const focal of [5.5,7,9,12])for(const tilt of [.85,.70,.55,.40])for(const axis of [Math.PI/4,Math.PI*.75])variants.push({focal,build:()=>diagonal(tilt,focal,axis,.13)});
   search: for(const factor of [1,.98,.95,.90,.85,.80,.75,.70,.65,.60,.50,.35,.20]){
    for(const variant of variants){
     variant.frames??=variant.build();
     fitted=fitOrbit(variant.frames,variant.focal,nominalScale*factor);
     if(fitted)break search;
    }
   }
  }
  // An exceptionally tiny transient layout may not fit even a small
  // satellite. Do not animate an unsafe depth switch; wait for resize.
  if(!fitted)return {ringFrames,series,baselineDiameters:[],fit:0};
  // Grow the safely fitted circles on a genuine circular orbit. The
  // common radius may breathe, but the orbit plane never becomes a squircle.
  const old=fitted,desired=old.scale*1.5;
  const candidates=[];
  const makeRound=(tilt,focal,axis,wiggle,offset)=>M.frames(t=>{
   const phase=axis+wiggle*Math.sin(t*M.TAU),pitch=Math.asin(Math.sin(tilt)*Math.sin(phase)),yaw=Math.atan2(Math.sin(tilt)*Math.cos(phase),Math.cos(tilt)),roll=.035*Math.sin(t*M.TAU*2+.6);
   const o={pitch,yaw,roll,cp:Math.cos(pitch),sp:Math.sin(pitch),cy:Math.cos(yaw),sy:Math.sin(yaw),cr:Math.cos(roll),sr:Math.sin(roll)};
   const pts=Array.from({length:3},(_,i)=>{const p=M.project(offset+t*M.TAU*3+i*M.TAU/3,o,focal),x=p.x*p.p,y=p.y*p.p;return {z:p.z,p:p.p,x,y,q:Math.hypot(x,y)}});
   return {o,pts,expand:1-pts.reduce((v,p)=>v*(1-Math.exp(-((p.z/.23)**2))),1)};
  });
  const axis=Math.atan2(cx,cy);
  for(const focal of [9,7,5.5,12,16])for(const tilt of [.85,1,.7,1.10,1.2,.55,.4])for(const a of [axis,Math.PI-axis])for(const wiggle of [.16,.10,.07])candidates.push({focal,build:()=>makeRound(tilt,focal,a,wiggle,-Math.PI/2)});
  let grown=null;
  search: for(const factor of [1,.97,.94,.90,.85,.80,.75,.70]){
   for(const c of candidates){
    c.frames??=c.build();
    grown=fitOrbit(c.frames,c.focal,desired*factor,true);
    if(grown)break search;
   }
  }
  fitted=grown||old;
  const {frames,focal,scale:targetScale,radial}=fitted,n=frames.length-1;

  const baselineDiameters=frames[0].pts.map(()=>2*side*old.scale);
  frames.forEach((frame,j)=>{
   const r=radial[j%n];
   ringFrames.push({transform:M.ring(frame.o,r,r,focal)+" scale("+ (r/radius).toFixed(7)+")"});
   frame.pts.forEach((p,i)=>series[i].push({z:p.z,transform:"translate(-50%,-50%) translate3d("+(r*p.x).toFixed(3)+"px,"+(r*p.y).toFixed(3)+"px,0) scale("+(targetScale*p.p).toFixed(5)+")"}));
  });
  return {ringFrames,series,baselineDiameters,fit:targetScale/nominalScale,growth:targetScale/old.scale};
 });
 if(!fit){
  // The geometry is temporarily too small. Keep a static ring and avoid
  // any z-index changes until a ResizeObserver delivers usable bounds.
  const r=Math.max(1,D*.32),s=Math.max(.001,Math.min(.15,(D/2-r-gap)/side));
  nodes.slice(1).forEach((node,i)=>{
   const theta=-Math.PI/2+i*M.TAU/3;
   const transform="translate(-50%,-50%) translate3d("+(r*Math.cos(theta))+"px,"+(r*Math.sin(theta))+"px,0) scale("+s+")";
   animations.push(M.animate(node,[{transform},{transform}]));
  });
  running();return;
 }
 // Keep the existing 50% border-radius circular track. Both satellites
 // and track are projected from the same circular plane and radius.
 animations.push(M.animate(track,ringFrames));
 nodes.slice(1).forEach((node,i)=>{
  node.dataset.orbiSatelliteBaseline=String(baselineDiameters[i]);
  node.dataset.orbiSatelliteFit=String(fit);
  node.dataset.orbiSatelliteGrowth=String(growth);
  animations.push(M.animate(node,series[i].map(({transform})=>({transform}))));
  animations.push(M.depth(node,series[i].map((v,j)=>({offset:j/(series[i].length-1),zIndex:String((v.z<0?1:5)+series.filter(row=>row[j].z<v.z).length)}))));
 });
 M.synchronize(animations,clock);running();
}
function detach(){
 cancelAnimationFrame(resizeFrame);resizeFrame=0;
 cancel();observer.disconnect();intersection.disconnect();
 if(grid){grid.removeAttribute("data-dashboard-3d");grid.removeAttribute("data-orbit-offscreen")}
 track?.remove();track=null;grid=null;signature="";nodes=[];clock=0;
}
function sync(){
 const next=root.querySelector(selector);
 if(next===grid&&(!grid||track?.isConnected)){if(grid&&(nodes.length!==4||nodes.some(n=>!grid.contains(n))))measure();return}
 detach();if(!next)return;
 grid=next;onscreen=true;focused=false;
 track=document.createElement("div");track.className="dash-orbit-track";track.setAttribute("aria-hidden","true");
 grid.append(track);grid.setAttribute("data-dashboard-3d","");
 observer.observe(grid);grid.querySelectorAll(':scope > .stat').forEach(node=>observer.observe(node));intersection.observe(grid);measure();
}
new MutationObserver(records=>{if(grid&&!grid.isConnected||records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches(".app,.view,.hero,.grid4,.stat")||n.querySelector(".hero .grid4")))))sync()}).observe(root,{childList:true,subtree:true});
media.addEventListener?.("change",()=>{detach();sync()});
document.addEventListener("visibilitychange",running);
root.addEventListener("focusin",e=>{focused=!!grid?.contains(e.target);running()});
root.addEventListener("focusout",e=>{focused=!!grid?.contains(e.relatedTarget);running()});
sync();
})();
