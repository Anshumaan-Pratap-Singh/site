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
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(queue):null;
  function sync(){
    const next=[...doc.querySelectorAll(selector)].find(el=>el.getClientRects().length&&el.closest('[hidden]')===null);
    if(next===stage)return;
    if(stage){stage.style.removeProperty('--orbi-stage-fit');stage.style.removeProperty('--orbi-stage-collapse');stage.removeAttribute('data-orbi-transform-fit');}
    ro?.disconnect();stage=next||null;view=stage?.closest('.playing-view')||null;
    scrollBox=view?.closest('#root')?view:view?.closest('.orbi-public-scroll')||null;
    fit=1;
    if(stage){[stage,view,scrollBox].filter(Boolean).forEach(el=>ro?.observe(el));queue();}
  }
  function measure(){
    raf=0;sync();
    if(!stage||!view||!stage.isConnected)return;
    const r=stage.getBoundingClientRect(),box=scrollBox?.getBoundingClientRect();
    if(!r.height||!r.width)return;
    const viewportBottom=vv?vv.offsetTop+vv.height:window.innerHeight;
    const bottom=Math.min(viewportBottom,box?.bottom??viewportBottom);
    const scrollTop=scrollBox?.scrollTop||0;
    const pad=scrollBox?parseFloat(getComputedStyle(scrollBox).paddingBottom)||0:8;
    const available=bottom-r.top-scrollTop-pad-12;
    if(available<=0)return;
    // No arbitrary 80% floor: measure the complete intrinsic console and fit
    // its actual rendered height into the space left below Settings/Restart.
    // Fallback for WebKit versions without layout-aware CSS zoom.
    const natural=Math.max(stage.offsetHeight,stage.scrollHeight,r.height/fit);
    if(!natural)return;
    const desired=Math.min(1,Math.max(.05,Math.floor(available/natural*1000)/1000));
    const next=desired<fit?desired:(available-r.height>24?desired:fit);
    if(!useZoom){
      stage.setAttribute('data-orbi-transform-fit','');
      const collapse=-(1-next)*natural+'px';
      if(stage.style.getPropertyValue('--orbi-stage-collapse')!==collapse)stage.style.setProperty('--orbi-stage-collapse',collapse);
    }
    if(Math.abs(next-fit)<.002&&r.height<=available+1)return;
    if(next===fit&&stage.style.getPropertyValue('--orbi-stage-fit'))return;
    fit=next;stage.style.setProperty('--orbi-stage-fit',String(fit));
  }
  // Only discover replacement stages on structural changes, not clock updates.
  const mo=new MutationObserver(records=>{
    if(stage&&!stage.isConnected||records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches?.('.playing-view,.oa-stage')||n.querySelector?.(selector))))){sync();queue();}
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
