/* Presentation enhancements; keep original React state, data and existing animation scripts. */
(function(){
'use strict';
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const navArt={"Dashboard":[["M4 19.5a12 12 0 1 1 24 0c0 3.5-2.5 6.5-6 6.5H10c-3.5 0-6-3-6-6.5Z","tint"],["M8.5 17a7.5 7.5 0 0 1 15 0M16 17l4.8-5.2","line"],["M16 14.9a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 1 0 0-4.2Z","solid"],["M11.5 22.5h9","fine"]],"Trading Questions":[["M7.5 6.5v20M16 3.5v21M24.5 8v20.5","fine"],["M5 13a2.5 2.5 0 0 1 2.5-2.5h0A2.5 2.5 0 0 1 10 13v6a2.5 2.5 0 0 1-2.5 2.5h0A2.5 2.5 0 0 1 5 19Z M13.5 9A2.5 2.5 0 0 1 16 6.5h0A2.5 2.5 0 0 1 18.5 9v8a2.5 2.5 0 0 1-2.5 2.5h0a2.5 2.5 0 0 1-2.5-2.5Z M22 16a2.5 2.5 0 0 1 2.5-2.5h0A2.5 2.5 0 0 1 27 16v7a2.5 2.5 0 0 1-2.5 2.5h0A2.5 2.5 0 0 1 22 23Z","tint"]],"Coding Bank":[["M6.5 4.5h19a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3h-19a3 3 0 0 1-3-3v-17a3 3 0 0 1 3-3Z","tint"],["M11 11.5c-1.7 0-2.7 1-2.7 2.5v1c0 1.1-.8 1.8-1.8 1.8 1 0 1.8.7 1.8 1.8v1c0 1.5 1 2.5 2.7 2.5M21 11.5c1.7 0 2.7 1 2.7 2.5v1c0 1.1.8 1.8 1.8 1.8-1 0-1.8.7-1.8 1.8v1c0 1.5-1 2.5-2.7 2.5","line"],["M17.7 12.3 14.3 21.7","line"],["M8 8h.1m3 0h.1","fine"]],"Lessons":[["M16 26C10 22 4.5 24 4.5 18V7.5C10 6 13 8 16 11c3-3 6-5 11.5-3.5V18C27.5 24 22 22 16 26Z","tint"],["M16 11v15M8.5 12.2c2.4 0 4.1.8 5.2 2m-5.2 2.3c2.4 0 4.1.8 5.2 2M23.5 12.2c-2.4 0-4.1.8-5.2 2","fine"],["M22 7v7l-2-1.5-2 1.5V8.2","solid"]],"Trainers":[["M16 7c-1.7-3.3-6.4-3.3-8-.1-3.8.3-5.6 4.6-3.9 7.6C1 18.1 3.2 23 7.2 23.8 8.1 27.5 13.1 29 16 25.3c2.9 3.7 7.9 2.2 8.8-1.5 4-.8 6.2-5.7 3.1-9.3 1.7-3-.1-7.3-3.9-7.6-1.6-3.2-6.3-3.2-8 .1Z","tint"],["M16 7v18.3M8 7c-.3 2.8 1.1 4.6 3.7 5.1M4.1 14.5c2.6-.8 5.2.7 5.8 3.2M7.2 23.8c2.4-.5 3.9-2.3 3.6-4.8M24 7c.3 2.8-1.1 4.6-3.7 5.1M27.9 14.5c-2.6-.8-5.2.7-5.8 3.2M24.8 23.8c-2.4-.5-3.9-2.3-3.6-4.8","line"],["M13 16h.1m6 0h.1","fine"]],"Market Games":[["M9 8.5h14c3.5 0 5.2 3 5.8 6.5l1 5.3c.6 3.2-2.4 4.7-4.7 2.8l-4.5-3.6h-9.2l-4.5 3.6c-2.3 1.9-5.3.4-4.7-2.8l1-5.3C3.8 11.5 5.5 8.5 9 8.5Z","tint"],["M9.5 12v6m-3-3h6","line"],["M22 11.8a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 1 0 0-2.9Zm3.4 3.4a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 1 0 0-2.9Z","solid"],["M13 5.5c1.7-1.2 4.3-1.2 6 0","fine"]],"Firms":[["M12 8V6.5A3 3 0 0 1 15 3.5h2a3 3 0 0 1 3 3V8","line"],["M8 8h16a4.5 4.5 0 0 1 4.5 4.5v11A4.5 4.5 0 0 1 24 28H8a4.5 4.5 0 0 1-4.5-4.5v-11A4.5 4.5 0 0 1 8 8Z","tint"],["M3.5 15.5c7.5 4 17.5 4 25 0","line"],["M14 17.5a1.5 1.5 0 0 1 1.5-1.5h1a1.5 1.5 0 0 1 1.5 1.5v2a1.5 1.5 0 0 1-1.5 1.5h-1a1.5 1.5 0 0 1-1.5-1.5Z","solid"]],"Glossary":[["M7 6.5h12.5c2.8 0 4.5 1.7 4.5 4.5v12c0 2.8-1.7 4.5-4.5 4.5H7c-2.8 0-4.5-1.7-4.5-4.5V11c0-2.8 1.7-4.5 4.5-4.5Z","tint"],["M8.5 10.5h9.5M8.5 15h7M8.5 19.5h5.5","fine"],["M21.5 20.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z","line"],["M24.6 27.6 27.8 30.8","line"],["M5.5 6.5V27","fine"]]};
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
 function glossary(){const g=document.querySelector('.tip-gloss');if(!g)return;
 g.querySelectorAll('dt').forEach((dt,i)=>{if(dt.hasAttribute('data-orb-term'))return;
 dt.setAttribute('data-orb-term','');dt.tabIndex=0;dt.setAttribute('role','button');dt.setAttribute('aria-expanded','false');
 const dd=dt.nextElementSibling;if(dd){dd.id='orb-term-'+i;dt.setAttribute('aria-controls',dd.id)}
 const toggle=()=>dt.setAttribute('aria-expanded',dt.getAttribute('aria-expanded')==='true'?'false':'true');
 dt.addEventListener('click',toggle);dt.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}});
 });
 const row=g.querySelector('.tip-az-row');if(!row||row.querySelector('.orb-letterbar'))return;
 const bar=document.createElement('div');bar.className='orb-letterbar';bar.setAttribute('role','group');bar.setAttribute('aria-label','Jump to glossary letter');
 for(const letter of ['All',...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']){const b=document.createElement('button');b.type='button';b.textContent=letter;b.setAttribute('aria-pressed',letter==='All'?'true':'false');b.disabled=letter!=='All'&&!g.querySelector('#gl-'+letter);
 b.addEventListener('click',()=>{bar.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));const target=letter==='All'?g.querySelector('.tip-gloss-sec'):g.querySelector('#gl-'+letter);target?.scrollIntoView({behavior:reduced()?'auto':'smooth',block:'start'})});bar.append(b);
 }row.append(bar);
}
function question(){document.querySelectorAll('.scrim>.modal:has(.prob)').forEach(m=>{
 const b=m.querySelector('.modal-h button[aria-label="Close"]');if(!b||b.classList.contains('orb-back'))return;b.classList.add('orb-back');b.setAttribute('aria-label','Back to questions');b.title='Back to questions';
 const p=b.querySelector('svg');if(p){p.replaceChildren();const path=document.createElementNS(p.namespaceURI,'path');path.setAttribute('d','M19 12H5m7-7-7 7 7 7');path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','2');p.append(path)}
 });}
function dashboard(){
 const view=document.querySelector('.app .view:has(>.hero)');if(!view)return;
 view.querySelectorAll('.hero .tip-ring svg,.hero .grid4>.stat:nth-child(3)>svg').forEach(svg=>{if(svg.hasAttribute('viewBox'))return;const w=Number(svg.getAttribute('width'))||66,h=Number(svg.getAttribute('height'))||66;svg.setAttribute('viewBox','0 0 '+w+' '+h)});
 const empty=view.querySelector('.orb-empty-mist');
 if(view.querySelector('.rd-mist')){if(empty)empty.remove();return}
 if(empty)return;
 const el=document.createElement('section');el.className='orb-empty-mist';el.setAttribute('aria-label','Mistakes by cause, last 30 days, no recorded mistakes');
 el.innerHTML='<div class="orb-mist-head"><h3>Mistakes by cause</h3><span>Last 30 days · 0 mistakes</span></div>'+['Arithmetic slip','Misread the question','Concept gap','Ran out of time'].map(s=>'<div class="orb-mist-row"><span>'+s+'</span><i></i><b>0</b></div>').join('');
 view.append(el)
}
let lastView=null,lastHash=null;function scrollShell(){const view=document.querySelector('#root .app > .view');if(view!==lastView||location.hash!==lastHash){if(view)view.scrollTop=0;lastView=view;lastHash=location.hash}}
let observedView=null,observedMist=null,observedActions=null,layoutFrame=0;
function measureRightStack(settling=false){
 if(!settling)layoutFrame=0;
 const view=document.querySelector('.app .view:has(>.hero)');
 if(!view)return;
 // Intrinsic grid rows now own layout. Do not shrink text or cards to fit.
 for(const key of ['--orb-dashboard-fit','--orb-right-width','--orb-action-top','--orb-first-row','--orb-second-row','--orb-weak-offset'])view.style.removeProperty(key);
}
function queueRightStack(){if(!layoutFrame)layoutFrame=requestAnimationFrame(()=>measureRightStack())}
const stackObserver=new ResizeObserver(queueRightStack);
function observeRightStack(){
 const view=document.querySelector('.app .view:has(>.hero)');
 const mist=view?.querySelector('.rd-mist,.orb-empty-mist'),actions=view?.querySelector(':scope > .tip-dash2:not(.rd-dash)');
 if(view!==observedView||mist!==observedMist||actions!==observedActions){
   stackObserver.disconnect();observedView=view;observedMist=mist;observedActions=actions;
   [view,mist,actions,view?.querySelector('.rd-daily'),view?.querySelector('.tip-weakcard:not(.rd-mist)')].filter(Boolean).forEach(el=>stackObserver.observe(el));
 }
 queueRightStack();
}
window.addEventListener('resize',queueRightStack);
// Gate the first visible frame on a settled layout. A fresh hero is initially
// hidden by CSS, so neither the full-size frame nor the intermediate grid is painted.
let presentedHero=null,readyFrame=0;
function prepareDashboard(){
 const view=document.querySelector('#root .app>.view:has(>.hero)');
 const hero=view?.querySelector(':scope > .hero');
 if(hero===presentedHero)return;
 if(readyFrame){cancelAnimationFrame(readyFrame);readyFrame=0}
 if(presentedHero)presentedHero.removeAttribute('data-orb-ready');
 presentedHero=hero||null;
 if(!hero)return;
 hero.removeAttribute('data-orb-ready');
 if(innerWidth<1000){hero.setAttribute('data-orb-ready','');return}
 if(layoutFrame){cancelAnimationFrame(layoutFrame);layoutFrame=0}
 const settle=()=>{for(let i=0;i<3;i++)measureRightStack(true)};
 const signature=()=>{
   const nodes=[hero,view.querySelector('.hero .grid4>.stat'),view.querySelector('.rd-daily'),view.querySelector('.tip-weakcard:not(.rd-mist)')].filter(Boolean);
   return [view.style.getPropertyValue('--orb-dashboard-fit'),...nodes.flatMap(el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(n=>Math.round(n*4)/4)})].join('|');
 };
 settle();
 let last=signature(),stable=0,frames=0;
 function reveal(){
   readyFrame=0;
   if(presentedHero!==hero||!hero.isConnected||!view.contains(hero))return;
   settle();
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
function animateNavigation(tabs){
 const state=navMotionStates.get(tabs),active=tabs.querySelector('.tab.on');
 if(!state||!active)return;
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
   if(mobile){const correction=(startY-curveY(startX))*(1-q)+(y-curveY(x))*q;return {left:xx+'%',top:(curveY(xx)+correction)+'%',opacity};}
   const correction=(startX-ellipseX(startY))*(1-q)+(x-ellipseX(y))*q;
   return {left:(ellipseX(yy)+correction)+'%',top:yy+'%',opacity};
 });
 const animation=halo.animate(frames,{duration:Math.min(620,320+Math.abs(y-startY)*4),easing:'cubic-bezier(.25,.75,.25,1)'});
 state.animation=animation;
 animation.onfinish=()=>{if(state.animation===animation)state.animation=null;};
}
function hookOrbitalMotion(){
 const tabs=document.querySelector('#root .app>.top .tabs');if(!tabs)return;
 if(!navMotionStates.has(tabs)){
   const halo=document.createElement('span');halo.className='orb-nav-halo';halo.setAttribute('aria-hidden','true');tabs.appendChild(halo);
   const state={halo,active:null,x:0,y:0,animation:null};navMotionStates.set(tabs,state);
   state.observer=new MutationObserver(()=>animateNavigation(tabs));
   state.observer.observe(tabs,{attributes:true,attributeFilter:['class'],subtree:true,childList:true});
 }
 animateNavigation(tabs);
}
window.addEventListener('resize',hookOrbitalMotion);

