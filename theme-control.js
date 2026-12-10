/* OrbiTrading: discourage copying and selection of non-editable first-party content.
   User-editable fields and server-verified administrators retain normal text editing.
   This is a UI restriction, not DRM.
   Never read or modify the system clipboard. */
(()=>{
 "use strict";
 const root=document.documentElement;
 const textTypes=["text","search","email","password","tel","url","number"];
 const inputSelector="input:is(:not([type]),"+textTypes.map(type=>'[type="'+type+'" i]').join(",")+")";
 const editableSelector="body "+inputSelector+":not(:disabled):not([readonly]),body textarea:not(:disabled):not([readonly]),body [contenteditable]:read-write,body [contenteditable] :read-write";
 const style=document.createElement("style");
 style.id="orbi-text-protection";
 style.textContent="html,body,body *,body *::before,body *::after{-webkit-user-select:none!important;user-select:none!important;-webkit-touch-callout:none!important}"+editableSelector+"{-webkit-user-select:text!important;user-select:text!important;-webkit-touch-callout:default!important}";
 (document.head||root).appendChild(style);
 function editableHost(node){
  const el=node?.nodeType===1?node:node?.parentElement;
  if(!el)return null;
  if(el.tagName==="INPUT"||el.tagName==="TEXTAREA"){
   return !el.matches(":disabled")&&!el.readOnly&&(el.tagName==="TEXTAREA"||textTypes.includes(el.type))?el:null;
  }
  if(!el.isContentEditable)return null;
  let host=el;
  while(host.parentElement?.isContentEditable)host=host.parentElement;
  return host;
 }
 // The exemption is tied to the current Firebase identity and a short-lived
 // response from the same server endpoint used for the administrator menu.
 // No role is inferred from storage, email, URL, or client-side claims.
 const currentUser=()=>window.tipCloud?.on?window.tipCloud.user:null;
 let adminUser=null,expires=0,expiryTimer=null,pending=null,sequence=0;
 const adminAllowed=()=>!!adminUser&&currentUser()===adminUser&&Date.now()<expires;
 function setAdmin(user){
  if(expiryTimer!==null)clearTimeout(expiryTimer);
  expiryTimer=null;adminUser=user;expires=user?Date.now()+60000:0;
  style.media=user?"not all":"all";
  if(user)expiryTimer=setTimeout(()=>{
   setAdmin(null);
   if(document.visibilityState!=="hidden")refresh();
  },60000);
 }
 function reset(){
  sequence++;pending?.controller.abort();pending=null;setAdmin(null);
 }
 function refresh(){
  const user=currentUser();
  if(!user?.uid||typeof user.getIdToken!=="function"){reset();return Promise.resolve(false);}
  if(pending?.user===user)return pending.promise;
  if(pending||adminUser&&adminUser!==user)reset();
  const version=++sequence,controller=new AbortController();
  const timeout=setTimeout(()=>{controller.abort();if(version===sequence){reset();}},8000);
  const promise=Promise.resolve().then(async()=>{
   let allowed=false;
   try{
    const token=await user.getIdToken();
    if(version!==sequence||currentUser()!==user||controller.signal.aborted||!token)throw Error("Identity changed");
    const response=await fetch("/api/admin/access",{headers:{authorization:"Bearer "+token},cache:"no-store",signal:controller.signal});
    // 428 = an administrator who has not passed two-step verification yet: still show the Admin Panel link.
    allowed=response.status===428||response.ok&&(await response.json()).admin===true;
   }catch{}
   finally{clearTimeout(timeout);}
   if(version!==sequence)return false;
   pending=null;
   const verified=allowed&&currentUser()===user&&!controller.signal.aborted;
   setAdmin(verified?user:null);
   return verified;
  });
  pending={user,controller,promise};return promise;
 }
 function start(){
  const auth=window.tipCloud;
  if(!auth)return;
  auth.onChange?.(()=>{reset();refresh();});
  Promise.resolve(auth.ready?.()).then(refresh).catch(reset);
 }
 window.OrbiTextAccess=Object.freeze({refresh});
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
 window.addEventListener("focus",()=>{if(currentUser())refresh();else reset();});
 document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){if(currentUser())refresh();else reset();}});
 const editing=e=>adminAllowed()||!!editableHost(e.composedPath?.()[0]||e.target);
 const cancel=e=>{if(e.cancelable)e.preventDefault();};
 for(const type of ["copy","cut","paste","selectstart","contextmenu"])window.addEventListener(type,e=>{if(!editing(e))cancel(e);},{capture:true});
 window.addEventListener("beforeinput",e=>{
  if(!editing(e)&&/^(insertFromPaste(?:AsQuotation)?|deleteByCut)$/.test(e.inputType||""))cancel(e);
 },{capture:true});
 window.addEventListener("keydown",e=>{
  if(editing(e))return;
  const key=String(e.key||"").toLowerCase();
  if(((e.ctrlKey||e.metaKey)&&["a","c","x","v","insert"].includes(key))||(e.shiftKey&&["insert","delete"].includes(key))){cancel(e);e.stopImmediatePropagation();}
 },{capture:true});
 document.addEventListener("selectionchange",()=>{
  if(adminAllowed())return;
  const selection=window.getSelection();
  if(!selection||selection.isCollapsed)return;
  const host=editableHost(selection.anchorNode);
  if(!host||host!==editableHost(selection.focusNode))selection.removeAllRanges();
 });
})();

