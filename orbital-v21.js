/* Presentation enhancements; keep original React state, data and existing animation scripts. */
(function(){
'use strict';
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const navArt={"Dashboard":[["M4 19.5a12 12 0 1 1 24 0c0 3.5-2.5 6.5-6 6.5H10c-3.5 0-6-3-6-6.5Z","tint"],["M8.5 17a7.5 7.5 0 0 1 15 0M16 17l4.8-5.2","line"],["M16 14.9a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 1 0 0-4.2Z","solid"],["M11.5 22.5h9","fine"]],"Trading Questions":[["M7.5 6.5v20M16 3.5v21M24.5 8v20.5","fine"],["M5 13a2.5 2.5 0 0 1 2.5-2.5h0A2.5 2.5 0 0 1 10 13v6a2.5 2.5 0 0 1-2.5 2.5h0A2.5 2.5 0 0 1 5 19Z M13.5 9A2.5 2.5 0 0 1 16 6.5h0A2.5 2.5 0 0 1 18.5 9v8a2.5 2.5 0 0 1-2.5 2.5h0a2.5 2.5 0 0 1-2.5-2.5Z M22 16a2.5 2.5 0 0 1 2.5-2.5h0A2.5 2.5 0 0 1 27 16v7a2.5 2.5 0 0 1-2.5 2.5h0A2.5 2.5 0 0 1 22 23Z","tint"]],"Coding Bank":[["M6.5 4.5h19a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3h-19a3 3 0 0 1-3-3v-17a3 3 0 0 1 3-3Z","tint"],["M11 11.5c-1.7 0-2.7 1-2.7 2.5v1c0 1.1-.8 1.8-1.8 1.8 1 0 1.8.7 1.8 1.8v1c0 1.5 1 2.5 2.7 2.5M21 11.5c1.7 0 2.7 1 2.7 2.5v1c0 1.1.8 1.8 1.8 1.8-1 0-1.8.7-1.8 1.8v1c0 1.5-1 2.5-2.7 2.5","line"],["M17.7 12.3 14.3 21.7","line"],["M8 8h.1m3 0h.1","fine"]],"Lessons":[["M16 26C10 22 4.5 24 4.5 18V7.5C10 6 13 8 16 11c3-3 6-5 11.5-3.5V18C27.5 24 22 22 16 26Z","tint"],["M16 11v15M8.5 12.2c2.4 0 4.1.8 5.2 2m-5.2 2.3c2.4 0 4.1.8 5.2 2M23.5 12.2c-2.4 0-4.1.8-5.2 2","fine"],["M22 7v7l-2-1.5-2 1.5V8.2","solid"]],"Trainers":[["M16 7c-1.7-3.3-6.4-3.3-8-.1-3.8.3-5.6 4.6-3.9 7.6C1 18.1 3.2 23 7.2 23.8 8.1 27.5 13.1 29 16 25.3c2.9 3.7 7.9 2.2 8.8-1.5 4-.8 6.2-5.7 3.1-9.3 1.7-3-.1-7.3-3.9-7.6-1.6-3.2-6.3-3.2-8 .1Z","tint"],["M16 7v18.3M8 7c-.3 2.8 1.1 4.6 3.7 5.1M4.1 14.5c2.6-.8 5.2.7 5.8 3.2M7.2 23.8c2.4-.5 3.9-2.3 3.6-4.8M24 7c.3 2.8-1.1 4.6-3.7 5.1M27.9 14.5c-2.6-.8-5.2.7-5.8 3.2M24.8 23.8c-2.4-.5-3.9-2.3-3.6-4.8","line"],["M13 16h.1m6 0h.1","fine"]],"Market Games":[["M9 8.5h14c3.5 0 5.2 3 5.8 6.5l1 5.3c.6 3.2-2.4 4.7-4.7 2.8l-4.5-3.6h-9.2l-4.5 3.6c-2.3 1.9-5.3.4-4.7-2.8l1-5.3C3.8 11.5 5.5 8.5 9 8.5Z","tint"],["M9.5 12v6m-3-3h6","line"],["M22 11.8a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 1 0 0-2.9Zm3.4 3.4a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 1 0 0-2.9Z","solid"],["M13 5.5c1.7-1.2 4.3-1.2 6 0","fine"]],"Firms":[["M12 8V6.5A3 3 0 0 1 15 3.5h2a3 3 0 0 1 3 3V8","line"],["M8 8h16a4.5 4.5 0 0 1 4.5 4.5v11A4.5 4.5 0 0 1 24 28H8a4.5 4.5 0 0 1-4.5-4.5v-11A4.5 4.5 0 0 1 8 8Z","tint"],["M3.5 15.5c7.5 4 17.5 4 25 0","line"],["M14 17.5a1.5 1.5 0 0 1 1.5-1.5h1a1.5 1.5 0 0 1 1.5 1.5v2a1.5 1.5 0 0 1-1.5 1.5h-1a1.5 1.5 0 0 1-1.5-1.5Z","solid"]]};
 const iconVersion='aero-32-v8';
 function paintSharedIcon(svg,label){
  svg.setAttribute('viewBox','0 0 32 32');svg.setAttribute('fill','none');
  svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.55');
  svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
  svg.setAttribute('aria-hidden','true');svg.setAttribute('data-orb-icon',label);svg.setAttribute('data-orb-art',iconVersion);
  svg.replaceChildren(...navArt[label].map(([d,kind])=>{
   const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',d);
   if(kind==='tint'){p.setAttribute('fill','currentColor');p.setAttribute('fill-opacity','.10')}
   else if(kind==='solid'){p.setAttribute('fill','currentColor');p.setAttribute('stroke','none');p.setAttribute('fill-opacity','.85')}
   else if(kind==='fine'){p.setAttribute('stroke-width','1.15');p.setAttribute('opacity','.83')}
   return p;
  }));
 }
 function iconCurrent(svg,label){
  return svg?.getAttribute('data-orb-art')===iconVersion&&svg.getAttribute('data-orb-icon')===label&&svg.querySelectorAll('path').length===navArt[label].length&&[...svg.querySelectorAll('path')].every((p,i)=>p.getAttribute('d')===navArt[label][i][0]);
 }
 function nav(){document.querySelectorAll('.top .tabs .tab').forEach(b=>{
  const label=b.textContent.trim();if(!navArt[label])return;
  if(b.getAttribute('aria-label')!==label)b.setAttribute('aria-label',label);if(b.title!==label)b.title=label;
  let svg=b.querySelector('svg');if(iconCurrent(svg,label))return;
  if(!svg){svg=document.createElementNS('http://www.w3.org/2000/svg','svg');b.prepend(svg)}
  paintSharedIcon(svg,label);
 });}
 function hubIcons(){document.querySelectorAll('.orb-lesson-hub-text').forEach(hub=>{
  const view=hub.closest('.view');
  const label=document.querySelector('.top .tabs .tab.on')?.getAttribute('aria-label')||hub.querySelector('h1')?.textContent.trim();
  if(!navArt[label])return;
  let svg=hub.querySelector(':scope > .orb-refined-hub-icon');
  if(iconCurrent(svg,label))return;
  if(!svg){svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('orb-refined-hub-icon');hub.prepend(svg)}
  paintSharedIcon(svg,label);
 });}

function question(){document.querySelectorAll('.scrim:not(.orb-exam-session)>.modal:has(.prob)').forEach(m=>{
 const b=m.querySelector('.modal-h button[aria-label="Close"]');if(!b||b.classList.contains('orb-back'))return;b.classList.add('orb-back');b.setAttribute('aria-label','Back to questions');b.title='Back to questions';
 const p=b.querySelector('svg');if(p){p.replaceChildren();const path=document.createElementNS(p.namespaceURI,'path');path.setAttribute('d','M15 18l-6-6 6-6');path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','2');p.append(path)}
 });}
function dashboard(){
 const view=document.querySelector('.app .view:has(>.hero)');if(!view)return;
 // The visual arrow is generated by CSS; give the real action an explicit
 // accessible name so keyboard and assistive users do not get the arrow.
 view.querySelectorAll('.tip-act button').forEach(b=>{const name=b.textContent.trim();if(name&&b.getAttribute('aria-label')!==name)b.setAttribute('aria-label',name)});
 view.querySelectorAll('.hero .tip-ring svg,.hero .grid4>.stat:nth-child(3)>svg').forEach(svg=>{if(svg.hasAttribute('viewBox'))return;const w=Number(svg.getAttribute('width'))||66,h=Number(svg.getAttribute('height'))||66;svg.setAttribute('viewBox','0 0 '+w+' '+h)});
 const empty=view.querySelector('.orb-empty-mist');
 if(view.querySelector('.rd-mist')){if(empty)empty.remove();return}
 if(empty)return;
 const el=document.createElement('section');el.className='orb-empty-mist';el.setAttribute('aria-label','Mistakes by cause, last 30 days, no recorded mistakes');
 el.innerHTML='<div class="orb-mist-head"><h3>Mistakes by cause</h3><span>Last 30 days · 0 mistakes</span></div>'+['Arithmetic slip','Misread the question','Concept gap','Ran out of time'].map(s=>'<div class="orb-mist-row"><span>'+s+'</span><i></i><b>0</b></div>').join('');
 view.append(el)
}
let lastView=null,lastHash=null;function scrollShell(){const view=document.querySelector('#root .app > .view');if(view!==lastView||location.hash!==lastHash){if(view)view.scrollTop=0;lastView=view;lastHash=location.hash}}
// Intrinsic grid sizing is authoritative; clear obsolete inline overrides once per hero.
function clearLegacyDashboardFit(view){for(const key of ['--orb-dashboard-fit','--orb-right-width','--orb-action-top','--orb-first-row','--orb-second-row','--orb-weak-offset'])if(view.style.getPropertyValue(key))view.style.removeProperty(key)}
// Gate the first visible frame on a settled layout. A fresh hero is initially
// hidden by CSS, so neither the full-size frame nor the intermediate grid is painted.
let presentedHero=null,readyFrame=0;
// Measure an inert Trading Questions layout using its actual shared CSS, not a separate size table.
let hubGeometryKey="",hubGeometry=null;
function alignDashboardCore(){
 const app=document.querySelector("#root .app"),view=app?.querySelector(":scope > .view:has(>.hero)"),grid=view?.querySelector(".hero .grid4");
 if(!grid||!view)return;
 const ar=app.getBoundingClientRect(),vr=view.getBoundingClientRect(),cs=getComputedStyle(app),track=app.querySelector(".top .tabs");
 const contentWidth=app.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
 const key=[innerWidth,innerHeight,contentWidth,vr.top,vr.height,ar.left,cs.paddingLeft,cs.paddingRight,track?.getBoundingClientRect().width].join("|");
 if(key!==hubGeometryKey){
  const probe=document.createElement("div");probe.className="view orb-lessons-home orb-practice-home orb-trading-home orb-trading-view";probe.dataset.orbLibrary="trading";probe.setAttribute("aria-hidden","true");probe.inert=true;
  probe.innerHTML='<div class="orb-lessons-tools"></div><div class="orb-lesson-orbit"><div class="orb-lesson-hub"></div><div class="orb-lesson-topics"></div></div>';
  const width=Math.min(contentWidth,innerWidth>=1000?1140:contentWidth),left=ar.left+parseFloat(cs.paddingLeft)+(contentWidth-width)/2;
  probe.style.cssText="position:fixed!important;box-sizing:border-box!important;visibility:hidden!important;pointer-events:none!important;left:"+left+"px!important;top:"+vr.top+"px!important;width:"+width+"px!important;height:"+vr.height+"px!important;max-height:none!important;min-height:0!important;flex:none!important;margin:0!important;transform:none!important;scale:1!important;";
  if(innerWidth>=1000&&track){const tr=track.getBoundingClientRect(),label=innerWidth<=1220?75:Math.max(74,Math.min(innerWidth*.08,112)),right=Math.max(0,...[...track.querySelectorAll(".tab")].map(b=>b.getBoundingClientRect().right+label+24));probe.style.setProperty("--orb-library-inset",Math.max(0,Math.ceil(Math.max(right,tr.left+tr.width*.72)-left+16))+"px")}
  // Attach outside React's view but within the same styled app; remove before paint.
  app.append(probe);const h=probe.querySelector(".orb-lesson-hub").getBoundingClientRect();probe.remove();
  hubGeometry={x:h.x+h.width/2,y:h.y+h.height/2,d:h.width};hubGeometryKey=key;
 }
 if(!hubGeometry?.d)return;
 const set=(name,value)=>{if(grid.style.getPropertyValue(name)!==value)grid.style.setProperty(name,value)};
 set("--orbi-reference-core",hubGeometry.d+"px");
 const g=grid.getBoundingClientRect(),oldX=parseFloat(grid.style.getPropertyValue("--orbi-core-shift-x"))||0,oldY=parseFloat(grid.style.getPropertyValue("--orbi-core-shift-y"))||0;
 const x=hubGeometry.x-(g.x+g.width/2-oldX),y=hubGeometry.y-(g.y+g.height/2-oldY)+view.scrollTop;
 set("--orbi-core-shift-x",x.toFixed(2)+"px");set("--orbi-core-shift-y",y.toFixed(2)+"px");
 view.querySelector(":scope > .hero")?.style.setProperty("--orbi-core-shift-y",y.toFixed(2)+"px");
}
window.addEventListener("resize",()=>requestAnimationFrame(alignDashboardCore),{passive:true});
function prepareDashboard(){
 const view=document.querySelector('#root .app>.view:has(>.hero)');
 const hero=view?.querySelector(':scope > .hero');
 if(hero)alignDashboardCore();
 if(hero===presentedHero)return;
 if(readyFrame){cancelAnimationFrame(readyFrame);readyFrame=0}
 if(presentedHero)presentedHero.removeAttribute('data-orb-ready');
 presentedHero=hero||null;
 if(!hero)return;
 hero.removeAttribute('data-orb-ready');
 if(innerWidth<1000){hero.setAttribute('data-orb-ready','');return}
 clearLegacyDashboardFit(view);
 const signature=()=>{
   const nodes=[hero,view.querySelector('.hero .grid4>.stat'),view.querySelector('.rd-daily'),view.querySelector('.orb-dashboard-categories')].filter(Boolean);
   return [view.style.getPropertyValue('--orb-dashboard-fit'),...nodes.flatMap(el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(n=>Math.round(n*4)/4)})].join('|');
 };
 let last=signature(),stable=0,frames=0;
 function reveal(){
   readyFrame=0;
   if(presentedHero!==hero||!hero.isConnected||!view.contains(hero))return;
   const next=signature();
   stable=next===last?stable+1:0;last=next;frames++;
   if(stable<2&&frames<8){readyFrame=requestAnimationFrame(reveal);return}
   // The old generic page fade can be running before the fit is ready.
   // Cancel it; the ready selector supplies the only dashboard fade.
   if(view.__fade)view.__fade.cancel();
   hero.setAttribute('data-orb-ready','');
 }
 readyFrame=requestAnimationFrame(reveal);
}

/* Follow the same ellipse used by the guide, rather than jumping between
   icon centres in a straight line. Existing mobile tab motion is untouched. */
const navMotionStates=new WeakMap();
function animateNavigation(tabs,force=false){
 const state=navMotionStates.get(tabs),active=tabs.querySelector('.tab.on');
 if(!state||!active)return;
 if(!force&&state.active===active&&state.halo.isConnected)return;
 const halo=state.halo;
 if(!halo.isConnected)tabs.appendChild(halo);
 const tr=tabs.getBoundingClientRect(),ar=active.getBoundingClientRect();
 const x=innerWidth<1000?(ar.left+ar.width/2-tr.left)/tr.width*100:active.offsetLeft/tabs.clientWidth*100,y=innerWidth<1000?(ar.top+ar.height/2-tr.top)/tr.height*100:active.offsetTop/tabs.clientHeight*100;
 if(!Number.isFinite(x)||!Number.isFinite(y))return;
 if(state.active===active&&state.x===x&&state.y===y)return;
 const prev=state.active;
 let startY=state.y,startX=state.x;
 if(state.animation){
   const hr=halo.getBoundingClientRect(),tr=tabs.getBoundingClientRect();
   startX=(hr.left+hr.width/2-tr.left)/tr.width*100;
   startY=(hr.top+hr.height/2-tr.top)/tr.height*100;
   state.animation.cancel();state.animation=null;
 }
 state.active=active;state.x=x;state.y=y;
 halo.style.left=x+'%';halo.style.top=y+'%';halo.style.opacity='0';
 if(!prev||prev===active||reduced()||!halo.animate||!Number.isFinite(startY))return;
 const ellipseX=v=>58.484-(392-328*Math.sqrt(Math.max(0,1-((v*6.8-340)/340)**2)))/4;
 const mobile=innerWidth<1000,railH=parseFloat(getComputedStyle(tabs).getPropertyValue('--orb-arc-height'))||98;
 const curveY=v=>(86.51-160*(v/100)*(1-v/100))/112*railH/tabs.clientHeight*100;
 const frames=Array.from({length:25},(_,i)=>{
   const q=i/24,xx=startX+(x-startX)*q,yy=startY+(y-startY)*q;
   const opacity=i===24?0:i===0?.45:Math.min(1,(1-q)*5);
   if(mobile){const correction=(startY-curveY(startX))*(1-q)+(y-curveY(x))*q;return {transform:'translate(-50%,-50%) translate3d('+((xx-x)*tr.width/100)+'px,'+((curveY(xx)+correction-y)*tr.height/100)+'px,0)',opacity};}
   const correction=(startX-ellipseX(startY))*(1-q)+(x-ellipseX(y))*q;
   return {transform:'translate(-50%,-50%) translate3d('+((ellipseX(yy)+correction-x)*tr.width/100)+'px,'+((yy-y)*tr.height/100)+'px,0)',opacity};
 });
 const animation=halo.animate(frames,{duration:Math.min(620,320+Math.abs(y-startY)*4),easing:'cubic-bezier(.25,.75,.25,1)'});
 state.animation=animation;
 animation.onfinish=()=>{if(state.animation===animation)state.animation=null;};
}
let observedTabs=null;const navResizeObserver=new ResizeObserver(()=>{if(observedTabs?.isConnected){equalizeRail(observedTabs);animateNavigation(observedTabs,true)}});
function equalizeRail(tabs){
 const nodes=[...tabs.querySelectorAll(':scope > .tab')],w=tabs.clientWidth,h=tabs.clientHeight;if(nodes.length!==7||!w||!h)return;
 const mobile=innerWidth<1000,railH=parseFloat(getComputedStyle(tabs).getPropertyValue('--orb-arc-height'))||98;
 const point=t=>{if(mobile){const x=7.5+85*t;return [x,(86.51-160*(x/100)*(1-x/100))/112]}const y=16.1765+67.647*t;return [58.484-(392-328*Math.sqrt(Math.max(0,1-((y*6.8-340)/340)**2)))/4,y]};
 const samples=[{p:point(0),d:0}];for(let i=1;i<=400;i++){const p=point(i/400),last=samples[i-1];samples.push({p,d:last.d+Math.hypot((p[0]-last.p[0])*w/100,(p[1]-last.p[1])*(mobile?railH:h/100))})}
 nodes.forEach((n,i)=>{const d=samples[400].d*i/6;let k=samples.findIndex(a=>a.d>=d);if(k<0)k=400;const a=samples[Math.max(0,k-1)],b=samples[k],f=b.d===a.d?0:(d-a.d)/(b.d-a.d),x=a.p[0]+f*(b.p[0]-a.p[0]),y=a.p[1]+f*(b.p[1]-a.p[1]);n.style.setProperty(mobile?'--orb-x':'--nav-x',x+'%');n.style.setProperty(mobile?'--orb-y':'--nav-y',mobile?String(y):y+'%')});
}
function hookOrbitalMotion(force=false){
 const tabs=document.querySelector('#root .app>.top .tabs');if(!tabs)return;
 if(!navMotionStates.has(tabs)){
   const halo=document.createElement('span');halo.className='orb-nav-halo';halo.setAttribute('aria-hidden','true');tabs.appendChild(halo);
   const state={halo,active:null,x:0,y:0,animation:null};navMotionStates.set(tabs,state);
   state.observer=new MutationObserver(()=>animateNavigation(tabs));
   state.observer.observe(tabs,{attributes:true,attributeFilter:['class'],subtree:true,childList:true});

 }
 if(tabs!==observedTabs){navResizeObserver.disconnect();observedTabs=tabs;navResizeObserver.observe(tabs)}
 equalizeRail(tabs);animateNavigation(tabs,force);
}
window.addEventListener('resize',()=>hookOrbitalMotion(true));

const activityWorkspace=":has(>.view:is(.game-view,.orb-lesson-detail,.orb-lesson-formulas,.orb-trading-detail,.orb-coding-detail,.orb-trading-library,.orb-coding-library,.orb-lesson-library,.rd-view),>.scrim.orb-exam-session,>.scrim :is(.tip-mock-dots,.tip-mres,.wb-exam-head))";
let lastLibraryInset=null;
function focusedWorkspace(app){return !!app?.matches(activityWorkspace)}
function libraryInset(){
 const view=document.querySelector('#root .app>.view:not(:has(>.hero))');
 if(!view||innerWidth<1000||focusedWorkspace(view.parentElement))return;
 const viewport=innerWidth+"x"+innerHeight;
 if(lastLibraryInset?.viewport===viewport&&view.parentElement.getAnimations?.().some(a=>a.transitionProperty==="padding-left")){
  view.style.setProperty('--orb-library-inset',lastLibraryInset.value);return;
 }
 const buttons=[...document.querySelectorAll('#root .app>.top .tabs .tab')];
 // Reserve the same maximum label envelope, regardless of which tab is selected.
 const labelWidth=innerWidth<=1220?75:Math.max(74,Math.min(innerWidth*.08,112));
 const tabs=document.querySelector('#root .app>.top .tabs');if(!tabs)return;
 const matrix=getComputedStyle(tabs).transform,shift=matrix==="none"?0:new DOMMatrixReadOnly(matrix).m41;
 const right=Math.max(0,...buttons.map(b=>b.getBoundingClientRect().right-shift+labelWidth+24));
 const track=tabs.getBoundingClientRect();
 const trackEnd=track.left-shift+track.width*.72;
 const inset=Math.max(0,Math.ceil(Math.max(right,trackEnd)-view.getBoundingClientRect().left+16));
 const value=inset+'px';lastLibraryInset={viewport,value};if(view.style.getPropertyValue('--orb-library-inset')!==value)view.style.setProperty('--orb-library-inset',value);
}
window.addEventListener('resize',libraryInset);
document.addEventListener('transitionend',e=>{if(e.propertyName==="padding-left"&&e.target.matches?.('#root .app'))libraryInset()});
function headerControls(){
 const top=document.querySelector('#root .app>.top');if(!top)return;
 const candidates=[...top.children].filter(el=>!el.matches('.brand,.tabs')&&(el.matches('button,.theme-dd')||el.querySelector('button')));
 for(const el of candidates){
   const b=el.matches('button')?el:el.querySelector('button');
   const hint=[b?.title,b?.getAttribute('aria-label'),el.title,el.getAttribute('aria-label')].filter(Boolean).join(' ');
   const isSize=!!b&&(/^(?:a\s*a)$/i.test(b.textContent.trim())||/(?:text|font)\s*size|(?:larger|enlarge|smaller|normal)\s*text|(?:increase|decrease)\s*(?:text|font)/i.test(hint));
   if(isSize&&!el.classList.contains('orb-hide-text-size'))el.classList.add('orb-hide-text-size');
 }
 const controls=candidates.filter(el=>!el.classList.contains('orb-hide-text-size'));
 let offset=18;
 for(const el of controls.reverse()){
   el.classList.add('orb-settings-control');
   const right=offset+'px';if(el.style.getPropertyValue('--orb-control-right')!==right)el.style.setProperty('--orb-control-right',right);
   offset+=48;
 }
 const app=top.parentElement,space=(offset+4)+'px';
 if(app.style.getPropertyValue('--orb-controls-space')!==space)app.style.setProperty('--orb-controls-space',space);
}
let filterView=null,filterTitle=null,filterBar=null,filterFrame=0;
function measureFilterShelf(){
 filterFrame=0;if(!filterView||!filterBar||!filterView.isConnected)return;
 const gap=parseFloat(getComputedStyle(filterView).rowGap)||0;
 const top=filterTitle?filterTitle.getBoundingClientRect().height+gap:0;
 const clearance=top+filterBar.getBoundingClientRect().height+gap;
 const set=(k,v)=>{const value=v+'px';if(filterView.style.getPropertyValue(k)!==value)filterView.style.setProperty(k,value)};
 set('--orb-filter-top',top);set('--orb-filter-clearance',clearance);
}
function queueFilterShelf(){if(!filterFrame)filterFrame=requestAnimationFrame(measureFilterShelf)}
const filterObserver=new ResizeObserver(queueFilterShelf);
function observeFilterShelf(){
 const view=document.querySelector('#root .app>.view:has(>.fbar):not(:has(>.hero))');
 const bar=view?.querySelector(':scope > .fbar'),title=view?.querySelector(':scope > .sec-h');
 if(view!==filterView||bar!==filterBar||title!==filterTitle){
   filterObserver.disconnect();filterView=view;filterBar=bar;filterTitle=title;
   [view,bar,title].filter(Boolean).forEach(el=>filterObserver.observe(el));
   queueFilterShelf();
 }
}
window.addEventListener('resize',queueFilterShelf);

/* Measure all nine/five/four connectors against their actual button centres.
   A user-space gradient also paints a perfectly horizontal centre path. */
let orbitObserved=null,orbitResize=null,orbitFrame=0;
function drawLibraryOrbit(){
 orbitFrame=0;
 const map=orbitObserved;if(!map||!map.isConnected)return;
 const svg=map.querySelector('.orb-lesson-connectors'),hub=map.querySelector('.orb-lesson-hub'),rows=[...map.querySelectorAll('.orb-lesson-topic')];
 if(!svg||!hub||!rows.length||getComputedStyle(svg).display==='none')return;
 const box=svg.getBoundingClientRect(),h=hub.getBoundingClientRect();if(!box.width||!box.height)return;
 const cx=h.left+h.width/2-box.left,cy=h.top+h.height/2-box.top,r=h.width*.465;
 const rects=rows.map(row=>row.getBoundingClientRect());
 svg.setAttribute('viewBox','0 0 '+box.width+' '+box.height);
 const ns='http://www.w3.org/2000/svg';
 let defs=svg.querySelector('defs');if(!defs){defs=document.createElementNS(ns,'defs');svg.prepend(defs)}
 let gradient=defs.querySelector('linearGradient');
 if(!gradient){gradient=document.createElementNS(ns,'linearGradient');gradient.id='orb-practice-line';defs.append(gradient);for(const [offset,opacity] of [['0%',.33],['55%',.8],['100%',.5]]){const stop=document.createElementNS(ns,'stop');stop.setAttribute('offset',offset);stop.setAttribute('stop-color','currentColor');stop.setAttribute('stop-opacity',opacity);gradient.append(stop)}}
 const first=rects[0],stacked=first.top>=h.bottom-4;
 gradient.setAttribute('gradientUnits','userSpaceOnUse');
 gradient.setAttribute('x1',stacked?cx-r*.6:cx+r*.48);gradient.setAttribute('x2',first.left-box.left+2);
 gradient.setAttribute('y1',stacked?cy:0);gradient.setAttribute('y2',stacked?first.top-box.top+first.height/2:0);
 const paths=[...svg.querySelectorAll('path')];
 rows.forEach((row,i)=>{
   const b=rects[i],ex=b.left-box.left+3,ey=b.top+b.height/2-box.top;
   const path=paths[i];if(!path)return;
   if(stacked){
     // One orbital spine links the hub to the list. Branches terminate at
     // card centres instead of a bundle of overlapping lines.
     const lane=Math.max(3,ex-14),last=rects[rects.length-1],lastY=last.top+last.height/2-box.top;
     const sx=cx-r*.73,sy=cy+r*Math.sqrt(1-.73*.73);
     const trunk=i===0?'M '+sx+' '+sy+' C '+(sx-24)+' '+(sy+22)+' '+lane+' '+(sy+12)+' '+lane+' '+(sy+44)+' L '+lane+' '+(lastY-10)+' Q '+lane+' '+lastY+' '+(lane+10)+' '+lastY+' ':'';
     path.setAttribute('d',trunk+'M '+lane+' '+(ey-12)+' Q '+lane+' '+ey+' '+ex+' '+ey);
   }else{
     const angle=rows.length===1?0:(i/(rows.length-1)*2-1)*Math.PI*.34;
     const sx=cx+r*Math.cos(angle),sy=cy+r*Math.sin(angle),dx=Math.max(12,ex-sx);
     path.setAttribute('d','M '+sx+' '+sy+' C '+(sx+dx*.48)+' '+sy+' '+(ex-dx*.42)+' '+ey+' '+ex+' '+ey);
   }
   path.setAttribute('stroke','url(#'+gradient.id+')');path.setAttribute('stroke-width','1.2');
 });
}
function queueLibraryOrbit(){if(!orbitFrame)orbitFrame=requestAnimationFrame(drawLibraryOrbit)}
function observeLibraryOrbit(){
 const map=document.querySelector('.app>.view .orb-lesson-orbit');
 if(map!==orbitObserved){
   if(orbitResize)orbitResize.disconnect();
   orbitObserved=map;
   if(map){orbitResize=new ResizeObserver(queueLibraryOrbit);[map,map.querySelector('.orb-lesson-hub'),map.querySelector('.orb-lesson-topics')].filter(Boolean).forEach(el=>orbitResize.observe(el))}
   if(map)queueLibraryOrbit();
 }
}
window.addEventListener('resize',queueLibraryOrbit);document.fonts?.ready.then(queueLibraryOrbit);
 document.addEventListener('scroll',e=>{if(e.target instanceof Element&&e.target.matches('.orb-lesson-topics'))queueLibraryOrbit()},{capture:true,passive:true});

/* Keep the seven tabs on the horizontal orbital rail. */
const mobileNames=['Home','Trading','Coding','Lessons','Trainers','Games','Firms'];
let dockApp=null,dockTabs=null;
function reserveDock(){
 if(!dockApp||!dockTabs)return;
 if(innerWidth>=1000||focusedWorkspace(dockApp)){dockApp.style.removeProperty('--orb-nav-reservation');return}
 const shell=dockApp.getBoundingClientRect(),rail=dockTabs.getBoundingClientRect();
 if(!rail.height||!shell.height)return;
 const matrix=getComputedStyle(dockTabs).transform,shift=matrix==="none"?0:new DOMMatrixReadOnly(matrix).m42;
 const reserve=Math.ceil(Math.max(rail.height,shell.bottom-rail.top+shift)+14)+'px';
 if(dockApp.style.getPropertyValue('--orb-nav-reservation')!==reserve)dockApp.style.setProperty('--orb-nav-reservation',reserve);
}
const dockObserver=new ResizeObserver(reserveDock);
window.addEventListener('resize',reserveDock,{passive:true});
window.visualViewport?.addEventListener('resize',reserveDock,{passive:true});
function mobileDock(){
 const tabs=document.querySelector('#root .app>.top .tabs'),app=tabs?.closest('.app');
 if(tabs!==dockTabs||app!==dockApp){
  dockObserver.disconnect();dockApp=app;dockTabs=tabs;
  if(app&&tabs){dockObserver.observe(app);dockObserver.observe(tabs)}
 }
 if(!tabs)return;
 reserveDock();
 [...tabs.querySelectorAll('.tab')].forEach((b,i)=>{if(b.dataset.mobileLabel!==mobileNames[i])b.dataset.mobileLabel=mobileNames[i]});
}
let pending=false;function refresh(){pending=false;nav();mobileDock();hubIcons();hookOrbitalMotion();headerControls();question();dashboard();scrollShell();prepareDashboard();libraryInset();observeFilterShelf();observeLibraryOrbit()}
function schedule(){if(!pending){pending=true;requestAnimationFrame(refresh)}}
const relevant='.app,.view,.orb-exam-session,.top,.tabs,.tab,.orb-lesson-hub-text,.orb-lesson-orbit,.orb-lesson-topic,.fbar,.sec-h,.scrim,.modal,.hero,.rd-mist,.orb-empty-mist';
function relevantNode(n){return n.nodeType===1&&(n.matches(relevant)||!!n.querySelector(relevant))}
new MutationObserver(records=>{if(records.some(r=>r.target.nodeType===1&&(r.type==='attributes'?r.target.matches('.app>.view,.app>.scrim'):r.target.matches('.top,.tabs,.app>.view')||[...r.addedNodes,...r.removedNodes].some(relevantNode))))schedule()}).observe(document.getElementById('root'),{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
window.addEventListener('hashchange',schedule);schedule();
})();


/* Precomputed 3D transforms, interpolated by the browser. No per-frame JS,
   layout changes or SVG path generation. One smooth, seamless 64s cycle. */
const OrbiOrbitMotion=(()=>{
 const TAU=Math.PI*2,duration=64000,samples=256;
 const frames=fn=>Array.from({length:samples+1},(_,i)=>fn(i/samples));
 const cache=new Map();
 function cached(key,build){if(cache.has(key)){const value=cache.get(key);cache.delete(key);cache.set(key,value);return value}const value=build();cache.set(key,value);if(cache.size>8)cache.delete(cache.keys().next().value);return value}
 function orientation(t,compact){
  const pitch=compact?.48+.32*Math.sin(t*TAU*3):.64+.58*Math.sin(t*TAU*3);
  const yaw=(compact?.43:.70)*Math.sin(t*TAU*2+.4);
  const roll=(compact?.20:.24)*Math.sin(t*TAU*2);
  return {pitch,yaw,roll,cp:Math.cos(pitch),sp:Math.sin(pitch),cy:Math.cos(yaw),sy:Math.sin(yaw),cr:Math.cos(roll),sr:Math.sin(roll)};
 }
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
 return {TAU,duration,orientation,project,ring,frames,animate,depth,running,synchronize,cached};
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
const observer=new ResizeObserver(measure);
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
 const {ringFrames,series,baselineDiameters,fit,path,growth,diagnostic}=M.cached("dashboard-grown-v4|"+sig,()=>{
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
   const pts=Array.from({length:3},(_,i)=>M.project(-Math.PI/2+t*M.TAU*3+i*M.TAU/3,o,focal)).map(p=>{const x=p.x*p.p,y=p.y*p.p;return {...p,x,y,q:Math.hypot(x,y),edge:Math.max(Math.abs(x),Math.abs(y))}});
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
     for(const frame of frames){const extra=amp*frame.expand;
      for(const p of frame.pts){const s=side*sizeScale*p.p;
       // Only the satellite changing depth needs full clearance.
       // All others retain their ordinary partial overlaps.
       const clear=Math.abs(p.z)<.065;
       lo=Math.max(lo,(core+(clear?1:narrow?.45:.20)*s+2.5)/p.q-extra);
       hi=Math.min(hi,(cx-gap-s*1.04)/Math.max(1e-5,Math.abs(p.x))-extra,(cy-gap-s*1.04)/Math.max(1e-5,Math.abs(p.y))-extra);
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
  function fitOrbit(frames,focal,scale){
   const n=frames.length-1,cycle=frames.slice(0,n),at=(a,i)=>a[(i%n+n)%n];
   const switching=cycle.map((f,j)=>f.pts.map((p,i)=>{
    for(let k=-2;k<=2;k++){
     const a=at(cycle,j+k-1).pts[i],b=at(cycle,j+k).pts[i];
     if((a.z<0)!==(b.z<0))return true;
    }
    return Math.abs(p.z)<.085;
   }));
   const lower=[],upper=[];
   for(let j=0;j<n;j++){
    let lo=0,hi=Math.hypot(cx,cy);
    for(let i=0;i<3;i++){
     const p=frames[j].pts[i],s=side*scale*p.p;
     lo=Math.max(lo,(core+(switching[j][i]?s+clearance:.24*s+1))/p.q);
     hi=Math.min(hi,(cx-gap-s*1.04)/Math.max(1e-5,Math.abs(p.x)),(cy-gap-s*1.04)/Math.max(1e-5,Math.abs(p.y)));
    }
    if(lo>hi)return null;
    lower.push(lo);upper.push(hi);
   }
   function assess(rs){
    let overlap=0,mean=0;
    for(let j=0;j<n;j++){
     if(rs[j]<lower[j]-1e-6||rs[j]>upper[j]+1e-6)return null;
     let covered=0;
     for(let i=0;i<3;i++){
      const p=frames[j].pts[i],s=side*scale*p.p,d=rs[j]*p.q,A=area(core,s,d);
      if(p.z>=0)covered+=A;else if(A/(Math.PI*s*s)>.38)return null;
      if(!switching[j][i]&&d<core+s-2)overlap++;
      const a=at(frames,j-1).pts[i],r=at(rs,j-1);
      if((p.z<0)!==(a.z<0)){
       // Both bounding keyframes and every intervening interpolated
       // position must be disjoint before the discrete z-index flips.
       for(const t of [0,.25,.5,.75,1]){
        const x=r*a.x*(1-t)+rs[j]*p.x*t,y=r*a.y*(1-t)+rs[j]*p.y*t,sz=side*scale*(a.p*(1-t)+p.p*t);
        if(Math.hypot(x,y)-core-sz<2)return null;
       }
      }
     }
     if(covered/(Math.PI*core*core)>.22)return null;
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
   for(const window of [3,5,8,12,18,26,40,64]){
    const near=(values,i,fn)=>fn(...Array.from({length:2*window+1},(_,k)=>at(values,i+k-window)));
    const ceiling=upper.map((_,i)=>near(upper,i,Math.min)),floor=lower.map((_,i)=>near(lower,i,Math.max));
    const average=(a,i)=>{let sum=0,weight=0;for(let k=-window;k<=window;k++){const w=window+1-Math.abs(k);sum+=at(a,i+k)*w;weight+=w}return sum/weight};
    const high=ceiling.map((_,i)=>average(ceiling,i)),low=floor.map((_,i)=>average(floor,i));
    for(const mix of [0,.25,.5,.75,1])consider(low.map((v,j)=>v*(1-mix)+high[j]*mix));
   }
   return best;
  }
  const diagonal=(tilt,focal,axis,wiggle)=>M.frames(t=>{
   const phase=axis+wiggle*Math.sin(t*M.TAU*2+.3);
   const pitch=Math.asin(Math.sin(tilt)*Math.sin(phase)),yaw=Math.atan2(Math.sin(tilt)*Math.cos(phase),Math.cos(tilt)),roll=.06*Math.sin(t*M.TAU*2+.6);
   const o={pitch,yaw,roll,cp:Math.cos(pitch),sp:Math.sin(pitch),cy:Math.cos(yaw),sy:Math.sin(yaw),cr:Math.cos(roll),sr:Math.sin(roll)};
   const pts=Array.from({length:3},(_,i)=>M.project(-Math.PI/2+t*M.TAU*3+i*M.TAU/3,o,focal)).map(p=>{const x=p.x*p.p,y=p.y*p.p;return {...p,x,y,q:Math.hypot(x,y),edge:Math.max(Math.abs(x),Math.abs(y))}});
   return {o,pts,expand:1-pts.reduce((v,p)=>v*(1-Math.exp(-((p.z/.23)**2))),1)};
  });
  let fitted=fitOrbit(plan.frames,plan.focal,nominalScale);
  // Prefer the existing perspective. Try alternative tilts before any
  // reduction in size, including on short landscape and narrow phones.
  const variants=[[plan.frames,plan.focal]];
  for(const focal of [5.5,7,9,12])for(const tilt of [.75,.65,.55,.45,.35,.25])variants.push([make(tilt,focal),focal]);
  for(const focal of [5.5,7,9,12])for(const tilt of [.85,.70,.55,.40])for(const axis of [Math.PI/4,Math.PI*.75])variants.push([diagonal(tilt,focal,axis,.13),focal]);
  if(!fitted)for(const factor of [1,.98,.95,.90,.85,.80,.75,.70,.65,.60,.50,.35,.20]){
   for(const [frames,focal] of variants){const candidate=fitOrbit(frames,focal,nominalScale*factor);if(candidate){fitted=candidate;break}}
   if(fitted)break;
  }
  // An exceptionally tiny transient layout may not fit even a small
  // satellite. Do not animate an unsafe depth switch; wait for resize.
  if(!fitted)return {ringFrames,series,baselineDiameters:[],fit:0};
  // Use the actually rendered, safely fitted scale as the reference. A
  // circular track runs out of room on its cardinal axes; a gently
  // rounded orbit can use the diagonal space for its depth crossings.
  const old=fitted,desired=old.scale*1.5;
  function expandedOrbit(scale){
   const s0=side*scale;
   const orient=(tilt,phase,roll=0)=>{
    const pitch=Math.asin(Math.sin(tilt)*Math.sin(phase)),yaw=Math.atan2(Math.sin(tilt)*Math.cos(phase),Math.cos(tilt));
    return {pitch,yaw,roll,cp:Math.cos(pitch),sp:Math.sin(pitch),cy:Math.cos(yaw),sy:Math.sin(yaw),cr:Math.cos(roll),sr:Math.sin(roll)};
   };
   const project=(u,v,o,focal)=>{
    const x=u*o.cy+v*o.sp*o.sy,y=v*o.cp,z=v*o.sp*o.cy-u*o.sy,p=focal/(focal-z);
    return {x:(x*o.cr-y*o.sr)*p,y:(x*o.sr+y*o.cr)*p,z,p};
   };
   const count=768,curveCount=960;
   for(const wiggle of [.065,.04,.025,.015,.008])for(const power of [3,4,5,6,8,10,14,18,24])for(const tilt of [.45,.62,.32,.78])for(const focal of [7,10,5.5,12]){
    const phase=Math.atan2(cx-gap-s0*1.04,cy-gap-s0*1.04),base=orient(tilt,phase);
    const ax=cx-gap-s0*1.04-2,ay=cy-gap-s0*1.04-2;
    if(ax<=0||ay<=0)continue;
    // Inverse-project a smooth rounded envelope into the orbit plane.
    // Its two long diagonal directions provide clearance at z=0.
    const curve=Array.from({length:curveCount+1},(_,k)=>{
     const theta=k*M.TAU/curveCount,c=Math.cos(theta),s=Math.sin(theta);
     const U=(c-s*base.sp*base.sy/base.cp)/base.cy,V=s/base.cp;
     const zc=(V*base.sp*base.cy-U*base.sy)/(radius*focal);
     const dx=Math.max(1e-6,(Math.sqrt(c*c+.000004)+s0*1.04*zc)/ax),dy=Math.max(1e-6,(Math.sqrt(s*s+.000004)+s0*1.04*zc)/ay);
     const r=1/(dx**power+dy**power)**(1/power),p=1+r*zc;
     return [r*U/(radius*p),r*V/(radius*p)];
    });
    // Reparameterize by screen arc length for continuous speed.
    const lengths=[0];
    for(let k=1;k<curve.length;k++){
     const a=project(...curve[k-1],base,focal),b=project(...curve[k],base,focal);
     lengths.push(lengths[k-1]+Math.hypot(b.x-a.x,b.y-a.y));
    }
    const total=lengths.at(-1);
    function point(t){
     const q=((t%1+1)%1)*total;let lo=0,hi=curveCount;
     while(hi-lo>1){const m=(lo+hi)>>1;if(lengths[m]<=q)lo=m;else hi=m}
     const a=(q-lengths[lo])/(lengths[hi]-lengths[lo]);
     return [curve[lo][0]*(1-a)+curve[hi][0]*a,curve[lo][1]*(1-a)+curve[hi][1]*a];
    }
    const frames=Array.from({length:count+1},(_,j)=>{
     const t=j/count,cycle=t*M.TAU;
     const o=orient(tilt+wiggle*.55*Math.sin(cycle*2+.4),phase+wiggle*Math.sin(cycle),wiggle*.2*Math.sin(cycle*2+.6));
     const pts=Array.from({length:3},(_,i)=>project(...point(.75+t*3+i/3),o,focal));
     return {o,pts};
    });
    const yawValues=frames.map(f=>f.o.sy/(focal*radius)),pitchValues=frames.map(f=>-f.o.sp*f.o.cy/(focal*radius));
    if(Math.max(...yawValues)-Math.min(...yawValues)<.000016||Math.max(...pitchValues)-Math.min(...pitchValues)<.000016)continue;
    let safe=true,minGap=Infinity,minEdge=Infinity,overlap=0;
    for(let j=0;j<count&&safe;j++){
     const f=frames[j],prev=frames[(j+count-1)%count];let covered=0;
     for(let i=0;i<3;i++){
      const p=f.pts[i],a=prev.pts[i],x=p.x*radius,y=p.y*radius,d=Math.hypot(x,y),s=s0*p.p,A=area(core,s,d);
      minEdge=Math.min(minEdge,cx-Math.abs(x)-s,cy-Math.abs(y)-s);
      if(p.z>=0)covered+=A;else if(A/(Math.PI*s*s)>.78)safe=false;
      if(d<core+s-2)overlap++;
      for(let k=-2;k<=2;k++){
       const aa=frames[(j+k-1+count)%count].pts[i],bb=frames[(j+k+count)%count].pts[i];
       if((aa.z<0)!==(bb.z<0)){
        for(const t of [0,.25,.5,.75,1]){
         const qx=radius*(a.x*(1-t)+p.x*t),qy=radius*(a.y*(1-t)+p.y*t),sz=s0*(a.p*(1-t)+p.p*t);
         minGap=Math.min(minGap,Math.hypot(qx,qy)-core-sz);
        }
       }
      }
      if(minEdge<2||minGap<2.5)safe=false;
      for(let k=i+1;k<3;k++){const q=f.pts[k];if(Math.hypot(x-q.x*radius,y-q.y*radius)<s+s0*q.p+1)safe=false;}
     }
     if(covered/(Math.PI*core*core)>.52)safe=false;
    }
    if(!safe)continue;
    for(let i=0;i<3&&safe;i++)for(let j=0;j<count;j++){
     const a=frames[(j+count-1)%count].pts[i],b=frames[j].pts[i],c=frames[(j+1)%count].pts[i],u=[b.x-a.x,b.y-a.y],v=[c.x-b.x,c.y-b.y],s=Math.hypot(...u),t=Math.hypot(...v);
     if(!s||!t||Math.atan2(b.x*c.y-b.y*c.x,b.x*c.x+b.y*c.y)<=0||Math.abs(Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]))>.19||Math.max(s/t,t/s)>1.17){safe=false;break}
    }
    if(!safe)continue;
    const path=curve.map(([u,v],k)=>(k?"L":"M")+(100+100*u).toFixed(3)+" "+(100+100*v).toFixed(3)).join(" ")+"Z";
    return {frames,focal,scale,radial:Array(count).fill(radius),path,minGap,minEdge,overlap,power,wiggle};
   }
   return null;
  }
  let grown=expandedOrbit(desired);
  if(!grown)for(const factor of [.97,.94,.90,.85,.80,.75,.70]){grown=expandedOrbit(desired*factor);if(grown)break}
  fitted=grown||old;
  const {frames,focal,scale:targetScale,radial}=fitted,n=frames.length-1;

  const baselineDiameters=frames[0].pts.map(()=>2*side*old.scale);
  frames.forEach((frame,j)=>{
   const r=radial[j%n];
   ringFrames.push({transform:M.ring(frame.o,r,r,focal)+" scale("+ (r/radius).toFixed(7)+")"});
   frame.pts.forEach((p,i)=>series[i].push({z:p.z,transform:"translate(-50%,-50%) translate3d("+(r*p.x).toFixed(3)+"px,"+(r*p.y).toFixed(3)+"px,0) scale("+(targetScale*p.p).toFixed(5)+")"}));
  });
  return {ringFrames,series,baselineDiameters,fit:targetScale/nominalScale,path:fitted.path,growth:targetScale/old.scale,diagnostic:[fitted.minGap,fitted.minEdge,fitted.power,fitted.wiggle,fitted.overlap]};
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
 track.style.border=path?"none":"";
 track.innerHTML=path?'<svg viewBox="0 0 200 200" style="display:block;width:100%;height:100%;overflow:visible" aria-hidden="true"><path d="'+path+'" fill="none" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>':"";
 animations.push(M.animate(track,ringFrames));
 nodes.slice(1).forEach((node,i)=>{
  node.dataset.orbiSatelliteBaseline=String(baselineDiameters[i]);
  node.dataset.orbiSatelliteFit=String(fit);
  node.dataset.orbiSatelliteGrowth=String(growth);
  node.dataset.orbiSatelliteDiagnostic=JSON.stringify(diagnostic);
  animations.push(M.animate(node,series[i].map(({transform})=>({transform}))));
  animations.push(M.depth(node,series[i].map((v,j)=>({offset:j/(series[i].length-1),zIndex:String((v.z<0?1:5)+series.filter(row=>row[j].z<v.z).length)}))));
 });
 M.synchronize(animations,clock);running();
}
function detach(){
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