function libraryInset(){
 const view=document.querySelector('#root .app>.view:not(:has(>.hero))');
 if(!view||innerWidth<1000)return;
 const buttons=[...document.querySelectorAll('#root .app>.top .tabs .tab')];
 const right=Math.max(0,...buttons.map(b=>{const r=b.getBoundingClientRect(),p=getComputedStyle(b,'::after');return r.right+(parseFloat(p.width)||0)+(parseFloat(p.paddingLeft)||0)+(parseFloat(p.paddingRight)||0)}));
 const track=document.querySelector('#root .app>.top .tabs').getBoundingClientRect();
 const trackEnd=track.left+track.width*.72;
 const inset=Math.max(0,Math.ceil(Math.max(right,trackEnd)-view.getBoundingClientRect().left+16));
 const value=inset+'px';if(view.style.getPropertyValue('--orb-library-inset')!==value)view.style.setProperty('--orb-library-inset',value);
}
window.addEventListener('resize',libraryInset);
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
 }
 queueFilterShelf();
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
 svg.setAttribute('viewBox','0 0 '+box.width+' '+box.height);
 const ns='http://www.w3.org/2000/svg';
 let defs=svg.querySelector('defs');if(!defs){defs=document.createElementNS(ns,'defs');svg.prepend(defs)}
 let gradient=defs.querySelector('linearGradient');
 if(!gradient){gradient=document.createElementNS(ns,'linearGradient');gradient.id='orb-practice-line';defs.append(gradient);for(const [offset,opacity] of [['0%',.33],['55%',.8],['100%',.5]]){const stop=document.createElementNS(ns,'stop');stop.setAttribute('offset',offset);stop.setAttribute('stop-color','currentColor');stop.setAttribute('stop-opacity',opacity);gradient.append(stop)}}
 const first=rows[0].getBoundingClientRect(),stacked=first.top>=h.bottom-4;
 gradient.setAttribute('gradientUnits','userSpaceOnUse');
 gradient.setAttribute('x1',stacked?cx-r*.6:cx+r*.48);gradient.setAttribute('x2',first.left-box.left+2);
 gradient.setAttribute('y1',stacked?cy:0);gradient.setAttribute('y2',stacked?first.top-box.top+first.height/2:0);
 const paths=[...svg.querySelectorAll('path')];
 rows.forEach((row,i)=>{
   const b=row.getBoundingClientRect(),ex=b.left-box.left+3,ey=b.top+b.height/2-box.top;
   const path=paths[i];if(!path)return;
   if(stacked){
     // One orbital spine links the hub to the list. Branches terminate at
     // card centres instead of a bundle of overlapping lines.
     const lane=Math.max(3,ex-14),last=rows[rows.length-1].getBoundingClientRect(),lastY=last.top+last.height/2-box.top;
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
 }
 if(map)queueLibraryOrbit();
}
window.addEventListener('resize',queueLibraryOrbit);

/* Keep the original eight tabs on the horizontal orbital rail. */
const mobileNames=['Home','Trading','Coding','Lessons','Trainers','Games','Firms','Glossary'];
function mobileDock(){
 const tabs=document.querySelector('#root .app>.top .tabs');if(!tabs)return;
 [...tabs.querySelectorAll('.tab')].forEach((b,i)=>{if(b.dataset.mobileLabel!==mobileNames[i])b.dataset.mobileLabel=mobileNames[i]});
}
let pending=false;function refresh(){pending=false;nav();mobileDock();hubIcons();hookOrbitalMotion();headerControls();glossary();question();dashboard();scrollShell();observeRightStack();prepareDashboard();libraryInset();observeLibraryOrbit()}
function schedule(){if(!pending){pending=true;requestAnimationFrame(refresh)}}
new MutationObserver(schedule).observe(document.getElementById('root'),{childList:true,subtree:true});schedule();
})();