(()=>{"use strict";const root=document.documentElement,key="tradermath-theme",media=matchMedia("(prefers-color-scheme: dark)");let fallback="system";function preference(){try{const v=localStorage.getItem(key);return v==="light"||v==="dark"?v:"system"}catch{return fallback}}function resolve(v){return v==="system"?(media.matches?"dark":"light"):v}let pref=preference();function sync(){const dark=root.dataset.theme==="dark";try{window.WBAndroid?.setBars?.(dark)}catch{}document.querySelector('meta[name="theme-color"]')?.setAttribute("content",dark?"#171820":"#f5f6fa");document.querySelectorAll(".orbi-theme-control").forEach(w=>{const b=w.querySelector(".theme-btn"),current=w.querySelector("[data-current]");if(current)current.innerHTML=icons[pref];if(b)b.title="Theme: "+pref[0].toUpperCase()+pref.slice(1);w.querySelectorAll("[data-choice]").forEach(o=>{let on=o.dataset.choice===pref;o.classList.toggle("on",on);o.setAttribute("aria-checked",String(on));o.querySelector(".theme-check")?.toggleAttribute("hidden",!on)})})}function set(v){if(!["light","dark","system"].includes(v))return;pref=v;fallback=v;try{if(v==="system")localStorage.removeItem(key);else localStorage.setItem(key,v)}catch{}root.dataset.theme=resolve(v);sync();window.dispatchEvent(new CustomEvent("orbi-theme-change",{detail:pref}))}const svg=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>',icons={light:svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>'),dark:svg('<path d="M20.5 15.1A9 9 0 0 1 8.9 3.5 9 9 0 1 0 20.5 15.1Z"/>'),system:svg('<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>')};function button(){const w=document.createElement("div");w.className="theme-dd orbi-theme-control";const b=document.createElement("button");b.className="theme-btn";b.type="button";b.setAttribute("aria-label","Theme");b.setAttribute("aria-haspopup","menu");b.setAttribute("aria-expanded","false");b.title="Theme: "+pref[0].toUpperCase()+pref.slice(1);b.innerHTML='<span data-current>'+icons[pref]+'</span>';const m=document.createElement("div");m.className="theme-menu";m.setAttribute("role","menu");m.setAttribute("aria-label","Theme");m.hidden=true;function close(focus=false){m.hidden=true;b.classList.remove("open");b.setAttribute("aria-expanded","false");if(focus)b.focus()}function open(){sync();m.hidden=false;b.classList.add("open");b.setAttribute("aria-expanded","true");m.querySelector(".theme-opt.on")?.focus()}b.onclick=()=>m.hidden?open():close();["light","dark","system"].forEach(v=>{const o=document.createElement("button");o.type="button";o.className="theme-opt"+(pref===v?" on":"");o.dataset.choice=v;o.setAttribute("role","menuitemradio");o.setAttribute("aria-checked",String(pref===v));o.innerHTML=icons[v]+'<span>'+v[0].toUpperCase()+v.slice(1)+'</span><svg class="theme-check" '+(pref===v?"":"hidden")+' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>';o.onclick=()=>{set(v);close(true)};m.append(o)});w.append(b,m);w.addEventListener("focusout",e=>{if(e.relatedTarget&&!w.contains(e.relatedTarget))close()});w.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();close(true)}if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();if(m.hidden){open();return}const opts=[...m.querySelectorAll("button")],i=opts.indexOf(document.activeElement);opts[i<0?(e.key==="ArrowDown"?0:opts.length-1):(i+(e.key==="ArrowDown"?1:-1)+opts.length)%opts.length]?.focus()}});return w}document.addEventListener("pointerdown",e=>document.querySelectorAll(".orbi-theme-control").forEach(w=>{if(!w.contains(e.target)){let b=w.querySelector(".theme-btn");if(b?.getAttribute("aria-expanded")==="true")b.click()}}));root.dataset.theme=resolve(pref);window.OrbiTheme=Object.freeze({get:()=>root.dataset.theme,preference:()=>pref,set,button});new MutationObserver(()=>{pref=preference();sync()}).observe(root,{attributes:true,attributeFilter:["data-theme"]});media.addEventListener?.("change",()=>{if(preference()==="system")set("system")});window.addEventListener("storage",e=>{if(e.key===key||e.key===null){pref=preference();root.dataset.theme=resolve(pref);sync();window.dispatchEvent(new CustomEvent("orbi-theme-change",{detail:pref}))}});document.addEventListener("DOMContentLoaded",sync);sync()})();
/* Older WebViews can expose same-document transitions without supporting
   cross-document navigation. Keep ordinary links and history intact. */
