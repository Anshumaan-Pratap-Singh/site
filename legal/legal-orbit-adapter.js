// Legal hub: orbital rail + hash routing (#terms, #privacy/your-rights).
const rail=document.querySelector(".legal-orbit");
if(!rail)return;
const links=[...rail.querySelectorAll(".tab")];
for(const link of links){const icon=document.createElementNS("http://www.w3.org/2000/svg","svg");paintSharedIcon(icon,link.dataset.orbIcon);link.prepend(icon);}
const halo=document.createElement("span");halo.className="orb-nav-halo";halo.setAttribute("aria-hidden","true");rail.append(halo);
navMotionStates.set(rail,{halo,active:null,x:0,y:0,animation:null});
// Three documents sit on the middle third of the arc (the workspace's node
// spacing), so they read as one group instead of being spread end to end.
function placeRail(tabs){
 const nodes=[...tabs.querySelectorAll(':scope > .tab')],w=tabs.clientWidth,h=tabs.clientHeight;if(nodes.length<2||!w||!h)return;
 const mobile=innerWidth<1000,railH=parseFloat(getComputedStyle(tabs).getPropertyValue('--orb-arc-height'))||112;
 const point=t=>{if(mobile){const x=7.5+85*t;return [x,(86.51-160*(x/100)*(1-x/100))/112]}const y=16.1765+67.647*t;return [58.484-(392-328*Math.sqrt(Math.max(0,1-((y*6.8-340)/340)**2)))/4,y]};
 const samples=[{p:point(0),d:0}];for(let i=1;i<=400;i++){const p=point(i/400),last=samples[i-1];samples.push({p,d:last.d+Math.hypot((p[0]-last.p[0])*w/100,(p[1]-last.p[1])*(mobile?railH:h/100))})}
 const span=mobile?.34:.36,total=samples[400].d;
 nodes.forEach((n,i)=>{const d=total*((1-span)/2+span*i/(nodes.length-1));let k=samples.findIndex(a=>a.d>=d);if(k<0)k=400;const a=samples[Math.max(0,k-1)],b=samples[k],f=b.d===a.d?0:(d-a.d)/(b.d-a.d),x=a.p[0]+f*(b.p[0]-a.p[0]),y=a.p[1]+f*(b.p[1]-a.p[1]);n.style.setProperty(mobile?'--orb-x':'--nav-x',x+'%');n.style.setProperty(mobile?'--orb-y':'--nav-y',mobile?String(y):y+'%')});
}
const layout=()=>{placeRail(rail);animateNavigation(rail,true)};
new ResizeObserver(layout).observe(rail);layout();
const panes=Object.fromEntries([...document.querySelectorAll("[data-legal-pane]")].map(p=>[p.dataset.legalPane,p]));
const titles={terms:"Terms of service",privacy:"Privacy and storage notice",subscriptions:"Subscription and refund policy"};
// The hub URL works on the web (/legal/) and in the Android bundle (/assets/legal/).
const hub=new URL(links[0].getAttribute("href").replace(/#.*$/,""),location.href);
function target(hash){
 const raw=decodeURIComponent((hash||"").replace(/^#/,""));
 if(!raw)return null;
 const [view,anchor]=raw.split("/");
 if(panes[view])return {view,el:anchor?document.getElementById(view+"-"+anchor):null};
 for(const v in panes){const el=document.getElementById(v+"-"+raw)||panes[v].querySelector('[id="'+raw.replace(/"/g,"")+'"]');if(el)return {view:v,el,hash:"#"+v+"/"+raw}}
 return null;
}
function show(view,el){
 for(const [k,p] of Object.entries(panes)){const on=k===view;p.setAttribute("aria-hidden",String(!on));p.toggleAttribute("inert",!on)}
 document.body.dataset.legalView=view;
 for(const a of links){const on=a.dataset.legalView===view;a.classList.toggle("on",on);if(on)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")}
 animateNavigation(rail);
 document.title=titles[view]+" | OrbiTrading";
 const pane=panes[view];
 if(el)requestAnimationFrame(()=>{const top=el.getBoundingClientRect().top-pane.getBoundingClientRect().top+pane.scrollTop-16;pane.scrollTo({top,behavior:"auto"})});
 else pane.scrollTop=0;
}
function route(push,hash){
 const t=target(hash)||{view:document.body.dataset.legalView||"terms",el:null};
 const url=new URL(hub.href);url.hash=t.hash||(hash&&target(hash)?hash:"#"+t.view);
 if(url.href!==location.href)history[push?"pushState":"replaceState"](null,"",url.href);
 show(t.view,t.el);
}
route(false,location.hash);
document.addEventListener("click",e=>{
 const a=e.target.closest&&e.target.closest("a[href]");
 if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 const u=new URL(a.href,location.href);
 const same=u.pathname===hub.pathname||u.pathname===location.pathname||/\/legal\/(terms|privacy|subscriptions)\/?$/.test(u.pathname);
 if(!same||u.origin!==location.origin)return;
 let hash=u.hash;
 const m=u.pathname.match(/\/legal\/(terms|privacy|subscriptions)\/?$/);
 if(m)hash="#"+m[1]+(u.hash?"/"+u.hash.slice(1):"");
 if(!hash&&u.pathname!==hub.pathname)return;
 e.preventDefault();
 route(true,hash||"#terms");
});
addEventListener("popstate",()=>route(false,location.hash));
addEventListener("hashchange",()=>route(false,location.hash));
