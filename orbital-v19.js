/* Presentation enhancements; keep original React state, data and existing animation scripts. */
(function(){
'use strict';
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const icons={Dashboard:'M3 10 12 3l9 7v10h-6v-6H9v6H3z','Trading Questions':'M5 19V9m7 10V4m7 15v-6','Coding Bank':'m8 6-6 6 6 6m8-12 6 6-6 6','Lessons':'m3 7 9-4 9 4-9 4-9-4zm0 5 9 4 9-4m-18 5 9 4 9-4','Trainers':'M3 8v8m4-11v14m10-14v14m4-11v8M7 12h10','Market Games':'M6 8h12l3 9-2 2-5-4h-4l-5 4-2-2zM7 10v4m-2-2h4m7-1h.1m2 2h.1','Firms':'M3 21h18M5 21V8l7-5 7 5v13M9 10h1m4 0h1m-6 4h1m4 0h1','Glossary':'M12 5v15M3 4c4-1 7 0 9 2 2-2 5-3 9-2v15c-4-1-7 0-9 2-2-2-5-3-9-2z'};
function nav(){document.querySelectorAll('.top .tabs .tab').forEach(b=>{
 const label=b.textContent.trim();if(!icons[label])return;if(b.getAttribute('aria-label')!==label)b.setAttribute('aria-label',label);if(b.title!==label)b.title=label;if(b.querySelector('svg'))return;
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',icons[label]);svg.append(p);b.prepend(svg);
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
 if(!view||innerWidth<1000)return;
 const mist=view.querySelector('.rd-mist,.orb-empty-mist'),actions=view.querySelector(':scope > .tip-dash2:not(.rd-dash)'),weak=view.querySelector(':scope > .tip-weakcard:not(.rd-mist)');
 if(!mist||!actions||!weak)return;
 const m=mist.getBoundingClientRect(),v=view.getBoundingClientRect();
 const scale=Number(view.style.getPropertyValue('--orb-dashboard-fit'))||1;
 const next=Math.ceil((m.bottom-v.top)/scale+Math.max(16,m.width/scale*.09));
 const rightWidth=(m.width/scale)+'px';if(view.style.getPropertyValue('--orb-right-width')!==rightWidth)view.style.setProperty('--orb-right-width',rightWidth);
 const aTop=next+'px';
 if(view.style.getPropertyValue('--orb-action-top')!==aTop)view.style.setProperty('--orb-action-top',aTop);
 const hero=view.querySelector('.hero'),grid=hero?.querySelector('.grid4'),main=grid?.querySelector('.stat'),daily=view.querySelector('.rd-daily');
 if(!hero||!grid||!main||!daily)return;
 const g=grid.getBoundingClientRect(),c=main.getBoundingClientRect(),hr=hero.getBoundingClientRect();
 const first=Math.ceil(Math.max(g.bottom-hr.top,c.bottom-hr.top)/scale+8);
 const set=(k,n)=>{const value=n+'px';if(view.style.getPropertyValue(k)!==value)view.style.setProperty(k,value)};
 set('--orb-first-row',first);
 const d=daily.getBoundingClientRect(),a=actions.getBoundingClientRect();
 const margin=parseFloat(getComputedStyle(daily).marginTop)||0;
 const second=Math.ceil(Math.max(d.height/scale+margin,(a.bottom-d.top)/scale+margin+12));
 set('--orb-second-row',second);
 view.style.removeProperty('--orb-weak-offset');
 // Fit the entire visible dashboard into the stationary viewport without
 // changing circle diameter ratios or changing the shared sidebar geometry.
 const visible=[hero,daily,mist,actions,weak,view.querySelector('.rd-dcard')].filter(el=>el&&el.getClientRects().length&&getComputedStyle(el).display!=='none');
 const bottom=Math.max(...visible.map(el=>el.getBoundingClientRect().bottom));
 const natural=(bottom-v.top)/scale;
 const available=view.clientHeight-4;
 const fit=Math.min(1,available/Math.max(1,natural));
 const nextFit=Math.floor(fit*10000)/10000;
 if(Math.abs(nextFit-scale)>.001){view.style.setProperty('--orb-dashboard-fit',String(nextFit));if(!settling)queueRightStack();}
 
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
 const x=active.offsetLeft/tabs.clientWidth*100,y=active.offsetTop/tabs.clientHeight*100;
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
 if(!prev||prev===active||reduced()||innerWidth<1000||!halo.animate||!Number.isFinite(startY))return;
 const ellipseX=v=>(392-328*Math.sqrt(Math.max(0,1-((v*6.8-340)/340)**2)))/4;
 const frames=Array.from({length:25},(_,i)=>{
   const q=i/24,yy=startY+(y-startY)*q;
   const correction=(startX-ellipseX(startY))*(1-q)+(x-ellipseX(y))*q;
   return {left:(ellipseX(yy)+correction)+'%',top:yy+'%',opacity:i===24?0:i===0?.45:Math.min(1,(1-q)*5)};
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
 const controls=[...top.children].filter(el=>!el.matches('.brand,.tabs')&&(el.matches('button,.theme-dd')||el.querySelector('button')));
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
let pending=false;function refresh(){pending=false;nav();hookOrbitalMotion();headerControls();glossary();question();dashboard();scrollShell();observeRightStack();prepareDashboard();libraryInset()}
function schedule(){if(!pending){pending=true;requestAnimationFrame(refresh)}}
new MutationObserver(schedule).observe(document.getElementById('root'),{childList:true,subtree:true});schedule();
})();