(()=>{"use strict";
 const root=document.documentElement;
 if("CSSViewTransitionRule" in window && "onpagereveal" in window)return;
 root.setAttribute("data-orbi-route-fallback","");
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");
 const route=p=>/^\/(?:assets\/)?(?:landing|demo|dashboard)(?:\/(?:index\.html)?)?$/.test(p)||p==="/";
 let leaving=false;
 window.addEventListener("pageshow",()=>{leaving=false;root.removeAttribute("data-orbi-route-leaving")});
 document.addEventListener("click",e=>{
  if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||reduced.matches)return;
  const a=e.target.closest?.("a[href]");
  if(!a||a.hasAttribute("download")||(a.target&&a.target!=="_self")||!(document.body.classList.contains("orbi-public")||a.classList.contains("au-back")))return;
  const u=new URL(a.href,location.href);
  if(u.origin!==location.origin||!route(u.pathname)||u.pathname===location.pathname)return;
  if(document.body.hasAttribute("data-orbi-shared-shell")&&(/\/(?:landing|demo)(?:\/index\.html|\/)?$/.test(u.pathname)||u.pathname==="/"))return;
  e.preventDefault();if(leaving)return;leaving=true;
  root.setAttribute("data-orbi-route-leaving","");
  setTimeout(()=>location.assign(u.href),160);
 });
})();

// Legal pages use the shared public header without the demo runtime.
document.addEventListener("DOMContentLoaded",()=>{if(document.body.classList.contains("legal-page")){const slot=document.getElementById("theme");if(slot&&!slot.firstElementChild)slot.append(window.OrbiTheme.button())}});
