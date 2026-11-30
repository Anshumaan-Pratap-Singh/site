const rail=document.querySelector(".landing-orbit");
if(!rail)return;
const links=[...rail.querySelectorAll(".tab")];
for(const link of links){const icon=document.createElementNS("http://www.w3.org/2000/svg","svg");paintSharedIcon(icon,link.dataset.orbIcon);link.prepend(icon);}
const halo=document.createElement("span");halo.className="orb-nav-halo";halo.setAttribute("aria-hidden","true");rail.append(halo);
navMotionStates.set(rail,{halo,active:null,x:0,y:0,animation:null});
const demoPage=document.body.classList.contains("orbi-game-demo");
const demoLink=links.find(a=>/\/demo(?:\/index\.html|\/)?$/.test(new URL(a.href).pathname));
function select(link){for(const a of links){a.classList.toggle("on",a===link);if(a===link)a.setAttribute("aria-current",demoPage?"page":"location");else a.removeAttribute("aria-current");}animateNavigation(rail);}
const sections=links.filter(a=>a.getAttribute("href").startsWith("#")).map(a=>({a,el:document.getElementById(a.hash.slice(1))})).filter(x=>x.el);
let pending=false;
function update(){pending=false;if(demoPage){select(demoLink);return}let selected=links[0];for(const {a,el} of sections){if(el.getBoundingClientRect().top<=innerHeight*.38)selected=a;}if(innerHeight+window.scrollY>=document.documentElement.scrollHeight-3&&sections.length)selected=sections.at(-1).a;select(selected);}
function queue(){if(!pending){pending=true;requestAnimationFrame(update)}}
for(const a of links)a.addEventListener("click",e=>{if(demoPage&&a===demoLink){e.preventDefault();select(a);return}select(a)});
window.addEventListener("scroll",queue,{passive:true});window.addEventListener("resize",queue,{passive:true});window.addEventListener("hashchange",queue);
queue();