const rail=document.querySelector(".landing-orbit");
if(!rail)return;
const links=[...rail.querySelectorAll(".tab")];
for(const link of links){const icon=document.createElementNS("http://www.w3.org/2000/svg","svg");paintSharedIcon(icon,link.dataset.orbIcon);link.prepend(icon);}
const halo=document.createElement("span");halo.className="orb-nav-halo";halo.setAttribute("aria-hidden","true");rail.append(halo);
navMotionStates.set(rail,{halo,active:null,x:0,y:0,animation:null});
const demoLink=links.find(a=>/\/demo(?:\/index\.html|\/)?$/.test(new URL(a.href).pathname));
const landingURL=new URL("../landing/",demoLink.href);
const sectionNames=new Map(links.filter(a=>a!==demoLink).map(a=>[a,new URL(a.href).hash]));
const kind=u=>/\/(?:assets\/)?demo(?:\/index\.html|\/)?$/.test(u.pathname)?"demo":((u.pathname==="/"&&!u.search)||/\/(?:assets\/)?landing(?:\/index\.html|\/)?$/.test(u.pathname))?"landing":null;
let current=document.body.classList.contains("orbi-game-demo")?"demo":"landing";
let switching=false,serial=0,pending=false,scrollLock=null;
const parts=doc=>[...doc.body.children].filter(el=>/^(HEADER|MAIN|FOOTER)$/.test(el.tagName));
const styles=doc=>[...doc.head.querySelectorAll('link[rel="stylesheet"]')];
const pageCache=new Map();
const initial={title:document.title,bodyClass:document.body.className,parts:parts(document),styles:styles(document).map(el=>({el,media:el.media}))};
pageCache.set(current,Promise.resolve(initial));
function select(link){
 if(!link)return;
 for(const a of links){a.classList.toggle("on",a===link);if(a===link)a.setAttribute("aria-current",a===demoLink?"page":"location");else a.removeAttribute("aria-current");}
 animateNavigation(rail);
}
function sections(){return [...sectionNames].map(([a,hash])=>({a,el:document.getElementById(hash.slice(1))})).filter(x=>x.el)}
function update(){
 pending=false;if(switching)return;
 if(current==="demo"){select(demoLink);return}
 if(scrollLock){select(scrollLock);return}
 let selected=links[0];const list=sections();
 for(const {a,el} of list)if(el.getBoundingClientRect().top<=innerHeight*.38)selected=a;
 if(innerHeight+window.scrollY>=document.documentElement.scrollHeight-3&&list.length)selected=list.at(-1).a;
 select(selected);
 // The scroll-selected section must also be the actual URL, so refresh,
 // sharing and browser history do not silently return to Overview.
 const hash=sectionNames.get(selected);
 if(hash&&location.hash!==hash&&(hash!=="#overview"||location.hash)){
  const url=new URL(location.href);url.hash=hash;
  history.replaceState(history.state,"",url.href);
 }
}
function queue(){if(!pending){pending=true;requestAnimationFrame(update)}}
function loadScript(url){return new Promise((resolve,reject)=>{const el=document.createElement("script");el.src=url;el.onload=resolve;el.onerror=()=>{el.remove();reject(Error("Cannot load public demo script"))};document.head.append(el)})}
let demoReady=null;
function prepareDemo(){
 if(window.OrbiDemo)return Promise.resolve();
 if(!demoReady)demoReady=loadScript(new URL("dice3d.js",demoLink.href).href).then(()=>loadScript(new URL("games.js",demoLink.href).href)).then(()=>{if(!window.OrbiDemo)throw Error("Demo runtime missing")}).catch(e=>{demoReady=null;throw e});
 return demoReady;
}
// React may commit asynchronously, even when all scripts are already cached.
function waitForDemo(host){
 if(host.querySelector(".demo-game-list"))return Promise.resolve();
 return new Promise((resolve,reject)=>{
  const observer=new MutationObserver(()=>{if(host.querySelector(".demo-game-list")){clearTimeout(timer);observer.disconnect();resolve()}});
  const timer=setTimeout(()=>{observer.disconnect();reject(Error("Demo render did not initialise"))},5000);
  observer.observe(host,{childList:true,subtree:true});
 });
}
function preparePage(type,url){
 if(pageCache.has(type))return pageCache.get(type);
 const added=[];
 const promise=(async()=>{
  const source=new URL(url.href);source.hash="";
  const peer=document.getElementById("orbi-public-peer");
  if(!peer)throw Error("Shared public view missing");
  const doc=new DOMParser().parseFromString(JSON.parse(peer.textContent),"text/html");
  if(!doc.body.classList.contains("orbi-public")||!doc.querySelector(".landing-orbit"))throw Error("Unexpected public document");
  const nodes=parts(doc).map(el=>document.importNode(el,true));
  if(!nodes.some(el=>el.matches(type==="demo"?"#demo-root":".landing-main")))throw Error("Public view missing");
  const base=doc.querySelector("base[href]")?new URL(doc.querySelector("base[href]").getAttribute("href"),source):source;
  const waits=[];
  for(const original of styles(doc)){
   const href=new URL(original.getAttribute("href"),base);
   // External web fonts must never block a public route transition.
   if(href.origin!==location.origin||/^\/https?:\/\//.test(href.pathname))continue;
   const shared=[...document.head.querySelectorAll('link[rel="stylesheet"]')].find(el=>el.href===href.href&&/\/(?:landing-orbit|theme-control|branding)\.css$/.test(href.pathname));
   if(shared)continue;
   const el=document.importNode(original,true),media=el.media;
   el.href=href.href;el.media="not all";
   waits.push(new Promise((resolve,reject)=>{el.onload=resolve;el.onerror=()=>reject(Error("Public stylesheet unavailable"));document.head.append(el)}));
   added.push({el,media});
  }
  await Promise.all(waits);
  // Force CSSOM parsing during warmup, rather than on the first visible demo frame.
  for(const {el} of added){try{void el.sheet.cssRules.length}catch{}}
  if(type==="demo"){
   await prepareDemo();
   const host=nodes.find(el=>el.id==="demo-root");
   window.OrbiDemo.mount(host);
   await waitForDemo(host);
   const theme=nodes.find(el=>el.tagName==="HEADER")?.querySelector("#demo-theme");
   if(theme&&!theme.firstChild)theme.append(window.OrbiTheme.button());
  }
  return {title:doc.title,bodyClass:doc.body.className,parts:nodes,styles:added};
 })().catch(e=>{for(const {el} of added)el.remove();pageCache.delete(type);throw e});
 pageCache.set(type,promise);return promise;
}
let activePage=initial;
function setLinks(){
 const base=current==="landing"?new URL(location.href):new URL(landingURL.href);base.hash="";
 for(const [a,hash] of sectionNames)a.setAttribute("href",base.href+hash);
}
function scrollToSection(url){
 const target=current==="landing"&&url.hash?document.getElementById(url.hash.slice(1)):null;
 scrollLock=current==="landing"?([...sectionNames].find(([,hash])=>hash===url.hash)?.[0]||links[0]):null;
 if(scrollLock)select(scrollLock);
 if(target)target.scrollIntoView({behavior:"instant",block:"start"});else window.scrollTo({top:0,behavior:"instant"});
}
async function navigate(url,push=true,selected=null){
 const type=kind(url);if(!type)return;
 if(type===current){if(switching){serial++;switching=false;queue()}return}
 const token=++serial;switching=true;
 const destination=selected||(type==="demo"?demoLink:[...sectionNames].find(([,hash])=>hash===url.hash)?.[0]||links[0]);
 // Keep the current selection until the target is ready; never animate the
 // navigator ahead of a cold demo load.
 if(type!=="demo")select(destination);
 try{
  const page=await preparePage(type,url);
  if(type==="demo"){
   await prepareDemo();
   const host=page.parts.find(el=>el.id==="demo-root");
   window.OrbiDemo.mount(host);
   await waitForDemo(host);
  }
  if(token!==serial)return;
  // All resources and the React tree are ready. Commit the route in one
  // synchronous task, before the browser can paint an intermediate DOM.
  const previous=activePage,leavingDemo=current==="demo";
  const deferDemoEntrance=type==="demo"&&!reduced();
  const entranceParts=page.parts.filter(el=>el.tagName!=="HEADER");
  if(deferDemoEntrance)for(const el of entranceParts){el.__publicEntrance?.cancel();el.style.opacity=".35";el.style.willChange="opacity";}
  for(const {el,media} of page.styles)el.media=media;
  for(const {el} of previous.styles)if(!/\/(?:landing-orbit|theme-control|branding)\.css$/.test(new URL(el.href).pathname)&&!page.styles.some(s=>s.el===el))el.media="not all";
  for(const el of previous.parts)el.remove();
  document.body.className=page.bodyClass;
  document.body.setAttribute("data-orbi-shared-shell","");
  document.title=page.title;
  for(const el of page.parts){
   if(el.tagName==="HEADER")rail.before(el);else document.body.append(el);
  }
  current=type;activePage=page;
  if(push)history.pushState(null,"",url.href);
  setLinks();
  const theme=document.getElementById(current==="demo"?"demo-theme":"theme");
  if(theme&&!theme.firstChild)theme.append(window.OrbiTheme.button());
  scrollToSection(url);
  // Match motion-orbital-v21.js: .35 → 1, 200ms, same easing.
  // No document snapshot, no opaque shield, no double exposure, no animation
  // on the persistent rail or header. Start before the first visible paint.
  const animateEntrance=()=>{
   for(const el of entranceParts){
    el.__publicEntrance?.cancel();
    el.style.removeProperty("opacity");
    el.style.removeProperty("will-change");
    if(!reduced()&&el.animate)el.__publicEntrance=el.animate([{opacity:.35},{opacity:1}],{duration:200,easing:"cubic-bezier(.3,.7,.3,1)",fill:"backwards"});
   }
  };
  if(deferDemoEntrance){
   // Hold the initial opacity until after layout and a compositor frame.
   // Safari must not consume the animation while it activates demo styles.
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(token===serial&&current==="demo"){select(destination);animateEntrance();switching=false;queue();}
    else for(const el of entranceParts){el.style.removeProperty("opacity");el.style.removeProperty("will-change")}
   }));
  }else animateEntrance();
  if(!deferDemoEntrance){switching=false;queue();}
  if(leavingDemo){
   window.OrbiDemo.unmount();
   window.OrbiDemo.mount(previous.parts.find(el=>el.id==="demo-root"));
  }
 }catch(e){
  if(token!==serial)return;
  switching=false;
  // Keep direct URLs as the reliable fallback if assets or fetch are unavailable.
  for(const el of activePage.parts)el.style.removeProperty("visibility");
  console.error("Public navigation failed",e);
  select(current==="demo"?demoLink:links[0]);
  queue();
 }
}
document.addEventListener("click",e=>{
 if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 const a=e.target.closest?.("a[href]");if(!a||a.hasAttribute("download")||(a.target&&a.target!=="_self"))return;
 const url=new URL(a.href,location.href),type=kind(url);
 if(url.origin!==location.origin||!type)return;
 if(type===current){
  if(switching){serial++;switching=false;queue()}
  e.preventDefault();
  if(url.href!==location.href)history.pushState(null,"",url.href);
  if(current==="demo")select(demoLink);
  else scrollToSection(url);
  queue();return;
 }
 e.preventDefault();navigate(url,true,links.includes(a)?a:null);
},true);
window.addEventListener("popstate",()=>{const url=new URL(location.href);if(kind(url)&&kind(url)!==current)navigate(url,false);else{if(switching){serial++;switching=false}scrollToSection(url);queue()}});
// Release the explicit selection only when the user resumes scrolling.
function releaseScrollLock(){if(scrollLock){scrollLock=null;queue()}}
window.addEventListener("wheel",releaseScrollLock,{passive:true});
window.addEventListener("touchmove",releaseScrollLock,{passive:true});
window.addEventListener("keydown",e=>{
 if(!e.defaultPrevented&&!/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target?.tagName||"")&&
 ["ArrowUp","ArrowDown","PageUp","PageDown","Home","End"," "].includes(e.key))releaseScrollLock();
});
window.addEventListener("scroll",queue,{passive:true});window.addEventListener("resize",queue,{passive:true});window.addEventListener("hashchange",queue);
function warm(){
 
 const type=current==="landing"?"demo":"landing";
 const url=type==="demo"?new URL(demoLink.href):landingURL;
 preparePage(type,url).catch(()=>{});
}
warm();
setLinks();
if(current==="landing"&&[...sectionNames.values()].includes(location.hash)){
 const entryURL=new URL(location.href);
 // Restore the section again after the initial layout settles, since a
 // browser's own reload scroll restoration can otherwise override it.
 scrollToSection(entryURL);
 const restore=()=>{
  if(current==="landing"&&!switching&&scrollLock&&location.href===entryURL.href)
   scrollToSection(entryURL);
 };
 if(document.readyState==="complete")requestAnimationFrame(restore);
 else window.addEventListener("load",()=>requestAnimationFrame(restore),{once:true});
 window.addEventListener("pageshow",e=>{if(!e.persisted)requestAnimationFrame(restore)},{once:true});
}
queue();
