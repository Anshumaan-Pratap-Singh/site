/* Web shell: authenticate with Firebase, then ask the Worker to unlock the protected runtime. */
(function(){
 "use strict";
 const C=()=>window.tipCloud,root=document.getElementById("root");
 const files=["dice3d.js","app-orbital-v21.js","anim.js","motion-orbital-v21.js","orbital-v21.js","frac.js"];
 let opened=false,busy=false,timer=null,account=null;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
 async function call(action){
   const u=C()?.user;if(!u)throw Error("Sign in first.");
   const token=await u.getIdToken(true);
   const r=await fetch("/api/billing/"+action,{method:"POST",headers:{authorization:"Bearer "+token},credentials:"same-origin",cache:"no-store"});
   const d=await r.json();if(!r.ok)throw Error(d.error||"Billing is unavailable.");return d;
 }
 function button(label,fn){const b=el("button",label,"au-pri");b.type="button";b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){message(e.message);}finally{b.disabled=false;}};return b;}
 function message(t){const n=document.querySelector("[data-billing-message]");if(n)n.textContent=t;}
 function signout(){return C().signOut();}
 function panel(state,error){
   root.replaceChildren();const wrap=el("div","","au"),main=el("main","","au-main"),card=el("div","","au-card");
   card.append(el("h2","OrbiTrading Premium"),el("p","Unlock the question banks, lessons, trainers and market games.","au-sub"));
   if(state?.mode==="test")card.append(el("p","Test mode — no real payments.","au-note"));
   if(state?.price?.amount!=null){const p=state.price;const amount=new Intl.NumberFormat("en-GB",{style:"currency",currency:p.currency.toUpperCase()}).format(p.amount/100);card.append(el("h2",amount+" / "+(p.intervalCount>1?p.intervalCount+" ":"")+p.interval));}
   const msg=el("p",error||"","au-note");msg.dataset.billingMessage="";card.append(msg);
   const redirect=async action=>{const d=await call(action);const u=new URL(d.url);if(u.protocol!=="https:"||!["checkout.stripe.com","billing.stripe.com"].includes(u.hostname))throw Error("Invalid billing link.");location.assign(u.href);};
   if(state&&!state.existing)card.append(button("Subscribe",()=>redirect("checkout")));
   if(state?.hasCustomer)card.append(button("Manage subscription",()=>redirect("portal")));
   card.append(button("Refresh access",refresh),button("Sign out",signout));main.append(card);wrap.append(main);root.append(wrap);
 }
 function load(file){return new Promise((res,rej)=>{const s=document.createElement("script");s.src=file;s.onload=res;s.onerror=()=>rej(Error("Protected content could not be loaded."));document.body.append(s);});}
 async function refresh(){
   if(busy||!C()?.on)return;busy=true;
   try{
     const state=await call("session");
     if(!state.active){if(opened){location.reload();return;}panel(state);return;}
     if(!opened){
       root.replaceChildren();for(const file of files)await load(file);opened=true;
       const b=el("button","Manage subscription","btn");b.type="button";b.style.cssText="position:fixed;bottom:12px;right:12px;z-index:100";b.onclick=async()=>{try{const d=await call("portal");const u=new URL(d.url);if(u.protocol==="https:"&&u.hostname==="billing.stripe.com")location.assign(u.href);}catch(e){alert(e.message);}};document.body.append(b);
     }
   }catch(e){if(opened)location.reload();else panel(null,e.message);}
   finally{busy=false;}
 }
 async function start(){
   if(!C()){panel(null,"Authentication unavailable. Please refresh.");return;}
   await C().ready();
   const original=C().signOut.bind(C());
   C().signOut=async()=>{try{await fetch("/api/billing/logout",{method:"POST",credentials:"same-origin",keepalive:true});}catch{}return original();};
   C().onChange(u=>{if(account&&u?.uid!==account&&opened)location.reload();});
   if(C().on){account=C().user.uid;await refresh();timer=setInterval(refresh,120000);}
   document.addEventListener("visibilitychange",()=>{if(!document.hidden&&C()?.on)refresh();});
   if("serviceWorker" in navigator){for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister();if("caches" in window)for(const k of await caches.keys())if(k.startsWith("tip-"))await caches.delete(k);}
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