/* Experimental firm orbit: presentation only; React owns every firm card,
   filter, favourite and guide action. No cloned cards or alternate data. */
(function(){
"use strict";
const root=document.getElementById("root");if(!root)return;
let enabled=false,offset=0,host=null,stage=null,controls=null,frame=0,signature="";
let motionFrame=0,geometry=null,phase=-Math.PI/2,orbitTime=0,lastTick=0,paused=false,holdUntil=0;
const cardSelector=":scope > .rd-card";
const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const make=(tag,cls,txt)=>{const e=document.createElement(tag);e.className=cls;if(txt)e.textContent=txt;return e};
const button=(cls,txt,label)=>{const b=make("button",cls,txt);b.type="button";if(label)b.setAttribute("aria-label",label);return b};
function stopMotion(){cancelAnimationFrame(motionFrame);motionFrame=0;geometry=null;lastTick=0}
function clearCards(grid){
 stopMotion();
 if(!grid)return;
 grid.removeAttribute("data-firm-orbit");
 grid.querySelectorAll(cardSelector).forEach(c=>{c.removeAttribute("data-orbit-visible");c.style.removeProperty("--firm-x");c.style.removeProperty("--firm-y");c.style.removeProperty("--firm-w");c.style.removeProperty("--firm-scale");c.style.removeProperty("--firm-depth");c.style.removeProperty("--firm-alpha");c.style.removeProperty("--firm-rx");c.style.removeProperty("--firm-ry");c.style.removeProperty("--firm-rz")});
 grid.style.removeProperty("--firm-stage-height");
}
function teardown(){
 clearCards(stage);controls?.remove();stage?.querySelector(":scope > .firm-orbit-decor")?.remove();
 host=null;stage=null;controls=null;signature="";
}
function schedule(){if(!frame)frame=requestAnimationFrame(refresh)}
function layout(){
 if(!stage||!enabled)return;
 const cards=[...stage.querySelectorAll(cardSelector)],n=cards.length;
 const width=stage.clientWidth;if(!width)return;
 if(!n){clearCards(stage);stage.querySelector(":scope > .firm-orbit-decor")?.remove();signature="";return}
 const wide=width>=780,medium=width>=500,slots=Math.min(n,wide?5:medium?3:1);
 const w=Math.min(wide?Math.floor(width*.26):medium?Math.floor(width*.39):Math.floor(width*.72),350);
 offset=((offset%n)+n)%n;
 const sig=[width,offset,n,slots,...cards.map(c=>c.querySelector("h3")?.textContent||c.textContent.slice(0,80))].join("|");
 if(sig===signature&&cards.every(c=>c.hasAttribute("data-orbit-visible")))return;signature=sig;
 stage.setAttribute("data-firm-orbit","");
 for(const c of cards){c.style.setProperty("--firm-w",w+"px");c.setAttribute("data-orbit-visible","false")}
 // Measure real card heights instead of clipping existing text or actions.
 const visible=Array.from({length:slots},(_,i)=>cards[(offset+i)%n]);
 for(const c of visible)c.setAttribute("data-orbit-visible","true");
 const h=Math.max(190,...cards.map(c=>c.offsetHeight)),hub=wide?Math.min(224,Math.round(width*.23)):medium?146:124;
 const height=wide?Math.ceil(3.2*h+hub+64):Math.ceil(2.4*h+hub+132);
 stage.style.setProperty("--firm-stage-height",height+"px");
 const cx=width/2,cy=(height-58)/2;
 const decor=stage.querySelector(":scope > .firm-orbit-decor");
 decor.style.setProperty("--firm-hub-size",hub+"px");decor.style.setProperty("--firm-hub-y",cy+"px");
 const svg=decor.querySelector("svg");svg.setAttribute("viewBox","0 0 "+width+" "+height);
 const ns="http://www.w3.org/2000/svg",shape=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e};
 const rx=Math.max(22,(width-w)/2-12),ry=Math.max(45,(height-h-58)/2-16);
 // The orbit is a circle in 3D space, viewed through a perspective camera.
 const paths=[shape("path",{fill:"none",stroke:"currentColor","stroke-opacity":".42","stroke-width":"1.3"}),shape("path",{fill:"none",stroke:"currentColor","stroke-opacity":".20","stroke-dasharray":"3 7"})];
 svg.replaceChildren(...paths);
 geometry={visible,cx,cy,rx,ry,paths,w,h};
 decor.querySelector(".firm-orbit-count").textContent=String(n);
 paintOrbit();
 if(!motionFrame)motionFrame=requestAnimationFrame(tickOrbit);
 const status=decor.querySelector(".firm-orbit-status");status.textContent=slots+" of "+n+" firms · "+(offset+1)+"/"+n;
 decor.querySelectorAll("button:not(.firm-orbit-pause)").forEach(b=>b.disabled=n<=slots);
}
function paintOrbit(){
 if(!geometry)return;
 const {visible,cx,cy,rx,ry,paths,w,h}=geometry;
 // Independent pitch, yaw and roll continuously change the plane in XYZ space.
 // A perspective divide, rather than a sinusoidal size approximation, gives
 // genuine foreshortening and front/back movement.
 const t=orbitTime/1000;
 const pitch=.64+.58*Math.sin(t*Math.PI*2/19);
 const yaw=.70*Math.sin(t*Math.PI*2/27+0.4);
 const roll=.24*Math.sin(t*Math.PI*2/33);
 const cp=Math.cos(pitch),sp=Math.sin(pitch),cyaw=Math.cos(yaw),syaw=Math.sin(yaw),cr=Math.cos(roll),sr=Math.sin(roll);
 const focal=3.4, norm=1.32;
 function project(theta,radius=1){
  const a=Math.cos(theta)*radius,b=Math.sin(theta)*radius;
  const x=a,y=b*cp,z=b*sp;
  const xx=x*cyaw+z*syaw,zz=z*cyaw-x*syaw;
  const xxx=xx*cr-y*sr,yyy=xx*sr+y*cr;
  const perspective=focal/(focal-zz);
  return {x:cx+rx*xxx*perspective/norm,y:cy+ry*yyy*perspective/norm,z:zz,scale:perspective*.86};
 }
 // Render the orbital tracks from exactly the same 3D transform as the cards.
 for(let i=0;i<paths.length;i++){
  let d="";
  for(let j=0;j<=72;j++){
   const p=project(j*Math.PI*2/72,i===0?1:.82);
   d+=(j?"L":"M")+p.x.toFixed(1)+" "+p.y.toFixed(1);
  }
  paths[i].setAttribute("d",d+"Z");
 }
 const points=visible.map((card,i)=>{
  const theta=phase+i*Math.PI*2/visible.length;
  return {card,theta,...project(theta)};
 });
 const sorted=[...points].sort((a,b)=>a.z-b.z);
 points.forEach(p=>{
  const {card,theta,z,scale}=p;
  // Keep the whole card inside the viewport, including its perspective size.
  const x=Math.max(w*scale/2+8,Math.min(cx*2-w*scale/2-8,p.x));
  const y=Math.max(h*scale/2+8,Math.min(cy*2-h*scale/2-8,p.y));
  card.style.setProperty("--firm-x",x.toFixed(2)+"px");
  card.style.setProperty("--firm-y",y.toFixed(2)+"px");
  card.style.setProperty("--firm-scale",scale.toFixed(3));
  card.style.setProperty("--firm-depth",String(z<0?1+sorted.indexOf(p):12+sorted.indexOf(p)));
  card.style.setProperty("--firm-alpha",String(.90+.10*(z+1)/2));
  // Cards themselves bank about both axes as they orbit. They never turn
  // completely edge-on, so existing labels and buttons stay usable.
  card.style.setProperty("--firm-rx",(Math.sin(theta)*pitch*23).toFixed(2)+"deg");
  card.style.setProperty("--firm-ry",(Math.cos(theta)*26+yaw*16).toFixed(2)+"deg");
  card.style.setProperty("--firm-rz",(roll*19+Math.cos(theta)*4).toFixed(2)+"deg");
 });
}
function tickOrbit(now){
 motionFrame=0;
 if(!stage?.isConnected||!enabled||!geometry){stopMotion();return}
 const dt=lastTick?Math.min(50,now-lastTick):0;lastTick=now;
 if(!paused&&!reduced()&&!document.hidden&&now>holdUntil&&!stage.querySelector(".rd-card:focus-within")&&!stage.querySelector(".rd-card:hover")){
  orbitTime+=dt;phase=(phase+dt*Math.PI*2/32000)%(Math.PI*2);paintOrbit();
 }
 motionFrame=requestAnimationFrame(tickOrbit);
}
function install(grid){
 stage=grid;signature="";paused=false;
 const d=make("div","firm-orbit-decor");d.setAttribute("aria-label","Firm orbit controls");
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("aria-hidden","true");d.append(svg);
 const hub=make("div","firm-orbit-hub");hub.append(make("span","firm-orbit-mark"),make("b","firm-orbit-count","0"),make("span","firm-orbit-label","Trading firms"));d.append(hub);
 const nav=make("div","firm-orbit-controls");
 const prev=button("firm-orbit-arrow","‹","Previous firms"),next=button("firm-orbit-arrow","›","Next firms");
 const status=make("span","firm-orbit-status");status.setAttribute("aria-live","polite");
 const pause=button("firm-orbit-arrow firm-orbit-pause","Ⅱ","Pause orbit");pause.setAttribute("aria-pressed","false");
 pause.onclick=()=>{paused=!paused;pause.textContent=paused?"▶":"Ⅱ";pause.setAttribute("aria-label",paused?"Resume orbit":"Pause orbit");pause.setAttribute("aria-pressed",String(paused))};
 const move=dir=>{offset+=dir;holdUntil=performance.now()+1200;signature="";layout()};
 prev.onclick=()=>move(-1);next.onclick=()=>move(1);
 nav.append(prev,status,next,pause);d.append(nav);grid.append(d);
}
function refresh(){
 frame=0;
 const view=root.querySelector(".app > .view.rd-view:has(> .rd-head)");
 const grid=view?.querySelector(":scope > .rd-cards");
 if(!view){if(host)teardown();return}
 if(host!==view){teardown();host=view}
 if(!controls||!controls.isConnected){
  controls=make("div","firm-orbit-tabs");controls.setAttribute("role","group");controls.setAttribute("aria-label","Firm display");
  const normal=button("firm-orbit-tab","Firms"),test=button("firm-orbit-tab","Orbit Test");
  test.append(make("small","","Experimental"));
  const set=v=>{enabled=v;offset=0;signature="";refresh()};
  normal.onclick=()=>set(false);test.onclick=()=>set(true);
  controls.append(normal,test);view.querySelector(":scope > .rd-head").after(controls);
 }
 controls.children[0].setAttribute("aria-pressed",String(!enabled));
 controls.children[1].setAttribute("aria-pressed",String(enabled));
 if(stage!==grid){clearCards(stage);stage?.querySelector(":scope > .firm-orbit-decor")?.remove();stage=null;signature=""}
 if(!grid)return;
 if(!enabled){clearCards(grid);grid.querySelector(":scope > .firm-orbit-decor")?.remove();stage=null;return}
 if(!grid.querySelector(cardSelector)){clearCards(grid);grid.querySelector(":scope > .firm-orbit-decor")?.remove();signature="";return}
 if(!grid.querySelector(":scope > .firm-orbit-decor"))install(grid);
 layout();
}
root.addEventListener("pointerdown",e=>{if(stage?.contains(e.target)&&e.target.closest(".rd-card"))holdUntil=performance.now()+5000},true);
new MutationObserver(schedule).observe(root,{childList:true,subtree:true});
window.addEventListener("resize",()=>{signature="";schedule()});
schedule();
})();


