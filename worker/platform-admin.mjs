/* Admin-only, read-only platform aggregates. The gateway authorises every API
   request with a verified Firebase token and the existing ADMIN_UIDS allowlist.
   The public bootstrap contains no administrator data, credentials or UIDs. */
export async function platformAdminSnapshot(env,configuration) {
  const at=Date.now(), since=at-7*86400000;
  const count=async(sql,...args)=>{
    if(!env.BILLING_DB)return null;
    try{
      const row=await env.BILLING_DB.prepare(sql).bind(...args).first();
      return Number.isSafeInteger(row?.n)&&row.n>=0?row.n:null;
    }catch{return null;}
  };
  const tracker=async()=>{
    if(!env.TRACKER_ADMIN)return null;
    try{
      const response=await env.TRACKER_ADMIN.fetch(new Request("https://tracker.internal/admin/overview",{signal:AbortSignal.timeout(8000)}));
      if(!response.ok)return null;
      const data=await response.json(), out={};
      for(const key of ["firms","sources","enabled","successful","failed","pending","stored","enabledFirms","firmsWithoutSource","addedToday","updatedToday"]){
        const value=data[key];out[key]=Number.isSafeInteger(value)&&value>=0?value:null;
      }
      out.lastSuccess=Number.isFinite(data.cron?.succeeded)?data.cron.succeeded:null;
      out.cronStale=typeof data.cron?.stale==="boolean"?data.cron.stale:null;
      return out;
    }catch{return null;}
  };
  const [customers,active,trial,pastDue,inactive,sessionUsers,rankedUsers,rankedAttempts,webhooks,recruitment]=await Promise.all([
    count("SELECT COUNT(*) n FROM customers"),
    count("SELECT COUNT(*) n FROM entitlements WHERE active=1"),
    count("SELECT COUNT(*) n FROM entitlements WHERE active=1 AND status='trialing'"),
    count("SELECT COUNT(*) n FROM entitlements WHERE status='past_due'"),
    count("SELECT COUNT(*) n FROM entitlements WHERE active=0"),
    count("SELECT COUNT(DISTINCT uid) n FROM sessions WHERE expires_at>?",at),
    count("SELECT COUNT(DISTINCT uid) n FROM ranked_attempts WHERE deleted=0 AND submitted_at>=?",since),
    count("SELECT COUNT(*) n FROM ranked_attempts WHERE deleted=0 AND submitted_at>=?",since),
    count("SELECT COUNT(*) n FROM webhook_events WHERE processed_at>=?",since),
    tracker()
  ]);
  return {at,billing:{customers,active,trial,pastDue,inactive,webhooks},activity:{sessionUsers,rankedUsers,rankedAttempts},recruitment,
    system:{billingDatabase:customers!==null,billingConfiguration:configuration.billingReady,checkout:configuration.checkoutReady,paywall:configuration.paywall,
      stripeMode:["live","test"].includes(env.STRIPE_MODE)?env.STRIPE_MODE:null,trackerBinding:!!env.TRACKER_ADMIN,
      version:typeof env.ORBI_VERSION?.id==="string"?env.ORBI_VERSION.id:null,release:typeof env.ORBI_VERSION?.tag==="string"?env.ORBI_VERSION.tag:null}};
}
const sections=[
  ["overview","Overview",1,"M4 17a12 12 0 1 1 24 0M8 17a8 8 0 0 1 16 0M16 17l5-5M11 23h10"],
  ["accounts","Accounts",7,"M16 15a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM7 27v-3a9 9 0 0 1 18 0v3Z"],
  ["tracker","Tracker",3,"M5 27h22V10H5v17ZM12 10V5h8v5M5 18h22M14 16h4v4h-4Z"],
  ["analytics","Analytics",2,"M5 26h23M8 22v-8m8 8V6m8 16V11"],
  ["operations","Operations",4,"M16 4 5 8v8c0 5 4 9 11 12 7-3 11-7 11-12V8L16 4Zm-5 12 3 3 7-7"]
];
const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Administration | OrbiTrading</title><link rel="icon" href="/icons/icon-source.svg"><link rel="stylesheet" href="/public-site.css"><link rel="stylesheet" href="/branding.css"><link rel="stylesheet" href="/landing-orbit.css"><link rel="stylesheet" href="/theme-control.css"><link rel="stylesheet" href="/admin/style.css"><script defer src="/theme-control.js"></script><script defer src="/cloud.js"></script><script defer src="/admin/view.js"></script></head><body class="orbi-public orbi-admin"><header class="site-header"><a class="brand" href="/dashboard/"><span class="mark" aria-hidden="true"></span>OrbiTrading</a><div class="header-actions" id="admin-header"><a class="button compact" href="/dashboard/">Back</a></div></header><main class="landing-main admin-main"><p id="admin-status" role="status">Checking administrator access…</p><section id="admin-gate" hidden><h1>Administrator access required</h1><p>Sign in using an authorised OrbiTrading account.</p><a class="button" href="/dashboard/">Return to OrbiTrading</a></section><div id="admin-workspace" hidden><nav class="landing-orbit" aria-label="Administration">'+sections.map(([id,label,index,path],i)=>'<button type="button" class="tab'+(i===0?' on':'')+'" data-view="'+id+'" data-orb-index="'+index+'" data-mobile-label="'+label+'" aria-label="'+label+'" aria-pressed="'+(i===0)+'"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'+label+'</button>').join("")+'</nav><div class="admin-heading"><div><p class="eyebrow">ORBITRADING ADMINISTRATION</p><h1 id="admin-title">Overview</h1></div><button class="button compact" id="admin-refresh">Refresh</button></div><div class="admin-hub" aria-hidden="true"><i></i><i></i><div class="admin-core"><img src="/icons/icon-wordmark.svg" alt=""><b id="admin-core-label">Overview</b></div></div><div id="admin-content" aria-live="polite"></div></div></main></body></html>';
const css=`
.orbi-admin{--admin-border:var(--line);--admin-radius:18px}
.orbi-admin .site-header{width:min(1200px,calc(100% - 32px));height:auto;min-height:70px}
.orbi-admin .admin-main{padding-block:20px 36px;min-width:0}
.orbi-admin #admin-status{font-size:12px;min-height:20px;color:var(--muted);margin-bottom:8px}
.orbi-admin .admin-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}
.orbi-admin h1{font-size:clamp(24px,4vw,36px);letter-spacing:-.045em;margin-top:4px}
.orbi-admin .admin-hub{position:relative;display:grid;place-items:center;height:clamp(140px,24vh,210px);isolation:isolate;margin-bottom:14px}
.orbi-admin .admin-hub>i{position:absolute;left:50%;top:50%;width:min(320px,90%);height:72%;border:1px solid color-mix(in srgb,var(--accent) 28%,transparent);border-radius:50%;transform:translate(-50%,-50%) rotate(18deg);pointer-events:none}
.orbi-admin .admin-hub>i:nth-child(2){transform:translate(-50%,-50%) rotate(-18deg)}
.orbi-admin .admin-core{position:relative;width:clamp(115px,17vh,160px);aspect-ratio:1;border-radius:50%;border:1px solid var(--accent);background:radial-gradient(circle at 45% 25%,color-mix(in srgb,var(--accent) 12%,var(--surface)),var(--bg) 80%);box-shadow:0 0 28px color-mix(in srgb,var(--accent) 13%,transparent);display:grid;place-content:center;justify-items:center;gap:5px}
.orbi-admin .admin-core img{width:50px;height:50px;object-fit:contain}
.orbi-admin .admin-core b{font-size:13px;color:var(--text)}
.orbi-admin .admin-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.orbi-admin .admin-card{border:1px solid var(--line);border-radius:var(--admin-radius);background:var(--surface);padding:15px;min-width:0}
.orbi-admin .admin-card h2{font-size:17px;margin-bottom:9px;letter-spacing:-.02em}
.orbi-admin .admin-card p{font-size:13px;margin:5px 0}
.orbi-admin .admin-card dl{display:grid;gap:7px;margin:0}
.orbi-admin .admin-card dl>div{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:6px 0;border-bottom:1px solid var(--line)}
.orbi-admin .admin-card dl>div:last-child{border:0}
.orbi-admin .admin-card dt{color:var(--text-2);font-size:12px}
.orbi-admin .admin-card dd{margin:0;text-align:right;font-weight:650;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;min-width:0}
.orbi-admin .admin-card a.button{margin-top:10px;white-space:normal}
.orbi-admin .landing-orbit button.tab{font:inherit;min-width:0;border:0;cursor:pointer}
.orbi-admin .landing-orbit button.tab:focus-visible{outline:2px solid var(--accent);outline-offset:4px}
.orbi-admin .admin-card .button:hover{transform:none;box-shadow:0 0 10px color-mix(in srgb,var(--accent) 14%,transparent)}
.orbi-admin #admin-gate{max-width:440px;margin:12vh auto;padding:24px;border:1px solid var(--line);background:var(--surface);border-radius:20px}
.orbi-admin #admin-gate p{margin:12px 0}
@media(max-width:600px){.orbi-admin .admin-grid{grid-template-columns:1fr}.orbi-admin .admin-hub{height:136px}.orbi-admin .site-header{gap:8px}.orbi-admin .header-actions{gap:5px}.orbi-admin .admin-heading{gap:8px}.orbi-admin .admin-main{padding-bottom:20px}}
@media(prefers-reduced-motion:no-preference){.orbi-admin #admin-content[data-entering]{animation:admin-enter .2s ease-out}@keyframes admin-enter{from{opacity:.4}to{opacity:1}}}
`;
function view(){
  const by=id=>document.getElementById(id), auth=window.tipCloud;
  const workspace=by("admin-workspace"), content=by("admin-content"), status=by("admin-status"), gate=by("admin-gate"), tabs=[...document.querySelectorAll("[data-view]")];
  const names=Object.fromEntries(tabs.map(b=>[b.dataset.view,b.getAttribute("aria-label")]));
  let account=null, current=null, data=null, serial=0, selected="overview";
  const text=(tag,value,root)=>{const el=document.createElement(tag);el.textContent=value;root.append(el);return el;};
  const fmt=value=>value===null||value===undefined?"Unavailable":typeof value==="number"?value.toLocaleString():String(value);
  const yes=(value,good="Configured",bad="Unavailable")=>value===true?good:value===false?bad:"Unavailable";
  const time=value=>Number.isFinite(value)&&value>0?new Date(value).toLocaleString():"Unavailable";
  function card(root,title,rows=[],note="",link){
    const section=document.createElement("section");section.className="admin-card";root.append(section);text("h2",title,section);
    if(rows.length){const dl=document.createElement("dl");section.append(dl);for(const [label,value] of rows){const row=document.createElement("div");dl.append(row);text("dt",label,row);text("dd",fmt(value),row);}}
    if(note)text("p",note,section);
    if(link){const a=text("a",link[0],section);a.className="button compact";a.href=link[1];if(link[1].startsWith("https://")){a.target="_blank";a.rel="noopener noreferrer";}}
  }
  function render(){
    if(!data)return;
    const root=document.createElement("div");root.className="admin-grid";
    const b=data.billing||{}, a=data.activity||{}, t=data.recruitment||{}, s=data.system||{};
    const billingRows=[["Billing customer records",b.customers],["Recorded active entitlements",b.active],["Recorded trials",b.trial],["Recorded past due",b.pastDue],["Recorded inactive",b.inactive]];
    const trackerRows=[["Registered firms",t.firms],["Registered routes",t.sources],["Enabled routes",t.enabled],["Successful routes",t.successful],["Failed routes",t.failed],["Pending routes",t.pending],["Stored listings",t.stored],["Firms without source",t.firmsWithoutSource]];
    const activityRows=[["Users with unexpired billing sessions",a.sessionUsers],["Ranked participants · 7 days",a.rankedUsers],["Submitted ranked attempts · 7 days",a.rankedAttempts]];
    const healthRows=[["Billing database",yes(s.billingDatabase,"Readable")],["Billing configuration",yes(s.billingConfiguration,"Configured","Needs attention")],["Checkout switch",yes(s.checkout,"Enabled","Disabled")],["Paywall",s.paywall],["Stripe mode",s.stripeMode],["Tracker binding",yes(s.trackerBinding)],["Worker version",s.version],["Worker release",s.release]];
    if(selected==="overview"){
      card(root,"Accounts & billing",billingRows.slice(0,3),"Recorded billing data, not a count of all Firebase accounts or verified paid subscribers.");
      card(root,"Recruitment",trackerRows.slice(0,5),"Latest available tracker snapshot.",["Manage recruitment tracker","/tracker-admin/"]);
      card(root,"Activity",activityRows,"Ranked practice only; not a platform-wide active-user measure.");
      card(root,"System configuration",healthRows.slice(0,6),"Configuration checks are not uptime or end-to-end payment tests.");
    }else if(selected==="accounts"){
      card(root,"Billing records",billingRows,"Local entitlement records may lag Stripe. Trial and active records are not necessarily paid subscribers.");
      card(root,"Billing administration",[["Processed webhook events · 7 days",b.webhooks],["Stripe mode",s.stripeMode]],"Manage subscriptions, payments, refunds and promotion codes in the connected Stripe account.",["Open Stripe","https://dashboard.stripe.com/"]);
      card(root,"User administration",[],"Firebase user directory, account suspension, complimentary access and role management are not connected to this console.");
      card(root,"Revenue",[],"MRR, ARR, net revenue, churn and payment method breakdown require Stripe reporting. No estimates are substituted.");
    }else if(selected==="tracker"){
      card(root,"Recruitment coverage",trackerRows,"Existing tracker source and listing records.",["Manage firms, routes and listings","/tracker-admin/"]);
      card(root,"Scan operations",[["Last successful cron",time(t.lastSuccess)],["Cron status",yes(t.cronStale,"Overdue","Current")],["Added today",t.addedToday],["Updated today",t.updatedToday]],"Source monitoring, audit, discovery and scan controls are retained in the recruitment workspace.");
    }else if(selected==="analytics"){
      card(root,"Ranked practice",activityRows,"Only measurable events in the existing billing/ranking database are displayed.");
      card(root,"Platform analytics",[],"Feature usage, funnels, retention, trainer accuracy, content editing and leaderboard moderation require additional instrumentation and APIs.");
    }else{
      card(root,"System configuration",healthRows,"Read-only configuration and deployment metadata. No credentials are returned.");
      card(root,"Builds & releases",[],"Inspect workflows, build logs and signed Android releases in GitHub.",["Open GitHub Actions","https://github.com/Anshumaan-Pratap-Singh/site/actions"]);
      card(root,"Cloudflare",[],"Inspect production traffic, infrastructure metrics and deployment history in Cloudflare.",["Open Cloudflare","https://dash.cloudflare.com/"]);
      card(root,"Security & feature management",[],"Every data request is UID-authorised. Global feature flags, platform-wide audit logs, communications and destructive actions are not connected.");
    }
    content.replaceChildren(root);
  }
  function select(id){
    selected=Object.hasOwn(names,id)?id:"overview";
    for(const b of tabs){const active=b.dataset.view===selected;b.classList.toggle("on",active);b.setAttribute("aria-pressed",String(active));}
    by("admin-title").textContent=by("admin-core-label").textContent=names[selected];
    render();content.removeAttribute("data-entering");requestAnimationFrame(()=>content.setAttribute("data-entering",""));
  }
  for(const b of tabs)b.addEventListener("click",()=>select(b.dataset.view));
  function clear(message,showGate=false){data=null;content.replaceChildren();workspace.hidden=true;gate.hidden=!showGate;status.textContent=message;}
  async function refresh(){
    current?.abort();const controller=new AbortController();current=controller;const request=++serial, user=account;
    if(!user){clear("Sign in to check administrator access.",true);return;}
    const timeout=setTimeout(()=>controller.abort(),16000);
    try{
      const token=await user.getIdToken();
      if(!token||request!==serial||controller.signal.aborted)return;
      const res=await fetch("/api/admin/overview",{headers:{authorization:"Bearer "+token},cache:"no-store",signal:controller.signal});
      if(request!==serial||account!==user)return;
      if(res.status===401||res.status===403){clear("This account is not authorised for administration.",true);return;}
      if(!res.ok)throw Error("Unavailable");
      const snapshot=await res.json();
      if(request!==serial||account!==user||controller.signal.aborted)return;
      data=snapshot;workspace.hidden=false;gate.hidden=true;status.textContent="Updated "+time(snapshot.at);render();
    }catch{if(request===serial)clear("Administration could not be verified. Return to OrbiTrading or reload to retry.",true);}
    finally{clearTimeout(timeout);if(current===controller)current=null;}
  }
  function changed(user){++serial;current?.abort();account=user;clear("Checking administrator access…");void refresh();}
  by("admin-refresh").onclick=()=>void refresh();
  if(window.OrbiTheme?.button)by("admin-header").prepend(window.OrbiTheme.button());
  if(!auth){clear("Authentication unavailable.",true);return;}
  auth.ready().then(()=>{auth.onChange(user=>{if(user!==account)changed(user);});changed(auth.user);}).catch(()=>clear("Authentication unavailable.",true));
  setInterval(()=>{if(!document.hidden&&account&&!current)void refresh();},120000);
  document.addEventListener("visibilitychange",()=>{if(document.hidden){++serial;current?.abort();clear("Checking administrator access…");}else if(account)void refresh();});
  window.addEventListener("pagehide",()=>{++serial;current?.abort();clear("Checking administrator access…");});
  window.addEventListener("pageshow",event=>{if(event.persisted&&account)void refresh();});
}
export function platformAdminPage(path,method){
  const asset=path==="/admin/style.css"?[css,"text/css"]:path==="/admin/view.js"?["("+view.toString()+")();","text/javascript"]:[html,"text/html"];
  return new Response(method==="HEAD"?null:asset[0],{headers:{"content-type":asset[1]+"; charset=utf-8","cache-control":"private, no-store","x-content-type-options":"nosniff","x-robots-tag":"noindex, nofollow","referrer-policy":"no-referrer","content-security-policy":"default-src 'none'; script-src 'self' https://apis.google.com; style-src 'self'; img-src 'self' data:; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com; frame-src 'self' https://accounts.google.com https://trading-practice-aps.firebaseapp.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}});
}
