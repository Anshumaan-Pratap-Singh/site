/* Web: one workspace address, /workspace/#<tab>[-<view>], matching the Admin Panel's
   /admin/#<section> scheme. Older clean paths (/dashboard/, /trading/?view=…) and
   bare hashes are rewritten in place. The Android app keeps its native hash routing. */
(function(){
 "use strict";
 const pages={dashboard:"Dashboard",trading:"Trading Questions",coding:"Coding Bank",lessons:"Lessons",trainers:"Trainers",games:"Market Games",firms:"Firms"};
 const native=location.hostname==="appassets.androidplatform.net"||!!window.WBAndroid||location.protocol==="file:"||!!window.claude;
 const base=document.querySelector("base"),root=new URL(base?base.href:"./",location.href);
 if(base)base.href=root.href;
 const workspace=new URL("workspace/",root);
 const own=k=>Object.prototype.hasOwnProperty.call(pages,k);
 function parse(value){
   const raw=String(value||"").replace(/^#/,""),i=raw.indexOf("-"),tab=i<0?raw:raw.slice(0,i);
   return tab==="glossary"?{tab:"dashboard",sub:""}:own(tab)?{tab,sub:i<0?"":raw.slice(i+1)}:null;
 }
 // Legacy clean path, e.g. /coding/?view=python, used only to build the first route.
 function legacy(){
   const u=new URL(location.href),p=u.pathname.startsWith(root.pathname)?u.pathname.slice(root.pathname.length):"";
   const tab=p.replace(/(?:\/index\.html|\/|\.html)$/,"");
   return {tab:own(tab)?tab:"dashboard",sub:u.searchParams.get("view")||""};
 }
 const current=()=>parse(location.hash)||{tab:"dashboard",sub:""};
 const key=r=>"#"+r.tab+(r.sub?"-"+r.sub:"");
 function title(r){document.title=r.tab==="dashboard"?"OrbiTrading":pages[r.tab]+" | OrbiTrading";}
 if(!native){
   const first=parse(location.hash)||legacy(),u=new URL(location.href);
   u.searchParams.delete("view");
   const target=workspace.pathname+u.search+key(first);
   if(location.pathname+location.search+location.hash!==target)history.replaceState(history.state,"",target);
   title(first);
   window.addEventListener("hashchange",()=>{
     const r=parse(location.hash);if(r)title(r);
   },true);
 }
 window.OrbiRoute=Object.freeze({
   get hash(){return native?location.hash:key(current());},
   set hash(value){
     if(native){location.hash=value;return;}
     const r=parse(value);if(!r||key(r)===key(current()))return;
     location.hash=key(r);
   }
 });
})();
