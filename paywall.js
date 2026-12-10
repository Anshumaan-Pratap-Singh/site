/* Web shell: authenticate with Firebase, then ask the Worker to unlock the protected runtime. */
(function(){
 "use strict";
 const C=()=>window.tipCloud,root=document.getElementById("root");
 const files=["app-orbital-v21.js","anim.js","motion-orbital-v21.js","orbital-v21.js","frac.js"];
 let verifiedUntil=0,retryTimer=null,retryDelay=2000,lastChecked=0,resumeGrace=0;
 let telemetry=null;
 let opened=false,busy=false,timer=null,account=null,paymentOpen=false,stripeLoad=null,paymentElement=null,expressElement=null,confirming=false,checkoutThemeObserver=null;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
 // A referral link opened before sign-in (auth.js keeps it) is claimed once, before the session reports the trial length.
 let referralTried=false;
 async function claimReferral(u){
   if(referralTried)return;referralTried=true;
   let ref=null;try{ref=JSON.parse(localStorage.getItem("orbi_ref")||"null");}catch{}
   if(!ref?.code)return;
   if(!(Date.now()-ref.at<30*86400000)){localStorage.removeItem("orbi_ref");return;}
   try{
     const r=await fetch("/api/referral/claim",{method:"POST",headers:{authorization:"Bearer "+await u.getIdToken(),"content-type":"application/json"},body:JSON.stringify({code:ref.code}),credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(8000)});
     if(r.ok||(r.status>=400&&r.status<500&&r.status!==429))localStorage.removeItem("orbi_ref");
   }catch{}
 }
 async function call(action,body){
   const u=C()?.user;if(!u)throw Error("Sign in first.");
   if(action==="session")await claimReferral(u);
   const token=await u.getIdToken(action!=="session");
   const r=await fetch("/api/billing/"+action,{method:"POST",headers:{authorization:"Bearer "+token,...(action==="session"&&!opened?{"x-orbi-workspace-bootstrap":"1"}:{}),...(body?{"content-type":"application/json"}:{})},body:body?JSON.stringify(body):undefined,credentials:"same-origin",cache:"no-store",...(action==="session"?{signal:AbortSignal.timeout(20000)}:{})});
   const d=await r.json();if(!r.ok){const e=Error(d.error||"Billing is unavailable.");e.status=r.status;throw e;}return d;
 }
 function button(label,fn,kind="secondary",pending){const b=el("button",label,"pw-button pw-"+kind);b.type="button";b.onclick=async()=>{b.disabled=true;b.setAttribute("aria-busy","true");if(pending)b.textContent=pending;message("");try{await fn();}catch(e){message(e.message);}finally{b.disabled=false;b.removeAttribute("aria-busy");b.textContent=label;}};return b;}
 async function downloadConfirmation(id){
   const token=await C().user.getIdToken(true);
   const r=await fetch("/api/billing/confirmation-pdf",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify({id}),credentials:"same-origin",cache:"no-store"});
   if(!r.ok||!r.headers.get("content-type")?.includes("application/pdf"))throw Error("Confirmation is unavailable. Please retry or contact support@orbitrading.org.");
   const blob=await r.blob(),url=URL.createObjectURL(blob),a=el("a");a.href=url;a.download="OrbiTrading-contract-confirmation.pdf";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 async function showConfirmations(){
   const dialog=el("dialog","","pw-billing-dialog"),shell=el("div","","pw-billing-content"),header=el("header","","pw-billing-head"),body=el("div","","pw-billing-body");
   const title=el("h2","Contract confirmations");title.id="pw-confirmations-title";dialog.setAttribute("aria-labelledby",title.id);
   const close=el("button","×","pw-billing-close");close.type="button";close.setAttribute("aria-label","Close contract confirmations");close.onclick=()=>dialog.close();header.append(title);if(window.OrbiTheme)header.append(window.OrbiTheme.button());header.append(close);shell.append(header,body);dialog.append(shell);document.body.append(dialog);dialog.addEventListener("close",()=>dialog.remove());dialog.showModal();
   async function refreshList(){body.replaceChildren(el("p","Loading confirmations…","pw-billing-note"));try{const d=await call("confirmations");body.replaceChildren(el("p","Keep a copy of your contract for your records. These downloads remain available after cancelling while your account is retained.","pw-billing-note"));for(const item of d.confirmations||[]){const line=el("div","","pw-billing-invoice");line.append(el("span",new Date(item.created_at).toLocaleDateString("en-GB")+" · "+item.policy_version));const b=el("button","Download PDF","pw-billing-button secondary");b.type="button";b.onclick=async()=>{b.disabled=true;try{await downloadConfirmation(item.session_id);}catch(e){body.append(el("p",e.message,"pw-error"));}finally{b.disabled=false;}};line.append(b);body.append(line);}if(!d.confirmations?.length)body.append(el("p","No confirmation is ready yet. If you just paid, refresh shortly.","pw-billing-note"));}catch(e){body.replaceChildren(el("p",e.message,"pw-error"));}const retry=el("button","Refresh confirmations","pw-billing-button secondary");retry.type="button";retry.onclick=refreshList;body.append(retry);}
   await refreshList();
 }
 function message(t){const n=document.querySelector("[data-billing-message]");if(n){n.textContent=t||"";n.hidden=!t;}}
 function signout(){return C().signOut();}
 const artwork="<svg viewBox=\"0 0 680 720\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\" class=\"pw-art-svg\" aria-hidden=\"true\">\n<defs><radialGradient id=\"pw-halo\"><stop stop-color=\"#72a2ea\" stop-opacity=\".31\"/><stop offset=\"1\" stop-color=\"#72a2ea\" stop-opacity=\"0\"/></radialGradient><linearGradient id=\"pw-chart\" x1=\"0\" y1=\"1\" x2=\"1\" y2=\"0\"><stop stop-color=\"#537bb6\" stop-opacity=\".1\"/><stop offset=\".8\" stop-color=\"#93b7ed\" stop-opacity=\".85\"/></linearGradient><linearGradient id=\"pw-volume\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop stop-color=\"#84a8dd\" stop-opacity=\".28\"/><stop offset=\"1\" stop-color=\"#84a8dd\" stop-opacity=\"0\"/></linearGradient></defs>\n<ellipse cx=\"303\" cy=\"300\" rx=\"300\" ry=\"270\" fill=\"url(#pw-halo)\"/>\n<g stroke=\"#9abbec\" stroke-opacity=\".13\"><ellipse cx=\"340\" cy=\"325\" rx=\"314\" ry=\"301\" transform=\"rotate(-27 340 325)\"/><ellipse cx=\"340\" cy=\"325\" rx=\"258\" ry=\"244\" transform=\"rotate(-27 340 325)\"/><ellipse cx=\"340\" cy=\"325\" rx=\"197\" ry=\"180\" transform=\"rotate(-27 340 325)\"/></g>\n<image href=\"icons/icon-wordmark.svg\" x=\"95\" y=\"65\" width=\"450\" height=\"450\" preserveAspectRatio=\"xMidYMid meet\"/>\n<g class=\"pw-candles\" stroke=\"#8cb1e8\" stroke-opacity=\".32\" fill=\"#7499d1\" fill-opacity=\".27\"><path d=\"M30 554v37\" stroke-width=\"1.3\"/><rect x=\"25.5\" y=\"566\" width=\"9\" height=\"13\" rx=\"1\"/><path d=\"M57 565v50\" stroke-width=\"1.3\"/><rect x=\"52.5\" y=\"577\" width=\"9\" height=\"26\" rx=\"1\"/><path d=\"M84 535v37\" stroke-width=\"1.3\"/><rect x=\"79.5\" y=\"547\" width=\"9\" height=\"13\" rx=\"1\"/><path d=\"M111 507v50\" stroke-width=\"1.3\"/><rect x=\"106.5\" y=\"519\" width=\"9\" height=\"26\" rx=\"1\"/><path d=\"M138 520v37\" stroke-width=\"1.3\"/><rect x=\"133.5\" y=\"532\" width=\"9\" height=\"13\" rx=\"1\"/><path d=\"M165 529v50\" stroke-width=\"1.3\"/><rect x=\"160.5\" y=\"541\" width=\"9\" height=\"26\" rx=\"1\"/><path d=\"M192 497v37\" stroke-width=\"1.3\"/><rect x=\"187.5\" y=\"509\" width=\"9\" height=\"13\" rx=\"1\"/><path d=\"M219 471v50\" stroke-width=\"1.3\"/><rect x=\"214.5\" y=\"483\" width=\"9\" height=\"26\" rx=\"1\"/><path d=\"M246 487v37\" stroke-width=\"1.3\"/><rect x=\"241.5\" y=\"499\" width=\"9\" height=\"13\" rx=\"1\"/><path d=\"M273 492v50\" stroke-width=\"1.3\"/><rect x=\"268.5\" y=\"504\" width=\"9\" height=\"26\" rx=\"1\"/><path d=\"M300 458v37\" stroke-width=\"1.3\"/><rect x=\"295.5\" y=\"470\" width=\"9\" height=\"13\" rx=\"1\"/><path d=\"M327 436v50\" stroke-width=\"1.3\"/><rect x=\"322.5\" y=\"448\" width=\"9\" height=\"26\" rx=\"1\"/><path d=\"M354 453v37\" stroke-width=\"1.3\"/><rect x=\"349.5\" y=\"465\" width=\"9\" height=\"13\" rx=\"1\"/><path d=\"M381 456v50\" stroke-width=\"1.3\"/><rect x=\"376.5\" y=\"468\" width=\"9\" height=\"26\" rx=\"1\"/><path d=\"M408 420v37\" stroke-width=\"1.3\"/><rect x=\"403.5\" y=\"432\" width=\"9\" height=\"13\" rx=\"1\"/><path d=\"M435 401v50\" stroke-width=\"1.3\"/><rect x=\"430.5\" y=\"413\" width=\"9\" height=\"26\" rx=\"1\"/><path d=\"M462 419v37\" stroke-width=\"1.3\"/><rect x=\"457.5\" y=\"431\" width=\"9\" height=\"13\" rx=\"1\"/><path d=\"M489 419v50\" stroke-width=\"1.3\"/><rect x=\"484.5\" y=\"431\" width=\"9\" height=\"26\" rx=\"1\"/><path d=\"M516 382v37\" stroke-width=\"1.3\"/><rect x=\"511.5\" y=\"394\" width=\"9\" height=\"13\" rx=\"1\"/><path d=\"M543 366v50\" stroke-width=\"1.3\"/><rect x=\"538.5\" y=\"378\" width=\"9\" height=\"26\" rx=\"1\"/><path d=\"M570 385v37\" stroke-width=\"1.3\"/><rect x=\"565.5\" y=\"397\" width=\"9\" height=\"13\" rx=\"1\"/><path d=\"M597 381v50\" stroke-width=\"1.3\"/><rect x=\"592.5\" y=\"393\" width=\"9\" height=\"26\" rx=\"1\"/><path d=\"M624 344v37\" stroke-width=\"1.3\"/><rect x=\"619.5\" y=\"356\" width=\"9\" height=\"13\" rx=\"1\"/></g>\n<g fill=\"url(#pw-volume)\"><rect x=\"21\" y=\"678\" width=\"16\" height=\"25\" rx=\"1\"/><rect x=\"47\" y=\"655\" width=\"16\" height=\"48\" rx=\"1\"/><rect x=\"73\" y=\"632\" width=\"16\" height=\"71\" rx=\"1\"/><rect x=\"99\" y=\"660\" width=\"16\" height=\"43\" rx=\"1\"/><rect x=\"125\" y=\"637\" width=\"16\" height=\"66\" rx=\"1\"/><rect x=\"151\" y=\"614\" width=\"16\" height=\"89\" rx=\"1\"/><rect x=\"177\" y=\"642\" width=\"16\" height=\"61\" rx=\"1\"/><rect x=\"203\" y=\"619\" width=\"16\" height=\"84\" rx=\"1\"/><rect x=\"229\" y=\"596\" width=\"16\" height=\"107\" rx=\"1\"/><rect x=\"255\" y=\"624\" width=\"16\" height=\"79\" rx=\"1\"/><rect x=\"281\" y=\"601\" width=\"16\" height=\"102\" rx=\"1\"/><rect x=\"307\" y=\"629\" width=\"16\" height=\"74\" rx=\"1\"/><rect x=\"333\" y=\"606\" width=\"16\" height=\"97\" rx=\"1\"/><rect x=\"359\" y=\"583\" width=\"16\" height=\"120\" rx=\"1\"/><rect x=\"385\" y=\"611\" width=\"16\" height=\"92\" rx=\"1\"/><rect x=\"411\" y=\"588\" width=\"16\" height=\"115\" rx=\"1\"/><rect x=\"437\" y=\"565\" width=\"16\" height=\"138\" rx=\"1\"/><rect x=\"463\" y=\"593\" width=\"16\" height=\"110\" rx=\"1\"/><rect x=\"489\" y=\"570\" width=\"16\" height=\"133\" rx=\"1\"/><rect x=\"515\" y=\"598\" width=\"16\" height=\"105\" rx=\"1\"/><rect x=\"541\" y=\"575\" width=\"16\" height=\"128\" rx=\"1\"/><rect x=\"567\" y=\"552\" width=\"16\" height=\"151\" rx=\"1\"/><rect x=\"593\" y=\"580\" width=\"16\" height=\"123\" rx=\"1\"/><rect x=\"619\" y=\"557\" width=\"16\" height=\"146\" rx=\"1\"/><rect x=\"645\" y=\"534\" width=\"16\" height=\"169\" rx=\"1\"/></g>\n<path d=\"M0 665 C86 597 128 611 190 573 S256 497 320 521 S404 528 459 475 S559 440 680 357\" stroke=\"url(#pw-chart)\" stroke-width=\"2.1\" stroke-linecap=\"round\"/><path d=\"M0 688 C108 592 175 646 253 574 S366 559 423 521 S510 454 680 434\" stroke=\"#799fd7\" stroke-opacity=\".17\" stroke-width=\"1.4\"/>\n<g fill=\"#a1c3f7\"><circle cx=\"190\" cy=\"573\" r=\"3.6\"/><circle cx=\"320\" cy=\"521\" r=\"3.6\"/><circle cx=\"459\" cy=\"475\" r=\"3.6\"/></g></svg>";
 const mark='<img src="icons/icon-wordmark.svg" alt="" aria-hidden="true" width="52" height="52">';
 // Key pre-contract information, shown prominently before the customer can start checkout.
function periodMonths(p){return p?.months||((p?.interval==="year"?12:1)*(p?.intervalCount||1));}
function periodWords(p){const n=periodMonths(p);return n===12?"year":n===3?"3 months":"month";}
function planTotal(p){return money(p.amount,p.currency);}
function planCharge(p){return planTotal(p)+(periodMonths(p)===1?"/month":" every "+periodWords(p));}
function planCards(state,card){
 const plans=state.plans||[],monthly=plans.find(p=>periodMonths(p)===1);
 if(plans.length<2||state.existing)return false;
 card.classList.add("pw-multi-plan");
 const grid=el("div","","pw-plan-grid");grid.setAttribute("role","group");grid.setAttribute("aria-label","Subscription billing period");
 for(const p of plans){
  const months=periodMonths(p),selected=p.priceId===state.priceId,b=el("button","","pw-plan-card");b.type="button";b.setAttribute("aria-pressed",String(selected));b.dataset.planMonths=String(months);
  const title=el("span",months===1?"1 Month":months===3?"3 Months":"12 Months","pw-plan-period");
  const equivalent=el("span","","pw-plan-equivalent");equivalent.append(el("strong",money(p.amount/months,p.currency)),el("span","/month"));
  const saving=monthly&&monthly.currency===p.currency?Math.floor((1-p.amount/(monthly.amount*months))*100+1e-8):0;
  const savingSlot=el("span","","pw-plan-saving-slot");if(saving>0)savingSlot.append(el("span","Save "+saving+"%","pw-plan-saving"));
  const footer=el("span",months===1?"Billed monthly":months===3?"Billed quarterly":"Billed annually","pw-plan-billing");
  const total=el("span",planTotal(p)+" per "+periodWords(p),"pw-plan-total");
  b.append(title,equivalent,savingSlot,total,footer);
  b.onclick=()=>{if(paymentOpen||selected)return;panel({...state,price:p,priceId:p.priceId},null,true);root.querySelector('[data-plan-months="'+months+'"]')?.focus({preventScroll:true});};
  grid.append(b);
 }
 card.append(grid);return true;
}
function keyInformation(state,monthly,management=false){
   const box=el("section","","pw-key-info");box.setAttribute("aria-labelledby",management?"pw-management-info-title":"pw-key-info-title");
   const h=el("h2",management?"Managing your subscription":"Key information before you subscribe");h.id=management?"pw-management-info-title":"pw-key-info-title";box.append(h);
   const trial=state.trialDays>0&&!state.existing,list=el("ul");
   const first=trial?new Date(Date.now()+state.trialDays*86400000).toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric",timeZone:"Europe/London"}):"";
   const items=[
     ["Price",(monthly||"The price shown")+". This is the total price, including any tax. Customers outside the UK see the price in local currency, including any local tax, at checkout."],
     ...(trial?[["Free trial",state.trialDays+" days. A card is needed to start it. Nothing is charged during the trial. Unless you cancel, the first payment is taken when the trial ends, on "+first+"."]]:[["First payment","Taken today when you subscribe."]]),
     ["Renewal","Renews automatically every "+periodWords(state.price)+" until you cancel. You pay for the selected billing period."],
     ["Reminders",(trial?"We email you about 24 hours before the trial ends, and ":"We email you ")+"before a payment at least every 6 months."],
     ["Cancelling","Any time: profile menu > Manage subscription > Cancel subscription. Access continues to the end of the period you have paid for."],
     ["Cooling-off","By requesting immediate access you give up the first 14-day cancellation right."+(trial?" After the trial turns into a paid subscription, you have 14 days to cancel and get a refund for the unused days.":"")],
     ["Price changes","Explained in advance, with the chance to cancel before they apply."]
   ];
   for(const [k,v] of items.filter(([k])=>["Reminders","Cancelling","Price changes"].includes(k)===management)){const li=el("li");li.append(el("strong",k+": "),el("span",v));list.append(li);}
   box.append(list);return box;
}
function panel(state,error,preserveShell=false){
   checkoutThemeObserver?.disconnect();checkoutThemeObserver=null;paymentElement?.destroy();paymentElement=null;expressElement?.destroy();expressElement=null;paymentOpen=false;confirming=false;
   const existing=preserveShell?root.querySelector(".pw-card"):null;
   const persistent=!!existing?.querySelector(".pw-overview>.pw-brand");
   if(!persistent)root.replaceChildren();
   const wrap=persistent?root.querySelector(".pw-screen"):el("div","","pw-screen"),art=persistent?null:el("div","","pw-art"),main=persistent?existing.parentElement:el("main","","pw-main");let card=el("section","","pw-card");
   if(art){art.setAttribute("aria-hidden","true");art.innerHTML=artwork;wrap.append(art);}
   card.setAttribute("aria-labelledby","pw-title");
   if(!persistent){const brand=el("div","","pw-brand"),logo=el("span","","pw-logo");logo.innerHTML=mark;brand.append(logo,el("span","OrbiTrading"));if(window.OrbiTheme)brand.append(window.OrbiTheme.button());card.append(brand);}
   const title=el("h1","OrbiTrading ","pw-title");title.id="pw-title";title.append(el("span","Premium"));card.append(title,el("p","Unlock the question banks, lessons, trainers and market games.","pw-sub"));
   if(state?.mode==="test")card.append(el("p","Test mode — no real payments.","pw-test"));
   if(!state?.existing&&Array.isArray(state?.plans)&&state.plans.length&&!state.plans.some(p=>p.priceId===state.priceId)){const p=state.plans.find(p=>periodMonths(p)===1)||state.plans[0];state={...state,price:p,priceId:p.priceId};}
   let monthly="";
   if(state?.price?.amount!=null){
     const p=state.price,amount=planTotal(p);monthly=planCharge(p);
     if(!planCards(state,card)){const price=el("p","","pw-price");price.append(el("strong",amount),el("span"," / "+periodWords(p)));card.append(price);}
     if(state.trialDays>0&&!state.existing)card.append(el("p",(state.trialDays>=30?"Referred by a friend: your first month is free. ":"")+state.trialDays+" days free, then "+amount+" every "+periodWords(p)+". Cancel before the trial ends and you won't be charged. One free trial per person and card.","pw-status"));
   }
   const features=el("ul","","pw-features");for(const label of ["Full access to trading and coding question banks","Structured lessons and interactive trainers","Realistic market games and interview practice"]){const li=el("li"),check=el("span","✓","pw-check");check.setAttribute("aria-hidden","true");li.append(check,el("span",label));features.append(li);}card.append(features);
   const msg=el("p",error||"","pw-error");msg.dataset.billingMessage="";msg.setAttribute("role","alert");msg.hidden=!error;card.append(msg);
   if(state?.status==="suspended"){card.append(el("p","Workspace access is temporarily restricted. Your subscription and billing have not been changed. Contact support@orbitrading.org or use Manage subscription to review your billing.","pw-status"));}
   else if(state?.existing&&!state.active&&!error){const note=el("p","Your subscription is not active. Manage your billing or refresh access to check again.","pw-status");card.append(note);}
   const actions=el("div","","pw-actions");
   if(state?.launchPending)card.append(el("p","Premium access is gated. New subscriptions are not yet available.","pw-status"));
   if(state&&!state.existing&&!state.launchPending&&state.region===null)card.append(el("p","OrbiTrading subscriptions aren't available in your country yet.","pw-status"));
   if(state&&!state.existing&&!state.launchPending&&state.region!==null&&(!Array.isArray(state.plans)||state.plans.length)){
     features.after(keyInformation(state,monthly,true));
     card.append(keyInformation(state,monthly));
     const checks=el("div","","pw-consent");
     const checkbox=(labelText,name)=>{const label=el("label","","pw-consent-row"),input=el("input");input.type="checkbox";input.name=name;label.append(input,el("span",labelText));checks.append(label);return input;};
     const adult=checkbox("I confirm I am 18 or older and ordinarily resident in the United Kingdom or another country where OrbiTrading is available.","adultUk");
     const terms=checkbox("I agree to the Terms of service and Subscription and refund policy.","acceptTerms");
     const immediate=checkbox("I expressly request immediate access to the digital content and acknowledge that, where the law permits, I lose my initial 14-day cancellation right once digital content is supplied. Statutory rights for services, faulty content and other legally required refunds remain unaffected.","immediateAccess");
     const notice=el("p","Read the legal policies below before subscribing. Contact support@orbitrading.org if you prefer not to request immediate supply.","pw-secure-note");checks.append(notice);card.append(checks);
     const consent=()=>({policyVersion:state.policyVersion||"2026-12-09-v13",priceId:state.priceId,adultUk:adult.checked,acceptTerms:terms.checked,immediateAccess:immediate.checked,theme:document.documentElement.getAttribute("data-theme")==="light"?"light":"dark",...(state.mode==="test"&&new URLSearchParams(location.search).get("mp")==="1"?{region:"managed"}:{})});
     const subscribe=button(state.trialDays>0?"Start free trial – then "+monthly:"Subscribe – pay "+monthly,()=>showPayment(state,card,consent()),"primary","Loading secure payment…");
     subscribe.disabled=true;
     const update=()=>{subscribe.disabled=state.paymentFormReady===false||!adult.checked||!terms.checked||!immediate.checked;};
     checks.addEventListener("change",update);
     if(state.paymentFormReady===false)card.append(el("p","Secure payment form is awaiting configuration.","pw-status"));
     actions.append(subscribe);
   }
   if(state&&!state.existing&&!state.launchPending&&state.region!==null&&Array.isArray(state.plans)&&!state.plans.length)card.append(el("p","Subscription prices are temporarily unavailable. Refresh access to try again.","pw-status"));
   if(state?.existing&&!state.active){const recovery=el("p","Your existing subscription requires attention. ","pw-status");const link=el("a","Resolve billing");link.href="#billing";link.onclick=e=>{e.preventDefault();manageSubscription();};recovery.append(link);card.append(recovery);}
   actions.append(button("Refresh access",refresh,"secondary","Checking access…"),button("Sign out",signout,"text","Signing out…"));
   const legal=el("nav","","orbi-legal-links");legal.setAttribute("aria-label","Legal information");for(const [label,path] of [["Terms","terms"],["Privacy","privacy"],["Subscriptions & refunds","subscriptions"]]){const link=el("a",label);link.href=new URL("legal/"+path+"/",document.baseURI).href;legal.append(link);}card.append(actions,legal);
   // Keep the plan summary and transactional controls in independent columns.
   // On small screens they retain their original reading and keyboard order.
   const overview=el("div","","pw-overview"),details=el("div","","pw-details");
   while(card.firstChild&&card.firstChild!==msg)overview.append(card.firstChild);
   while(card.firstChild)details.append(card.firstChild);
   if(persistent){
     const liveOverview=existing.querySelector(".pw-overview"),liveDetails=existing.querySelector(".pw-details");
     // Preserve both logos, theme control and scroll container during plan selection.
     for(const child of [...liveOverview.children])if(!child.classList.contains("pw-brand"))child.remove();
     liveOverview.append(...overview.children);liveDetails.replaceChildren(...details.children);
     existing.className=card.className;card=existing;
   }else{card.append(overview,details);main.append(card);wrap.append(main);root.append(wrap);}
 }
 function stripeScript(){
   if(typeof window.Stripe==="function")return Promise.resolve(window.Stripe);
   if(!stripeLoad)stripeLoad=new Promise((resolve,reject)=>{
     const s=document.createElement("script");s.src="https://js.stripe.com/clover/stripe.js";s.async=true;
     s.onload=()=>typeof window.Stripe==="function"?resolve(window.Stripe):reject(Error("Stripe.js could not initialise."));
     s.onerror=()=>reject(Error("Unable to load secure payment form. Check your internet connection."));document.head.append(s);
   }).catch(e=>{stripeLoad=null;throw e;});
   return stripeLoad;
 }
 async function showPayment(state,card,consent){
   if(paymentOpen)return;paymentOpen=true;
   try{
     const [Stripe,data]=await Promise.all([stripeScript(),call("checkout",consent)]);
     if(!data.clientSecret||!data.publishableKey)throw Error("Payment form unavailable.");
     const stripe=Stripe(data.publishableKey,{developerTools:{assistant:{enabled:false}}});
     if(data.managed){
       // Outside the UK: Stripe's embedded checkout (Managed Payments; Stripe is the seller). Colours come from the
       // session's branding settings, set by the Worker to match the current theme.
       const make=data.uiMode==="embedded"?(stripe.initEmbeddedCheckout||stripe.createEmbeddedCheckoutPage):(stripe.createEmbeddedCheckoutPage||stripe.initEmbeddedCheckout);
       if(typeof make!=="function")throw Error("Payment form unavailable.");
       const error=card.querySelector("[data-billing-message]");error.hidden=true;
       const mount=el("div","","pw-embedded-checkout"),back=el("button","Back to plan","pw-button pw-secondary");back.type="button";
       const trialDays=Number(data.trialDays)||0;
       const note=el("p",trialDays>0?"Free for "+trialDays+" days, then "+planCharge(state.price)+", until you cancel. Payments outside the UK are processed by Stripe's Onelink as the seller, including any local tax.":"Payments outside the UK are processed by Stripe's Onelink as the seller, including any local tax.","pw-renewal");
       const checkout=await make.call(stripe,{fetchClientSecret:async()=>data.clientSecret});
       paymentElement={destroy:()=>{try{checkout.destroy();}catch(e){}}};
       back.onclick=()=>panel(state);
       card.querySelector(".pw-consent")?.remove();card.querySelector(".pw-actions")?.replaceChildren(back);
       const controls=card.querySelector(".pw-actions");controls.before(note,mount);
       checkout.mount(mount);return;
     }
     // Stripe runs inside its own iframe: resolve the shared CSS tokens before passing them to Appearance API.
     const getAppearance=()=>{const style=getComputedStyle(card),token=name=>style.getPropertyValue("--orbi-dark-"+name).trim();
     const field=token("field"),border=token("field-line"),accent=token("accent"),ink=token("text"),muted=token("text-2"),placeholder=token("muted"),danger=token("danger");
     return {theme:document.documentElement.getAttribute("data-theme")==="light"?"stripe":"night",labels:"above",variables:{colorPrimary:accent,colorBackground:field,colorText:ink,colorTextSecondary:muted,colorTextPlaceholder:placeholder,colorDanger:danger,fontFamily:"Inter, -apple-system, BlinkMacSystemFont, system-ui, sans-serif",fontSizeBase:"16px",fontWeightNormal:"400",fontWeightMedium:"500",borderRadius:"12px",spacingUnit:"4px"},rules:{
       ".Input":{border:"1px solid "+border,boxShadow:"none",backgroundColor:field},
       ".Input:focus":{border:"1px solid "+accent,boxShadow:"0 0 0 3px "+accent+"24"},
       ".Label":{color:muted,fontSize:"13px",fontWeight:"500"},
       ".Block":{border:"1px solid "+border,boxShadow:"none",backgroundColor:field},
       ".AccordionItem":{border:"1px solid "+border,boxShadow:"none",backgroundColor:field},
       ".Error":{color:danger,fontSize:"13px"}
     }};};
     const checkout=stripe.initCheckout({clientSecret:data.clientSecret,elementsOptions:{appearance:getAppearance(),fonts:[{cssSrc:"https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"}]}});
     checkoutThemeObserver=new MutationObserver(()=>{if(card.isConnected&&typeof checkout.changeAppearance==="function")checkout.changeAppearance(getAppearance());});checkoutThemeObserver.observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
     const result=await checkout.loadActions();
     if(result.type!=="success")throw Error(result.error?.message||"Payment form could not load.");
     const actions=result.actions, session=actions.getSession();let promoBusy=false,paymentReady=false;
     // Keep the plan summary in place (as the Managed Payments flow does); the payment form replaces only consent and actions.
     card.querySelector(".pw-actions")?.remove();card.querySelector(".pw-consent")?.remove();
     const error=card.querySelector("[data-billing-message]");error.hidden=true;
     const form=el("form","","pw-payment-form"),mount=el("div","","pw-payment-element");
     const baseAmount=state.price?.amount!=null?planTotal(state.price):card.querySelector(".pw-price strong")?.textContent||"";const amount=session.total?.total?.amount||baseAmount;
     const trialDays=Number(data.trialDays)||0,trialLabel="Start free trial – then "+planCharge(state.price);
     const payLabel=due=>due&&due!==baseAmount?"Subscribe – pay "+due+" now":"Subscribe – pay "+planCharge(state.price);
     const renewalText=trialDays>0?"Free for "+trialDays+" days, then "+baseAmount+" every "+periodWords(state.price)+" until you cancel. Cancel from your account menu before the trial ends and you won't be charged. If this card has already had an OrbiTrading trial, the trial ends at once and the first payment is taken now.":"Your subscription renews automatically. You can cancel from your account menu.";
     const renewal=el("p",renewalText,"pw-renewal");
     const submit=el("button",trialDays>0?trialLabel:payLabel(amount),"pw-button pw-primary");submit.type="submit";submit.disabled=true;
     const back=el("button","Back to plan","pw-button pw-secondary");back.type="button";back.onclick=()=>{if(!confirming&&!promoBusy)panel(state);};
     const note=el("p","Secure payments powered by Stripe. Card details are handled by Stripe.","pw-secure-note");
     const express=el("div","","pw-express"),walletMount=el("div","","pw-wallet-mount"),separator=el("p","or pay with card","pw-wallet-separator");express.hidden=false;separator.hidden=true;express.append(walletMount,separator);const promo=el("section","","pw-promo"),promoLabel=el("label","Promo code"),promoRow=el("div","","pw-promo-row"),promoInput=el("input"),apply=el("button","Apply","pw-button pw-secondary"),remove=el("button","Remove","pw-button pw-secondary"),promoStatus=el("p","","pw-promo-status"),summary=el("p","","pw-promo-summary");
     promoInput.id="pw-promo-code";promoInput.type="text";promoInput.maxLength=128;promoInput.autocomplete="off";promoInput.autocapitalize="characters";promoInput.spellcheck=false;promoInput.placeholder="Enter code";promoLabel.htmlFor=promoInput.id;apply.type=remove.type="button";remove.hidden=true;promoStatus.setAttribute("role","status");promoStatus.setAttribute("aria-live","polite");summary.hidden=true;
     promoRow.append(promoInput,apply,remove);promo.append(promoLabel,promoRow,promoStatus,summary);
     const canPromo=typeof actions.applyPromotionCode==="function"&&typeof actions.removePromotionCode==="function";promo.hidden=!canPromo;
     const syncControls=()=>{submit.disabled=!paymentReady||confirming||promoBusy;back.disabled=confirming||promoBusy;apply.disabled=confirming||promoBusy||!promoInput.value.trim();remove.disabled=confirming||promoBusy;promoInput.disabled=confirming||promoBusy;walletMount.inert=promoBusy||confirming;};
     const updatePrice=s=>{const due=s.total?.total?.amount||baseAmount,discount=s.discountAmounts?.find(d=>d.promotionCode),next=s.recurring?.dueNext?.total?.amount;
       submit.textContent=trialDays>0?trialLabel:payLabel(due);
       remove.hidden=!discount;apply.hidden=!!discount;if(discount)promoInput.value=discount.promotionCode;
       summary.hidden=!discount;summary.textContent=discount?"Discount: "+(discount.percentOff!=null?discount.percentOff+"%":discount.amount)+" · Due today: "+due:"";
       const duration=discount?.recurring?.type==="forever"?"Discount applies to recurring payments.":discount?.recurring?.type==="repeating"?"Discount applies for "+discount.recurring.durationInMonths+" months.":"Discount applies to the first payment.";
       renewal.textContent=(discount?duration+" Standard price: "+baseAmount+" per "+periodWords(state.price)+". "+(next?"Next payment: "+next+". ":""):"")+renewalText;
       syncControls();
     };
     const changePromo=async clear=>{if(promoBusy||confirming||!canPromo||(!clear&&!promoInput.value.trim()))return;promoBusy=true;promoStatus.textContent="Checking code…";syncControls();
       try{const r=clear?await actions.removePromotionCode():await actions.applyPromotionCode(promoInput.value.trim());if(r.type!=="success")throw Error(r.error?.message||"Promo code could not be applied.");if(clear)promoInput.value="";updatePrice(r.session||actions.getSession());promoStatus.textContent=clear?"Promo code removed.":"Promo code applied.";}
       catch(e){promoStatus.textContent=e.message||"Promo code could not be applied.";updatePrice(actions.getSession());}
       finally{promoBusy=false;syncControls();}
     };
     promoInput.oninput=syncControls;promoInput.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();changePromo(false);}};apply.onclick=()=>changePromo(false);remove.onclick=()=>changePromo(true);
     form.append(promo,express,mount,renewal,submit,back,note);card.querySelector(".orbi-legal-links").before(form);updatePrice(session);
     paymentElement=checkout.createPaymentElement({layout:{type:"tabs",defaultCollapsed:false}});
     paymentElement.on("ready",()=>{paymentReady=true;syncControls();});
     paymentElement.on("loaderror",e=>{message(e.error?.message||"Payment fields could not load.");});
     paymentElement.mount(mount);
     const confirmPayment=async walletEvent=>{if(confirming||promoBusy){walletEvent?.paymentFailed?.({reason:"fail",message:"Please wait until the promo code has been checked."});return;}confirming=true;syncControls();message("");const label=submit.textContent;submit.textContent="Confirming payment…";
       try{
         // The authenticated Stripe Customer already supplies the email. Passing it again causes Stripe to reject confirmation.
         const confirmation=await actions.confirm(walletEvent?{expressCheckoutConfirmEvent:walletEvent}:undefined);
         if(confirmation.type==="error")throw Error(confirmation.error?.message||"Payment could not be confirmed.");
         // Stripe may navigate to the return URL. Never unlock content on the browser result.
         location.replace(location.origin+"/workspace/?billing=success");
       }catch(err){walletEvent?.paymentFailed?.({reason:"fail",message:err.message});message(err.message);confirming=false;submit.textContent=label;syncControls();}
     };
     form.onsubmit=e=>{e.preventDefault();return confirmPayment();};
     // Stripe decides which official wallet buttons are actually available. Never simulate wallet brands.
     if(typeof checkout.createExpressCheckoutElement==="function"){try{
       expressElement=checkout.createExpressCheckoutElement({buttonHeight:44,buttonType:{googlePay:"subscribe"},paymentMethods:{applePay:"always",googlePay:"always",link:"never"},layout:{maxColumns:1,maxRows:3}});
       const visibility=e=>{express.hidden=!Object.values(e.availablePaymentMethods||{}).some(Boolean);};
       express.hidden=false;separator.hidden=true;expressElement.on("ready",e=>{visibility(e);separator.hidden=express.hidden;});expressElement.on("loaderror",e=>{console.warn("Express checkout load failed",e.error?.code||"unknown");express.hidden=true;});expressElement.on("confirm",event=>confirmPayment(event));expressElement.mount(walletMount);
     }catch(e){console.warn("Express checkout unavailable",e?.message||"unknown");express.hidden=true;expressElement?.destroy();expressElement=null;}}else express.hidden=true;
   }catch(e){panel(state,e.message);}
 }
 function money(amount,currency){const fmt=new Intl.NumberFormat("en-GB",{style:"currency",currency:currency.toUpperCase()});return fmt.format(amount/10**fmt.resolvedOptions().maximumFractionDigits);}
 function date(value){return value?new Date(value*1000).toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"}):"Not available";}
 let billingDialog=null;
 async function manageSubscription(){
   if(billingDialog?.open)return;
   const dialog=el("dialog","","pw-billing-dialog");billingDialog=dialog;
   const shell=el("div","","pw-billing-content"),header=el("header","","pw-billing-head"),title=el("h2","Manage subscription");title.id="pw-manage-title";
   const close=el("button","×","pw-billing-close");close.type="button";close.setAttribute("aria-label","Close subscription settings");close.onclick=()=>dialog.close();
   header.append(title,close);const body=el("div","","pw-billing-body"),status=el("p","","pw-billing-feedback");status.setAttribute("role","status");status.hidden=true;
   shell.append(header,status,body);dialog.append(shell);dialog.setAttribute("aria-labelledby",title.id);document.body.append(dialog);
   let cardElement=null,locked=false,cardThemeObserver=null;
   function report(text,error=false){status.hidden=!text;status.textContent=text||"";status.classList.toggle("is-error",error);}
   dialog.addEventListener("cancel",e=>{if(locked)e.preventDefault();});
   dialog.addEventListener("close",()=>{cardThemeObserver?.disconnect();cardElement?.destroy();dialog.remove();if(billingDialog===dialog)billingDialog=null;});
   function lock(value){locked=value;close.disabled=value;}
   function action(label,fn,kind="secondary"){
     const b=el("button",label,"pw-billing-button "+kind);b.type="button";b.onclick=async()=>{if(locked)return;lock(true);b.disabled=true;report("");try{await fn();}catch(e){report(e.message,true);}finally{b.disabled=false;lock(false);}};return b;
   }
   function section(name){const s=el("section","","pw-billing-section");s.append(el("h3",name));body.append(s);return s;}
   function row(parent,label,value){const r=el("div","","pw-billing-row");r.append(el("span",label),el("strong",value));parent.append(r);}
   function render(data){
     if(!dialog.open)return;cardThemeObserver?.disconnect();cardThemeObserver=null;cardElement?.destroy();cardElement=null;body.replaceChildren();
     if(data.mode==="test")body.append(el("p","Test mode — no real payments.","pw-test"));
     const plan=section("Current plan"),p=data.price;
     row(plan,"Plan","OrbiTrading Premium");
     if(p?.amount!=null)row(plan,"Price",money(p.amount,p.currency)+" / "+periodWords(p));
     const statusLabel=data.cancelAtPeriodEnd?"Cancels at period end":String(data.status||"none").replaceAll("_"," ").replace(/^./,c=>c.toUpperCase());
     row(plan,"Status",statusLabel);row(plan,data.cancelAtPeriodEnd?"Access ends":"Current period ends",date(data.periodEnd));
     if(data.ambiguous)plan.append(el("p","Multiple subscriptions detected. Contact support@orbitrading.org before changing billing.","pw-billing-note"));
     if(data.coolingOff){
       const money=new Intl.NumberFormat("en-GB",{style:"currency",currency:(data.coolingOff.currency||"gbp").toUpperCase()}).format(data.coolingOff.refund/100);
       const box=el("div","","pw-billing-actions");plan.append(el("p","Cooling-off: until "+date(data.coolingOff.until)+" you can cancel and get "+money+" back for the unused days of this month.","pw-billing-note"),box);
       box.append(action("Cancel and refund",async()=>{
         box.replaceChildren(el("p","Cancel now and get "+money+" back? Premium access ends immediately and no further payments will be taken.","pw-billing-note"),action("Yes, cancel and refund",async()=>{await call("cooling-off-cancel");await reload("Subscription cancelled. Your refund is on its way and we have emailed you the details.");},"primary"),action("Keep subscription",()=>render(data)));
       }));
     }
     if(data.canCancel||data.canResume){
       const controls=el("div","","pw-billing-actions");plan.append(controls);
       if(data.canResume)controls.append(action("Resume subscription",async()=>{await call("resume");await reload("Subscription will renew automatically.");},"primary"));
       else controls.append(action("Cancel subscription",async()=>{
         controls.replaceChildren(el("p",data.status==="trialing"?"Cancel your free trial? Access continues until "+date(data.periodEnd)+" and you won't be charged.":"Cancel renewal? Access continues until "+date(data.periodEnd)+". No immediate refund is issued.","pw-billing-note"));
         controls.append(action("Confirm cancellation",async()=>{await call("cancel");await reload("Renewal cancelled. Access continues until the end of your billing period.");},"danger"),action("Keep subscription",()=>{render(data);}));
       }));
     }
     const payment=section("Payment method");
     row(payment,"Card",data.card?data.card.brand.toUpperCase()+" •••• "+data.card.last4:"No card on file");
     if(data.card)row(payment,"Expires",new Intl.DateTimeFormat("en-GB",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(Date.UTC(data.card.expYear,data.card.expMonth-1,1))));
     if(data.canUpdate)payment.append(action("Update card",async()=>{
       const [Stripe,d]=await Promise.all([stripeScript(),call("card-setup")]);
       if(!dialog.open)return;
       const stripe=Stripe(d.publishableKey,{developerTools:{assistant:{enabled:false}}});
       const color=name=>getComputedStyle(dialog).getPropertyValue("--orbi-dark-"+name).trim();
       const elements=stripe.elements({clientSecret:d.clientSecret});
       const mount=el("div","","pw-billing-card-field");
       const form=el("form","","pw-billing-card-form"),label=el("p","New card","pw-billing-note");
       const cardStyle=()=>({base:{color:color("text"),fontSize:"16px",fontFamily:"Inter, system-ui, sans-serif","::placeholder":{color:color("muted")},iconColor:color("accent")},invalid:{color:color("danger")}});cardElement=elements.create("card",{style:cardStyle()});cardThemeObserver=new MutationObserver(()=>cardElement?.update({style:cardStyle()}));cardThemeObserver.observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
       const consent=el("p","By saving this card, you authorise OrbiTrading to use it for future subscription payments. No new subscription is created.","pw-billing-note");
       const save=el("button","Save payment method","pw-billing-button primary");save.type="submit";
       form.append(label,mount,consent,save,action("Back",()=>{render(data);}));
       payment.replaceChildren(el("h3","Update payment method"),form);cardElement.mount(mount);
       form.onsubmit=async e=>{e.preventDefault();if(locked)return;lock(true);save.disabled=true;report("");
         try{const result=await stripe.confirmCardSetup(d.clientSecret,{payment_method:{card:cardElement}});
           if(result.error)throw Error(result.error.message||"Card could not be saved.");
           if(result.setupIntent?.status!=="succeeded")throw Error("Card verification did not complete.");
           await call("card-save",{setupIntent:result.setupIntent.id});await reload("Payment method updated.");
         }catch(e){report(e.message,true);}finally{save.disabled=false;lock(false);}
       };
     }));
     const confirmations=section("Contract documents");confirmations.append(action("Contract confirmations",showConfirmations));
     const invoices=section("Billing history");
     if(!data.invoices?.length)invoices.append(el("p","No invoices yet.","pw-billing-note"));
     for(const invoice of data.invoices||[]){
       const r=el("div","","pw-billing-invoice"),info=el("div");info.append(el("strong",invoice.number),el("p",date(invoice.date)+" · "+invoice.status,"pw-billing-note"));r.append(info,el("strong",money(invoice.total,invoice.currency)));
       for(const [label,url] of [["PDF",invoice.pdf],["View",invoice.url]])if(url){const link=el("a",label);link.href=url;link.target="_blank";link.rel="noopener noreferrer";r.append(link);break;}
       invoices.append(r);
     }
     if(data.moreInvoices)invoices.append(el("p","Showing recent invoices.","pw-billing-note"));
   }
   async function reload(note){const d=await call("overview");render(d);report(note);}
   dialog.showModal();body.append(el("p","Loading billing details…","pw-billing-note"));
   try{await reload();}catch(e){body.replaceChildren();report(e.message,true);body.append(action("Try again",()=>reload()));}
 }
 const loaded=new Map();
 function load(file){
   if(!loaded.has(file))loaded.set(file,new Promise((res,rej)=>{
     const script=document.createElement("script");script.src=file;script.onload=res;
     script.onerror=()=>{script.remove();loaded.delete(file);rej(Error("Protected content could not be loaded."));};
     document.body.append(script);
   }));
   return loaded.get(file);
 }
 function retryRefresh(){
   if(retryTimer)return;
   const remaining=Math.max(verifiedUntil,resumeGrace)-Date.now();
   if(remaining<=0)return;
   retryTimer=setTimeout(()=>{retryTimer=null;refresh();},Math.min(retryDelay,remaining));
   retryDelay=Math.min(10000,retryDelay*2);
 }
 // Optional usage analytics are off until the subscriber explicitly opts in.
 async function analytics(body){
   const u=C()?.user;if(!u||!opened)return null;
   try{const r=await fetch("/api/platform/analytics",{method:"POST",headers:{authorization:"Bearer "+await u.getIdToken(),"content-type":"application/json"},body:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(5000)});return r.ok?await r.json():null;}catch{return null;}
 }
 function observation(error){
   if(!telemetry?.enabled||document.hidden||!opened||!C()?.user)return;
   const feature=location.pathname.split("/")[1]||"dashboard";
   if(!["dashboard","trading","coding","lessons","trainers","games","firms"].includes(feature))return;
   const device=innerWidth<600?"phone":innerWidth<1000?"tablet":"desktop",bucket=Math.floor(Date.now()/120000);
   const key=feature+":"+device+":"+bucket+":"+(error||"sample");
   if(telemetry.keys.has(key))return;telemetry.keys.add(key);
   if(telemetry.keys.size>100){telemetry.keys.clear();telemetry.keys.add(key);}
   void analytics({action:"sample",feature,device,...(error?{error}:{})});
 }
 async function initAnalytics(){
   const user=C()?.user,result=await analytics({action:"preference"});
   if(!user||C()?.user!==user)return;
   telemetry={enabled:result?.enabled===true,keys:new Set()};observation();
 }
 window.addEventListener("orbi-analytics-consent",e=>{telemetry={enabled:e.detail?.enabled===true,keys:new Set()};observation();});
 window.addEventListener("error",()=>observation("runtime"));
 window.addEventListener("unhandledrejection",()=>observation("unhandled-rejection"));
 // Account status shown in the account menu: "Premium" or "Trial".
 let accountPlan="";
 async function refresh(){
   if(busy||paymentOpen||!C()?.on)return;busy=true;
   const initial=!opened&&!root.querySelector(".pw-screen");
   if(initial)window.OrbiLoading?.show("Checking your access…");
   try{
     const state=await call("session");
     if(!state.active){verifiedUntil=0;if(opened){location.reload();return;}panel(state);return;}
     if(state.status!=="verification_pending")accountPlan=state.status==="trialing"?"Trial":"Premium";
     const at=Date.now();lastChecked=at;resumeGrace=0;
     if(Number.isFinite(state.sessionExpiresAt)&&state.sessionExpiresAt>0)
       verifiedUntil=Math.min(at+300000,state.sessionExpiresAt);
     else if(!state.verificationPending)verifiedUntil=at+300000;
     else if(!verifiedUntil)verifiedUntil=at+15000;
     observation();
     if(state.verificationPending)retryRefresh();
     else {clearTimeout(retryTimer);retryTimer=null;retryDelay=2000;}
     if(!opened){
       window.OrbiBilling=Object.freeze({manage:manageSubscription,plan:()=>accountPlan});
       window.OrbiLoading?.show("Preparing your workspace…");
       if(!loaded.size)root.replaceChildren();
       window.OrbiLessonOverrides=state.lessonOverrides&&typeof state.lessonOverrides==="object"?state.lessonOverrides:{};
       window.OrbiPracticePresets=state.practicePresets&&typeof state.practicePresets==="object"?state.practicePresets:{};
       for(const file of files)await load(file);
       opened=true;void initAnalytics();
       if(new URLSearchParams(location.search).get("account")==="subscription"){
         const u=new URL(location.href);u.searchParams.delete("account");history.replaceState(history.state,"",u);await manageSubscription();
       }
       if(new URLSearchParams(location.search).get("billing")==="success"){const u=new URL(location.href);u.searchParams.delete("billing");u.searchParams.delete("session_id");history.replaceState(history.state,"",u);await showConfirmations();}
     }
   }catch(e){
     if(opened&&(!e.status||e.status===429||e.status>=500)&&Date.now()<Math.max(verifiedUntil,resumeGrace)){
       retryRefresh();
     }else if(opened)location.reload();else panel(null,e.message);
   }
   finally{busy=false;window.OrbiLoading?.hide();}
 }
 async function start(){
   if(!C()){panel(null,"Authentication unavailable. Please refresh.");window.OrbiLoading?.hide();return;}
   await C().ready();
   const original=C().signOut.bind(C());
   C().signOut=async()=>{dispatchEvent(new Event("orbitrading:signed-out"));try{await fetch("/api/billing/logout",{method:"POST",credentials:"same-origin",keepalive:true,signal:AbortSignal.timeout(4000)});}catch{}return original();};
   const signedIn=()=>{if(!C().on)return;const uid=C().user.uid;if(account&&uid!==account){location.reload();return;}account=uid;if(!timer)timer=setInterval(()=>{if(!document.hidden)refresh();},120000);refresh();};
   C().onChange(u=>{if(account&&u?.uid!==account){location.reload();return;}signedIn();});
   window.addEventListener("orbi-auth-ready",signedIn);
   if(C().on)signedIn();
   // Hidden tabs make no protected requests, so the periodic check pauses there instead of
   // re-verifying billing every two minutes. On return, check once if the last check is stale;
   // a transient failure then gets a short bounded retry window before the existing reload.
   document.addEventListener("visibilitychange",()=>{
     if(document.hidden||!C()?.on||Date.now()-lastChecked<110000)return;
     if(opened&&Date.now()>=verifiedUntil)resumeGrace=Date.now()+30000;
     refresh();
   });
   window.addEventListener("orbi-app-resume",()=>{if(C()?.on&&!paymentOpen)refresh();});
   if("serviceWorker" in navigator){for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister();if("caches" in window)for(const k of await caches.keys())if(k.startsWith("tip-"))await caches.delete(k);}
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
