/* Clean web paths; retain the app's native Android hash routing. */
(function(){
 "use strict";
 const pages={dashboard:"Dashboard",trading:"Trading Questions",coding:"Coding Bank",lessons:"Lessons",trainers:"Trainers",games:"Market Games",firms:"Firms",glossary:"Glossary"};
 const native=location.hostname==="appassets.androidplatform.net"||!!window.WBAndroid||location.protocol==="file:"||!!window.claude;
 const base=document.querySelector("base"),root=new URL(base?base.href:"./",location.href);
 if(base)base.href=root.href;
 const own=k=>Object.prototype.hasOwnProperty.call(pages,k);
 function parse(value){
   const raw=String(value||"").replace(/^#/,""),i=raw.indexOf("-"),tab=i<0?raw:raw.slice(0,i);
   return own(tab)?{tab,sub:i<0?"":raw.slice(i+1)}:null;
 }
 function current(){
   const u=new URL(location.href),p=u.pathname.startsWith(root.pathname)?u.pathname.slice(root.pathname.length):"";
   const tab=p.replace(/(?:\/index\.html|\/|\.html)$/,"");
   return parse(location.hash)||{tab:own(tab)?tab:"dashboard",sub:u.searchParams.get("view")||""};
 }
 const key=r=>"#"+r.tab+(r.sub?"-"+r.sub:"");
 function address(r){
   const u=new URL(r.tab==="dashboard"?(location.hostname==="orbitrading.org"?"dashboard/":""):r.tab+"/",root);
   u.search=location.search;
   if(r.sub)u.searchParams.set("view",r.sub);else u.searchParams.delete("view");
   return u;
 }
 function title(r){document.title=r.tab==="dashboard"?"OrbiTrading":pages[r.tab]+" | OrbiTrading";}
 let previousURL=location.href,previousKey=key(current());
 function notify(oldURL,newURL){window.dispatchEvent(new HashChangeEvent("hashchange",{oldURL,newURL}));}
 if(!native){
   const initial=current();
   if(parse(location.hash)||(location.hostname==="orbitrading.org"&&location.pathname==="/")||/(?:\/index\.html|\/dashboard\/?|\/dashboard\.html)$/.test(location.pathname))history.replaceState(history.state,"",address(initial));
   previousURL=location.href;previousKey=key(initial);title(initial);
   window.addEventListener("popstate",()=>{
     const r=current(),next=key(r),old=previousURL;
     if(parse(location.hash))history.replaceState(history.state,"",address(r));
     previousURL=location.href;title(r);
     if(next!==previousKey){previousKey=next;notify(old,previousURL);}
   });
   window.addEventListener("hashchange",event=>{
     if(!event.isTrusted||!parse(location.hash))return;
     const r=current();history.replaceState(history.state,"",address(r));
     previousURL=location.href;previousKey=key(r);title(r);
   },true);
 }
 window.OrbiRoute=Object.freeze({
   get hash(){return native?location.hash:key(current());},
   set hash(value){
     if(native){location.hash=value;return;}
     const r=parse(value);if(!r||key(r)===key(current()))return;
     const old=location.href;history.pushState(null,"",address(r));const next=location.href;
     previousURL=next;previousKey=key(r);title(r);setTimeout(()=>notify(old,next),0);
   }
 });
})();
