
/* Platform administration: server-side UID checks are applied by billing.mjs.
 * All platform controls in this initial workspace are read-only; the existing
 * recruitment tracker retains its independently audited operational actions. */
const navItems=[{"id":"overview","label":"Overview","index":1,"art":"Dashboard","svg":"<svg viewBox=\"0 0 32 32\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 19.5a12 12 0 1 1 24 0c0 3.5-2.5 6.5-6 6.5H10c-3.5 0-6-3-6-6.5Z\" fill=\"currentColor\" fill-opacity=\".13\"/><path d=\"M8.5 17a7.5 7.5 0 0 1 15 0M16 17l4.8-5.2\"/><path d=\"M16 14.9a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 1 0 0-4.2Z\" fill=\"currentColor\" stroke=\"none\"/><path d=\"M11.5 22.5h9\"/></svg>"},{"id":"users","label":"Users","index":4,"art":"Lessons","svg":"<svg viewBox=\"0 0 32 32\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M16 26C10 22 4.5 24 4.5 18V7.5C10 6 13 8 16 11c3-3 6-5 11.5-3.5V18C27.5 24 22 22 16 26Z\" fill=\"currentColor\" fill-opacity=\".13\"/><path d=\"M16 11v15M8.5 12.2c2.4 0 4.1.8 5.2 2m-5.2 2.3c2.4 0 4.1.8 5.2 2M23.5 12.2c-2.4 0-4.1.8-5.2 2\"/><path d=\"M22 7v7l-2-1.5-2 1.5V8.2\" fill=\"currentColor\" stroke=\"none\"/></svg>"},{"id":"billing","label":"Billing","index":2,"art":"Trading Questions","svg":"<svg viewBox=\"0 0 32 32\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M7.5 6.5v20M16 3.5v21M24.5 8v20.5\"/><path d=\"M5 13a2.5 2.5 0 0 1 2.5-2.5h0A2.5 2.5 0 0 1 10 13v6a2.5 2.5 0 0 1-2.5 2.5h0A2.5 2.5 0 0 1 5 19Z M13.5 9A2.5 2.5 0 0 1 16 6.5h0A2.5 2.5 0 0 1 18.5 9v8a2.5 2.5 0 0 1-2.5 2.5h0a2.5 2.5 0 0 1-2.5-2.5Z M22 16a2.5 2.5 0 0 1 2.5-2.5h0A2.5 2.5 0 0 1 27 16v7a2.5 2.5 0 0 1-2.5 2.5h0A2.5 2.5 0 0 1 22 23Z\" fill=\"currentColor\" fill-opacity=\".13\"/></svg>"},{"id":"tracker","label":"Tracker","index":7,"art":"Firms","svg":"<svg viewBox=\"0 0 32 32\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 8V6.5A3 3 0 0 1 15 3.5h2a3 3 0 0 1 3 3V8\"/><path d=\"M8 8h16a4.5 4.5 0 0 1 4.5 4.5v11A4.5 4.5 0 0 1 24 28H8a4.5 4.5 0 0 1-4.5-4.5v-11A4.5 4.5 0 0 1 8 8Z\" fill=\"currentColor\" fill-opacity=\".13\"/><path d=\"M3.5 15.5c7.5 4 17.5 4 25 0\"/><path d=\"M14 17.5a1.5 1.5 0 0 1 1.5-1.5h1a1.5 1.5 0 0 1 1.5 1.5v2a1.5 1.5 0 0 1-1.5 1.5h-1a1.5 1.5 0 0 1-1.5-1.5Z\" fill=\"currentColor\" stroke=\"none\"/></svg>"},{"id":"system","label":"System","index":3,"art":"Coding Bank","svg":"<svg viewBox=\"0 0 32 32\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M6.5 4.5h19a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3h-19a3 3 0 0 1-3-3v-17a3 3 0 0 1 3-3Z\" fill=\"currentColor\" fill-opacity=\".13\"/><path d=\"M11 11.5c-1.7 0-2.7 1-2.7 2.5v1c0 1.1-.8 1.8-1.8 1.8 1 0 1.8.7 1.8 1.8v1c0 1.5 1 2.5 2.7 2.5M21 11.5c1.7 0 2.7 1 2.7 2.5v1c0 1.1.8 1.8 1.8 1.8-1 0-1.8.7-1.8 1.8v1c0 1.5-1 2.5-2.7 2.5\"/><path d=\"M17.7 12.3 14.3 21.7\"/><path d=\"M8 8h.1m3 0h.1\"/></svg>"}];
export function adminNav(active="overview",hidden=false){
  return '<nav id="admin-navigation" class="landing-orbit admin-orbit" aria-label="Admin navigation"'+(hidden?' hidden':'')+'>'+navItems.map(i=>{
    const href=i.id==="tracker"?"/tracker-admin/":"/admin/#"+i.id;
    return '<a href="'+href+'" class="tab'+(active===i.id?' on':'')+'" aria-label="'+i.label+'" data-mobile-label="'+i.label+'" data-orb-icon="'+i.art+'" data-orb-index="'+i.index+'" data-admin-view="'+i.id+'"'+(active===i.id?' aria-current="page"':'')+'>'+i.svg+i.label+'</a>';
  }).join("")+'</nav>';
}
const html="<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\"><meta name=\"robots\" content=\"noindex, nofollow\"><title>Admin dashboard · OrbiTrading</title><link rel=\"icon\" href=\"/icons/icon-192.png\">\n<script src=\"/theme-control.js\"></script><script defer src=\"/admin/theme.js\"></script><link rel=\"stylesheet\" href=\"/public-site.css\"><link rel=\"stylesheet\" href=\"/auth.css\"><link rel=\"stylesheet\" href=\"/branding.css\"><link rel=\"stylesheet\" href=\"/orbital-v21.css\"><link rel=\"stylesheet\" href=\"/landing-orbit.css\"><link rel=\"stylesheet\" href=\"/theme-control.css\"><link rel=\"stylesheet\" href=\"/admin/style.css\">\n<script defer src=\"/cloud.js\"></script><script defer src=\"/admin/view.js\"></script></head><body class=\"orbi-public orbi-admin\">\n<header class=\"site-header\"><a class=\"brand\" href=\"/dashboard/\"><span class=\"mark\" aria-hidden=\"true\"></span><span>OrbiTrading</span></a><div class=\"header-actions\"><span id=\"admin-theme\"></span><a class=\"button compact\" href=\"/dashboard/\">Back to app</a></div></header>\n<main class=\"landing-main admin-main\"><div class=\"admin-page-head\"><div><p class=\"admin-eyebrow\">Administration</p><h1 id=\"admin-heading\">Admin dashboard</h1><p id=\"admin-status\" role=\"status\">Checking administrator access…</p></div><div class=\"admin-controls admin-toolbar\"><button class=\"button compact\" id=\"admin-retry\" hidden>Retry</button><button class=\"button compact\" id=\"admin-refresh\">Refresh</button></div></div><div id=\"admin-workspace\" hidden><div id=\"admin-content\"></div></div></main><!--NAV--></body></html>";
const css="\n/* Compact administration workspace. Reuse the authenticated palette, brand,\n   focus treatment and the shared orbital rail, not landing-page typography. */\nhtml:has(>body.orbi-admin),html[data-theme=light]:has(>body.orbi-admin){\n  --orbi-public-canvas:var(--bg);height:100%;overflow:hidden!important;scrollbar-gutter:auto!important\n}\nbody.orbi-public.orbi-admin{\n  --admin-radius:12px;--admin-gap:8px;--admin-pad:10px;\n  --orbi-wordmark-size:17px;--orbi-mark-width:40px;--orbi-mark-height:40px;\n  display:flex;flex-direction:column;position:fixed;inset:0;width:100%;height:100%;height:100dvh;\n  min-height:0;max-height:100%;margin:0!important;padding:0!important;overflow:hidden!important;\n  background:var(--bg);color:var(--text);font:13px/1.4 Inter,-apple-system,BlinkMacSystemFont,\"Segoe UI\",system-ui,sans-serif;\n}\n.orbi-admin [hidden]{display:none!important}\n.orbi-public.orbi-admin>.site-header{\n  flex:0 0 auto;box-sizing:border-box;width:calc(100% - 32px);max-width:none;\n  height:54px;min-height:54px;margin:env(safe-area-inset-top,0px) auto 0;gap:6px\n}\n.orbi-admin .header-actions{flex-wrap:nowrap;justify-content:flex-end;gap:6px}\n.orbi-admin .site-header .brand{min-width:0}\n.orbi-admin .orbi-theme-control button{min-height:0}\n.orbi-public.orbi-admin :is(.site-header a.button.compact,.admin-main .button.compact){\n  display:inline-flex;align-items:center;justify-content:center;gap:6px;\n  min-height:32px;padding:5px 10px;border:1px solid var(--line);border-radius:999px;\n  background:var(--surface);color:var(--text);\n  font-family:inherit;font-size:12px;font-weight:600;line-height:1.3;white-space:nowrap\n}\n.orbi-public.orbi-admin :is(.site-header a.button.compact,.admin-main .button.compact):hover{\n  border-color:var(--accent);background:var(--surface-2);text-decoration:none\n}\n.orbi-admin .admin-main{\n  flex:1 1 0;min-height:0;height:0;min-width:0;max-width:none;box-sizing:border-box;margin-block:0;\n  overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-gutter:stable;\n  padding:10px 10px 14px 2px;overflow-wrap:anywhere;scroll-padding-block:8px\n}\n.orbi-admin .admin-page-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px}\n.orbi-admin .admin-page-head>div:first-child{min-width:0}\n.orbi-admin .admin-main h1{font-size:clamp(19px,1.8vw,24px);line-height:1.15;letter-spacing:-.035em;margin:0 0 3px;font-weight:650}\n.orbi-admin .admin-eyebrow{font-size:9px;line-height:1.2;font-weight:650;color:var(--accent);letter-spacing:.1em;text-transform:uppercase;margin:0 0 3px}\n.orbi-admin :is(#admin-status,#status){font-size:11px;line-height:1.35;margin:2px 0 0;color:var(--muted)}\n.orbi-admin .admin-toolbar{flex:0 0 auto;justify-content:flex-end;margin:0}\n.orbi-admin .admin-main:has(#admin-workspace[hidden]) #admin-refresh{display:none}\n.orbi-admin .admin-controls{display:flex;gap:6px;align-items:end;flex-wrap:wrap}\n.orbi-admin .admin-controls label{display:grid;gap:3px;min-width:0;flex:1 1 160px;color:var(--text-2);font-size:11px}\n.orbi-admin .admin-main :is(select,input){font:inherit;color:var(--text);border:1px solid var(--line);background:var(--surface);border-radius:9px;min-height:32px;padding:5px 9px;max-width:100%;min-width:0}\n.orbi-admin #admin-content{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--admin-gap);align-items:start}\n.orbi-admin #admin-content[data-view=users]{grid-template-columns:minmax(0,1fr)}\n.orbi-admin .admin-panel{border:1px solid var(--line);border-radius:var(--admin-radius);background:var(--surface);padding:var(--admin-pad);margin:0;min-width:0}\n.orbi-admin #admin-content:not([data-view=overview])>.admin-panel:last-child:nth-child(odd){grid-column:1/-1}\n.orbi-admin .admin-panel h2{font-size:14px;line-height:1.2;letter-spacing:-.02em;margin:0 0 7px;font-weight:650}\n.orbi-admin .admin-note{font-size:11px;line-height:1.4;margin:7px 0 0;color:var(--text-2)}\n.orbi-admin .admin-panel .button{margin:7px 5px 0 0}\n.orbi-admin .admin-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,120px),1fr));gap:5px}\n.orbi-admin .admin-metric{display:grid;align-content:start;gap:3px;background:var(--bg);border:1px solid var(--line);border-radius:9px;padding:7px 8px;min-width:0}\n.orbi-admin .admin-metric span{font-size:11px;line-height:1.25;color:var(--text-2)}\n.orbi-admin .admin-metric strong{font-size:15px;line-height:1.25;overflow-wrap:anywhere;font-weight:650;font-variant-numeric:tabular-nums}\n.orbi-admin .admin-overview{grid-column:1/-1;display:grid;grid-template-columns:minmax(100px,150px) minmax(0,1fr);align-items:center;gap:12px;margin:0}\n.orbi-admin .admin-overview-panel{margin:0}\n.orbi-admin .admin-overview-panel .admin-metrics{grid-template-columns:repeat(4,minmax(0,1fr))}\n.orbi-admin .admin-core{justify-self:center;display:grid;place-content:center;gap:5px;aspect-ratio:1;width:min(100%,136px);border-radius:50%;border:1px solid color-mix(in srgb,var(--accent) 55%,var(--line));box-shadow:inset 0 0 16px color-mix(in srgb,var(--accent) 10%,transparent),0 0 14px color-mix(in srgb,var(--accent) 10%,transparent);background:radial-gradient(circle,var(--surface),var(--bg));text-align:center;padding:10px;min-width:0}\n.orbi-admin .admin-core strong{font-size:25px;line-height:1;letter-spacing:-.04em;color:var(--accent);overflow-wrap:anywhere;font-variant-numeric:tabular-nums}\n.orbi-admin .admin-core span{font-size:10px;line-height:1.15;color:var(--text-2)}\n.orbi-admin .admin-account-results{margin-top:8px}\n.orbi-admin .admin-account{display:grid;grid-template-columns:minmax(0,2fr) repeat(3,minmax(0,1fr));gap:6px;align-items:center;padding:7px 2px;border-bottom:1px solid var(--line);font-size:11px;overflow-wrap:anywhere}\n.orbi-admin .admin-account small{font-size:10px;color:var(--text-2)}\n.orbi-admin .admin-orbit a.tab{outline-offset:4px}\n.orbi-admin #admin-content[aria-busy=\"true\"]{opacity:.8}\n@media(min-width:1000px){\n .orbi-public.orbi-admin .admin-main{\n   width:min(1180px,calc(100% - var(--landing-rail-space) - 20px));\n   margin-left:max(var(--landing-rail-space),calc((100% - 1180px + var(--landing-rail-space) - 20px)/2));margin-right:auto\n }\n}\n/* Compact desktop overview: avoid putting six recruitment metrics into a\n   half-width panel and leaving the adjacent grid cell empty. Full-width rows\n   fit short desktop windows without shrinking the label type or hiding data. */\n@media(min-width:1000px) and (max-width:1250px),(min-width:1000px) and (max-height:720px){\n .orbi-admin #admin-content[data-view=overview]{grid-template-columns:minmax(0,1fr);gap:7px}\n .orbi-admin #admin-content[data-view=overview]>.admin-panel{grid-column:1/-1}\n .orbi-admin #admin-content[data-view=overview]>.admin-panel .admin-metrics{grid-template-columns:repeat(auto-fit,minmax(min(100%,104px),1fr))}\n .orbi-admin #admin-content[data-view=overview] .admin-core{width:118px}\n .orbi-admin #admin-content[data-view=overview] .admin-overview{grid-template-columns:128px minmax(0,1fr);gap:8px}\n .orbi-admin #admin-content[data-view=overview] .admin-panel{padding:8px}\n .orbi-admin #admin-content[data-view=overview] .admin-metric{padding:5px 7px;gap:2px}\n}\n@media(max-width:999px){\n .orbi-public.orbi-admin .admin-main{width:calc(100% - 24px);margin-inline:auto;padding-right:4px;scrollbar-gutter:auto}\n /* Reserve the dock directly on the flex scrollport, not body padding.\n    Both admin pages have the same direct-child fixed navigator. */\n body.orbi-public.orbi-admin:has(>.admin-orbit:not([hidden]))>.admin-main{\n   margin-bottom:calc(var(--orb-arc-height,112px) + var(--orb-mobile-bottom,0px) + 8px)!important\n }\n}\n@media(max-width:650px){\n body.orbi-public.orbi-admin{--admin-gap:7px;--admin-pad:8px;--orbi-wordmark-size:16px;--orbi-mark-width:34px;--orbi-mark-height:34px}\n .orbi-public.orbi-admin>.site-header{width:calc(100% - 20px);height:48px;min-height:48px}\n .orbi-public.orbi-admin .admin-main{width:calc(100% - 20px);padding:8px 2px 10px}\n .orbi-admin .admin-main h1{font-size:19px}\n .orbi-admin .admin-page-head{margin-bottom:7px}\n .orbi-admin #admin-content{grid-template-columns:minmax(0,1fr)}\n .orbi-admin .admin-overview{grid-template-columns:minmax(0,1fr);gap:6px}\n .orbi-admin .admin-core{width:106px;gap:4px;padding:7px}\n .orbi-admin .admin-core strong{font-size:22px}\n .orbi-admin .admin-overview-panel .admin-metrics,.orbi-admin .admin-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}\n .orbi-admin .admin-account{grid-template-columns:repeat(2,minmax(0,1fr))}\n .orbi-admin .admin-account strong{grid-column:1/-1}\n .orbi-public.orbi-admin :is(.site-header a.button.compact,.admin-main .button.compact){min-height:36px}\n .orbi-admin .admin-main :is(select,input){font-size:16px;min-height:36px}\n}\n@media(max-width:999px) and (max-height:480px){\n .orbi-public.orbi-admin>.site-header{height:44px;min-height:44px}\n .orbi-admin .admin-overview{grid-template-columns:106px minmax(0,1fr)}\n}\n@media(prefers-reduced-motion:no-preference){\n .orbi-admin .admin-panel{animation:admin-appear .16s ease-out}\n .orbi-admin #admin-content{transition:opacity .16s ease}\n @keyframes admin-appear{from{opacity:.75;transform:translateY(2px)}to{opacity:1;transform:none}}\n}\n";
// Keep browser scripts as literal source, never Function.toString(). Wrangler's
// production bundler injects runtime helpers into functions that do not exist
// in the browser when only the function is serialized.
const themeScript=`(function themeBoot(){
  // Independent startup recovery if the main script fails to load.
  function startupFailure(){
    const status=document.getElementById("admin-status")||document.getElementById("status");
    if(!status||status.textContent!=="Checking administrator access…")return;
    status.textContent="Administrator dashboard could not start. Reload to try again.";
    const retry=document.getElementById("admin-retry");
    if(retry){retry.hidden=false;retry.onclick=()=>location.reload();}
    else {const button=document.createElement("button");button.textContent="Reload";button.onclick=()=>location.reload();status.after(button);}
  }
  window.addEventListener("error",e=>{
    const src=e.target?.src||"";
    if(/\\/(?:admin|tracker-admin)\\/view\\.js(?:\\?|$)|\\/cloud\\.js(?:\\?|$)/.test(src)||/\\/(?:admin|tracker-admin)\\/view\\.js(?:\\?|$)/.test(e.filename||""))startupFailure();
  },true);
  setTimeout(startupFailure,30000);
  document.addEventListener("DOMContentLoaded",()=>{
    const slot=document.getElementById("admin-theme");
    if(slot&&!slot.firstElementChild&&window.OrbiTheme)slot.append(window.OrbiTheme.button());
  });
})();`;
const dashboardScript=`(function dashboard(){
  const by=id=>document.getElementById(id), auth=window.tipCloud, status=by("admin-status"), workspace=by("admin-workspace"), root=by("admin-content"), nav=by("admin-navigation"), retry=by("admin-retry");
  const labels={overview:"Overview",users:"Users & learning",billing:"Subscriptions & revenue",system:"System & deployments"};
  let epoch=0,active=null,controller=null,ready=false;
  const number=v=>v==null?"Unavailable":Number(v).toLocaleString("en-GB");
  const date=v=>v?new Date(v).toLocaleString("en-GB"):"Unavailable";
  function node(tag,text,cls,parent){const e=document.createElement(tag);if(text!==null)e.textContent=text;if(cls)e.className=cls;if(parent)parent.append(e);return e;}
  function section(title){const el=node("section",null,"admin-panel",root);node("h2",title,null,el);return el;}
  function note(parent,text){node("p",text,"admin-note",parent);}
  function metrics(parent,rows){const grid=node("div",null,"admin-metrics",parent);for(const [label,value] of rows){const card=node("div",null,"admin-metric",grid);node("span",label,null,card);node("strong",value,null,card);}}
  function link(parent,label,href,external=false){const a=node("a",label,"button compact",parent);a.href=href;if(external){a.target="_blank";a.rel="noopener noreferrer";}return a;}
  function currentView(){const v=location.hash.slice(1);return Object.hasOwn(labels,v)?v:"overview";}
  function clear(){controller?.abort();controller=null;root.removeAttribute("aria-busy");root.replaceChildren();workspace.hidden=true;nav.hidden=true;}
  function denied(message,again=false){clear();status.textContent=message;retry.hidden=!again;}
  async function api(view,signal,body){
    const user=auth?.user;if(!user?.getIdToken)throw Object.assign(Error("Sign in first"),{status:401});
    const token=await user.getIdToken();
    if(signal.aborted||auth.user!==user)throw new DOMException("Cancelled","AbortError");
    const opts={headers:{authorization:"Bearer "+token},cache:"no-store",signal};
    if(body){opts.method="POST";opts.headers["content-type"]="application/json";opts.body=JSON.stringify(body);}
    const response=await fetch("/api/admin/"+view,opts);
    if(!response.ok)throw Object.assign(Error("Request failed"),{status:response.status});
    return response.json();
  }
  function billingRows(b){return [["Billing-linked accounts",number(b?.customers)],["Active recorded entitlements",number(b?.active)],["Entitlement records",number(b?.entitlements)],["Accounts with unexpired sessions",number(b?.sessions)]];}
  function trackerRows(t){return [["Registered firms",number(t?.firms)],["Registered sources",number(t?.sources)],["Enabled sources",number(t?.enabled)],["Stored opportunities",number(t?.stored)],["Failed sources",number(t?.failed)],["Stale sources",number(t?.stale)]];}
  function practiceRows(p){return [["Ranked participants (30 days)",number(p?.participants)],["Completed ranked attempts (30 days)",number(p?.completed)],["Questions answered correctly (30 days)",number(p?.correct)]];}
  function renderSummary(d,view,signal){
    root.replaceChildren();
    root.dataset.view=view;
    by("admin-heading").textContent=labels[view];
    for(const a of nav.querySelectorAll("[data-admin-view]")){const on=a.dataset.adminView===view;a.classList.toggle("on",on);if(on)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");}
    if(view==="overview"){
      const hub=node("div",null,"admin-overview",root),circle=node("div",null,"admin-core",hub);
      node("span","OrbiTrading",null,circle);node("strong",number(d.billing?.active),null,circle);node("span","Recorded active entitlements",null,circle);
      const card=node("section",null,"admin-panel admin-overview-panel",hub);node("h2","Platform snapshot",null,card);
      metrics(card,[["Billing-linked accounts",number(d.billing?.customers)],["Ranked participants (30 days)",number(d.practice?.participants)],["Enabled tracker sources",number(d.tracker?.enabled)],["Failed tracker sources",number(d.tracker?.failed)]]);
      note(card,"Live records retrieved from the billing and recruitment services. Billing records do not represent every registered Firebase user.");
      const t=section("Recruitment monitoring");metrics(t,trackerRows(d.tracker));link(t,"Open recruitment tracker","/tracker-admin/");
      const s=section("System");metrics(s,[["Billing database",d.billing?"Responding":"Unavailable"],["Tracker service",d.tracker?"Responding":"Unavailable"],["Ranked practice data",d.practice?"Responding":"Unavailable"]]);note(s,"These checks reflect the current request, not a measured uptime percentage.");
    }else if(view==="users"){
      const a=section("Billing-linked accounts");metrics(a,billingRows(d.billing));note(a,"This directory contains billing-linked accounts only. It is not the complete Firebase identity directory.");
      const form=node("form",null,"admin-controls",a),label=node("label","Exact Firebase UID",null,form),input=node("input",null,null,label);input.maxLength=128;input.autocomplete="off";input.type="search";
      const search=node("button","Find account","button compact",form);search.type="submit";
      const reset=node("button","Clear","button compact",form);reset.type="button";
      const results=node("div",null,"admin-account-results",a);results.setAttribute("aria-live","polite");
      let requestId=0;
      async function accounts(after="",uid=""){
        const id=++requestId;results.replaceChildren(node("p","Loading accounts…","admin-note"));
        try{
          const data=await api("accounts",signal,{after,uid});
          if(signal.aborted||id!==requestId)return;
          results.replaceChildren();
          if(!data.rows.length){note(results,"No matching billing-linked accounts.");return;}
          const list=node("div",null,"admin-account-list",results);
          for(const row of data.rows){
            const entry=node("article",null,"admin-account",list);node("strong",row.uid,null,entry);node("span",row.status||"Not recorded",null,entry);node("span",row.active===1?"Active entitlement":row.active===0?"Inactive entitlement":"No entitlement record",null,entry);node("small","Last checked: "+date(row.checkedAt),null,entry);
          }
          if(data.after){const next=node("button","Next page","button compact",results);next.onclick=()=>accounts(data.after,"");}
          if(after){const first=node("button","First page","button compact",results);first.onclick=()=>accounts();}
        }catch(e){if(signal.aborted||id!==requestId)return;if(e.status===401||e.status===403){denied("Administrator access is required.");return;}results.replaceChildren(node("p","Account records are unavailable. Try again.","admin-note"));}
      }
      form.onsubmit=e=>{e.preventDefault();accounts("",input.value.trim());};reset.onclick=()=>{input.value="";accounts();};accounts();
      const p=section("Ranked practice analytics");metrics(p,practiceRows(d.practice));note(p,"These are recorded ranked challenges, not every trainer or game session.");
    }else if(view==="billing"){
      const a=section("Billing records");metrics(a,billingRows(d.billing));
      const b=section("Recorded entitlement statuses");
      if(d.billing?.statuses?.length)metrics(b,d.billing.statuses.map(r=>[r.status,number(r.total)]));else note(b,d.billing?"No entitlement records.":"Billing data is unavailable.");
      const c=section("Stripe reconciliation");metrics(c,[["Stripe mode",d.system.mode],["Billing configuration",d.system.billingConfiguration?"Configured":"Needs review"],["Most recent recorded webhook",date(d.billing?.lastWebhook)]]);
      note(c,"Revenue, refunds, coupons and card details remain in Stripe. Local entitlements are cached records, not a live Stripe revenue report.");
      link(c,"Open Stripe dashboard",d.system.mode==="test"?"https://dashboard.stripe.com/test/dashboard":"https://dashboard.stripe.com/dashboard",true);
    }else{
      const a=section("Current Worker release");metrics(a,[["Environment",d.system.environment],["Worker version",d.system.version||"Unavailable"],["Release tag",d.system.release||"Unavailable"],["Paywall",d.system.paywall]]);
      const b=section("Service checks");metrics(b,[["Billing database",d.billing?"Responding":"Unavailable"],["Billing configuration",d.system.billingConfiguration?"Configured":"Needs review"],["Recruitment tracker",d.tracker?"Responding":"Unavailable"],["Ranked practice database",d.practice?"Responding":"Unavailable"]]);
      note(b,"Configuration and request results are not end-to-end health checks.");
      const c=section("Deployments and operations");link(c,"GitHub Actions","https://github.com/Anshumaan-Pratap-Singh/site/actions",true);link(c,"Cloudflare dashboard","https://dash.cloudflare.com/",true);link(c,"Recruitment operations","/tracker-admin/");
      const p=section("Access and security");note(p,"Every administrative API request requires a verified Firebase identity on the server-side ADMIN_UIDS allowlist. Administrative data is not cached. The existing tracker records permitted operational actions in its audit history.");
    }
  }
  async function refresh(){
    if(!ready)return;
    const id=++epoch,user=auth?.user,sameAccount=!!user&&user===active&&!workspace.hidden;
    // Keep the authorised circular rail and previous panel stable during a tab
    // switch; erase them immediately when the identity changes or access fails.
    if(sameAccount){controller?.abort();controller=null;root.setAttribute("aria-busy","true");}
    else clear();
    retry.hidden=true;active=user;
    if(!user){denied("Sign in with your administrator account to continue.");return;}
    status.textContent="Loading administrator data…";
    const request=new AbortController();controller=request;
    const timer=setTimeout(()=>{
      if(id===epoch&&controller===request) {
        ++epoch;
        denied("Administration is temporarily unavailable.",true);
      }
    },20000);
    try{
      const d=await api("summary",request.signal);
      if(id!==epoch||request.signal.aborted||auth.user!==user)return;
      renderSummary(d,currentView(),request.signal);
      root.removeAttribute("aria-busy");workspace.hidden=false;nav.hidden=false;
      status.textContent="Updated "+date(d.at);
    }catch(e){
      if(id!==epoch)return;
      denied(e.status===401||e.status===403?"Administrator access is required.":"Administration is temporarily unavailable.",e.status!==401&&e.status!==403);
    }finally{clearTimeout(timer);}
  }
  retry.onclick=()=>ready?refresh():location.reload();by("admin-refresh").onclick=refresh;
  window.addEventListener("hashchange",()=>{root.closest("main")?.scrollTo(0,0);refresh();});
  window.addEventListener("pagehide",()=>{++epoch;clear();});
  window.addEventListener("pageshow",e=>{if(e.persisted)refresh();});
  document.addEventListener("visibilitychange",()=>{if(document.hidden){++epoch;clear();}else refresh();});
  if(!auth){denied("Authentication is unavailable.",true);return;}
  const bootTimer=setTimeout(()=>denied("Sign-in service did not load. Try again.",true),12000);
  Promise.resolve().then(()=>auth.ready()).then(()=>{
    clearTimeout(bootTimer);
    ready=true;auth.onChange?.(user=>{if(user!==active)refresh();});refresh();
  }).catch(()=>{clearTimeout(bootTimer);denied("Authentication is unavailable.",true);});
})();`;
export function adminDashboardPage(path,method){
  const files={"/admin/style.css":[css,"text/css"],"/admin/view.js":[dashboardScript,"text/javascript"],"/admin/theme.js":[themeScript,"text/javascript"],"/admin/":[html.replace("<!--NAV-->",adminNav("overview",true)),"text/html"]};
  const item=files[path];if(!item)return new Response("Not found",{status:404});
  return new Response(method==="HEAD"?null:item[0],{headers:{
    "content-type":item[1]+"; charset=utf-8","cache-control":"private, no-store","x-content-type-options":"nosniff",
    "x-robots-tag":"noindex, nofollow","referrer-policy":"no-referrer",
    "content-security-policy":"default-src 'none'; script-src 'self' https://apis.google.com; style-src 'self' 'sha256-aY59ZYaje1MMNJKo8GOE9SZ9jWeq9IvOT/oLEV1JRvo='; img-src 'self' data:; font-src 'self' data:; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com; frame-src 'self' https://accounts.google.com https://trading-practice-aps.firebaseapp.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
  }});
}
const safe=async fn=>{try{return await fn();}catch{return null;}};
const count=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0?v:null;
export async function readAdminSummary(env){
  const db=env.BILLING_DB,now=Date.now();
  const first=(sql,...args)=>db.prepare(sql).bind(...args).first();
  const all=(sql,...args)=>db.prepare(sql).bind(...args).all();
  const [billing,practice,tracker]=await Promise.all([
    safe(async()=>{
      if(!db)return null;
      const [customers,entitlements,sessions,webhooks,statuses]=await Promise.all([
        first("SELECT COUNT(*) AS total FROM customers"),
        first("SELECT COUNT(*) AS total, COALESCE(SUM(active),0) AS active FROM entitlements"),
        first("SELECT COUNT(DISTINCT uid) AS total FROM sessions WHERE expires_at > ?",now),
        first("SELECT MAX(processed_at) AS latest FROM webhook_events"),
        all("SELECT status, COUNT(*) AS total FROM entitlements GROUP BY status ORDER BY total DESC,status")
      ]);
      return {customers:count(customers?.total),entitlements:count(entitlements?.total),active:count(entitlements?.active),sessions:count(sessions?.total),lastWebhook:count(webhooks?.latest),statuses:statuses.results.map(r=>({status:String(r.status).slice(0,100),total:count(r.total)}))};
    }),
    safe(async()=>{
      if(!db)return null;
      const row=await first("SELECT COUNT(DISTINCT uid) AS participants,COUNT(*) AS completed,COALESCE(SUM(correct),0) AS correct FROM ranked_attempts WHERE deleted=0 AND submitted_at IS NOT NULL AND day >= ?",Math.floor(now/86400000)-29);
      return {participants:count(row?.participants),completed:count(row?.completed),correct:count(row?.correct)};
    }),
    safe(async()=>{
      if(!env.TRACKER_ADMIN)return null;
      const res=await env.TRACKER_ADMIN.fetch(new Request("https://tracker.internal/admin/overview",{signal:AbortSignal.timeout(8000)}));
      if(!res.ok)return null;
      const row=await res.json();return Object.fromEntries(["firms","sources","enabled","stored","failed","stale"].map(k=>[k,count(row[k])]));
    })
  ]);
  return {at:now,billing,practice,tracker};
}
export async function readAdminAccounts(db,{after="",uid=""}={}){
  const sql="SELECT c.uid,e.active,e.status,e.checked_at AS checkedAt FROM customers c LEFT JOIN entitlements e ON e.uid=c.uid WHERE "+(uid?"c.uid=?":"c.uid>?")+" ORDER BY c.uid LIMIT 51";
  const result=await db.prepare(sql).bind(uid||after).all(),rows=result.results;
  return {rows:rows.slice(0,50),after:!uid&&rows.length>50?rows[49].uid:null};
}
