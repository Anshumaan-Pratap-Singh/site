/* Shared by the authenticated workspace and public demo. No polling or per-tick work. */
(function(){
  'use strict';
  if(window.OrbiGameFit)return;
  window.OrbiGameFit=true;
  // The scoped Android bridge is installed at document start. Keep controls
  // clear of system bars even before the first native inset callback.
  if(window.WBAndroid)document.documentElement.setAttribute('data-orbi-native-practice','');
  const doc=document,root=doc.documentElement,selector='.playing-view > .oa-stage';
  let stage=null,view=null,scrollBox=null,raf=0,fit=1,stableStage=false,stableGeometry='';
  const useZoom=typeof CSS!=='undefined'&&CSS.supports('zoom','0.9');
  const vv=window.visualViewport;
  const phoneWorkspace=matchMedia('(max-width:699px), (max-width:999px) and (max-height:499px) and (orientation:landscape)');
  const coarse=matchMedia('(pointer: coarse)');
  const fine=matchMedia('(pointer: fine) and (hover: hover)');
  const listeners=new Set();
  let hardwareSeen=false,touchRequested=false,needsPad;
  const touchCapable=()=>navigator.maxTouchPoints>0||coarse.matches;
  const updateInput=()=>{
    const next=touchCapable()&&(touchRequested||!fine.matches&&!hardwareSeen);
    root.toggleAttribute('data-orbi-hardware-keyboard',!next);
    if(next!==needsPad){needsPad=next;listeners.forEach(fn=>fn(next));queue();}
  };
  // React numeric inputs and Mental Math subscribe to the same state. A touch
  // event never overrides a detected keyboard. Media queries alone cannot
  // tell whether a tablet has a physical keyboard connected.
  window.OrbiInputMode={
    needsPad:()=>needsPad??touchCapable(),
    subscribe(fn){listeners.add(fn);fn(needsPad??touchCapable());return()=>listeners.delete(fn);}
  };
  function hardware(e){
    if(!e.isTrusted||e.isComposing||typeof e.key!=='string'||e.key==='Unidentified'||e.key==='Process'||e.key==='Dead')return;
    if(e.key.length!==1&&!['Enter','Backspace','Delete','Escape','Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    if(e.target instanceof Element && e.target.closest('.mt-pad'))return;
    if(touchCapable()&&e.target instanceof HTMLInputElement&&e.target.inputMode!=='none'&&e.key!=='Escape'&&e.key!=='Tab')return;
    if(!hardwareSeen||touchRequested){hardwareSeen=true;touchRequested=false;updateInput();}
  }
  window.addEventListener('keydown',hardware,true);
  // A deliberate touch on a Mental Math answer restores the on-screen pad
  // after a physical keyboard is disconnected. Typing hides it again.
  doc.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&e.target instanceof Element&&e.target.closest('.playing-view .mt-ans')){touchRequested=true;hardwareSeen=false;updateInput();}},true);
  coarse.addEventListener?.('change',updateInput);
  fine.addEventListener?.('change',updateInput);
  updateInput();
  function queue(){if(!raf)raf=requestAnimationFrame(measure);}
  const sizes=new WeakMap();
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{let changed=false;for(const e of entries){const w=e.contentRect.width,h=e.contentRect.height,old=sizes.get(e.target);if(!old||Math.abs(old[0]-w)>1||Math.abs(old[1]-h)>1){sizes.set(e.target,[w,h]);changed=true;}}if(changed)queue();}):null;
  function sync(){
    const next=[...doc.querySelectorAll(selector)].find(el=>el.getClientRects().length&&el.closest('[hidden],[aria-hidden="true"],[inert]')===null);
    if(next===stage)return;
    if(stage){stage.style.removeProperty('--orbi-stage-fit');stage.style.removeProperty('--orbi-stage-collapse');stage.removeAttribute('data-orbi-transform-fit');stage.style.removeProperty('--orbi-stage-height');stage.style.removeProperty('--orbi-stage-room');stage.removeAttribute('data-orbi-stable-stage');}
    ro?.disconnect();stage=next||null;view=stage?.closest('.playing-view')||null;
    scrollBox=view?.closest('#root')?view:view?.closest('.orbi-public-pane')||view?.closest('.orbi-public-scroll')||null;
    fit=1;stableGeometry='';
    stableStage=!!stage&&(stage.matches('.mt-stage')||!!stage.querySelector(':scope > .oa-body > .oa-q'));
    if(stage){
      stage.toggleAttribute('data-orbi-stable-stage',stableStage);
      // A trainer's question nodes are replaced on every answer. Observe only
      // its viewport, not the changing content, to avoid a resize feedback loop.
      const targets=stableStage?[view,scrollBox]:[stage,view,scrollBox,stage.querySelector('.oa-body'),...stage.querySelectorAll('.oa-body > *')];
      [...new Set(targets.filter(Boolean))].forEach(el=>ro?.observe(el));queue();
    }
  }
  function measure(){
    raf=0;sync();
    if(!stage||!view||!stage.isConnected)return;
    // Phone layout uses native flow, not measurement-driven scaling. Avoid
    // forcing layout on timer-driven updates or reacting to its own resize.
    if(phoneWorkspace.matches){
      stableGeometry='';
      stage.style.removeProperty('--orbi-stage-fit');
      stage.style.removeProperty('--orbi-stage-collapse');
      stage.style.removeProperty('--orbi-stage-height');
      stage.style.removeProperty('--orbi-stage-room');
      stage.removeAttribute('data-orbi-transform-fit');
      return;
    }
    // Keep the same zoom, stage height and spacing throughout a drill. Only
    // refit on actual viewport/container or input-mode changes.
    const geometry=stableStage?[view.offsetWidth,view.offsetHeight,scrollBox?.offsetWidth,scrollBox?.offsetHeight,Math.round(vv?.width??innerWidth),Math.round(vv?.height??innerHeight),Math.round(vv?.offsetTop??0),root.dataset.size,needsPad].join(':'):'';
    if(stableStage&&geometry===stableGeometry)return;
    stage.setAttribute('data-orbi-measuring','');
    const r=stage.getBoundingClientRect(),box=scrollBox?.getBoundingClientRect();
    const bottom=Math.min(vv?vv.offsetTop+vv.height:innerHeight,box?.bottom??innerHeight);
    const pad=scrollBox?parseFloat(getComputedStyle(scrollBox).paddingBottom)||0:8;
    const available=Math.floor(bottom-r.top-(scrollBox?.scrollTop||0)-pad-5);
    const natural=Math.ceil(Math.max(r.height,stage.scrollHeight,stage.offsetHeight));
    if(available<=0||!natural||!r.width){stage.removeAttribute('data-orbi-measuring');return;}
    const compact=false;
    // Phone controls and text must stay at their designed size. Compact CSS
    // fits short questions; intrinsically longer ones use the existing scrollport.
    fit=compact?1:Math.max(.05,Math.min(1,Math.floor(available/natural*1000)/1000));
    const set=(k,v)=>{if(stage.style.getPropertyValue(k)!==v)stage.style.setProperty(k,v);};
    const apply=room=>{
      const h=compact?Math.max(natural,available):Math.floor(available/fit);
      set('--orbi-stage-fit',String(fit));set('--orbi-stage-height',h+'px');set('--orbi-stage-room',room+'px');
      if(!useZoom){stage.setAttribute('data-orbi-transform-fit','');set('--orbi-stage-collapse',-(1-fit)*h+'px');}
    };
    apply(Math.max(0,available-natural));
    stage.removeAttribute('data-orbi-measuring');
    if(!compact&&stage.getBoundingClientRect().height>available+2){apply(0);const shown=stage.getBoundingClientRect().height;if(shown>available+2){fit=Math.max(.05,Math.floor(fit*available/shown*1000)/1000);apply(0);}}
    if(stableStage)stableGeometry=geometry;

  }
  // Disable hidden navigation immediately for keyboard and assistive input.
  // The CSS rail remains mounted so an interrupted transition can reverse.
  const activity=':has(>.view:is(.game-view,.orb-lesson-detail,.orb-lesson-formulas,.orb-trading-detail,.orb-coding-detail,.orb-trading-library,.orb-coding-library,.orb-lesson-library,.rd-view),>.scrim.orb-exam-session,>.scrim :is(.tip-mock-dots,.tip-mres,.wb-exam-head))';
  const focusNodes='.app,.view,.scrim,.tabs,.tip-mock-dots,.tip-mres,.wb-exam-head,#demo-root,.landing-orbit';
  function syncRail(){
    const app=doc.querySelector('#root .app'),rail=app?.querySelector(':scope > .top .tabs');
    const demo=doc.querySelector('.orbi-public .landing-orbit');
    const hide=(el,hidden)=>{
      if(!el||el.inert===hidden)return;
      if(hidden&&el.contains(doc.activeElement))doc.activeElement.blur();
      el.inert=hidden;
    };
    hide(rail,!!app?.matches(activity));
    hide(demo,doc.body.dataset.publicView==='demo'&&!!doc.querySelector('#demo-root .view.game-view'));
  }
  const changesRail=records=>records.some(r=>r.type==='attributes'
    ?r.target.matches?.('.view,.scrim,.app,.top,.tabs')
    :r.target.matches?.('.app,.top,.view,.scrim')||
      [...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches?.(focusNodes)||n.querySelector?.(focusNodes))));
  // Only discover replacement stages on structural changes, not clock updates.
  const mo=new MutationObserver(records=>{
    if(changesRail(records))syncRail();
    if(stage&&!stage.isConnected||records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches?.('.playing-view,.oa-stage')||n.querySelector?.(selector))))){sync();queue();return;}
    if(stage&&!stableStage&&records.some(r=>stage.contains(r.target)&&r.target.closest?.('.oa-body')&&!r.target.closest?.('svg,canvas,.d3-wrap')&&[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.matches?.('svg *,canvas'))))queue();
  });
  function start(){
    mo.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
    new MutationObserver(queue).observe(root,{attributes:true,attributeFilter:['data-size','data-public-view']});
    // The public route is stored on body, not html; the demo pane is persistent.
    new MutationObserver(()=>{syncRail();sync();queue();}).observe(doc.body,{attributes:true,attributeFilter:['data-public-view']});
    syncRail();sync();queue();
  }
  window.addEventListener('resize',queue,{passive:true});vv?.addEventListener('resize',queue,{passive:true});
  doc.addEventListener('animationend',e=>{if(e.target===stage||e.target===view)queue()});
  doc.fonts?.ready.then(()=>{stableGeometry='';queue();});
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

