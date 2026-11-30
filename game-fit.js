/* Shared by the authenticated workspace and public demo. No polling or per-tick work. */
(function(){
  'use strict';
  if(window.OrbiGameFit)return;
  window.OrbiGameFit=true;
  const doc=document,root=doc.documentElement,selector='.playing-view > .oa-stage';
  let stage=null,view=null,scrollBox=null,raf=0,fit=1;
  const vv=window.visualViewport;
  const coarse=matchMedia('(pointer: coarse)');
  const fine=matchMedia('(pointer: fine) and (hover: hover)');
  // Browser APIs do not enumerate attached physical keyboards. Desktop input
  // capability and a trusted hardware-style key event are the available signals.
  function hardware(e){
    if(!e.isTrusted||e.isComposing||e.key==='Unidentified'||e.key==='Process'||e.key==='Dead')return;
    if(e.key.length!==1&&!['Enter','Backspace','Delete','Escape','Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    if(e.target instanceof Element && e.target.closest('.mt-pad'))return;
    // Ignore virtual text entry from a field using the system keyboard on touch.
    if(coarse.matches&&e.target instanceof HTMLInputElement&&e.target.inputMode!=='none'&&e.key!=='Escape'&&e.key!=='Tab')return;
    if(!root.hasAttribute('data-orbi-hardware-keyboard')){root.setAttribute('data-orbi-hardware-keyboard','');queue();}
  }
  window.addEventListener('keydown',hardware,true);
  const keyboardQuery=()=>{if(fine.matches)root.setAttribute('data-orbi-hardware-keyboard','');else root.removeAttribute('data-orbi-hardware-keyboard');queue();};
  fine.addEventListener?.('change',keyboardQuery);
  keyboardQuery();
  function queue(){if(!raf)raf=requestAnimationFrame(measure);}
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(queue):null;
  function sync(){
    const next=[...doc.querySelectorAll(selector)].find(el=>el.getClientRects().length&&el.closest('[hidden]')===null);
    if(next===stage)return;
    if(stage)stage.style.removeProperty('--orbi-stage-fit');
    ro?.disconnect();stage=next||null;view=stage?.closest('.playing-view')||null;
    scrollBox=view?.closest('#root')?view:view?.closest('.orbi-public-scroll')||null;
    fit=1;
    if(stage){[stage,view,scrollBox].filter(Boolean).forEach(el=>ro?.observe(el));queue();}
  }
  function measure(){
    raf=0;sync();
    if(!stage||!view||!stage.isConnected)return;
    if(root.dataset.size==='big'||!CSS.supports('zoom','0.9')){if(fit!==1){fit=1;stage.style.removeProperty('--orbi-stage-fit');}return;}
    const r=stage.getBoundingClientRect(),box=scrollBox?.getBoundingClientRect();
    if(!r.height||!r.width)return;
    const viewportBottom=vv?vv.offsetTop+vv.height:window.innerHeight;
    const bottom=Math.min(viewportBottom,box?.bottom??viewportBottom);
    const scrollTop=scrollBox?.scrollTop||0;
    const pad=scrollBox?parseFloat(getComputedStyle(scrollBox).paddingBottom)||0:12;
    // Compute against the unscrolled start, not the current scroll position.
    const available=bottom-r.top-scrollTop-pad-4;
    if(available<=0)return;
    const min=coarse.matches?.84:.80;
    let desired=Math.max(min,Math.min(1,fit*available/r.height));
    if(desired<1)desired=Math.max(min,Math.floor(desired*100)/100);
    // Do not oscillate on fractional pixels or after a width-induced reflow.
    if(Math.abs(desired-fit)<.025)return;
    if(desired>fit&&available-r.height<20)return;
    fit=desired;stage.style.setProperty('--orbi-stage-fit',String(fit));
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
