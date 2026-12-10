/* Presentation enhancements; keep original React state, data and existing animation scripts. */
(function(){
'use strict';
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
 const nodes=[...tabs.querySelectorAll(':scope > .tab')],w=tabs.clientWidth,h=tabs.clientHeight;if(nodes.length<2||!w||!h)return;
 const mobile=innerWidth<1000,railH=parseFloat(getComputedStyle(tabs).getPropertyValue('--orb-arc-height'))||98;
 const point=t=>{if(mobile){const x=7.5+85*t;return [x,(86.51-160*(x/100)*(1-x/100))/112]}const y=16.1765+67.647*t;return [58.484-(392-328*Math.sqrt(Math.max(0,1-((y*6.8-340)/340)**2)))/4,y]};
 const samples=[{p:point(0),d:0}];for(let i=1;i<=400;i++){const p=point(i/400),last=samples[i-1];samples.push({p,d:last.d+Math.hypot((p[0]-last.p[0])*w/100,(p[1]-last.p[1])*(mobile?railH:h/100))})}
 nodes.forEach((n,i)=>{const d=samples[400].d*i/(nodes.length-1);let k=samples.findIndex(a=>a.d>=d);if(k<0)k=400;const a=samples[Math.max(0,k-1)],b=samples[k],f=b.d===a.d?0:(d-a.d)/(b.d-a.d),x=a.p[0]+f*(b.p[0]-a.p[0]),y=a.p[1]+f*(b.p[1]-a.p[1]);n.style.setProperty(mobile?'--orb-x':'--nav-x',x+'%');n.style.setProperty(mobile?'--orb-y':'--nav-y',mobile?String(y):y+'%')});
}
function hookOrbitalMotion(force=false){
 const tabs=document.querySelector('#root .app>.top .tabs, #admin-navigation.admin-orbit');if(!tabs)return;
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


if(document.body.classList.contains('orbi-admin')){hookOrbitalMotion(true);return;}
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
 function hubIcons(){document.querySelectorAll('.orb-lesson-hub-text,.orb-dash-hub-text').forEach(hub=>{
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
 let x=hubGeometry.x-(g.x+g.width/2-oldX),y=hubGeometry.y-(g.y+g.height/2-oldY)+view.scrollTop;
 // Tablet portrait (600-999px): the library pages put their hub beside the topic list, but the
 // Dashboard stacks its orbit above the cards. Following that off-centre hub pushed the orbit
 // down under the Daily Challenge card and off the left edge, so keep it centred there.
 if(innerWidth<1000&&Math.abs(hubGeometry.x-(vr.left+vr.width/2))>vr.width*.1){x=0;y=0}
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

const activityWorkspace=":has(>.view:is(.game-view,.orb-lesson-detail,.orb-lesson-formulas,.orb-trading-detail,.orb-coding-detail,.orb-trading-library,.orb-coding-library,.orb-lesson-library,.rd-view),>.scrim.orb-exam-session,>.scrim :is(.tip-mock-dots,.tip-mres,.wb-exam-head))";
let lastLibraryInset=null;
function focusedWorkspace(app){return !!app?.matches(activityWorkspace)}
function libraryInset(){
 const app=document.querySelector('#root .app'),view=app?.querySelector(':scope > .view');
 if(!view||innerWidth<1000||focusedWorkspace(app))return;
 const viewport=innerWidth+"x"+innerHeight;
 // The gutter belongs to the persistent workspace, not a route element that
 // React may replace on navigation. Reuse it before the next page paints.
 if(lastLibraryInset?.viewport===viewport&&app.getAnimations?.().some(a=>a.transitionProperty==="padding-left")){
  app.style.setProperty('--orb-library-inset',lastLibraryInset.value);return;
 }
 const tabs=app.querySelector('.top .tabs');if(!tabs)return;
 const buttons=[...tabs.querySelectorAll('.tab')];
 const labelWidth=innerWidth<=1220?75:Math.max(74,Math.min(innerWidth*.08,112));
 const matrix=getComputedStyle(tabs).transform,shift=matrix==="none"?0:new DOMMatrixReadOnly(matrix).m41;
 const right=Math.max(0,...buttons.map(b=>b.getBoundingClientRect().right-shift+labelWidth+24));
 const track=tabs.getBoundingClientRect(),trackEnd=track.left-shift+track.width*.72;
 // Calculate the same centred library width used by the Trading reference
 // probe, even when the current route is still Dashboard.
 const cs=getComputedStyle(app),ar=app.getBoundingClientRect(),pl=parseFloat(cs.paddingLeft),pr=parseFloat(cs.paddingRight);
 const available=app.clientWidth-pl-pr,libraryWidth=Math.min(available,1140);
 const left=view.matches(':has(>.hero)')?ar.left+pl+(available-libraryWidth)/2:view.getBoundingClientRect().left;
 const value=Math.max(0,Math.ceil(Math.max(right,trackEnd)-left+16))+'px';
 lastLibraryInset={viewport,value};
 if(app.style.getPropertyValue('--orb-library-inset')!==value)app.style.setProperty('--orb-library-inset',value);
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
     // Fan the start points round the ring, shifted so the middle pill's line leaves the ring level with it (straight).
     const mid=rects[(rects.length-1)/2|0],shift=rows.length%2?(mid.top+mid.height/2-box.top-cy)/r:0;
     const base=rows.length===1?0:(i/(rows.length-1)*2-1)*Math.PI*.34;
     const angle=Math.asin(Math.max(-.97,Math.min(.97,Math.sin(base)+shift)));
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
const mobileNames=['Dashboard','Trading','Coding','Lessons','Trainers','Games','Firms'];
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
let pending=false;function refresh(){pending=false;nav();mobileDock();hubIcons();hookOrbitalMotion();headerControls();question();dashboard();scrollShell();libraryInset();prepareDashboard();observeFilterShelf();observeLibraryOrbit()}
function schedule(){if(!pending){pending=true;requestAnimationFrame(refresh)}}
const relevant='.app,.view,.orb-exam-session,.top,.tabs,.tab,.orb-lesson-hub-text,.orb-lesson-orbit,.orb-lesson-topic,.fbar,.sec-h,.scrim,.modal,.hero,.rd-mist,.orb-empty-mist';
function relevantNode(n){return n.nodeType===1&&(n.matches(relevant)||!!n.querySelector(relevant))}
new MutationObserver(records=>{if(records.some(r=>r.target.nodeType===1&&(r.type==='attributes'?r.target.matches('.app>.view,.app>.scrim'):r.target.matches('.top,.tabs,.app>.view')||[...r.addedNodes,...r.removedNodes].some(relevantNode))))schedule()}).observe(document.getElementById('root'),{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
window.addEventListener('hashchange',schedule);schedule();
})();