/* Settings are a responsive workspace, not an arbitrarily tall document.
   Keep the existing React panels and history actions intact. Extra analytics
   have their own pane; small screens use the same panes for settings. */
(function(){
 const doc=document,sel='#root .app>.view.tip-setup:not(.tip-v2),#demo-root>.view.tip-setup:not(.tip-v2)', mq=matchMedia('(max-width:999px)'), shortLandscape=matchMedia('(max-width:999px) and (max-height:499px) and (orientation:landscape)');
 let active=null,nav=null,banner=null,pane='overview',raf=0,grid=null,ro=null;const geometry=new WeakMap();
 const tabs=[['settings','Settings'],['overview','Overview'],['progress','Progress'],['history','Recent sessions'],['lessons','Lessons']];
 const schedule=()=>{if(!raf)raf=requestAnimationFrame(update)};
 function classify(v){
   const side=v.querySelector('.tip-side');
   if(side)for(const el of side.children){
      const title=el.querySelector('.tip-h')?.textContent?.trim().toLowerCase()||'';
      const type=title==='statistics'?'stats':title==='your best sessions'?'best':title==='progress'?'progress':title==='recent sessions'?'history':'';
      if(type&&el.dataset.setupPanel!==type)el.dataset.setupPanel=type;
   }
   return side;
 }
 function update(){
   raf=0;const v=doc.querySelector(sel);
   if(v!==active){nav?.remove();banner?.remove();ro?.disconnect();active=v;nav=null;banner=null;grid=null;pane='overview';}
   if(!v)return;
   const side=classify(v),g=v.querySelector(':scope > .tip-grid'),title=v.querySelector(':scope > .tm-titlebar');
   if(!side||!g||!title)return;
   if(grid!==g){grid=g;ro?.disconnect();ro=typeof ResizeObserver==='function'?new ResizeObserver(es=>{let dirty=false;for(const e of es){const k=e.contentRect.width.toFixed(1)+'/'+e.contentRect.height.toFixed(1);if(geometry.get(e.target)!==k){geometry.set(e.target,k);dirty=true;}}if(dirty)schedule()}):null;[v,g,title].forEach(el=>ro?.observe(el));}
   // Choose panes by available content width (including orbital navigation).
   const mobile=v.clientWidth<690||shortLandscape.matches;
   if(mobile&&pane==='overview'&&!nav)pane='settings';
   if(!mobile&&pane==='settings')pane='overview';
   const has={settings:mobile,overview:true,progress:!!side.querySelector('[data-setup-panel="progress"]'),history:!!side.querySelector('[data-setup-panel="history"]'),lessons:!!v.querySelector(':scope > .tip-lessons')};
   if(!has[pane])pane=mobile?'settings':'overview';
   if(!nav?.isConnected){
     nav=doc.createElement('div');nav.className='orbi-setup-tabs';nav.setAttribute('role','group');nav.setAttribute('aria-label','Settings and session statistics');
     for(const [id,label] of tabs){const b=doc.createElement('button');b.type='button';b.dataset.pane=id;b.textContent=label;b.onclick=()=>{pane=id;v.scrollTop=0;schedule()};nav.append(b);}
     title.after(nav);
   }
   // Same title banner as the library pages; the text is copied from the
   // heading and the settings lead so React keeps owning the originals.
   if(!banner?.isConnected){
     banner=doc.createElement('div');banner.className='orb-topic-header orbi-setup-banner';
     const box=doc.createElement('div'),name=doc.createElement('div'),lead=doc.createElement('p');
     name.className='orbi-setup-banner-title';name.setAttribute('aria-hidden','true');box.append(name,lead);banner.append(box);
     title.after(banner);
   }
   {const name=title.querySelector('.tm-gname')?.textContent||'',lead=g.querySelector(':scope > .tip-panel > p.lead')?.textContent||'',n=banner.firstChild.firstChild,l=banner.firstChild.lastChild;
    if(n.textContent!==name)n.textContent=name;if(l.textContent!==lead)l.textContent=lead;l.hidden=!lead;}
   v.dataset.setupPane=pane;v.toggleAttribute('data-setup-narrow',mobile);
   for(const b of nav.children){b.hidden=!has[b.dataset.pane];b.setAttribute('aria-pressed',String(pane===b.dataset.pane));}
   const target=pane==='lessons'?v.querySelector(':scope > .tip-lessons'):g;
   if(!target)return;
   // A fixed viewport-derived scale, not the selected mode or history.
   // Long custom settings retain accessible scrolling.
   const vr=v.getBoundingClientRect();
   const visualBottom=window.visualViewport?window.visualViewport.offsetTop+window.visualViewport.height:innerHeight;
   const available=Math.min(vr.bottom,visualBottom)-vr.top-title.getBoundingClientRect().height-banner.getBoundingClientRect().height-nav.getBoundingClientRect().height-34;
   const factor=mobile?1:Math.max(.78,Math.min(1,Math.floor(available/760*1000)/1000));
   if(v.style.getPropertyValue('--setup-fit')!==String(factor))v.style.setProperty('--setup-fit',String(factor));
   const final=target.getBoundingClientRect();
   v.toggleAttribute('data-setup-overflow',final.bottom>Math.min(vr.bottom,visualBottom)+2);
 }
 const mo=new MutationObserver(records=>{if(records.some(r=>r.target.nodeType===1&&(r.target.closest?.(sel)||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches?.('.tip-setup')||n.querySelector?.('.tip-setup'))))))schedule()});
 const start=()=>{mo.observe(doc.body,{subtree:true,childList:true,characterData:true});schedule()};
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',start,{once:true});else start();
 window.addEventListener('resize',schedule,{passive:true});window.visualViewport?.addEventListener('resize',schedule,{passive:true});mq.addEventListener?.('change',schedule);
})();
