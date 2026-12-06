import {adminNav} from "./admin-dashboard.mjs";
const base = "/tracker-admin/";
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Recruitment tracker · OrbiTrading</title><link rel="icon" href="/icons/icon-192.png"><script src="/theme-control.js"></script><script defer src="/admin/theme.js"></script>
<link rel="stylesheet" href="/public-site.css"><link rel="stylesheet" href="/auth.css"><link rel="stylesheet" href="/branding.css"><link rel="stylesheet" href="/orbital-v21.css">
<link rel="stylesheet" href="/landing-orbit.css"><link rel="stylesheet" href="/theme-control.css"><link rel="stylesheet" href="/admin/style.css"><link rel="stylesheet" href="/tracker-admin/style.css"><script defer src="/cloud.js"></script>
<script defer src="/tracker-admin/view.js"></script></head><body class="orbi-public orbi-admin tracker-admin">
<header class="site-header"><a class="brand" href="/dashboard/"><span class="mark" aria-hidden="true"></span><span>OrbiTrading</span></a><div class="header-actions"><span id="admin-theme"></span><a class="button compact" href="/dashboard/">Back to app</a></div></header>
<main class="landing-main admin-main">
<h1>Recruitment tracker</h1>
<p id="status" role="status">Checking administrator access…</p>
<form class="panel" id="signin" hidden><h2>Administrator sign-in</h2>
<label>Email <input type="email" name="email" autocomplete="username" required></label>
<label>Password <input type="password" name="password" autocomplete="current-password" required></label>
<div class="controls"><button type="submit">Sign in</button><button type="button" id="google">Continue with Google</button></div></form>
<div id="dashboard" hidden><nav aria-label="Tracker administration">
<button data-section="overview" aria-pressed="true">Overview</button><button data-section="infrastructure" aria-pressed="false">Infrastructure</button><button data-section="sources" aria-pressed="false">Sources</button>
<button data-section="opportunities" aria-pressed="false">Opportunities</button><button data-section="audit" aria-pressed="false">Coverage audit</button>
<button data-section="discovery" aria-pressed="false">Source discovery</button>
<button data-section="firms" aria-pressed="false">Firms</button><button data-section="routes" aria-pressed="false">Discovered routes</button>
<button data-section="events" aria-pressed="false">Events</button><button data-section="candidates" aria-pressed="false">New firm review</button></nav>
<div class="controls"><button id="refresh">Refresh</button><button id="leave">Sign out</button></div>
<form id="filters" class="controls" hidden><label>Search <input type="search" name="q" maxlength="100"></label>
<label>Status <select name="filter"></select></label>
<label id="platform">Platform <input name="platform" maxlength="30" placeholder="All platforms"></label>
<label id="error">Error <input name="error" maxlength="100" placeholder="All errors"></label>
<label id="firm">Employer ID <input name="firm" maxlength="100" placeholder="All employers"></label>
<label id="sort">Sort <select name="sort"><option value="newest">Newest</option><option value="updated">Recently updated</option></select></label>
<button>Apply filters</button></form>
<section id="result" aria-label="Current view"></section>
<div class="controls"><button id="prev" hidden>Previous page</button><button id="next" hidden>Next page</button></div>
</div></main>${adminNav("tracker",true)}</body></html>`;

const css = "\n/* Tracker operations use the same scale and scrollport as the admin hub. */\n.orbi-admin.tracker-admin .admin-main h2{font-size:14px;line-height:1.25;margin:0 0 6px;letter-spacing:-.02em}\n.orbi-admin.tracker-admin .admin-main p{margin:5px 0 7px;line-height:1.4;font-size:11px;color:var(--text-2)}\n.orbi-admin.tracker-admin .admin-main #status{margin:2px 0 8px;color:var(--muted)}\n.orbi-admin.tracker-admin>.landing-orbit{margin:0}\n.orbi-admin.tracker-admin #dashboard{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;gap:7px}\n.orbi-admin.tracker-admin nav[aria-label=\"Tracker administration\"]{display:flex;flex-wrap:wrap;gap:5px;align-items:center;min-width:0}\n.orbi-admin.tracker-admin .controls{display:flex;align-items:end;flex-wrap:wrap;gap:5px;margin:0}\n.orbi-admin.tracker-admin :is(#filters,#result,#dashboard>.controls:last-child){grid-column:1/-1;min-width:0}\n.orbi-admin.tracker-admin .admin-main .panel{border:1px solid var(--line);border-radius:var(--admin-radius);background:var(--surface);padding:var(--admin-pad);margin:0 0 var(--admin-gap);min-width:0}\n.orbi-admin.tracker-admin #signin{max-width:400px}\n.orbi-admin.tracker-admin #signin label{margin:6px 0}\n.orbi-admin.tracker-admin .admin-main button{font-family:inherit;font-size:11px;font-weight:600;line-height:1.3;color:var(--text);background:var(--surface);border:1px solid var(--line);border-radius:9px;min-height:30px;padding:5px 9px;max-width:100%;cursor:pointer}\n.orbi-admin.tracker-admin .admin-main button:hover{background:var(--surface-2);border-color:var(--accent)}\n.orbi-admin.tracker-admin .admin-main button[aria-pressed=true]{background:var(--accent-soft);border-color:var(--accent);font-weight:650}\n.orbi-admin.tracker-admin nav[aria-label=\"Tracker administration\"] button{border-radius:999px;white-space:nowrap}\n.orbi-admin.tracker-admin .admin-main a:not(.tab){color:var(--accent);text-underline-offset:3px}\n.orbi-admin.tracker-admin .admin-main :is(button,input,select,a,summary):focus-visible{outline:2px solid var(--accent);outline-offset:2px}\n.orbi-admin.tracker-admin .admin-main label{display:grid;gap:3px;font-size:11px;color:var(--text-2);min-width:0}\n.orbi-admin.tracker-admin #filters{padding:7px;border:1px solid var(--line);border-radius:var(--admin-radius);background:var(--surface)}\n.orbi-admin.tracker-admin #filters label{flex:1 1 112px}\n.orbi-admin.tracker-admin #filters :is(input,select){width:100%}\n.orbi-admin.tracker-admin #result:is([data-view=overview],[data-view=infrastructure]){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--admin-gap);align-items:start}\n.orbi-admin.tracker-admin #result:is([data-view=overview],[data-view=infrastructure])>.panel{margin:0}\n.orbi-admin.tracker-admin #result:is([data-view=overview],[data-view=infrastructure])>.panel:has(.metrics>div:nth-child(13)){grid-column:1/-1}\n.orbi-admin.tracker-admin .metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,116px),1fr));gap:4px 8px;margin:0}\n.orbi-admin.tracker-admin .metrics div{padding:4px 0;border-bottom:1px solid var(--line);min-width:0}\n.orbi-admin.tracker-admin .metrics dt{color:var(--text-2);font-size:11px;line-height:1.25}\n.orbi-admin.tracker-admin dd{margin:2px 0 0;font-weight:650;font-size:12px;line-height:1.3;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}\n.orbi-admin.tracker-admin .value{min-width:0;overflow-wrap:anywhere}\n.orbi-admin.tracker-admin summary{cursor:pointer;font-weight:650;min-height:28px;overflow-wrap:anywhere;padding:3px 0}\n.orbi-admin.tracker-admin table{border-collapse:collapse;width:100%;text-align:left;table-layout:fixed}\n.orbi-admin.tracker-admin :is(td,th){padding:5px 4px;border-bottom:1px solid var(--line);overflow-wrap:anywhere;font-size:11px}\n.orbi-admin.tracker-admin .detail{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}\n.orbi-admin.tracker-admin .source-state{color:var(--text-2);font-weight:450;display:block}\n.orbi-admin.tracker-admin progress{max-width:100%;height:6px;accent-color:var(--accent)}\n@media(max-width:800px){\n .orbi-admin.tracker-admin #dashboard{grid-template-columns:minmax(0,1fr)}\n .orbi-admin.tracker-admin #dashboard>.controls:not(#filters){justify-content:flex-start}\n}\n@media(max-width:650px){\n .orbi-admin.tracker-admin #result:is([data-view=overview],[data-view=infrastructure]){grid-template-columns:minmax(0,1fr)}\n .orbi-admin.tracker-admin .admin-main button{min-height:36px}\n .orbi-admin.tracker-admin #filters label{flex-basis:125px}\n .orbi-admin.tracker-admin .metrics{grid-template-columns:repeat(2,minmax(0,1fr))}\n}\n";

// Serve literal browser code: no Worker bundler helpers may leak into it.
const dashboardScript=`(function dashboard() {
  const by = id => document.getElementById(id);
  const result = by("result"), status = by("status"), nav = Array.from(document.querySelectorAll("[data-section]"));
  const form = by("filters"), auth = window.tipCloud;
  function showDashboard(visible){
    by("dashboard").hidden=!visible;
    by("admin-navigation").hidden=!visible;
  }
  // Show any script failure instead of leaving the page on its loading message.
  const fail = text => { status.textContent = "Dashboard error: " + String(text || "unknown").slice(0, 160) + ". Reload to try again."; };
  window.addEventListener("error", event => fail(event.message));
  window.addEventListener("unhandledrejection", event => fail(event.reason?.message || event.reason));
  const withTimeout = (promise, ms, what) => Promise.race([promise,
    new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error(what), { status: 0, timeout: true })), ms))]);
  const format = new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"});
  const time = value => Number.isFinite(value) && value>0 && value<8.64e15 ? format.format(value)+" UTC" : "Unavailable";
  const valueText = value => value === null || value === undefined ? "Unavailable" : String(value);
  const node = (tag,text,parent) => { const el = document.createElement(tag); if (text !== null) el.textContent=text; parent?.append(el); return el; };
  const link = (raw,label,parent) => {
    try {
      const url = new URL(raw);
      if (url.protocol !== "https:" || url.username || url.password) return;
      const a=node("a",label,parent); a.href=url.href; a.target="_blank"; a.rel="noopener noreferrer";
    } catch {}
  };
  const stats = (root, entries) => {
    const list = node("dl",null,root); list.className="metrics";
    for (const [key,value] of entries) {
      const row = node("div",null,list); node("dt",key,row); node("dd",valueText(value),row);
    }
  };
  const panel = (root,title,entries) => {
    const section=node("section",null,root); section.className="panel"; node("h2",title,section); stats(section,entries); return section;
  };
  const titles = {
    no_source:"Firms without an enabled source",partial_coverage:"Partial firm coverage",source_health:"Source health issues",
    source_policy:"Configuration and permission restrictions",possible_duplicate:"Potential duplicate opportunities",
    classification_review:"Boards with classification reviews",broken_link:"Broken application links",
    unverified_listing:"Stale or unverified listings",coverage_summary:"Coverage summary",missing_region:"Recruitment regions to review",
    missing_category:"Programme categories without verified evidence",
  };
  const filters = {
    sources:{success:"Successful",failed:"Failed",pending:"Pending",running:"In progress",disabled:"Disabled",
      permission:"Permission restricted",deferred:"Deferred",paused:"Temporarily paused",stale:"Stale",technical:"Technical blocker"},
    opportunities:{open:"Applications open",closed:"Closed",soon:"Upcoming",unknown:"Unknown availability",
      Spring:"Spring Weeks",Insight:"Insights",Summer:"Summer Internships",Competition:"Competitions"},
    audit:titles,
    routes:{active:"Active",candidate:"Awaiting review",quarantined:"Quarantined",rejected:"Rejected",retired:"Retired"},
    events:{action:"Needs action",attention:"Needs attention",info:"Information"},
  };
  const filterKey = {routes:"lifecycle",events:"severity"};
  let section="overview", after="", cursors=[], next=null, applied={}, current, last=0, account, authenticated=false;
  function renderInfrastructure(root,data){
    const fmt=n=>n==null?null:Math.round(n).toLocaleString("en-GB");
    const account=data.d1;
    const main=panel(root,"Cloudflare account infrastructure",[
      ["Telemetry",data.configured?"Account analytics (may be delayed)":"Read-only analytics token not configured"],
      ["Retrieved",time(data.at)],["UTC window starts",time(data.windowStart)],
      ["Account D1 reads",fmt(account?.reads)],["Account D1 writes",fmt(account?.writes)],
      ["Free daily reads remaining (estimated)",fmt(account?.remainingReads)],["Free daily writes remaining (estimated)",fmt(account?.remainingWrites)],
      ["Projected reads at current average rate",fmt(account?.projectedReads)],["Projected writes at current average rate",fmt(account?.projectedWrites)],
      ["Workers requests today",fmt(data.workers?.requests)],["Worker errors",fmt(data.workers?.errors)],
      ["Worker CPU (milliseconds, aggregate)",fmt(data.workers?.cpuMs)],["R2 operations today",fmt(data.r2?.requests)],
      ["Queue billable operations today",fmt(data.queues?.operations)]
    ]);
    node("p","Account analytics are independent of the tracker database. No database query is needed to display this view.",main);
    if(!data.configured)node("p","Configure CF_ANALYTICS_ACCOUNT_ID and CF_ANALYTICS_TOKEN as server-side Worker secrets. Use read-only Account Analytics and D1 permissions.",main);
    if(data.unavailable?.length)node("p","Unavailable datasets: "+data.unavailable.join(", "),main);
    if(account?.databases?.length){
      const panelEl=panel(root,"D1 usage by database",[]);
      for(const db of account.databases)stats(panelEl,[[db.name+" reads",fmt(db.reads)],[db.name+" writes",fmt(db.writes)]]);
    }
    if(data.delivery){
      const delivery=panel(root,"Tracker delivery efficiency (sampled)",[
        ["Estimated listing requests",fmt(data.delivery.requests)],
        ["Cache-served share",data.delivery.cacheHitRate==null?null:(100*data.delivery.cacheHitRate).toFixed(1)+"%"]
      ]);
      for(const row of data.delivery.rows)stats(delivery,[[row.source+" requests",fmt(row.requests)],[row.source+" mean latency (ms)",fmt(row.averageMs)]]);
      node("p","Estimated from sampled service requests, excluding user identities and search terms.",delivery);
    }
    if(data.queries?.length){
      const queryPanel=panel(root,"Most expensive tracker SQL today (estimated)",[]);
      for(const q of data.queries){
        const details=node("details",null,queryPanel);
        node("summary",fmt(q.reads)+" reads · "+fmt(q.executions)+" executions",details);
        node("p",q.sql,details);
      }
    }
    link("https://dash.cloudflare.com/","Cloudflare analytics and billing",main);
  }
  function renderOverview(root,data) {
    const cron=data.cron, usage=data.usage;
    const d1=usage.trackerD1;
    if(d1){
      const progress=(value,limit)=>value==null?"Awaiting telemetry":value.toLocaleString("en-GB")+" / "+limit.toLocaleString("en-GB")+" ("+(100*value/limit).toFixed(1)+"%)";
      panel(root,"D1 database consumption (UTC today)",[
        ["D1 plan",d1.plan==="paid"?"Workers Paid · daily application guard (not provider quota)":"Workers Free"],
        ["Tracker rows read",progress(d1.reads,d1.readFreeLimit)],
        ["Tracker rows written",progress(d1.writes,d1.writeFreeLimit)],
        ["Read safeguard",progress(d1.reads,d1.readSoftLimit)],
        ["Write safeguard",progress(d1.writes,d1.writeSoftLimit)],
        ["Protection",d1.stage==="emergency"||d1.stage==="protection"?"New scans and uncached listings deferred; cached feed retained":d1.stage==="conservation"?"Source polling continues; discovery, audits and link checks deferred":"Normal operation"],
        ["Projected reads by midnight",d1.projectedReads],["Projected writes by midnight",d1.projectedWrites],
        ["Feed generated",usage.feed?time(usage.feed.builtAt):null],["Feed build type",usage.feed?.mode],["Feed rows",usage.feed?.rows],["Rows refreshed",usage.feed?.changed],["Feed bytes",usage.feed?.bytes],
        ["Scope",d1.scope],
      ]);
      if(d1.trend?.length){
        const trend=node("section",null,root);trend.className="panel";node("h2","D1 usage · last 7 UTC days",trend);
        for(const sample of d1.trend){
          const label=new Date(sample.day*86400000).toISOString().slice(0,10);
          node("p",label,trend);
          for(const [name,value,max] of [["Reads",sample.reads,d1.readFreeLimit],["Writes",sample.writes,d1.writeFreeLimit]]){
            const line=node("div",null,trend);node("span",name+": "+progress(value,max),line);
            if(value!=null){const bar=node("progress",null,line);bar.max=max;bar.value=Math.min(max,value);bar.setAttribute("aria-label",label+" "+name);}
          }
        }
      }
    }
    panel(root,"Scheduled execution",[
      ["Status",cron.stale===null?"Awaiting runtime telemetry":cron.stale?"Cron overdue":"Cron current"],
      ["Last attempt",time(cron.attempted)],["Last success",time(cron.succeeded)],["Next expected",time(cron.nextExpected)],
      ["In-progress checks",data.inProgress],["Dispatched awaiting a check",data.dispatchedAwaitingCheck],
      ["Queue backlog",usage.queueBacklog],
    ]);
    panel(root,"Live source coverage",[
      ["Registered firms",data.firms],["Registered sources",data.sources],["Configured in Worker",data.registeredInCode],["Enabled",data.enabled],
      ["Disabled",data.disabled],["Permission restricted",data.permission],["Technical blockers",data.technical],
      ["Attempted",data.attempted],["Successful enabled sources",data.successful],["Failed enabled sources",data.failed],
      ["Pending",data.pending],["Capacity or host deferrals",data.deferred],["Administrator paused",data.administratorPaused],["Automatically paused",data.paused],
      ["Stale",data.stale],["Latest enabled-source success rate",data.sourceSuccessRate===null?null:Math.round(data.sourceSuccessRate*100)+"%"],
      ["Firms with an enabled source",data.enabledFirms],["Firms ever successfully polled",data.successfulFirms],["Firms with a healthy polled route",data.currentSuccessfulFirms],
      ["Firms without an enabled source",data.firmsWithoutSource],
    ]);
    const count = (key,field) => data.availability.filter(row=>row[key]===field).reduce((total,row)=>total+row.total,0);
    const a=data.autonomy||{};
    panel(root,"Verification and autonomous maintenance",[
      ["Verified routes (two valid scans)",data.verifiedRoutes],["Unverified routes",data.unverifiedRoutes],["Quarantined routes",data.quarantinedRoutes],
      ["Firms with a verified route",data.verifiedFirms],["Firms with a verified route that succeeded in 24 hours",data.currentVerifiedFirms],
      ["Firms investigated by discovery",a.investigatedFirms],["Firms due for discovery",a.discoveryBacklog],["Routes registered by discovery",a.runtimeRoutes],
      ["Routes awaiting review",a.routesAwaitingReview],["New firms awaiting review",a.firmsAwaitingReview],
      ["Events needing action (7 days)",a.actionEvents7d],["Events needing attention (7 days)",a.attentionEvents7d],["Field changes recorded today",a.fieldChangesToday],
    ]);
    panel(root,"Live opportunity counts",[
      ["Stored opportunities",data.stored],["Original seed opportunities",data.initialSeeds],["Added from reviewed postings",data.reviewedSeeds],["Discovered by ingestion",data.discovered],
      ["Added today",data.addedToday],["Updated today",data.updatedToday],["Open",count("availability","open")],["Closed",count("availability","closed")],
      ["Upcoming",count("availability","soon")],["Unknown availability",count("availability","unknown")],
      ["Spring Weeks",count("kind","Spring")],["Insights",count("kind","Insight")],["Summer Internships",count("kind","Summer")],["Competitions",count("kind","Competition")],
    ]);
    const history=panel(root,"Latest coverage audit",[
      ["Generated",time(data.audit.at)],["Audit state",data.audit.stale?"Awaiting refresh":"Current"],["Comprehensively verified firms",data.audit.comprehensiveFirms],
      ...data.audit.counts.filter(row=>titles[row.code]&&row.code!=="coverage_summary").map(row=>[titles[row.code],row.total]),
    ]);
    node("p","Audit counts reflect the last completed snapshot. The live counters above use current database state.",history);
    const operational=panel(root,"Daily workload",[
      ["Window starts",time(usage.windowStart)],["Source attempts recorded",usage.attempts],["Source HTTP attempts",usage.sourceRequests],
      ["Mean source duration (ms)",usage.averageMs],["95th percentile duration (ms)",usage.p95Ms],["Dispatch budget last reached",time(usage.dispatchDeferredAt)],
      ...Object.entries(usage.limits).map(([key,limit])=>[key+" reservations",(usage.counts[key]??0)+" / "+limit]),
      ["Worker executions",usage.workerExecutions],["Worker CPU",usage.workerCpu],["Recorded Queue retry invocations",usage.queueRetries],
      ["Queue operations",usage.queueOperations],["Recorded source snapshot reads",usage.sourceSnapshotReads],["Recorded source snapshot writes",usage.sourceSnapshotWrites],
      ["Account D1 reads",usage.databaseReads],["Account D1 writes",usage.databaseWrites],
      ["Database size",usage.databaseSize],["Account-wide capacity remaining",usage.accountRemaining],
    ]);
    link("https://dash.cloudflare.com/","Cloudflare analytics and billing",operational);
  }
  function renderList(root,data) {
    if (data.platformCounts?.length) {
      const summary=node("section",null,root); summary.className="panel"; node("h2","Platform health",summary);
      const table=node("table",null,summary), head=node("tr",null,node("thead",null,table));
      for (const label of ["Platform","Sources","Enabled","Successful"]) node("th",label,head).scope="col";
      const body=node("tbody",null,table);
      for (const p of data.platformCounts) { const row=node("tr",null,body); for(const value of [p.platform,p.sources,p.enabled,p.success]) node("td",valueText(value),row); }
    }
    for (const row of data.rows) {
      const card=node("details",null,root); card.className="panel";
      if (row.severity) {
        node("summary",row.kind.replaceAll("_"," ")+" · "+row.subject,card);
        stats(card,[["Severity",row.severity],["Time",time(row.at)],["Detail",row.detail?JSON.stringify(row.detail):null]]);
        continue;
      }
      if (row.monitoring) {
        node("summary",row.name+" · "+row.monitoring,card);
        const d=row.discoveryDetail||{};
        stats(card,[["Sector",row.sector],["Routes",row.routes],["Enabled routes",row.enabledRoutes],["Verified routes",row.verifiedRoutes],
          ["Routes current in 24 hours",row.currentRoutes],["Quarantined routes",row.quarantinedRoutes],["Last success",time(row.lastSuccess)],
          ["Last discovery",time(row.last_discovery)],["Next discovery",time(row.next_discovery)],["Discovery outcome",row.outcome],
          ["Pages read",d.visited?.length],["Routes added",d.added?.join(", ")||null],["Unsupported platforms",d.unsupported?.join(", ")||null]]);
        actions(card,[["Scan all routes now","scan_firm",{firm:row.id}],["Rediscover sources","rediscover_firm",{firm:row.id}]]);
        continue;
      }
      if (row.lifecycle) {
        node("summary",row.firmName+" · "+row.id,card);
        stats(card,[["Lifecycle",row.lifecycle],["Origin",row.origin],["First-party link",row.first_party?"Yes":"No"],["Replaces",row.replaces],
          ["Validations",row.validations],["Verified",time(row.verified_at)],["Quarantined",time(row.quarantined_at)],["Quarantine reason",row.quarantine_reason],
          ["Latest error",row.error],["Last success",time(row.succeeded)],["Discovered",time(row.discovered_at)],["Reason",row.reason]]);
        link(row.evidence_url,"Page that linked this route",card);
        actions(card,row.lifecycle==="candidate"?[["Approve","approve_route",{id:row.id}],["Reject","reject_route",{id:row.id}]]:
          [["Scan now","scan_source",{id:row.id}],["Pause","pause_route",{id:row.id}],["Resume","resume_route",{id:row.id}]]);
        continue;
      }
      const title=node("summary",row.programme?.prog||row.firmName||titles[row.code]||row.candidate,card);
      const subtitle=node("span",row.programme?row.firmName+" · "+row.availability:row.id||row.subject||row.source,title);
      subtitle.className="source-state";
      if (row.programme) {
        const p=row.programme;
        const windows=Array.isArray(p.applicationWindows)?p.applicationWindows:[];
        stats(card,[["Category",filters.opportunities[p.kind]],["Location",p.loc?.join(" · ")||null],["Location as supplied",p.locationRaw],
          ["Availability",row.availability],["Opening date",p.opens],["Deadline",(p.closes?p.closes+(p.deadlineEstimated?" (estimated)":""):null)||(p.deadlineKind==="rolling"?"Rolling":null)],
          ...windows.map(w=>["Application deadline · "+w.region,[w.closes,w.deadlineTime].filter(Boolean).join(" ")]),
          ["Eligibility",p.eligibility||null],["Graduation years",p.graduationYears?.join(", ")||null],["Degree requirement",p.degreeRequirement],
          ["Duration",p.duration],["Programme attendance",[p.programmeDate,p.programmeEnd].filter(Boolean).join(" – ")||p.attendanceText||p.programmeMonth],
          ["First discovered",time(row.created_at)],
          ["Last seen",time(row.seen_at)],["Last confirmed",time(row.confirmed_at)],["Last changed",time(row.changed_at)],
          ["Source",row.source],["Application link check",row.link_status],["Classification review",row.review_required?"Review required":"No current flag"],["Duplicate review",row.duplicate_review?"Possible duplicate":"No audit flag"]]);
        const links=node("div",null,card); links.className="detail";
        link(row.sourceUrl||p.sourceUrl,"Official source",links); link(row.url,"Application",links);
        const history=node("div",null,card);
        const button=node("button","Load history",history); let cursor="";
        button.onclick=async()=>{
          button.disabled=true;
          try{
            const records=await api("history",{id:row.id,after:cursor});
            if(!history.querySelector("ul")) node("ul",null,history);
            const list=history.querySelector("ul");
            if(!records.rows.length) node("li","No transitions recorded",list);
            for(const event of records.rows) node("li",time(event.at)+" · "+event.state+" · "+event.reason,list);
            cursor=records.after;button.hidden=!cursor;button.textContent="More history";
          }catch{node("p","History is temporarily unavailable.",history);}
          finally{button.disabled=false;}
        };
      } else if (row.firmName) {
        const detail=row.detail||{};
        stats(card,[["Platform",row.adapter],["Coverage",row.coverage],["Geography",Array.isArray(row.geography)?row.geography.join(", "):row.geography],
          ["Status",!row.enabled?"Administrator disabled":row.registry_state!=="enabled"?row.registry_state:row.lease_until>Date.now()?"In progress":row.error|| (row.succeeded?"Successful":"Pending")],
          ["Policy",row.registry_state],["Last attempt",time(row.attempted)],["Last success",time(row.succeeded)],["Next check",time(row.next_at)],
          ["Failure count",row.failures],["Freshness",row.succeeded?(Date.now()-row.succeeded>86400000?"Stale":"Current"):"No successful check"],["Latest error",row.error],["Request phase",detail.phase],["HTTP status",detail.status],["Redirect outcome",detail.redirectCategory],["Robots policy",detail.robots],
          ["Requests",row.requests],["Duration (ms)",row.duration_ms],["Payload bytes",detail.bytes],["Jobs detected",row.detected],
          ["Jobs accepted",row.accepted],["Ambiguous in attempt",detail.ambiguous],["New discoveries",row.new_count],["Retry reason",detail.reason]]);
        actions(card,[["Scan now","scan_source",{id:row.id}],["Pause","pause_route",{id:row.id}],["Resume","resume_route",{id:row.id}]]);
      } else if (row.candidate && section==="candidates") {
        stats(card,[["Name",row.name],["Platform",row.platform],["Review status",row.status],["First seen",time(row.first_seen)],["Last seen",time(row.last_seen)]]);
        link(row.evidence_url,"Evidence",card);
        if(row.status==="review")actions(card,[["Accept","review_firm_candidate",{id:row.candidate,decision:"accepted"}],["Reject","review_firm_candidate",{id:row.candidate,decision:"rejected"}]]);
      } else if (row.candidate) {
        stats(card,[["Review status",row.status],["First seen",time(row.first_seen)],["Last seen",time(row.last_seen)]]);
        link(row.candidate,"Candidate recruitment portal",card);
        if(row.evidence_url){node("span"," · ",card);link(row.evidence_url,"Referring publisher posting",card);}
      } else {
        node("p","Snapshot time "+time(row.detected_at),card);
        if(row.code==="classification_review"){
          let reviewed=[];try{reviewed=JSON.parse(row.detail);}catch{}
          for(const entry of reviewed){const p=node("p",entry.title+" ",card);link(entry.url,"Official posting",p);}
        }else{const detail=node("p",row.detail,card);detail.className="value";}
      }
    }
    if (!data.rows.length) node("p","No records match this view.",root);
  }
  function actions(root,list) {
    const bar=node("div",null,root); bar.className="controls";
    for (const [label,name,payload] of list) {
      const button=node("button",label,bar); button.type="button";
      button.onclick=async()=>{
        if(!confirm(label+"?"))return;
        button.disabled=true;
        try{
          const token=await auth.user?.getIdToken();
          const res=await fetch("/api/tracker-admin/action",{method:"POST",cache:"no-store",
            headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify({action:name,...payload})});
          const out=await res.json().catch(()=>({}));
          status.textContent=res.ok?(out.ok?label+": done.":label+": no change was needed."):label+" failed.";
        }catch{status.textContent=label+" failed.";}
        finally{button.disabled=false;}
      };
    }
  }
  async function api(route,params,signal) {
    if(!authenticated)status.textContent="Confirming your sign-in…";
    const token=await withTimeout(Promise.resolve(auth.user?.getIdToken()),15000,"Sign-in did not respond");
    if(!token) throw Object.assign(new Error("Sign in first."),{status:401});
    if(!authenticated)status.textContent="Loading the dashboard…";
    const local=new AbortController(), stop=()=>local.abort();
    signal?.addEventListener("abort",stop,{once:true});
    const timer=setTimeout(stop,25000);
    let res;
    try {
      res=await fetch("/api/tracker-admin/"+route+"?"+new URLSearchParams(params), {
        headers:{authorization:"Bearer "+token},cache:"no-store",signal:local.signal,
      });
    } catch(error) {
      if(signal?.aborted) throw error;
      throw Object.assign(new Error("The dashboard did not respond"),{status:0,timeout:true});
    } finally { clearTimeout(timer); signal?.removeEventListener("abort",stop); }
    if(!res.ok) throw Object.assign(new Error("Dashboard request failed."),{status:res.status});
    return res.json();
  }
  async function refresh(forced=false) {
    if(document.hidden||!account||(!forced&&current)) return;
    current?.abort();
    const request=new AbortController(); current=request;
    const target=section;
    try {
      const data=await api(target,{...applied,after},request.signal);
      if(request.signal.aborted||current!==request) return;
      const layer=document.createDocumentFragment();
      if(target==="overview")renderOverview(layer,data);else if(target==="infrastructure")renderInfrastructure(layer,data);else renderList(layer,data);
      result.replaceChildren(layer); result.dataset.view=target;
      next=data.after;by("prev").hidden=!cursors.length;by("next").hidden=!next;
      authenticated=true;showDashboard(true);by("signin").hidden=true;
      last=Date.now();status.textContent=(target==="audit"?"Retrieved ":"Updated ")+time(data.at);
    }catch(error){
      if(request.signal.aborted||current!==request)return;
      if([401,403].includes(error.status)){
        result.replaceChildren();showDashboard(false);authenticated=false;by("signin").hidden=error.status===403;
        status.replaceChildren(document.createTextNode(error.status===403?"This account has no tracker administration access. ":"Sign in with your administrator account."));
        if(error.status===403){const button=node("button","Switch account",status);button.onclick=()=>auth.signOut();}
      }else if(error.timeout)status.textContent=error.message+". Reload to try again.";
      else if(target==="overview"&&error.status===503&&!authenticated){
        // The independent analytics route remains available after D1 quota exhaustion.
        nav.find(x=>x.dataset.section==="infrastructure").click();
      }else status.textContent=authenticated?"Refresh failed. The last available view is still shown.":"Tracker administration is temporarily unavailable (HTTP "+(error.status||"error")+").";
    }finally{if(current===request)current=null;}
  }
  function resetPage() { after="";cursors=[];next=null;by("prev").hidden=true;by("next").hidden=true; }
  for(const button of nav)button.onclick=()=>{
    section=button.dataset.section;resetPage();applied={};form.reset();
    for(const item of nav)item.setAttribute("aria-pressed",String(item===button));
    form.hidden=["overview","infrastructure","discovery","candidates"].includes(section);
    form.elements.filter.replaceChildren(new Option("Any status",""),...Object.entries(filters[section]||{}).map(([key,title])=>new Option(title,key)));
    by("platform").hidden=by("error").hidden=section!=="sources";by("firm").hidden=!["sources","opportunities","routes"].includes(section);by("sort").hidden=section!=="opportunities";
    refresh(true);
  };
  form.onsubmit=event=>{event.preventDefault();resetPage();applied=Object.fromEntries([...new FormData(form)].filter(([key])=>!form.elements[key].closest("label").hidden)
    .map(([key,value])=>[key==="filter"&&filterKey[section]?filterKey[section]:key,value]));refresh(true);};
  by("refresh").onclick=()=>refresh(true);
  by("next").onclick=()=>{if(next){cursors.push(after);after=next;refresh(true);}};
  by("prev").onclick=()=>{if(cursors.length){after=cursors.pop();refresh(true);}};
  by("leave").onclick=()=>auth.signOut();
  by("signin").onsubmit=async event=>{
    event.preventDefault();const fields=new FormData(event.currentTarget);
    try {await auth.signIn(fields.get("email"),fields.get("password"));by("signin").reset();}
    catch{status.textContent="Sign-in failed. Check your account and try again.";}
  };
  by("google").onclick=async()=>{try{await auth.google();}catch{status.textContent="Google sign-in failed. Try again or use email."; }};
  if(!auth){status.textContent="Sign-in is temporarily unavailable.";return;}
  function changed(user){
    current?.abort();current=null;account=user;authenticated=false;resetPage();result.replaceChildren();showDashboard(false);
    by("signin").hidden=!!user;status.textContent=user?"Checking administrator access…":"Sign in with your administrator account.";
    if(user){section="overview";nav[0].click();}
  }
  withTimeout(auth.ready(),12000,"Sign-in service did not load").then(()=>{auth.onChange(user=>{if(user!==account)changed(user);});changed(auth.user);}).catch(error=>{status.textContent=(error?.timeout?error.message:"Sign-in is temporarily unavailable")+". Reload to try again.";by("signin").hidden=false;});
  setInterval(()=>{if(["overview","infrastructure"].includes(section)&&authenticated)refresh();},120000);
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden){current?.abort();current=null;}
    else if(account&&Date.now()-last>120000)refresh();
  });
  window.addEventListener("pagehide",()=>{current?.abort();result.replaceChildren();showDashboard(false);last=0;});
  window.addEventListener("pageshow",event=>{if(event.persisted)refresh(true);});
})();`;

export function adminPage(path, method) {
  const asset = path === base+"style.css" ? [css,"text/css"] : path === base+"view.js" ?
    [dashboardScript,"text/javascript"] : [html,"text/html"];
  return new Response(method === "HEAD" ? null : asset[0],{headers:{
    "content-type":asset[1]+"; charset=utf-8","cache-control":"private, no-store","x-content-type-options":"nosniff",
    "x-robots-tag":"noindex, nofollow","referrer-policy":"no-referrer",
    "content-security-policy":"default-src 'none'; script-src 'self' https://apis.google.com; style-src 'self' 'sha256-aY59ZYaje1MMNJKo8GOE9SZ9jWeq9IvOT/oLEV1JRvo='; img-src 'self' data:; font-src 'self' data:; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com; frame-src 'self' https://accounts.google.com https://trading-practice-aps.firebaseapp.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  }});
}
