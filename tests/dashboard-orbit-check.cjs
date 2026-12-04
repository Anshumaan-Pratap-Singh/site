"use strict";
// Shared by the targeted dashboard and comprehensive orbital audits.
async function checkOrbit(page){const geometry=await page.evaluate(()=>{
 const grid=document.querySelector('.hero .grid4'),nodes=[...grid.querySelectorAll(':scope > .stat')],sat=nodes.slice(1);
 const transforms=sat.map(n=>n.getAnimations().find(a=>a.effect?.getKeyframes().some(k=>typeof k.transform==='string'&&k.transform.includes('translate3d'))));
 const layers=sat.map(n=>n.getAnimations().find(a=>a.effect?.getKeyframes().some(k=>k.zIndex!==undefined)));
 const ring=grid.querySelector('.dash-orbit-track')?.getAnimations().find(a=>a.effect?.getKeyframes().some(k=>String(k.transform).includes('matrix3d')));
 if(!ring||transforms.some(a=>!a)||layers.some(a=>!a))return {missing:true};
 const track=grid.querySelector('.dash-orbit-track'),trackStyle=getComputedStyle(track);
 if(track.querySelector('svg,path')||trackStyle.borderTopLeftRadius!=='50%'||Math.abs(track.offsetWidth-track.offsetHeight)>1)return {missing:true,nonCircularTrack:true};
 const matrices=ring.effect.getKeyframes().map(k=>/matrix3d\(([^)]+)\)/.exec(k.transform)?.[1].split(',').map(Number)).filter(Boolean);
 const spread=k=>Math.max(...matrices.map(m=>m[k]))-Math.min(...matrices.map(m=>m[k]));
 const signed=k=>Math.min(...matrices.map(m=>m[k]))<0&&Math.max(...matrices.map(m=>m[k]))>0;
 if(matrices.length<100||spread(3)<.000015||spread(7)<.000015)return {missing:true,flat:true,tilt:spread(5),yaw:spread(3),pitch:spread(7)};
 // Verify every precomputed sample, including the loop boundary: the
 // projected satellites must keep moving in the same angular direction
 // and adjacent velocity vectors must not develop sharp corners.
 const smooth=transforms.map(a=>{
  const pts=a.effect.getKeyframes().map(k=>/translate3d\(([-.\d]+)px,\s*([-.\d]+)px,\s*0(?:px)?\)/.exec(k.transform)).filter(Boolean).map(m=>[+m[1],+m[2]]);
  if(pts.length<100)return {valid:false};
  const end=pts.pop(),first=pts[0],loop=Math.hypot(end[0]-first[0],end[1]-first[1]);
  let minAngle=Infinity,maxTurn=0,maxRatio=0;
  for(let i=0;i<pts.length;i++){
   const p=pts[(i+pts.length-1)%pts.length],q=pts[i],r=pts[(i+1)%pts.length],u=[q[0]-p[0],q[1]-p[1]],v=[r[0]-q[0],r[1]-q[1]],s=Math.hypot(...u),t=Math.hypot(...v);
   minAngle=Math.min(minAngle,Math.atan2(q[0]*r[1]-q[1]*r[0],q[0]*r[0]+q[1]*r[1]));
   maxTurn=Math.max(maxTurn,Math.abs(Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1])));
   maxRatio=Math.max(maxRatio,s/Math.max(.001,t),t/Math.max(.001,s));
  }
  return {valid:loop<.05&&minAngle>0&&maxTurn<.22&&maxRatio<1.22,loop,minAngle,maxTurn,maxRatio};
 });
 if(smooth.some(x=>!x.valid))return {missing:true,smooth};
 // Compare the rendered satellite at a real depth transition with the
 // previous orbit's neutral-depth diameter (not the oversized CSS box).
 // The full target is 1.5x; a constrained viewport may require a smaller
 // increase to preserve full crossing clearance and avoid edge clipping.
 const growth=sat.map((node,i)=>{
  const baseline=Number(node.dataset.orbiSatelliteBaseline),target=Number(node.dataset.orbiSatelliteGrowth),ks=transforms[i].effect.getKeyframes(),zs=layers[i].effect.getKeyframes(),cz=Number(getComputedStyle(nodes[0]).zIndex);
  const switches=zs.filter((k,j)=>j>0&&(Number(k.zIndex)>cz)!==(Number(zs[j-1].zIndex)>cz));
  const ratios=switches.map(k=>{
   const key=ks[Math.round(k.computedOffset*(ks.length-1))];
   const scale=Number(/scale\(([-.\d]+)\)/.exec(key.transform)?.[1]);
   return node.offsetWidth*scale/baseline;
  });
  return {target,ratios,valid:baseline>0&&target>=1.05-.0001&&target<=1.5001&&ratios.length>0&&ratios.every(r=>Math.abs(r-target)<.035)};
 });
 if(growth.some(x=>!x.valid))return {missing:true,growth};
 const all=[ring,...transforms,...layers],times=all.map(a=>a.currentTime),states=all.map(a=>a.playState);
 all.forEach(a=>a.pause());let minEdge=Infinity,maxTextOverflow=0,minRearVisible=1,maxCoreCovered=0;
 const area=(R,S,d)=>{if(d>=R+S)return 0;if(d<=Math.abs(R-S))return Math.PI*Math.min(R,S)**2;const acos=x=>Math.acos(Math.max(-1,Math.min(1,x)));return R*R*acos((d*d+R*R-S*S)/(2*d*R))+S*S*acos((d*d+S*S-R*R)/(2*d*S))-.5*Math.sqrt(Math.max(0,(-d+R+S)*(d+R-S)*(d-R+S)*(d+R+S)))};
 const depth=sat.map(()=>({front:0,back:0,frontOverlap:0,backOverlap:0,nearMin:Infinity,farMax:0}));
 for(let i=0;i<96;i++){all.forEach(a=>a.currentTime=i*64000/96);const g=grid.getBoundingClientRect(),rects=nodes.map(n=>n.getBoundingClientRect()),core=rects[0],cz=Number(getComputedStyle(nodes[0]).zIndex);let covered=0;
  for(let j=0;j<rects.length;j++){const a=rects[j];minEdge=Math.min(minEdge,a.left-g.left,g.right-a.right,a.top-g.top,g.bottom-a.bottom);
   if(j){const d=depth[j-1],front=Number(getComputedStyle(nodes[j]).zIndex)>cz,dist=Math.hypot(a.x+a.width/2-core.x-core.width/2,a.y+a.height/2-core.y-core.height/2),overlap=dist<(a.width+core.width)/2-2,A=area(core.width/2,a.width/2,dist);if(front){d.front++;d.nearMin=Math.min(d.nearMin,a.width);if(overlap)d.frontOverlap++;covered+=A;}else{d.back++;d.farMax=Math.max(d.farMax,a.width);if(overlap)d.backOverlap++;minRearVisible=Math.min(minRearVisible,1-A/(Math.PI*(a.width/2)**2));}}
   for(const el of nodes[j].querySelectorAll('.stat-lbl,.stat-big,.small')){const b=el.getBoundingClientRect();maxTextOverflow=Math.max(maxTextOverflow,a.left-b.left,b.right-a.right,a.top-b.top,b.bottom-a.bottom);}
  }
  maxCoreCovered=Math.max(maxCoreCovered,covered/(Math.PI*(core.width/2)**2));
 }
 // Every depth change must occur with the complete satellite clear of the core.
 let switchGap=Infinity,switches=0;
 for(let i=0;i<layers.length;i++){
  const ks=layers[i].effect.getKeyframes(),cz=Number(getComputedStyle(nodes[0]).zIndex);
  for(let j=1;j<ks.length;j++){
   if((Number(ks[j].zIndex)>cz)===(Number(ks[j-1].zIndex)>cz))continue;
   switches++;
   for(const delta of [-64,-.5,0,.5,64]){
    const when=Math.max(0,Math.min(64000,ks[j].computedOffset*64000+delta));
    all.forEach(a=>a.currentTime=when);
    const c=nodes[0].getBoundingClientRect(),s=sat[i].getBoundingClientRect();
    switchGap=Math.min(switchGap,Math.hypot(s.x+s.width/2-c.x-c.width/2,s.y+s.height/2-c.y-c.height/2)-(s.width+c.width)/2);
   }
  }
 }
 all.forEach((a,i)=>{a.currentTime=times[i];if(states[i]!=='paused')a.play()});
 return {minEdge,maxTextOverflow,depth,minRearVisible,maxCoreCovered,switchGap,switches}
 });if(geometry.missing||geometry.minEdge<0||geometry.maxTextOverflow>1||geometry.minRearVisible<.15||geometry.maxCoreCovered>.60||geometry.switches<6||geometry.switchGap<1||geometry.depth.some(d=>!d.front||!d.back||d.nearMin<d.farMax-2))throw Error('Dashboard depth or clipping '+JSON.stringify(geometry));}
module.exports={checkOrbit};
