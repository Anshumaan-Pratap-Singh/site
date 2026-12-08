const rail=document.querySelector(".landing-orbit");
if(!rail)return;
const links=[...rail.querySelectorAll(".tab")];
for(const link of links){const icon=document.createElementNS("http://www.w3.org/2000/svg","svg");paintSharedIcon(icon,link.dataset.orbIcon);link.prepend(icon);}
const halo=document.createElement("span");halo.className="orb-nav-halo";halo.setAttribute("aria-hidden","true");rail.append(halo);
navMotionStates.set(rail,{halo,active:null,x:0,y:0,animation:null});
function layoutPublicRail(){equalizeRail(rail);animateNavigation(rail,true);}
const publicRailObserver=new ResizeObserver(layoutPublicRail);publicRailObserver.observe(rail);
layoutPublicRail();
const demoLink=links.find(a=>/\/demo(?:\/index\.html|\/)?$/.test(new URL(a.href).pathname));
const landingURL=new URL("../landing/",demoLink.href);
const sectionNames=new Map(links.filter(a=>a!==demoLink).map(a=>[a,new URL(a.href).hash]));
const kind=u=>/\/(?:assets\/)?demo(?:\/index\.html|\/)?$/.test(u.pathname)?"demo":((u.pathname==="/"&&!u.search)||/\/(?:assets\/)?landing(?:\/index\.html|\/)?$/.test(u.pathname))?"landing":null;
const panes={landing:document.querySelector('[data-public-view-pane="landing"]'),demo:document.querySelector('[data-public-view-pane="demo"]')};
const demoLabel=document.querySelector(".site-header .demo-label");
const scrollport=panes.landing;
let current=document.body.dataset.publicView||"landing";
let switching=false,serial=0,pending=false,scrollLock=null;
let selectedLink=null;
function select(link,force=false){
 if(!link)return;
 if(selectedLink!==link){
  for(const a of links){a.classList.toggle("on",a===link);if(a===link)a.setAttribute("aria-current",a===demoLink?"page":"location");else a.removeAttribute("aria-current");}
  selectedLink=link;
 }
 animateNavigation(rail,force);
}
function sections(){return [...sectionNames].map(([a,hash])=>({a,el:document.getElementById(hash.slice(1))})).filter(x=>x.el)}
function update(){
 pending=false;if(switching)return;
 if(current==="demo"){select(demoLink);return}
 if(scrollLock){select(scrollLock);return}
 let selected=links[0];const list=sections();
 for(const {a,el} of list)if(el.getBoundingClientRect().top<=innerHeight*.38)selected=a;
 if(scrollport.clientHeight+scrollport.scrollTop>=scrollport.scrollHeight-3&&list.length)selected=list.at(-1).a;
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
// Keep one demo root and load its runtime on the first visit.
function waitForDemo(){
 const host=document.getElementById("demo-root");
 if(host.querySelector(".orb-practice-home"))return Promise.resolve();
 return new Promise((resolve,reject)=>{
  const observer=new MutationObserver(()=>{if(host.querySelector(".orb-practice-home")){clearTimeout(timer);observer.disconnect();resolve()}});
  const timer=setTimeout(()=>{observer.disconnect();reject(Error("Demo render did not initialise"))},5000);
  observer.observe(host,{childList:true,subtree:true});
 });
}
const demoHubObserver=new MutationObserver(()=>{
 observeLibraryOrbit();
 const hub=document.querySelector("#demo-root .orb-lesson-hub-text");
 if(hub&&!hub.querySelector(".orb-refined-hub-icon")){const icon=hub.querySelector(":scope > svg");if(icon){icon.classList.add("orb-refined-hub-icon");paintSharedIcon(icon,"Market Games")}}
});
demoHubObserver.observe(document.getElementById("demo-root"),{childList:true,subtree:true});
let demoReady=null;
const demoStatus=document.createElement("div");
demoStatus.className="empty card";
demoStatus.hidden=true;
demoStatus.setAttribute("role","status");
panes.demo.prepend(demoStatus);
function loadDemo(){
 if(demoReady)return demoReady;
 demoStatus.hidden=false;
 demoStatus.textContent="Loading Market Games…";
 const load=window.OrbiDemo?Promise.resolve():new Promise((resolve,reject)=>{
  const script=document.createElement("script");
  const base=new URL(demoLink.href);
  if(!base.pathname.endsWith("/")&&!base.pathname.endsWith(".html"))base.pathname+="/";
  script.src=new URL("games.js",base).href;
  script.onload=resolve;
  script.onerror=()=>{script.remove();reject(Error("Demo download failed"))};
  document.head.append(script);
 });
 demoReady=load.then(waitForDemo).then(()=>{demoStatus.hidden=true;}).catch(()=>{
  demoReady=null;
  const retry=document.createElement("button");
  retry.type="button";retry.className="button";retry.textContent="Retry loading games";
  retry.onclick=()=>void loadDemo();
  demoStatus.replaceChildren("Market Games could not load. ",retry);
 });
 return demoReady;
}
if(current==="demo")void loadDemo();
function setLinks(){
 const base=current==="landing"?new URL(location.href):new URL(landingURL.href);base.hash="";
 for(const [a,hash] of sectionNames)a.setAttribute("href",base.href+hash);
}
function scrollToSection(url){
 const target=current==="landing"&&url.hash?document.getElementById(url.hash.slice(1)):null;
 scrollLock=current==="landing"?([...sectionNames].find(([,hash])=>hash===url.hash)?.[0]||links[0]):null;
 if(scrollLock)select(scrollLock);
 const pane=panes[current];
 if(target){const top=target.getBoundingClientRect().top-pane.getBoundingClientRect().top+pane.scrollTop-20;pane.scrollTop=Math.max(0,top);}
 else pane.scrollTop=0;
}
async function navigate(url,push=true,selected=null){
 const type=kind(url);if(!type)return;
 if(type===current){if(switching){serial++;switching=false;queue()}return}
 const token=++serial;switching=true;
 const destination=selected||(type==="demo"?demoLink:[...sectionNames].find(([,hash])=>hash===url.hash)?.[0]||links[0]);
 try{
  if(token!==serial)return;
  const previous=current;
  // Same state switch as a dashboard tab: one live shell, no HTML import,
  // no stylesheet change, no remount, no browser snapshot or document scroll.
  const oldPane=panes[previous],newPane=panes[type];
  oldPane.__publicEntrance?.cancel();
  oldPane.setAttribute("aria-hidden","true");oldPane.inert=true;
  newPane.setAttribute("aria-hidden","false");newPane.inert=false;
  if(demoLabel)demoLabel.hidden=type!=="demo";
  current=type;document.body.dataset.publicView=type;
  if(type==="demo"){void loadDemo();observeLibraryOrbit();queueLibraryOrbit()}
  document.title=type==="demo"?"Free Market Games | OrbiTrading":"Trading & Quant Interview Preparation | OrbiTrading";
  if(push)history.pushState(null,"",url.href);
  const signin=document.querySelector(".site-header .button.compact");
  if(signin)signin.href=type==="demo"?"/dashboard/?from=demo":"/dashboard/";
  setLinks();
  scrollToSection(url);
  select(destination);
  // Exactly the dashboard's whole-view entrance, applied before first paint.
  if(!reduced()&&newPane.animate)newPane.__publicEntrance=newPane.animate([{opacity:.35},{opacity:1}],{duration:200,easing:"cubic-bezier(.3,.7,.3,1)",fill:"backwards"});
  switching=false;queue();
  if(previous==="demo"&&window.OrbiDemo&&!document.querySelector("#demo-root .orb-practice-home")){
   // Dispose a running game when leaving, while retaining the persistent root.
   window.OrbiDemo.reset();
   demoReady=null;
  }
 }catch(e){
  if(token!==serial)return;
  switching=false;console.error("Public navigation failed",e);queue();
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
scrollport.addEventListener("scroll",queue,{passive:true});window.addEventListener("resize",()=>{layoutPublicRail();if(selectedLink)select(selectedLink,true);queue()},{passive:true});window.addEventListener("hashchange",queue);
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