/* Dashboard 3D orbit: project the existing live KPI satellites, never clone
   their contents. The hub remains stationary and the layout stays bounded. */
(function(){
"use strict";
const root=document.getElementById("root");if(!root)return;
const selector=".app > .view:has(> .hero) .hero .grid4";
const media=matchMedia("(prefers-reduced-motion: reduce)");
let grid=null,track=null,raf=0,last=0,time=0,box=null;
const ns="http://www.w3.org/2000/svg";
const observer=new ResizeObserver(measure);
function measure(){
 if(!grid)return;
 const nodes=[...grid.querySelectorAll(":scope > .stat")];
 if(nodes.length!==4){box=null;return}
 const w=grid.clientWidth,h=grid.clientHeight;
 if(!w||!h){box=null;return}
 const core=nodes[0].offsetWidth/2,side=Math.max(...nodes.slice(1).map(n=>Math.max(n.offsetWidth,n.offsetHeight)))/2;
 if(!core||!side){box=null;return}
 box={w,h,core,side,nodes};
 track.setAttribute("viewBox","0 0 "+w+" "+h);
 draw();
}
function draw(){
 if(!box||!grid)return;
 const {w,h,core,side,nodes}=box,cx=w/2,cy=h/2,D=Math.min(w,h),gap=Math.max(2,D*.008);
 const t=time/1000,phase=-Math.PI/2+t*Math.PI*2/32;
 const pitch=.48+.32*Math.sin(t*Math.PI*2/19);
 const yaw=.43*Math.sin(t*Math.PI*2/27+.4);
 const roll=.20*Math.sin(t*Math.PI*2/33);
 const cp=Math.cos(pitch),sp=Math.sin(pitch),cyaw=Math.cos(yaw),syaw=Math.sin(yaw),cr=Math.cos(roll),sr=Math.sin(roll);
 function project(theta){
  const a=Math.cos(theta),b=Math.sin(theta),x=a,y=b*cp,z=b*sp;
  const xx=x*cyaw+z*syaw,zz=z*cyaw-x*syaw;
  const px=xx*cr-y*sr,py=xx*sr+y*cr;
  const perspective=3.8/(3.8-zz);
  const len=Math.hypot(px,py)||1,ux=px/len,uy=py/len;
  const edge=Math.min(Math.abs(ux)>1e-5?cx/Math.abs(ux):Infinity,Math.abs(uy)>1e-5?cy/Math.abs(uy):Infinity);
  // Preserve legibility and the original hub diameter. Reserve the full
  // satellite radius plus a small gap at both the hub and the outer edge.
  const scale=Math.max(.55,Math.min(1.03,.91*perspective,(edge-core-2*gap)/(2*side)));
  const lo=core+side*scale+gap;
  const hi=edge-side*scale-gap;
  const radius=Math.max(lo,Math.min(hi,D*.37*len*perspective));
  return {x:radius*ux,y:radius*uy,z:zz,scale};
 }
 let d="";
 for(let i=0;i<=64;i++){
  const p=project(i*Math.PI*2/64);
  d+=(i?"L":"M")+(cx+p.x).toFixed(2)+" "+(cy+p.y).toFixed(2);
 }
 track.firstElementChild.setAttribute("d",d+"Z");
 const points=nodes.slice(1).map((node,i)=>({node,...project(phase+i*Math.PI*2/3)}));
 const order=[...points].sort((a,b)=>a.z-b.z);
 for(const p of points){
  p.node.style.setProperty("--dash-orbit-x",p.x.toFixed(2)+"px");
  p.node.style.setProperty("--dash-orbit-y",p.y.toFixed(2)+"px");
  p.node.style.setProperty("--dash-orbit-scale",p.scale.toFixed(4));
  p.node.style.setProperty("--dash-orbit-depth",String(p.z<0?2:5+order.indexOf(p)));
  p.node.style.setProperty("--dash-orbit-rx",(p.y/D*pitch*32).toFixed(2)+"deg");
  p.node.style.setProperty("--dash-orbit-ry",(p.x/D*32+yaw*8).toFixed(2)+"deg");
 }
}
function tick(now){
 raf=0;
 if(!grid?.isConnected||media.matches){last=0;return}
 const dt=last?Math.min(50,now-last):0;last=now;
 if(!document.hidden&&!grid.matches(":focus-within")){time+=dt;draw()}
 raf=requestAnimationFrame(tick);
}
function detach(){
 cancelAnimationFrame(raf);raf=0;last=0;observer.disconnect();
 if(grid){grid.removeAttribute("data-dashboard-3d");for(const node of grid.querySelectorAll(":scope > .stat"))for(const k of ["x","y","scale","depth","rx","ry"])node.style.removeProperty("--dash-orbit-"+k)}
 track?.remove();track=null;grid=null;box=null;
}
function sync(){
 const next=root.querySelector(selector);
 if(next===grid&&(!grid||track?.isConnected))return;
 detach();if(!next||media.matches)return;
 grid=next;time=0;
 track=document.createElementNS(ns,"svg");track.setAttribute("class","dash-orbit-track");track.setAttribute("aria-hidden","true");
 const path=document.createElementNS(ns,"path");path.setAttribute("fill","none");path.setAttribute("stroke","currentColor");path.setAttribute("stroke-width","1.2");path.setAttribute("vector-effect","non-scaling-stroke");track.append(path);
 grid.append(track);grid.setAttribute("data-dashboard-3d","");
 observer.observe(grid);measure();raf=requestAnimationFrame(tick);
}
new MutationObserver(sync).observe(root,{childList:true,subtree:true});
media.addEventListener?.("change",()=>{detach();sync()});
window.addEventListener("resize",measure,{passive:true});
sync();
})();
