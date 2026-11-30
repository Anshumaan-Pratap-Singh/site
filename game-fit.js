/* Shared by the authenticated workspace and public demo. No polling or per-tick work. */
(function(){
  'use strict';
  if(window.OrbiGameFit)return;
  window.OrbiGameFit=true;
  const doc=document,root=doc.documentElement,selector='.playing-view > .oa-stage';
  let stage=null,view=null,scrollBox=null,raf=0,fit=1;
  const useZoom=typeof CSS!=='undefined'&&CSS.supports('zoom','0.9');
  const vv=window.visualViewport;
  const coarse=matchMedia('(pointer: coarse)');
  const fine=matchMedia('(pointer: fine) and (hover: hover)');
  const listeners=new Set();
  let hardwareSeen=false,needsPad;
  const touchCapable=()=>navigator.maxTouchPoints>0||coarse.matches;
  const updateInput=()=>{
    const next=touchCapable()&&!fine.matches&&!hardwareSeen;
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
    if(!e.isTrusted||e.isComposing||e.key==='Unidentified'||e.key==='Process'||e.key==='Dead')return;
    if(e.key.length!==1&&!['Enter','Backspace','Delete','Escape','Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    if(e.target instanceof Element && e.target.closest('.mt-pad'))return;
    if(touchCapable()&&e.target instanceof HTMLInputElement&&e.target.inputMode!=='none'&&e.key!=='Escape'&&e.key!=='Tab')return;
    if(!hardwareSeen){hardwareSeen=true;updateInput();}
  }
  window.addEventListener('keydown',hardware,true);
  coarse.addEventListener?.('change',updateInput);
  fine.addEventListener?.('change',updateInput);
  updateInput();
  function queue(){if(!raf)raf=requestAnimationFrame(measure);}
  const sizes=new WeakMap();
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{let changed=false;for(const e of entries){const w=e.contentRect.width,h=e.contentRect.height,old=sizes.get(e.target);if(!old||Math.abs(old[0]-w)>1||Math.abs(old[1]-h)>1){sizes.set(e.target,[w,h]);changed=true;}}if(changed)queue();}):null;
  function sync(){
    const next=[...doc.querySelectorAll(selector)].find(el=>el.getClientRects().length&&el.closest('[hidden]')===null);
    if(next===stage)return;
    if(stage){stage.style.removeProperty('--orbi-stage-fit');stage.style.removeProperty('--orbi-stage-collapse');stage.removeAttribute('data-orbi-transform-fit');stage.style.removeProperty('--orbi-stage-height');stage.style.removeProperty('--orbi-stage-room');}
    ro?.disconnect();stage=next||null;view=stage?.closest('.playing-view')||null;
    scrollBox=view?.closest('#root')?view:view?.closest('.orbi-public-scroll')||null;
    fit=1;
    if(stage){[stage,view,scrollBox,stage.querySelector('.oa-body'),...stage.querySelectorAll('.oa-body > *')].filter(Boolean).forEach(el=>ro?.observe(el));queue();}
  }
  function measure(){
    raf=0;sync();
    if(!stage||!view||!stage.isConnected)return;
    stage.setAttribute('data-orbi-measuring','');
    const r=stage.getBoundingClientRect(),box=scrollBox?.getBoundingClientRect();
    const bottom=Math.min(vv?vv.offsetTop+vv.height:innerHeight,box?.bottom??innerHeight);
    const pad=scrollBox?parseFloat(getComputedStyle(scrollBox).paddingBottom)||0:8;
    const available=Math.floor(bottom-r.top-(scrollBox?.scrollTop||0)-pad-5);
    const natural=Math.ceil(Math.max(r.height,stage.scrollHeight,stage.offsetHeight));
    if(available<=0||!natural||!r.width){stage.removeAttribute('data-orbi-measuring');return;}
    fit=Math.max(.05,Math.min(1,Math.floor(available/natural*1000)/1000));
    const set=(k,v)=>{if(stage.style.getPropertyValue(k)!==v)stage.style.setProperty(k,v);};
    const apply=room=>{
      const h=Math.floor(available/fit);
      set('--orbi-stage-fit',String(fit));set('--orbi-stage-height',h+'px');set('--orbi-stage-room',room+'px');
      if(!useZoom){stage.setAttribute('data-orbi-transform-fit','');set('--orbi-stage-collapse',-(1-fit)*h+'px');}
    };
    apply(Math.max(0,available-natural));
    stage.removeAttribute('data-orbi-measuring');
    if(stage.getBoundingClientRect().height>available+2){apply(0);const shown=stage.getBoundingClientRect().height;if(shown>available+2){fit=Math.max(.05,Math.floor(fit*available/shown*1000)/1000);apply(0);}}

  }
  // Only discover replacement stages on structural changes, not clock updates.
  const mo=new MutationObserver(records=>{
    if(stage&&!stage.isConnected||records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches?.('.playing-view,.oa-stage')||n.querySelector?.(selector))))){sync();queue();return;}
    if(stage&&records.some(r=>stage.contains(r.target)&&r.target.closest?.('.oa-body')&&!r.target.closest?.('svg,canvas,.d3-wrap')&&[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.matches?.('svg *,canvas'))))queue();
  });
  function start(){
    mo.observe(doc.body,{childList:true,subtree:true});
    new MutationObserver(queue).observe(root,{attributes:true,attributeFilter:['data-size','data-public-view']});
    sync();queue();
  }
  window.addEventListener('resize',queue,{passive:true});vv?.addEventListener('resize',queue,{passive:true});
  doc.fonts?.ready.then(queue);
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
