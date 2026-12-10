(function dashboard(){
  const by=id=>document.getElementById(id), auth=window.tipCloud, status=by("admin-status"), workspace=by("admin-workspace"), root=by("admin-content"), nav=by("admin-navigation"), retry=by("admin-retry");
  const labels={overview:"Overview",users:"Users",finance:"Finance",analytics:"Analytics",content:"Content",tracker:"Recruitment tracker",systems:"Systems",operations:"Operations"};
  let epoch=0,active=null,controller=null,ready=false,lastSummary=null;
  // Two-step verification token for this page load only (never stored), so each
  // open, reload or new tab asks for a fresh authenticator code. Bound to the UID.
  let mfa={uid:"",token:""};
  const mfaHeader=()=>mfa.token&&mfa.uid===auth?.user?.uid?{"x-orbi-admin-2fa":mfa.token}:{};
  Object.defineProperty(window,"OrbiAdmin2FA",{value:Object.freeze({header:mfaHeader})});
  const trackerPane=by("admin-tracker");
  const number=v=>v==null?"Unavailable":Number(v).toLocaleString("en-GB");
  // Display values start with a capital letter ("production" -> "Production",
  // "past_due" -> "Past due"). Only plain lowercase words are changed, so
  // identifiers, emails, codes, URLs and numbers are shown exactly.
  const WORDS={d1:"D1",r2:"R2",uid:"UID",gbp:"GBP",usd:"USD",eur:"EUR",api:"API",apk:"APK",mrr:"MRR"};
  const cap=v=>{if(typeof v!=="string")return v;const t=v.trim();if(WORDS[t])return WORDS[t];if(!/^[a-z]+(?:[ _-][a-z]+)*$/.test(t)||/^(?:cus|sub|price|prod|promo|in|ch|re|pi|evt|acct|whsec|si|cs|txn|po)_/.test(t))return v;const w=t.split(/[ _-]+/).map(x=>WORDS[x]||x);const out=w.join(" ");return WORDS[t]||out.charAt(0).toUpperCase()+out.slice(1);};
  const yesNo=v=>v?"Yes":"No";
  const unix=v=>v?date(v*1000):"—";
  const date=v=>v?new Date(v).toLocaleString("en-GB"):"Unavailable";
  function node(tag,text,cls,parent){const e=document.createElement(tag);if(text!==null)e.textContent=text;if(cls)e.className=cls;if(parent)parent.append(e);return e;}
  function section(title){const el=node("section",null,"admin-panel",root);node("h2",title,null,el);return el;}
  function note(parent,text){node("p",text,"admin-note",parent);}
  function metrics(parent,rows){const grid=node("div",null,"admin-metrics",parent);for(const [label,value] of rows){const card=node("div",null,"admin-metric",grid);node("span",label,null,card);node("strong",cap(value),null,card);}}
  function link(parent,label,href,external=false){const a=node("a",label,"button compact",parent);a.href=href;if(external){a.target="_blank";a.rel="noopener noreferrer";}return a;}
  function currentView(){const raw=location.hash.slice(1),v=raw==="billing"?"finance":raw==="system"?"systems":raw;return Object.hasOwn(labels,v)?v:"overview";}
  function clear(){document.body?.classList.remove("admin-2fa-mode");lastSummary=null;window.OrbiTrackerAdmin?.clear();if(trackerPane)trackerPane.hidden=true;root.hidden=false;controller?.abort();controller=null;root.removeAttribute("aria-busy");root.replaceChildren();workspace.hidden=true;nav.hidden=true;}
  function denied(message,again=false){clear();status.textContent=message;retry.hidden=!again;}
  async function api(view,signal,body){
    const user=auth?.user;if(!user?.getIdToken)throw Object.assign(Error("Sign in first"),{status:401});
    const token=await user.getIdToken();
    if(signal.aborted||auth.user!==user)throw new DOMException("Cancelled","AbortError");
    const opts={headers:{authorization:"Bearer "+token,...mfaHeader()},cache:"no-store",signal};
    if(body){opts.method="POST";opts.headers["content-type"]="application/json";opts.body=JSON.stringify(body);}
    const response=await fetch("/api/admin/"+view,opts);
    if(!response.ok){let message="Request failed";try{message=(await response.json()).error||message;}catch{}throw Object.assign(Error(message),{status:response.status});}
    const out=await response.json();
    if(out&&typeof out.sessionToken==="string"){mfa={uid:user.uid,token:out.sessionToken};delete out.sessionToken;}
    if(view==="2fa/reset")mfa={uid:"",token:""};
    return out;
  }
  function billingRows(b){return [["Billing-linked accounts",number(b?.customers)],["Active recorded entitlements",number(b?.active)],["Entitlement records",number(b?.entitlements)],["Accounts with unexpired sessions",number(b?.sessions)]];}
  function trackerRows(t){return [["Registered firms",number(t?.firms)],["Registered sources",number(t?.sources)],["Enabled sources",number(t?.enabled)],["Stored opportunities",number(t?.stored)],["Failed sources",number(t?.failed)],["Stale sources",number(t?.stale)]];}
  function practiceRows(p){return [["Ranked participants (30 days)",number(p?.participants)],["Completed ranked attempts (30 days)",number(p?.completed)],["Questions answered correctly (30 days)",number(p?.correct)]];}
  const money=(v,c="gbp")=>{if(v==null)return "Unavailable";try{const f=new Intl.NumberFormat("en-GB",{style:"currency",currency:c.toUpperCase()});return f.format(v/10**f.resolvedOptions().maximumFractionDigits);}catch{return "Unavailable";}};
  const pct=v=>v==null?"Unavailable":(100*v).toFixed(1)+"%";
  function rows(parent,items){for(const [label,value,good] of items){const r=node("div",null,"admin-status-row",parent);node("span",label,null,r);node("strong",cap(String(value??"Unavailable")),good===true?"admin-good":good===false?"admin-bad":good||null,r);}}
  function table(parent,heads,data){const t=node("table",null,"admin-table",node("div",null,"admin-table-wrap",parent)),h=node("tr",null,null,node("thead",null,null,t));for(const x of heads)node("th",x,null,h);const body=node("tbody",null,null,t);for(const values of data){const r=node("tr",null,null,body);for(const [i,v] of values.entries()){const c=node("td",null,null,r);c.dataset.label=heads[i]||"";if(v instanceof Node)c.append(v);else c.textContent=cap(String(v??"Unavailable"));}}return t;}
  function action(parent,label,fn){const b=node("button",label,"button compact",parent);b.type="button";b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn();}catch(e){if(e.status===428){refresh();return;}if(e.status===401||e.status===403){denied("Administrator access is required.");return;}let p=parent.querySelector(":scope>.admin-feedback");if(!p)p=node("p",null,"admin-feedback",parent);p.textContent=e.message||"Action failed.";}finally{b.disabled=false;}};return b;}
  function control(parent,label,type="text",value="",options){const l=node("label",label,null,parent),e=node(options?"select":type==="textarea"?"textarea":"input",null,null,l);e.setAttribute("aria-label",label);if(options)for(const [v,t] of options){const o=node("option",t,null,e);o.value=v;}else if(type!=="textarea")e.type=type;e.value=value;return e;}
  function reportPeriod(parent,load){const bar=node("div",null,"admin-controls admin-period",null);const heading=parent.querySelector(":scope>h2");if(heading)heading.after(bar);else parent.prepend(bar);const sel=control(bar,"Reporting period","text","30",[[7,"7 days"],[30,"30 days"],[90,"90 days"]]);sel.onchange=()=>load(Number(sel.value));return sel;}
  const fetchVersions=new WeakMap();
  async function fetchInto(parent,route,signal,render){
    const version=(fetchVersions.get(parent)||0)+1;fetchVersions.set(parent,version);
    parent.replaceChildren(node("p","Loading live records…","admin-note"));
    try{const d=await api(route,signal);if(signal.aborted||!parent.isConnected||fetchVersions.get(parent)!==version)return;parent.replaceChildren();render(d);}
    catch(e){if(signal.aborted||!parent.isConnected||fetchVersions.get(parent)!==version)return;if(e.status===428){refresh();return;}if(e.status===401||e.status===403){denied("Administrator access is required.");return;}parent.replaceChildren(node("p",e.message||"Records unavailable.","admin-note"));}
  }
  async function change(body,signal,question){
    if(question&&!window.confirm(question))return false;
    await api("manage",signal,{...body,confirm:"CONFIRM"});return true;
  }
  function csv(name,heads,data){
    const cell=v=>{let s=String(v??"");if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
    const blob=new Blob([heads.map(cell).join(",")+"\n"+data.map(r=>r.map(cell).join(",")).join("\n")],{type:"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(blob),a=node("a",null,null,document.body);a.href=url;a.download=name+".csv";a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function chart(parent,points,label,format=number){
    if(!points?.length){note(parent,"No observations available.");return;}
    const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 400 100");svg.setAttribute("preserveAspectRatio","none");svg.setAttribute("class","admin-chart");svg.setAttribute("role","img");svg.setAttribute("aria-label",label);parent.append(svg);
    const draw=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);svg.append(e);};
    const min=Math.min(0,...points.map(p=>p.value)),max=Math.max(1,...points.map(p=>p.value));
    for(const y of [10,48,86])draw("line",{x1:4,x2:396,y1:y,y2:y,stroke:"currentColor","stroke-opacity":".16","vector-effect":"non-scaling-stroke"});
    const xy=points.map((p,i)=>[4+392*i/Math.max(1,points.length-1),86-76*(p.value-min)/(max-min)]);
    draw("path",{d:"M"+xy[0][0]+",86 L"+xy.map(p=>p.join(",")).join(" L")+" L"+xy.at(-1)[0]+",86 Z",fill:"currentColor","fill-opacity":".09"});
    draw("polyline",{points:xy.map(p=>p.join(",")).join(" "),fill:"none",stroke:"currentColor","stroke-width":"2","stroke-linecap":"round","vector-effect":"non-scaling-stroke"});
    const axis=node("div",null,"admin-chart-labels",parent);node("span",points[0].label,null,axis);node("span",points.at(-1).label,null,axis);
    const detail=node("details",null,null,parent);node("summary","View chart data",null,detail);table(detail,["Date",label],points.map(p=>[p.label,format(p.value)]));
  }
  function chip(text,state){const c=node("span",cap(text),"admin-chip"+(state?" state-"+state:""));return c;}
  const STATE_LABEL={working:"Working",partial:"Needs attention",missing:"Not configured",error:"Error"};
  function connections(parent,signal,compact=false){
    const box=node("div",null,null,parent);
    fetchInto(box,"connections",signal,x=>{
      if(compact){const list=node("ul",null,"admin-conn-mini",box);for(const c of x.checks){const li=node("li",null,"state-"+c.state,list);li.title=c.detail;node("span",c.name.replace(/ \(.*\)$/,""),null,li);node("strong",STATE_LABEL[c.state]||c.state,null,li);}note(box,x.summary.working+" of "+x.summary.total+" working. Details and fixes are in Systems.");return;}
      const grid=node("div",null,"admin-connections",box);
      for(const c of x.checks){const card=node("article",null,"admin-connection",grid),h=node("header",null,null,card);node("strong",c.name,null,h);node("span",STATE_LABEL[c.state]||c.state,"state-"+c.state,h);node("p",c.detail,null,card);
        if(c.secrets?.length){const p=node("p",null,null,card);p.append("Secret"+(c.secrets.length>1?"s":"")+": ");c.secrets.forEach((n,i)=>{if(i)p.append(", ");node("code",n,null,p);});}}
      note(box,"Checked "+date(x.at)+". Secrets are read by name only; values are never shown. Missing secrets are added in Cloudflare (Workers → orbitrading → Settings → Variables and Secrets) or as GitHub repository secrets, which the Worker secret sync workflow copies across.");
    });
    return box;
  }
  function serviceRows(d){return [["Billing database",d.billing?"Responding":"Unavailable",!!d.billing],["Recruitment tracker",d.tracker?"Responding":"Unavailable",!!d.tracker],["Ranked practice",d.practice?"Responding":"Unavailable",!!d.practice]];}
  function renderSummary(d,view,signal){
    root.replaceChildren();root.dataset.view=view;document.body.dataset.adminView=view;by("admin-heading").textContent=labels[view];document.title=labels[view]+" · Admin Panel · OrbiTrading";
    for(const a of nav.querySelectorAll("[data-admin-view]")){const on=a.dataset.adminView===view;a.classList.toggle("on",on);if(on)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");}
    root.hidden=view==="tracker";if(trackerPane)trackerPane.hidden=view!=="tracker";
    if(view==="tracker"){window.OrbiTrackerAdmin?.activate(active);return;}
    window.OrbiTrackerAdmin?.deactivate();
    if(view==="overview"){
      const hub=node("div",null,"admin-overview",root),circle=node("div",null,"admin-core",hub);
      node("span","OrbiTrading",null,circle);node("strong",number(d.billing?.active),null,circle);node("span","Recorded active subscribers",null,circle);
      const p=node("section",null,"admin-panel admin-overview-panel",hub);node("h2","Platform snapshot",null,p);
      metrics(p,[["Active entitlements",number(d.billing?.active)],["Unexpired account sessions",number(d.billing?.sessions)],["Ranked participants (30d)",number(d.practice?.participants)],["Tracker opportunities",number(d.tracker?.stored)]]);
      note(p,"Recorded billing and ranked-practice data. Active entitlements include free trials.");
      const r=section("Recruitment monitoring");metrics(r,trackerRows(d.tracker));link(r,"Open recruitment tracker","#tracker");
      const s=section("Connections");connections(s,signal,true);link(s,"Open connection details","#systems");
      const f=section("Recurring revenue");f.classList.add("admin-full");const target=node("div",null,null,f);fetchInto(target,"finance?days=30",signal,x=>{if(!x.finance){note(target,"Stripe reporting unavailable.");return;}const data=x.finance;metrics(target,[["Paid subscriptions",number(data.paid)],["Trials",number(data.trials)],["Scheduled cancellations",number(data.scheduled)],["List-price MRR",data.currencies.length===1?money(data.currencies[0].mrr,data.currencies[0].currency):data.currencies.length?data.currencies.map(r=>money(r.mrr,r.currency)).join(" + "):"No active paid plans"]]);if(data.partial)note(target,"Partial provider results.");});link(f,"Open finance","#finance");link(f,"Growth and health history","#systems");
    }else if(view==="users"){
      const p=section("Current subscribers");metrics(p,[["Recorded active entitlements",number(d.billing?.active)]]);
      note(p,"Only active recorded subscription entitlements, including trials. Names and emails are Stripe billing identities.");
      const form=node("form",null,"admin-controls",p),label=node("label","Search name, email or Firebase UID",null,form),input=node("input",null,null,label);input.type="search";input.maxLength=128;input.placeholder="Name, email or UID";input.autocomplete="off";
      const search=node("button","Find account","button compact",form);search.type="submit";const reset=node("button","Clear","button compact",form);reset.type="button";
      const result=node("div",null,"admin-list",p);result.setAttribute("aria-live","polite");let request=0;
      async function load(after="",q=""){const id=++request;result.replaceChildren(node("p","Loading subscribers…","admin-note"));try{
        const x=await api("accounts",signal,q?{q}:{after,uid:""});if(signal.aborted||id!==request)return;result.replaceChildren();
        if(x.identityUnavailable)note(result,"Some Stripe identities are unavailable; UID fallback shown.");
        if(x.partial)note(result,"More matches may exist. Refine search.");
        if(!x.rows.length)note(result,"No matching subscribers.");
        for(const row of x.rows){
          const article=node("article",null,null,result),person=node("div",null,"admin-account-name",article);node("strong",row.name||row.email||row.uid,null,person);if(row.name&&row.email)node("span",row.email,null,person);if(row.name||row.email)node("span",row.uid,null,person);
          rows(article,[["Subscription",row.status],["Country",row.country],["Recorded",date(row.checkedAt)]]);
          const controls=node("div",null,"admin-actions",article);
          const practiceBox=node("div",null,"admin-practice-results",article);practiceBox.hidden=true;action(controls,"Practice statistics",async()=>{const box=practiceBox;box.hidden=false;await fetchInto(box,"subscriber-practice?uid="+encodeURIComponent(row.uid),signal,x=>metrics(box,[["Completed ranked attempts",number(x.completed)],["Accuracy",pct(x.accuracy)],["Last attempt",date(x.lastAttempt)]]));});
          action(controls,"Manage renewal",async()=>{const info=await api("manage",signal,{action:"subscription-detail",uid:row.uid,confirm:"CONFIRM"});controls.replaceChildren();note(controls,info.periodEnd?"Period ends "+date(info.periodEnd*1000):"Period end unavailable");
            action(controls,info.cancelAtPeriodEnd?"Resume automatic renewal":"Cancel at period end",async()=>{if(await change({action:info.cancelAtPeriodEnd?"resume-renewal":"cancel-renewal",uid:row.uid},signal,info.cancelAtPeriodEnd?"Resume this subscriber's automatic renewal?":"Stop renewal at the end of the current period? Access will remain until then.")){await load(after,q);}});
          });
        }
        const controls=node("div",null,"admin-actions",result);if(after)action(controls,"First page",()=>load());if(x.after)action(controls,"Next page",()=>load(x.after));if(x.rows.length)action(controls,"Export current results",()=>csv("subscribers",["UID","Name","Email","Status","Country"],x.rows.map(r=>[r.uid,r.name,r.email,r.status,r.country])));
      }catch(e){if(signal.aborted||id!==request)return;if(e.status===401||e.status===403){denied("Administrator access is required.");return;}result.replaceChildren(node("p",e.message||"Subscriber search unavailable.","admin-note"));}}
      form.onsubmit=e=>{e.preventDefault();load("",input.value.trim());};reset.onclick=()=>{input.value="";load();};load();
      const live=section("Stripe subscriptions and trials");const liveData=node("div",null,null,live);
      function loadLive(){fetchInto(liveData,"stripe-live?kind=subscriptions",signal,x=>{
        if(x.error){note(liveData,x.error);action(liveData,"Retry",loadLive);return;}
        const order=["trialing","active","past_due","unpaid","incomplete","paused","canceled","incomplete_expired"];
        metrics(liveData,order.filter(k=>x.counts[k]).map(k=>[cap(k),number(x.counts[k])]).concat([["Total in Stripe",number(x.subscriptions.length)]]));
        const filter=control(node("div",null,"admin-controls",liveData),"Show","text","current",[["current","Current (trials, active, past due)"],["trialing","Trials only"],["all","All, including cancelled"]]);
        const holder=node("div",null,null,liveData);
        const draw=()=>{holder.replaceChildren();const shown=x.subscriptions.filter(r=>filter.value==="all"||(filter.value==="trialing"?r.status==="trialing":["trialing","active","past_due","unpaid","incomplete","paused"].includes(r.status)));
          table(holder,["Customer","Status","Plan","Trial ends","Renews or ends","Started"],shown.map(r=>[r.customer.email||r.customer.name||r.customer.id,chip(r.status,["active","trialing"].includes(r.status)?"working":["past_due","unpaid","incomplete"].includes(r.status)?"error":null),r.amount==null?"—":money(r.amount,r.currency||"gbp")+(r.interval?" / "+(r.intervalCount>1?r.intervalCount+" "+r.interval+"s":r.interval):"")+(r.discounted?" (discount)":""),r.trialEnd?unix(r.trialEnd):"—",r.cancelAtPeriodEnd?"Ends "+unix(r.cancelAt||r.periodEnd):r.endedAt?"Ended "+unix(r.endedAt):unix(r.periodEnd),unix(r.created)]));
          if(!shown.length)note(holder,"No subscriptions in this filter.");};
        filter.onchange=draw;draw();
        if(x.partial)note(liveData,"Showing the 300 most recent Stripe subscriptions.");
        action(liveData,"Export subscriptions",()=>csv("stripe-subscriptions",["Subscription","Customer","Email","Status","Amount (minor units)","Currency","Trial end","Period end","Cancel at period end"],x.subscriptions.map(r=>[r.id,r.customer.id,r.customer.email,r.status,r.amount,r.currency,r.trialEnd?new Date(r.trialEnd*1000).toISOString():"",r.periodEnd?new Date(r.periodEnd*1000).toISOString():"",r.cancelAtPeriodEnd])));
        note(liveData,"Read live from Stripe, including trials that have not converted yet. Manage individual renewals from the subscriber list above.");
      });}loadLive();
      const policy=section("Complimentary access and suspensions"),policyData=node("div",null,null,policy);
      function loadPolicies(){fetchInto(policyData,"roles",signal,role=>{
        if(role.role!=="owner"){note(policyData,"Only the platform owner can change access policies.");return;}
        const target=node("div",null,null,policyData);fetchInto(target,"access-policies",signal,x=>{
          table(target,["Firebase UID","Policy","Expires","Reason",""],x.rows.map(r=>{const b=node("div",null,null);action(b,"Clear",async()=>{if(await change({action:"access-policy",uid:r.uid,kind:"clear"},signal,"Remove this access override and revoke its cached sessions?"))loadPolicies();});return [r.uid,r.kind,date(r.expires_at),r.reason,b];}));
          if(!x.rows.length)note(target,"No current access overrides.");
          const f=node("div",null,"admin-form",target),uid=control(f,"Email address or Firebase UID"),kind=control(f,"Access policy","text","complimentary",[["complimentary","Complimentary access"],["suspended","Temporary suspension"]]),days=control(f,"Duration (days)","number","7"),reason=control(f,"Reason");
          uid.maxLength=254;uid.autocomplete="off";uid.placeholder="Firebase email or UID";action(f,"Apply access policy",async()=>{const identifier=uid.value.trim();if(!identifier)throw Error("Enter an email address or Firebase UID.");if(await change({action:"access-policy",identifier,kind:kind.value,days:Number(days.value),reason:reason.value},signal,"Apply this access policy to "+identifier+"? Existing sessions are revoked. Stripe billing is NOT cancelled or changed."))loadPolicies();});
          note(target,"Enter the registered Firebase email or UID, including users who have never subscribed. Ambiguous email matches require the UID. Firebase directory access requires a read-only Worker credential; existing billing-linked accounts remain supported until it is configured. Complimentary access lasts up to 365 days. Suspensions are limited to 30 days and do not stop Stripe renewal; manage billing separately. The subscriber directory above remains subscription-only.");
        });
      });}loadPolicies();
    }else if(view==="finance"){
      const summary=section("Revenue and subscriptions");summary.classList.add("admin-full");const content=node("div",null,null,summary),expensesPanel=section("Operating expenses"),list=node("div",null,null,expensesPanel);let days=30;
      function load(n){days=n;fetchInto(content,"finance?days="+n,signal,x=>{
        list.replaceChildren();
        const f=x.finance;
        if(!f)note(content,"Stripe reporting unavailable. Check read permissions.");
        else{
          metrics(content,[["Paid subscriptions",number(f.paid)],["Trials",number(f.trials)],["Scheduled cancellations",number(f.scheduled)],["New subscriptions",number(f.newSubs)],["Ended subscriptions",number(f.ended)],["Opening cohort closures",pct(f.closureRatio)]]);
          if(f.partial)note(content,"Partial provider results — maximum 400 records per source.");
          for(const c of f.currencies){node("h3",c.currency.toUpperCase(),null,content);const cost=x.expenses?.filter(e=>e.currency===c.currency).reduce((a,e)=>a+e.amount,0);
            metrics(content,[["List-price MRR",money(c.mrr,c.currency)],["Annualised run rate",money(c.mrr*12,c.currency)],["Payments",money(c.gross,c.currency)],["Refunds",money(c.refunds,c.currency)],["Provider fees",money(c.fees,c.currency)],["Net payment movement",money(c.net,c.currency)],["Recorded expenses",money(cost,c.currency)],["Net less logged expenses",money(cost==null?null:c.net-cost,c.currency)]]);
            chart(content,c.days,"Daily net payment movement",v=>money(v,c.currency));
          }
          node("h3","Revenue by billing plan",null,content);table(content,["Currency","Billed amount","Billing period","Paid","Trials","MRR","ARR"],(f.plans||[]).map(p=>[p.currency.toUpperCase(),money(p.amount,p.currency),p.intervalCount>1?p.intervalCount+" "+p.interval+"s":p.interval,number(p.paid),number(p.trials),money(p.mrr,p.currency),money(p.mrr*12,p.currency)]));
          note(content,"MRR excludes trials, before discounts and taxes. Payment movements are Stripe-account-wide, not audited profit. Opening-cohort closures are based on subscription start/end dates and include trials. This is not paid-customer churn or lifetime value.");
          action(content,"Export financial report",()=>csv("finance-"+n+"days",["Currency","List-price MRR (minor units)","Payments","Refunds","Fees","Net"],f.currencies.map(c=>[c.currency,c.mrr,c.gross,c.refunds,c.fees,c.net])));
        }
        if(x.expenses){table(list,["Date","Category","Amount",""],x.expenses.map(r=>{const b=node("div",null,null);action(b,"Void",async()=>{if(await change({action:"expense-void",id:r.id},signal,"Void this expense entry?"))load(days);});return [r.day,r.category+" · "+r.description,money(r.amount,r.currency),b];}));if(!x.expenses.length)note(list,"No expenses recorded in this period.");action(list,"Export expenses",()=>csv("expenses",["Date","Category","Description","Currency","Amount (minor units)"],x.expenses.map(r=>[r.day,r.category,r.description,r.currency,r.amount])));}else note(list,"Expense storage unavailable.");
      });}
      reportPeriod(summary,load);load(30);
      const form=node("form",null,"admin-form",expensesPanel),day=control(form,"Date","date",new Date().toISOString().slice(0,10)),category=control(form,"Category","text","Infrastructure"),desc=control(form,"Description"),currency=control(form,"Currency","text","gbp",[["gbp","GBP"],["usd","USD"],["eur","EUR"],["inr","INR"]]),amount=control(form,"Amount","number");amount.min=".01";amount.step=".01";
      action(form,"Record expense",async()=>{if(await change({action:"expense-add",day:day.value,category:category.value,description:desc.value,currency:currency.value,amount:Math.round(Number(amount.value)*100)},signal,"Record this operating expense?")){desc.value="";amount.value="";load(days);}});
      const notes=section("Accounting and reconciliation");rows(notes,[["Provider",d.system.mode==="test"?"Stripe sandbox":"Stripe"],["Latest webhook",date(d.billing?.lastWebhook)],["Tax and payout reconciliation","Stripe reports"]]);link(notes,"Open Stripe reports","https://dashboard.stripe.com/reports",true);note(notes,"Exports are operational records, not a tax return. Use the provider's tax and payout reports for reconciliation.");
      const markets=section("Country and regional price management");markets.classList.add("admin-full");const marketData=node("div",null,null,markets);let selectedMarket="GB",selectedMonths=1;
      const countryName=c=>{try{return new Intl.DisplayNames(["en-GB"],{type:"region"}).of(c)+" ("+c+")";}catch{return c;}};
      const digits=c=>new Intl.NumberFormat("en-GB",{style:"currency",currency:c.toUpperCase()}).resolvedOptions().maximumFractionDigits;
      const period=n=>n===12?"year":n===3?"3 months":"month";
      function loadMarkets(){fetchInto(marketData,"markets",signal,x=>{
        const countries=[...(x.eligible||x.countries.map(r=>r.country))].sort((a,b)=>countryName(a).localeCompare(countryName(b))),prices=x.prices||[];
        const configured=c=>x.countries.find(r=>r.country===c),planFor=(r,n)=>r?.plans?.[n]||(n===1&&r?.priceId?{priceId:r.priceId,enabled:true}:null),priceLabel=id=>{const p=prices.find(r=>r.id===id);return p?money(p.amount,p.currency)+" / "+period(p.months||1)+" · "+p.currency.toUpperCase():id||"Not assigned";};
        if(!countries.includes(selectedMarket))selectedMarket=countries[0]||"GB";
        const picker=node("div",null,"admin-controls",marketData),country=control(picker,"Country","text",selectedMarket,countries.map(c=>[c,countryName(c)+(configured(c)?.enabled?" · Enabled":configured(c)?" · Disabled":" · Not enabled")])),duration=control(picker,"Billing period","text",String(selectedMonths),[["1","1 Month"],["3","3 Months"],["12","12 Months"]]);
        const summary=node("div",null,null,marketData),editor=node("div",null,"admin-form",marketData);
        const status=control(editor,"Country status","text","disabled",[["enabled","Enabled"],["disabled","Disabled"]]),planStatus=control(editor,"Plan status","text","disabled",[["enabled","Enabled"],["disabled","Disabled"]]),mode=control(editor,"Payment flow","text","direct",[["direct","Standard Stripe"],["managed","Managed Payments"]]),price=control(editor,"Stripe price","text","",[]),currency=control(editor,"Currency (ISO code)","text",""),amount=control(editor,"Total billed amount","number",""),confirm=control(editor,"I have verified local compliance and Stripe eligibility","checkbox");
        currency.maxLength=3;amount.min="0";amount.step="any";mode.disabled=true;
        const save=action(editor,"Save country and plan settings",async()=>{
          const c=country.value,r=configured(c),months=Number(duration.value),previous=planFor(r,months),enabled=planStatus.value==="enabled",countryEnabled=status.value==="enabled",selected=prices.find(v=>v.id===price.value),cur=currency.value.trim().toLowerCase(),raw=amount.value.trim(),flow=c==="GB"?"direct":"managed";
          if(!countryEnabled&&r&&(!previous||price.value===previous.priceId&&(!raw||!selected||selected.amount===Math.round(Number(raw)*10**digits(cur))&&selected.currency===cur)&&enabled===previous.enabled)){if(await change({action:"market-save",country:c,mode:flow,enabled:false},signal,"Disable new subscriptions in "+countryName(c)+"? Existing subscriptions will continue.")){loadMarkets();loadPromotions();}return;}
          if(!enabled&&previous&&(!raw||!selected||selected.amount===Math.round(Number(raw)*10**digits(cur))&&selected.currency===cur)&&price.value===previous.priceId){
            if(await change({action:"market-save",country:c,mode:flow,months,enabled:false,countryEnabled,priceId:previous.priceId,complianceConfirmed:confirm.checked},signal,"Disable this plan? Existing subscriptions will continue.")){loadMarkets();loadPromotions();}return;
          }
          if(!/^[a-z]{3}$/.test(cur)||!raw||!Number.isFinite(Number(raw))||Number(raw)<=0||(c==="GB"&&cur!=="gbp"))throw Error("Enter a valid currency and positive billed amount. UK requires GBP.");
          const multiplier=10**digits(cur),minor=Math.round(Number(raw)*multiplier);
          if(!Number.isSafeInteger(minor)||minor<1||minor>99999999||Math.abs(Number(raw)*multiplier-minor)>0.000001)throw Error("Enter a valid price with the correct number of currency decimal places.");
          const priceChanged=!selected||selected.currency!==cur||selected.amount!==minor;
          if(!confirm.checked)throw Error("Confirm local compliance and Stripe eligibility before saving.");
          if(!window.confirm("Save "+countryName(c)+" at "+money(minor,cur)+" per "+period(months)+"? Existing subscribers retain their agreed prices."))return;
          let id=price.value;
          if(priceChanged){id=prices.find(v=>v.currency===cur&&v.amount===minor&&(v.months||1)===months&&v.taxBehavior==="inclusive")?.id;if(!id){const result=await api("manage",signal,{action:"market-price-create",currency:cur,amount:minor,months,confirm:"CONFIRM"});id=result.priceId;if(!id)throw Error("Stripe price was not returned.");}}
          await api("manage",signal,{action:"market-save",country:c,mode:flow,months,enabled,countryEnabled,priceId:id,complianceConfirmed:true,confirm:"CONFIRM"});
          loadMarkets();loadPromotions();
        });
        function applyPrice(){const selected=prices.find(v=>v.id===price.value),monthly=prices.find(v=>v.id===configured(country.value)?.priceId);currency.value=selected?.currency.toUpperCase()||monthly?.currency.toUpperCase()||(country.value==="GB"?"GBP":"");amount.value=selected?String(selected.amount/10**digits(selected.currency)):"";currency.readOnly=country.value==="GB"||Number(duration.value)!==1&&!!monthly;confirm.checked=false;}
        function selectCountry(){
          selectedMarket=country.value;selectedMonths=Number(duration.value);const c=selectedMarket,r=configured(c),current=planFor(r,selectedMonths);status.value=r?.enabled?"enabled":"disabled";planStatus.value=current?.enabled?"enabled":"disabled";mode.value=c==="GB"?"direct":"managed";price.replaceChildren();
          const placeholder=node("option","Create new price",null,price);placeholder.value="";
          for(const v of prices.filter(p=>(p.months||1)===selectedMonths&&(c!=="GB"||(p.currency==="gbp"&&p.taxBehavior!=="exclusive")))){const o=node("option",priceLabel(v.id)+" · "+v.id,null,price);o.value=v.id;}
          if(current?.priceId&&!Array.from(price.options).some(o=>o.value===current.priceId)){const o=node("option",priceLabel(current.priceId)+" (details unavailable)",null,price);o.value=current.priceId;}
          price.value=current?.priceId||"";applyPrice();summary.replaceChildren();rows(summary,[["Country status",r?.enabled?"Enabled":r?"Disabled":"Not enabled",!!r?.enabled],...[1,3,12].map(n=>{const p=planFor(r,n);return [n===1?"1 Month":n===3?"3 Months":"12 Months",(p?.enabled?"Enabled · ":p?"Disabled · ":"")+priceLabel(p?.priceId)];}),["Payment flow",c==="GB"?"Standard Stripe":"Managed Payments"]]);
          for(const field of [status,planStatus,price,currency,amount,confirm,save])field.disabled=!x.owner;
          if(x.priceError&&x.owner)note(summary,x.priceError+" You can still disable an existing plan.");
        }
        country.onchange=duration.onchange=selectCountry;price.onchange=applyPrice;selectCountry();
        if(!x.owner)note(marketData,"Only the owner can edit country settings.");
        if(x.partial)note(marketData,"Price catalogue is partial. Check Stripe for additional prices.");
        note(marketData,"Choose a country and billing period. Enter the total charged each billing period in normal currency units. A changed amount creates or reuses a separate Stripe price; existing subscriptions are unchanged.");
        link(marketData,"Stripe country tax coverage","https://docs.stripe.com/payments/managed-payments/tax-compliance",true);
      });}loadMarkets();
      const promo=section("Promotion codes and regional pricing");promo.classList.add("admin-full");const promotionData=node("div",null,null,promo);
      function loadPromotions(){fetchInto(promotionData,"promotions",signal,x=>{if(x.priceError)note(promotionData,x.priceError);if(!x.price){link(promotionData,"Open Stripe prices","https://dashboard.stripe.com/products",true);action(promotionData,"Retry pricing",loadPromotions);return;}if(x.codesError)note(promotionData,x.codesError);
        metrics(promotionData,[["Configured price",money(x.price.amount,x.price.currency)],["Billing interval",(x.price.intervalCount===1?"Every ":"Every "+x.price.intervalCount+" ")+x.price.interval+(x.price.intervalCount===1?"":"s")],["Active promotion codes",number(x.codes.length)],["Created in Admin Panel",number(x.codes.filter(c=>c.managed).length)]]);
        table(promotionData,["Currency","Configured amount"],x.price.currencies.map(c=>[c.currency.toUpperCase(),money(c.amount,c.currency)]));
        note(promotionData,"Direct checkout: "+x.regions.direct.join(", ")+" · Managed checkout: "+x.regions.managed.join(", ")+". Prices may be localised by Stripe; no legal eligibility rules are changed here.");
        node("h3","Active promotion codes",null,promotionData);
        const off=c=>!c?"Unknown coupon":(c.percent!=null?c.percent+"% off":c.amount!=null?money(c.amount,c.currency||"gbp")+" off":"Discount")+" · "+(c.duration==="repeating"?c.months+" months":c.duration==="once"?"First payment":c.duration==="forever"?"Every payment":cap(c.duration||""));
        table(promotionData,["Code","Discount","Restrictions","Redeemed","Expires","Source",""],x.codes.map(c=>{const b=node("div",null,null);if(c.active){const btn=action(b,"Disable",async()=>{if(await change({action:"promotion-disable",id:c.id},signal,"Disable "+c.code+" for future redemptions?"+(c.managed?"":" It was created directly in Stripe.")+" Existing discounts already applied stay unchanged."))loadPromotions();});btn.classList.add("danger");}
          const limits=[c.firstTime?"First-time customers":"",c.customer?"One customer":"",c.minimum?"Minimum "+money(c.minimum,c.minimumCurrency||"gbp"):"",c.appliesToProduct?"":"Other products only"].filter(Boolean).join(", ")||"None";
          return [c.code,off(c.coupon),limits,c.redeemed+" / "+(c.limit??"Unlimited"),c.expires?unix(c.expires):"Never",c.managed?"Admin Panel":"Stripe",b];}));
        if(!x.codes.length&&!x.codesError)note(promotionData,"No active promotion codes in Stripe.");if(x.partial)note(promotionData,"Showing the first 500 active codes.");
        const form=node("div",null,"admin-form",promotionData),code=control(form,"Promotion code","text"),percent=control(form,"Percentage off","number","50"),duration=control(form,"Discount duration","text","once",[["once","First charge"],["forever","Every renewal"]]),limit=control(form,"Redemption limit","number","20"),expiry=control(form,"Expires in days","number","30");
        action(form,"Create promotion",async()=>{if(await change({action:"promotion-create",code:code.value.trim(),percent:Number(percent.value),duration:duration.value,maxRedemptions:Number(limit.value),expiresDays:Number(expiry.value)},signal,"Create a real "+percent.value+"% discount on "+code.value+"?"))loadPromotions();});
        note(promotionData,"New codes are limited to the configured product. Creating a code does not charge anyone.");node("h3","Add a regional currency price",null,promotionData);const regional=node("div",null,"admin-form",promotionData),currency=control(regional,"Currency (three-letter ISO code)"),amount=control(regional,"Amount in minor units","number");currency.maxLength=3;amount.min="1";amount.step="1";action(regional,"Add currency price",async()=>{if(await change({action:"regional-price-add",currency:currency.value.trim().toLowerCase(),amount:Number(amount.value)},signal,"Add this currency to the configured Stripe price for new purchases? Existing currency amounts and subscriptions will not be changed."))loadPromotions();});note(regional,"Existing Stripe price amounts are immutable. Adding a currency does not enable a new country or change the base price.");link(promotionData,"Open Stripe products and prices","https://dashboard.stripe.com/products",true);
      });}loadPromotions();
      const cohort=section("Paid-customer cohorts and reconciliation");cohort.classList.add("admin-full");const cohortData=node("div",null,null,cohort);
      function loadCohorts(n){fetchInto(cohortData,"cohorts?days="+n,signal,x=>{
        metrics(cohortData,[["Opening paid-customer cohort",number(x.cohortComplete?x.opening:null)],["Opening cohort no longer subscribed",number(x.cohortComplete?x.lost:null)],["Observed paid-customer churn",pct(x.churn)],["Paying customers (observed history)",number(x.cohortComplete?x.paidCustomers:null)]]);
        if(x.partial)note(cohortData,"Partial provider history: lifetime and churn results are withheld where incomplete.");
        table(cohortData,["Currency","Lifetime gross per paying customer","Period paid invoices","Invoice tax","Paid payouts"],x.currencies.map(c=>[c.currency.toUpperCase(),money(c.observedGrossPerCustomer,c.currency),money(c.periodGross,c.currency),money(c.invoiceTax,c.currency),money(c.paidPayouts,c.currency)]));
        node("h3","Paid invoices by recorded country",null,cohortData);table(cohortData,["Country","Country source","Currency","Invoice payments"],x.countries.map(r=>[r.country,r.source||"Invoice address",r.currency.toUpperCase(),money(r.amount,r.currency)]));note(cohortData,"Invoice billing address is preferred. When missing, the original completed checkout for that subscription supplies the recorded country. This is not a tax-residency determination.");if(x.countryLookupPartial)note(cohortData,"Some checkout country lookups were unavailable; missing values are not inferred from currency.");
        action(cohortData,"Export cohort and tax report",()=>csv("paid-cohorts-"+n+"days",["Currency","Observed lifetime gross per customer","Paid invoices","Invoice tax","Paid payouts"],x.currencies.map(c=>[c.currency,c.observedGrossPerCustomer,c.periodGross,c.invoiceTax,c.paidPayouts])));
        note(cohortData,"Invoice-backed historical gross payments, not predicted net lifetime value. Churn is the proportion of paying customers present at period start who no longer have a current plan. Invoice tax is not your tax liability; paid payouts cover the Stripe account and may include other products.");
      });}reportPeriod(cohort,loadCohorts);loadCohorts(30);
      const coupons=section("Stripe coupons");coupons.classList.add("admin-full");const couponData=node("div",null,null,coupons);
      fetchInto(couponData,"stripe-live?kind=coupons",signal,x=>{if(x.error){note(couponData,x.error);return;}
        table(couponData,["Coupon","Discount","Duration","Redeemed","Redeem by","Status"],x.coupons.map(c=>[c.name||c.id,c.percent!=null?c.percent+"%":c.amount!=null?money(c.amount,c.currency||"gbp"):"—",c.duration==="repeating"?c.months+" months":cap(c.duration||"—"),c.redeemed+" / "+(c.limit??"Unlimited"),c.redeemBy?unix(c.redeemBy):"Never",chip(c.valid?"valid":"expired",c.valid?"working":null)]));
        if(!x.coupons.length)note(couponData,"No coupons in Stripe.");if(x.partial)note(couponData,"Showing the first 500 coupons.");note(couponData,"Coupons hold the discount; promotion codes are the customer-facing codes that apply them.");});
      const catalogue=section("Products and prices");catalogue.classList.add("admin-full");const catalogueData=node("div",null,null,catalogue);
      fetchInto(catalogueData,"stripe-live?kind=catalogue",signal,x=>{if(x.error){note(catalogueData,x.error);return;}
        table(catalogueData,["Product","Price","Billing","Currencies","Tax behaviour","Used by checkout"],x.prices.map(p=>[p.productName||p.product,p.amount==null?"Custom":money(p.amount,p.currency||"gbp"),p.type==="recurring"?"Every "+(p.intervalCount>1?p.intervalCount+" "+p.interval+"s":p.interval):"One-off",String(p.currencies),cap(p.taxBehavior||"unspecified"),p.configured?chip("Yes","working"):"No"]));
        if(!x.prices.length)note(catalogueData,"No active prices in Stripe.");
        const without=x.products.filter(pr=>!x.prices.some(p=>p.product===pr.id));if(without.length)note(catalogueData,"Active products without an active price: "+without.map(p=>p.name||p.id).join(", ")+".");
        link(catalogueData,"Open Stripe products","https://dashboard.stripe.com/products",true);});
      const payments=section("Recent payments, invoices and refunds");payments.classList.add("admin-full");const paymentData=node("div",null,null,payments);
      fetchInto(paymentData,"stripe-live?kind=payments",signal,x=>{if(x.error){note(paymentData,x.error);return;}
        node("h3","Payments",null,paymentData);if(x.chargesError)note(paymentData,x.chargesError);else{table(paymentData,["Date","Customer","Amount","Refunded","Status"],x.charges.map(c=>[unix(c.created),c.email||"—",money(c.amount,c.currency||"gbp"),c.refunded?money(c.refunded,c.currency||"gbp"):"—",chip(c.disputed?"disputed":c.status,c.status==="succeeded"&&!c.disputed?"working":c.status==="failed"||c.disputed?"error":null)]));if(!x.charges.length)note(paymentData,"No payments yet.");}
        node("h3","Invoices",null,paymentData);if(x.invoicesError)note(paymentData,x.invoicesError);else{table(paymentData,["Date","Number","Customer","Total","Paid","Status"],x.invoices.map(v=>[unix(v.created),v.number||"Draft",v.email||"—",money(v.total,v.currency||"gbp"),money(v.paid,v.currency||"gbp"),chip(v.status||"unknown",v.status==="paid"?"working":["open","uncollectible"].includes(v.status)?"missing":null)]));if(!x.invoices.length)note(paymentData,"No invoices yet.");}
        node("h3","Refunds",null,paymentData);if(x.refundsError)note(paymentData,x.refundsError);else{table(paymentData,["Date","Amount","Reason","Status"],x.refunds.map(r=>[unix(r.created),money(r.amount,r.currency||"gbp"),cap(r.reason||"not given"),chip(r.status||"unknown",r.status==="succeeded"?"working":null)]));if(!x.refunds.length)note(paymentData,"No refunds.");}
        note(paymentData,"The latest 25 payments and invoices and 10 refunds, read live from Stripe.");
        link(paymentData,"Open Stripe payments","https://dashboard.stripe.com/payments",true);});

    }else if(view==="analytics"){
      const p=section("Ranked practice intelligence");p.classList.add("admin-full");const content=node("div",null,null,p);
      function load(n){fetchInto(content,"analytics?days="+n,signal,x=>{metrics(content,[["Participants",number(x.participants)],["Completed attempts",number(x.completed)],["Accuracy",pct(x.accuracy)],["Returning participants",number(x.returning)],["Repeat participation",pct(x.participants?x.returning/x.participants:null)],["Average attempt time",x.averageMs==null?"Unavailable":Math.round(x.averageMs/1000)+"s"]]);chart(content,x.days,"Daily ranked attempts");action(content,"Export daily analytics",()=>csv("ranked-practice-"+n+"days",["Date","Attempts"],x.days.map(r=>[r.label,r.value])));});}
      reportPeriod(p,load);load(30);
      const q=section("Product analytics");q.classList.add("admin-full");const usage=node("div",null,null,q);
      function loadUsage(n){fetchInto(usage,"usage?days="+n,signal,x=>{
        metrics(usage,[["Opted-in accounts",number(x.consenting)],["Daily active users",number(x.dau)],["Weekly active users",number(x.wau)],["Monthly active users",number(x.mau)],["Returning participants",number(x.returning)],["Active in both recent weeks",number(x.retainedAcrossWeeks)]]);
        chart(usage,x.days,"Daily consenting active accounts");
        node("h3","Feature usage",null,usage);table(usage,["Feature","Users","Observed 2-minute buckets"],x.features.map(r=>[r.feature,r.users,r.samples]));
        node("h3","Device categories",null,usage);table(usage,["Screen size","Users"],x.devices.map(r=>[r.device,r.users]));
        action(usage,"Export activity report",()=>csv("activity-"+n+"days",["Date","Consenting active accounts"],x.days.map(r=>[r.label,r.value])));
        note(usage,"Opt-in web/Android WebView observations only. Two-minute samples are not exact session duration. Retention measures observed activity, not subscription retention; no historical data is fabricated.");
      });}reportPeriod(q,loadUsage);loadUsage(30);
      const funnel=section("Checkout conversion");funnel.classList.add("admin-full");const funnelData=node("div",null,null,funnel);
      function loadFunnel(n){fetchInto(funnelData,"checkout-funnel?days="+n,signal,x=>{
        metrics(funnelData,[["Checkout sessions",number(x.created)],["Completed sessions",number(x.completed)],["Expired sessions",number(x.expired)],["Still open",number(x.open)],["Resolved checkout conversion",pct(x.resolvedConversion)],["Customer completion rate",pct(x.customerConversion)],["Paid at checkout",number(x.paidAtCheckout)],["No payment required",number(x.noPaymentRequired)],["Pending payment",number(x.paymentPending)]]);
        if(x.partial)note(funnelData,"Partial Stripe history (maximum 400 sessions); conversion rates withheld.");
        if(x.unidentifiedSessions)note(funnelData,"Some sessions lack a customer identifier, so unique customer conversion is unavailable.");
        if(x.unknownPayment)note(funnelData,number(x.unknownPayment)+" completed sessions have unknown payment status.");
        for(const [label,value] of [["Created",x.created],["Completed",x.completed],["Paid at checkout",x.paidAtCheckout]]){
          const r=node("div",null,"admin-funnel-row",funnelData),caption=node("div",null,"admin-status-row",r);node("span",label,null,caption);node("strong",number(value),null,caption);
          const rail=node("div",null,"admin-funnel-track",r),fill=node("i",null,null,rail);fill.style.width=(x.created?Math.min(100,100*value/x.created):0)+"%";
        }
        chart(funnelData,x.daily.map(r=>({label:r.label,value:r.created})),"Daily checkout sessions");
        action(funnelData,"Export checkout report",()=>csv("checkout-conversion-"+n+"days",["Session creation date","Created","Completed","Expired","Open"],x.daily.map(r=>[r.label,r.created,r.completed,r.expired,r.open])));
        note(funnelData,"Existing Stripe checkout sessions created during the selected UTC period, classified by current status. Resolved conversion excludes open sessions. Free trials and fully discounted checkouts are not paid conversions. This does not measure landing-page visits or later trial-to-paid conversion.");
      });}reportPeriod(funnel,loadFunnel);loadFunnel(30);
    }else if(view==="content"){
      const p=section("Question banks");p.classList.add("admin-full");const bar=node("div",null,"admin-controls",p),bank=control(bar,"Bank","text","trading",[["trading","Trading questions"],["coding","Coding bank"],["lessons","Lessons"]]),query=control(bar,"Search questions","search"),list=node("div",null,"admin-list",p);
      const editor=section("Question editor"),ed=node("div",null,null,editor);note(ed,"Select an existing question to edit its text and supported answer fields.");const history=section("Revision history"),hist=node("div",null,null,history);
      function load(after=""){const chosen=bank.value;fetchInto(list,"content?"+new URLSearchParams({bank:chosen,q:query.value,after}),signal,x=>{
        note(list,number(x.total)+(chosen==="lessons"?" lessons in the compiled catalogue.":" questions in the repository bank."));const data=x.rows.map(r=>{const b=node("div",null,"admin-actions");action(b,"Edit",()=>edit(chosen,r.id));const state=r.state||"published";
        if(state==="draft")action(b,"Publish question",async()=>{if(await change({action:"publish-question",bank:chosen,id:r.id},signal,"Publish this new trading question?"))load();});
        else if(chosen!=="lessons")action(b,state==="archived"?"Restore":"Archive",async()=>{if(await change({action:state==="archived"?"restore-question":"archive-question",bank:chosen,id:r.id},signal,state==="archived"?"Restore this question to the bank?":"Archive this question? It can be restored later."))load();});
        return [r.title,r.topic,r.difficulty,state,b];});table(list,["Question","Topic","Difficulty","Status",""],data).classList.add("admin-question-table");if(after)action(list,"First page",()=>load());if(x.after)action(list,"Next page",()=>load(x.after));
        hist.replaceChildren();for(const r of x.history){const row=node("div",null,"admin-status-row",hist);node("span",r.question_id+" · "+r.state+(r.scheduled?" · "+date(r.scheduled):r.scheduleState==="failed"?" · Schedule failed":""),null,row);if(r.state==="draft"||r.state==="published")action(row,r.state==="draft"?"Publish":"Roll back",async()=>{if(await change({action:r.state==="draft"?"publish":"rollback",id:r.id},signal,r.state==="draft"?"Publish this revision to subscribers?":"Retire this revision and restore the previous version?")){load();ed.replaceChildren(node("p","Revision updated.","admin-note"));}});if(r.state==="draft"){
          if(r.scheduled)action(row,"Cancel schedule",async()=>{if(await change({action:"cancel-publication",id:r.id},signal,"Cancel scheduled publication?"))load();});
          else action(row,"Schedule",()=>{const f=node("div",null,"admin-form",hist),when=control(f,"Publication time (local)","datetime-local");action(f,"Confirm schedule",async()=>{const due=Date.parse(when.value);if(!Number.isFinite(due))throw Error("Choose a publication time.");if(await change({action:"schedule-publication",id:r.id,due},signal,"Publish this draft on the next hourly check after the selected time?"))load();});});
        }}
        if(!x.history.length)note(hist,"No revisions yet.");
      });}
      function edit(b,id){editor.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});fetchInto(ed,"question?"+new URLSearchParams({bank:b,id}),signal,x=>{node("h3",id,null,ed);note(ed,b==="lessons"?"Edit lesson theory, worked examples, descriptions, traps and tips. Lesson IDs, groups, practice checks and drill logic are retained. Changes apply when subscribers next open the workspace.":"Editable JSON fields. Preview before saving a draft; publish from revision history. Coding execution harnesses remain version-controlled.");const form=node("div",null,"admin-form",ed),input=control(form,"Editable fields","textarea",JSON.stringify(x.fields,null,2));input.classList.add("admin-editor");const preview=node("div",null,"admin-math-preview",ed);const showPreview=()=>{const fields=JSON.parse(input.value);preview.replaceChildren();const add=(tag,value)=>{if(value==null||value==="")return;const el=node(tag,null,tag==="p"?"admin-note":null,preview);if(window.OrbiAdminMath)window.OrbiAdminMath(el,String(value));else el.textContent=String(value);};add("h3",fields.title||id);for(const k of ["desc","prompt","intro","constraints","editorial"])add("p",fields[k]);for(const sec of fields.sections||[]){add("h3",sec.h);for(const line of sec.p||[])add("p",line);}for(const ex of fields.examples||[]){add("h3",ex.t);add("p",ex.q);for(const line of ex.a||[])add("p",line);}for(const k of ["hints","solution","traps","tips"]){if(Array.isArray(fields[k])&&fields[k].length){add("h3",k[0].toUpperCase()+k.slice(1));for(const line of fields[k])add("p",line);}}if(fields.answer?.display)add("p","Answer: "+fields.answer.display);};action(form,"Preview",showPreview);showPreview();action(form,"Save draft",async()=>{const edited=JSON.parse(input.value),patch=Object.fromEntries(Object.entries(edited).filter(([key,value])=>JSON.stringify(value)!==JSON.stringify(x.fields[key])));if(!Object.keys(patch).length){note(ed,"No changes to save.");return;}if(await change({action:"draft",bank:b,id,patch},signal,"Save this revision as a draft?")){load();note(ed,"Draft saved; publication is a separate action.");}});});}
      action(bar,"Search",()=>load());
      action(bar,"New trading question",()=>{bank.value="trading";ed.replaceChildren();node("h3","New numerical trading question",null,ed);const f=node("div",null,"admin-form",ed),title=control(f,"Title"),topic=control(f,"Topic","text","Probability",["Probability","Brainteasers","Market Making / EV","Statistics","Math"].map(v=>[v,v])),difficulty=control(f,"Difficulty","text","Medium",["Easy","Medium","Hard"].map(v=>[v,v])),prompt=control(f,"Question text","textarea"),value=control(f,"Numerical answer","number"),display=control(f,"Displayed answer"),tolerance=control(f,"Answer tolerance","number","0.001"),hints=control(f,"Hints (one per line)","textarea"),solution=control(f,"Solution (one step per line)","textarea");
        action(f,"Save new question draft",async()=>{if(!value.value.trim()||!tolerance.value.trim())throw Error("Enter the numerical answer and tolerance.");const question={title:title.value,topic:topic.value,difficulty:difficulty.value,prompt:prompt.value,answer:{value:Number(value.value),display:display.value,tolerance:Number(tolerance.value)},hints:hints.value.split("\n").map(s=>s.trim()).filter(Boolean),solution:solution.value.split("\n").map(s=>s.trim()).filter(Boolean)};if(await change({action:"create-question",question},signal,"Save a new trading question as a draft?")){query.value=title.value;load();ed.replaceChildren(node("p","Draft saved. Search results show the new draft for publication.","admin-note"));}});
      });
      bank.onchange=()=>{ed.replaceChildren();load();};query.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();load();}};load();
      const practice=section("Trainer and game practice presets");practice.classList.add("admin-full");const presetData=node("div",null,null,practice);
      function loadPractice(){fetchInto(presetData,"practice-presets",signal,x=>{
        metrics(presetData,[["Supported activities",number(x.catalogue.length)],["Configured presets",number(Object.keys(x.values).length)]]);
        const form=node("div",null,"admin-form",presetData),select=control(form,"Activity","text",x.catalogue[0]?.id,x.catalogue.map(r=>[r.id,r.name])),fields=node("div",null,"admin-form",form);
        function editor(){fields.replaceChildren();const activity=x.catalogue.find(r=>r.id===select.value);if(!activity)return;const current=x.values[activity.id]||{},inputs={};
          for(const [key,field] of Object.entries(activity.fields)){
            const input=control(fields,field.label+(field.choices?"":" ("+field.min+"–"+field.max+")"),"number",current[key]??"",field.choices?[["","Default"],...field.choices.map(v=>[v,String(v)])]:undefined);
            if(!field.choices){input.min=field.min;input.max=field.max;input.step=1;input.placeholder="Use standard value";}inputs[key]=input;
          }
          action(fields,"Save practice preset",async()=>{const values=Object.fromEntries(Object.entries(inputs).filter(([,v])=>v.value.trim()!=="").map(([key,v])=>[key,Number(v.value)]));if(await change({action:"practice-save",id:activity.id,values},signal,"Publish this optional custom practice preset to subscribers?"))loadPractice();});
          if(x.values[activity.id])action(fields,"Reset practice preset",async()=>{if(await change({action:"practice-reset",id:activity.id},signal,"Remove the platform preset for this activity?"))loadPractice();});
        }select.onchange=editor;editor();
        note(presetData,"Subscribers can choose Use platform practice preset on the activity's settings screen after reopening the workspace. Standard Easy/Medium/Hard, real tests and ranked rules are unchanged. Only verified numeric fields are configurable; unsupported activities keep their original settings.");
      });}loadPractice();
    }else if(view==="systems"){
      const conn=section("Connections");conn.classList.add("admin-full");const connHolder=node("div",null,null,conn);connections(connHolder,signal);action(conn,"Check again",()=>{connHolder.replaceChildren();connections(connHolder,signal);});
      const a=section("Current Worker release");metrics(a,[["Environment",d.system.environment],["Stripe mode",d.system.mode],["Worker version",d.system.version?d.system.version.slice(0,8):"Unavailable"],["Release tag",d.system.release||"Unavailable"],["Paywall",d.system.paywall],["New checkouts",d.system.checkoutEnabled?"Enabled":"Disabled"]]);
      const s=section("Service health");rows(s,serviceRows(d));rows(s,[["Stripe configuration",d.system.billingConfiguration?"Configured":"Needs review",!!d.system.billingConfiguration]]);
      const i=section("Infrastructure and costs");i.classList.add("admin-full");const target=node("div",null,null,i);
      fetchInto(target,"infrastructure",signal,x=>{
        if(x.configured===false)note(target,"Account-wide Cloudflare metrics need "+(x.missingSecrets?.length?x.missingSecrets.join(" and "):"valid analytics credentials")+" on the orbitrading Worker. Tracker-only measured usage is shown below when available.");
        else if(x.configured==null)note(target,"Account-wide Cloudflare analytics request failed. The credentials were not determined to be missing. Try again.");
        else{metrics(target,[["D1 reads today",number(x.d1?.reads)],["D1 writes today",number(x.d1?.writes)],["Projected daily reads",number(x.d1?.projectedReads)],["Projected daily writes",number(x.d1?.projectedWrites)],["Worker requests",number(x.workers?.requests)],["Worker errors",number(x.workers?.errors)],["Worker CPU (ms)",number(x.workers?.cpuMs)],["R2 operations",number(x.r2?.requests)],["Queue operations",number(x.queues?.operations)],["Tracker cache hit rate",pct(x.delivery?.cacheHitRate)]]);
        if(x.d1?.databases?.length)table(target,["Database","Reads","Writes"],x.d1.databases.map(r=>[r.name,number(r.reads),number(r.writes)]));
        const problems=Object.entries(x.problems||{});if(problems.length)note(target,"Unavailable metrics: "+problems.map(([k,v])=>({d1:"D1",queries:"D1 queries",workers:"Workers",r2:"R2",queues:"Queues",delivery:"Tracker delivery",usageByCategory:"Tracker usage attribution"}[k]||k)+" ("+v+")").join("; ")+".");}
        if(!x.d1&&x.trackerD1){const t=x.trackerD1;metrics(target,[["Tracker D1 reads today",number(t.reads)],["Tracker D1 writes today",number(t.writes)],["Projected tracker reads",number(t.projectedReads)],["Projected tracker writes",number(t.projectedWrites)]]);note(target,"Tracker Worker successful-query counts, not account-wide or exact Cloudflare billing totals.");}
        if(x.reconciliation){const r=x.reconciliation;node("h3","Tracker D1 measurement comparison",null,target);metrics(target,[["Cloudflare tracker reads",number(r.providerReads)],["Worker-measured reads",number(r.internalReads)],["Read difference",number(r.readDifference)],["Cloudflare tracker writes",number(r.providerWrites)],["Worker-measured writes",number(r.internalWrites)],["Write difference",number(r.writeDifference)]]);note(target,"Both counters cover today UTC; provider analytics may lag. Cloudflare retrieved "+date(r.providerAt)+"; Worker measured "+date(r.internalAt)+". Differences are not proof of missing or billable usage: direct SQL, migrations, failures, sampling and timing may differ.");}
        if(x.usageByCategory?.length){node("h3","Tracker read/write attribution (estimated)",null,target);table(target,["Operation","Rows read","Rows written","Statements"],x.usageByCategory.map(r=>[r.category,number(r.reads),number(r.writes),number(r.statements)]));note(target,"Analytics Engine estimates from successful Worker query metadata. Provider billing totals remain authoritative.");}
        node("h3","Database backend and fallback",null,target);
        if(x.storage)rows(target,[["Active backend",x.storage.backend==="turso"?"Turso":"D1"],["Primary database",x.storage.primaryReachable?"Responding":"Unavailable"],["Primary latency",x.storage.primaryMs==null?"Unavailable":x.storage.primaryMs+" ms"],["Turso credentials",x.storage.fallbackConfigured?"Configured":x.storage.missingSecrets?.length?"Missing: "+x.storage.missingSecrets.join(", "):"Not configured"],["Turso connectivity",x.storage.fallbackReachable==null?"Not tested":x.storage.fallbackReachable?"Responding":(x.storage.fallbackError||"Unavailable"),x.storage.fallbackReachable==null?null:!!x.storage.fallbackReachable],["Verified recovery copy",x.storage.fallbackSnapshotReady===true?"Verified":x.storage.fallbackSnapshotReady===false?"Not ready":"Not reported"],["Recovery copy refreshed",date(x.storage.fallbackCopiedAt)],["Recovery freshness",x.storage.fallbackAgeMs==null?"Unavailable":x.storage.fallbackAgeMs>36*3600000?"Stale ("+Math.floor(x.storage.fallbackAgeMs/3600000)+"h old)":"Current ("+Math.floor(x.storage.fallbackAgeMs/3600000)+"h old)"],["Production cutover",x.storage.backend==="d1"?"Not requested — D1 primary":x.storage.fallbackVerified?"Verified":"Not verified"]]);else note(target,"Tracker health route unavailable; requires the corresponding tracker Worker release.");
        const budget=x.budgets||{};
        node("h3","Configured budgets and alerts",null,target);
        const usage=x.d1||x.trackerD1,scope=x.d1?"D1":x.trackerD1?"Tracker D1":"D1";const checks=[["Projected "+scope+" reads",usage?.projectedReads,budget.reads,number],["Projected "+scope+" writes",usage?.projectedWrites,budget.writes,number],["Logged expenses (30 days)",x.loggedGBP,budget.cost,v=>money(v,"gbp")]];
        table(target,["Budget","Use / limit","Status"],checks.map(([label,value,limit,format])=>[label,format(value)+" / "+(limit==null?"Unavailable":limit?format(limit):"Disabled"),limit==null?"Unavailable":!limit?"Disabled":value==null?"Unavailable":value>=limit?"Over budget":value>=limit*.8?"Approaching limit":"Within budget"]));
        note(target,"Editable alert thresholds, not provider quotas or spending caps. Projections use current UTC-day usage; expenses are manually logged. When account analytics is unavailable, the tracker-only projection is explicitly labelled.");link(target,"Edit budget thresholds","/admin/#operations");
      });
      const ai=section("Workers AI");ai.classList.add("admin-full");const aiData=node("div",null,null,ai);
      fetchInto(aiData,"workers-ai",signal,x=>{
        const t=x.today||{},used=x.budget?t.neurons/x.budget:0;
        metrics(aiData,[["Neurons today",number(t.neurons)+" / "+number(x.budget)],["Daily budget used",x.budget?Math.round(used*100)+"%":"Disabled"],["Reviews today",number((t.deep||0)+(t.quick||0))],["Deep / quick",number(t.deep)+" / "+number(t.quick)],["Cached answers today",number(t.cached)],["Failed model calls today",number(t.failed)],["People today",number(t.people)],["Saved reviews (30 days)",number(x.savedReviews30)]]);
        rows(aiData,[["Application Rater",x.enabled?"On":"Off",!!x.enabled],["Budget status",!x.budget?"Disabled":used>=1?"Budget reached: new reviews paused until tomorrow (UTC)":used>=.8?"Approaching the daily budget":"Within budget",!x.budget?"admin-warn":used>=1?false:used>=.8?"admin-warn":true],["Model",x.model],["Per-person daily limits",number(x.limits?.deep)+" deep, "+number(x.limits?.quick)+" quick"]]);
        node("h3","Neurons per day (last 14 days)",null,aiData);
        chart(aiData,(x.days||[]).map(d=>({label:d.date,value:d.neurons})),"Workers AI neurons per day");
        node("h3","Last 7 days",null,aiData);table(aiData,["Date","Neurons","Deep","Quick","Cached","Failed","People"],(x.days||[]).slice(-7).reverse().map(d=>[d.date,number(d.neurons),number(d.deep),number(d.quick),number(d.cached),number(d.failed),number(d.people)]));
        note(aiData,"Counted by the Worker for the Application Rater, the only Workers AI user. Cloudflare's free allocation is "+number(x.freeDaily)+" neurons a day (resets 00:00 UTC); the budget (ROLE_FIT_NEURON_BUDGET) stops new reviews before it. Cached answers cost nothing. Failed calls are not charged to the person's daily limit. Cached and failed counts start from this release.");
      });
      const c=section("Builds and deployments");const builds=node("div",null,null,c);fetchInto(builds,"builds",signal,x=>{if(x.runs){table(builds,["Workflow","Run","Started","Result"],x.runs.map(r=>{const a=node("a",(r.number?"#"+r.number:"Run")+(r.sha?" · "+r.sha:""),null);a.href="https://github.com/Anshumaan-Pratap-Singh/site/actions/runs/"+r.id;a.target="_blank";a.rel="noopener noreferrer";return [r.name,a,date(r.created_at),chip(r.conclusion||r.status,r.conclusion==="success"?"working":r.conclusion==="failure"?"error":null)];}));}else note(builds,(x.error||"GitHub workflow access unavailable.")+(x.authenticated?"":" Add a read-only GITHUB_TOKEN secret for reliable access."));rows(builds,[["Latest APK release",x.release?.tag||"Unavailable"],["GitHub access",x.authenticated?"Token":"Public (rate limited)"]]);});link(c,"GitHub Actions","https://github.com/Anshumaan-Pratap-Singh/site/actions",true);
      const g=section("Errors and observability");const errorRows=node("div",null,null,g);fetchInto(errorRows,"usage?days=30",signal,x=>{table(errorRows,["Feature","Category","Observations"],x.errors.map(r=>[r.feature,r.category,r.total]));if(!x.errors.length)note(errorRows,"No consenting client error observations in this period.");});link(g,"Cloudflare dashboard","https://dash.cloudflare.com/",true);link(g,"Tracker infrastructure","#tracker");note(g,"Opt-in browser/WebView error categories only; not native crash dumps or individual stack traces.");
      const h=section("Historical health and subscriber growth");h.classList.add("admin-full");const history=node("div",null,null,h);
      function loadHealth(n){fetchInto(history,"health-history?days="+n,signal,x=>{metrics(history,[["Recorded hourly samples",number(x.samples)],["Expected hourly slots",number(x.expectedHours)],["Tracker sampled availability",pct(x.trackerAvailability)],["Latest observation",date(x.latest)]]);chart(history,x.subscribers,"Recorded active subscribers");table(history,["Time","Failed check"],x.failed.map(r=>[date(r.at),r.service]));note(history,"Scheduled internal checks, not externally measured end-to-end uptime. Missing observations are not counted as successful.");});}reportPeriod(h,loadHealth);loadHealth(30);
    }else if(view==="operations"){
      const p=section("Feature management"),target=node("div",null,null,p),s=section("Support inbox"),tickets=node("div",null,null,s),a=section("Administrative audit log"),events=node("div",null,null,a);a.classList.add("admin-full");
      function load(){fetchInto(target,"operations",signal,x=>{
        const form=node("div",null,"admin-form",target);
        const flag=(label,value)=>{const l=node("label",label,"admin-switch",form),input=node("input",null,null,l);input.type="checkbox";input.checked=!!value;return input;};
        const checkout=flag("Pause new checkouts",x.config.checkoutPaused),tracker=flag("Pause public tracker",x.config.trackerPaused),ranked=flag("Pause new ranked attempts",x.config.rankedPaused),usage=flag("Pause optional analytics",x.config.usagePaused),message=control(form,"Subscriber announcement","textarea",x.config.announcement||"");message.maxLength=500;note(form,"Shown in the subscriber’s Support and announcements dialog. Saving updates the message immediately; leave blank to clear it. It does not send email.");
        action(form,"Save settings",async()=>{if(await change({action:"settings",value:{checkoutPaused:checkout.checked,trackerPaused:tracker.checked,rankedPaused:ranked.checked,usagePaused:usage.checked,announcement:message.value}},signal,"Apply these settings to the live platform?"))load();});
        note(target,"Changes do not disable billing verification or alter existing subscriber access.");
        const budgetForm=node("div",null,"admin-form",target);node("h3","Infrastructure budgets",null,budgetForm);
        const reads=control(budgetForm,"Daily D1 read budget","number",String(x.config.d1ReadBudget||0)),writes=control(budgetForm,"Daily D1 write budget","number",String(x.config.d1WriteBudget||0)),cost=control(budgetForm,"30-day cost budget (GBP)","number",String((x.config.monthlyCostBudgetPence||0)/100));
        action(budgetForm,"Save budgets",async()=>{if(await change({action:"settings",value:{d1ReadBudget:Number(reads.value),d1WriteBudget:Number(writes.value),monthlyCostBudgetPence:Math.round(Number(cost.value)*100)}},signal,"Save infrastructure budget thresholds?"))load();});
        note(budgetForm,"Zero disables a budget alert. Budgets do not change provider plans or stop database traffic.");
        tickets.replaceChildren();for(const t of x.tickets){const item=node("article",null,"admin-list",tickets);node("strong",t.subject,null,item);note(item,t.email+" · "+t.state+" · "+date(t.at));node("p",t.message,null,item);if(t.email)link(item,"Reply by email","mailto:"+encodeURIComponent(t.email),false);action(item,t.state==="open"?"Resolve":"Reopen",async()=>{if(await change({action:"ticket-state",id:t.id,state:t.state==="open"?"resolved":"open"},signal,"Update ticket status?"))load();});}if(!x.tickets.length)note(tickets,"No support tickets.");
        events.replaceChildren();table(events,["Time","Action","Target","Outcome"],x.events.map(e=>[date(e.at),e.action,e.target,e.outcome]));action(events,"Export audit log",()=>csv("admin-audit",["Time","Actor hash","Action","Target","Outcome"],x.events.map(e=>[date(e.at),e.actor,e.action,e.target,e.outcome])));
      });}
      load();const sec=section("Security");rows(sec,[["Identity","Verified administrator UID"],["Second factor","Google Authenticator (TOTP)"],["Administrative writes","Explicit confirmation (CONFIRM)"],["Audit trail","Append-only through dashboard"]]);link(sec,"Tracker audit","#tracker");link(sec,"Repository security","https://github.com/Anshumaan-Pratap-Singh/site/security",true);
      twoStepSettings(signal);
      const roles=section("Administrator roles"),roleTarget=node("div",null,null,roles);
      function loadRoles(){fetchInto(roleTarget,"roles",signal,x=>{
        rows(roleTarget,[["Your role",x.role==="owner"?"Owner":"Administrator"]]);if(x.role!=="owner"){note(roleTarget,"Only the owner can delegate or revoke administration.");return;}
        node("h3","Protected owner identities",null,roleTarget);for(const uid of x.owners)node("p",uid,"admin-note",roleTarget);
        node("h3","Delegated administrators",null,roleTarget);table(roleTarget,["Firebase UID","Granted","Two-step",""],x.delegates.map(r=>{const b=node("div",null,null);action(b,"Revoke",async()=>{if(await change({action:"revoke-admin",uid:r.uid},signal,"Revoke this administrator's access?"))loadRoles();});if(r.twoFactor)action(b,"Reset 2FA",async()=>{if(await change({action:"2fa-reset",uid:r.uid},signal,"Remove Google Authenticator from this administrator? They will set it up again at their next sign-in."))loadRoles();});return [r.uid,date(r.at),r.twoFactor?"On":"Not set up",b];}));
        const f=node("div",null,"admin-form",roleTarget),uid=control(f,"Verified Firebase UID");
        action(f,"Grant administration",async()=>{if(await change({action:"grant-admin",uid:uid.value.trim()},signal,"Grant this exact Firebase UID full operational administration, including access to subscriber and financial records? Only owners can manage delegates and access policies."))loadRoles();});
        note(roleTarget,"Owner UIDs are protected in the Worker configuration. A delegated administrator cannot grant or revoke administrator roles or change complimentary access policies.");
      });}loadRoles();
      const campaigns=section("Email subscribers");campaigns.classList.add("admin-full");const campaignData=node("div",null,null,campaigns);
      function loadCampaigns(){fetchInto(campaignData,"roles",signal,role=>{
        if(role.role!=="owner"){note(campaignData,"Only the owner can create or queue essential subscriber emails.");return;}
        const target=node("div",null,null,campaignData);fetchInto(target,"campaigns",signal,x=>{
          metrics(target,[["Active billing-linked subscribers",number(x.eligible)]]);
          table(target,["Subject","State","Sent","Review","Skipped",""],x.campaigns.map(c=>{const b=node("div",null,"admin-actions");if(c.state==="draft")action(b,"Queue send",async()=>{if(await change({action:"campaign-queue",id:c.id},signal,"Queue this essential service notice to all active billing-linked subscribers? This sends real email, including to subscribers who have not opted into marketing."))loadCampaigns();});if(["draft","queued"].includes(c.state))action(b,"Cancel",async()=>{if(await change({action:"campaign-cancel",id:c.id},signal,"Cancel this campaign? In-flight or sent messages cannot be recalled."))loadCampaigns();});return [c.subject,c.state,c.sent+" / "+c.total,c.review,c.skipped,b];}));
          // Email-style composer: subject, message and attachments each on their own line.
          const f=node("div",null,"admin-compose",target);
          const subject=control(f,"Subject"),message=control(f,"Message","textarea");
          // Attachments: a hidden native input behind a styled button, with removable file chips.
          const attach=node("div",null,"admin-attach",f);node("span","Attachments","admin-attach-label",attach);
          const attachRow=node("div",null,"admin-attach-row",attach),files=node("input",null,"admin-attach-input",attachRow),pick=node("button","Attach files","button compact admin-attach-button",attachRow),chips=node("ul",null,"admin-attach-list",attachRow);
          files.type="file";files.tabIndex=-1;files.setAttribute("aria-hidden","true");pick.type="button";let picked=[];
          const kb=n=>n<1024?n+" B":n<1048576?Math.round(n/1024)+" KB":(n/1048576).toFixed(1)+" MB";
          const renderChips=()=>{chips.replaceChildren();if(!picked.length){node("li","No files attached","admin-attach-empty",chips);return;}picked.forEach((file,i)=>{const li=node("li",null,"admin-attach-chip",chips);node("span",file.name,"admin-attach-name",li);node("span",kb(file.size),"admin-attach-size",li);const x=node("button","×","admin-attach-remove",li);x.type="button";x.setAttribute("aria-label","Remove "+file.name);x.onclick=()=>{picked.splice(i,1);renderChips();};});};
          pick.onclick=()=>files.click();files.onchange=()=>{for(const file of files.files||[])if(!picked.some(p=>p.name===file.name&&p.size===file.size))picked.push(file);files.value="";renderChips();};renderChips();
          subject.maxLength=120;subject.placeholder="Subject";message.maxLength=5000;message.rows=10;message.placeholder="Write your message to subscribers…";
          files.multiple=true;files.accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.txt,.csv,.docx,.xlsx,.pptx";
          const draft=async()=>{
            if(!subject.value.trim()||!message.value.trim())throw Error("Enter a subject and a message.");
            const selected=picked.slice();if(selected.length>5||selected.reduce((n,file)=>n+file.size,0)>1048576)throw Error("Choose at most five attachments, up to 1 MiB total.");
            const attachments=[];for(const file of selected){const bytes=new Uint8Array(await file.arrayBuffer());let binary="";for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));attachments.push({filename:file.name,content:btoa(binary)});}
            return api("manage",signal,{action:"campaign-draft",kind:"service",essential:true,subject:subject.value,message:message.value,attachments,confirm:"CONFIRM"});
          };
          const bar=node("div",null,"admin-compose-actions",f);
          action(bar,"Save draft",async()=>{await draft();loadCampaigns();});
          const send=action(bar,"Send",async()=>{
            if(!window.confirm("Send this email now to all "+number(x.eligible)+" active subscribers? This sends real email and cannot be recalled once delivered."))return;
            const saved=await draft();if(!saved?.id){loadCampaigns();throw Error("Saved as a draft. Use Queue send in the list above to send it.");}
            try{await api("manage",signal,{action:"campaign-queue",id:saved.id,confirm:"CONFIRM"});}catch(e){if(e.status===428)throw e;throw Object.assign(Error("Saved as a draft but not sent: "+(e.message||"sending failed")+". Reload to see the draft."),{status:e.status===401||e.status===403?400:e.status});}loadCampaigns();
          });send.classList.add("primary");
          note(target,"For essential contractual, security or service notices only — no offers, promotions or newsletters. Drafts never send automatically. Queueing includes all active billing-linked subscribers, and eligibility is rechecked at dispatch. Up to five attachments, 1 MiB combined. Sends are processed 20 per scheduled run; missing addresses and ambiguous sends require review.");
        });
      });}loadCampaigns();
    }
  }
  // Two-step verification (Google Authenticator). The Worker refuses every
  // Admin Panel API with 428 until this browser holds a verified 2FA session.
  function codeInput(parent,label,recovery=false){
    const l=node("label",label,"admin-2fa-label",parent),e=node("input",null,"admin-2fa-code",l);
    e.setAttribute("aria-label",label);e.autocomplete="one-time-code";e.spellcheck=false;
    if(recovery){e.inputMode="text";e.maxLength=11;e.placeholder="XXXXX-XXXXX";e.autocapitalize="characters";}
    else{e.inputMode="numeric";e.maxLength=6;e.pattern="[0-9]*";e.placeholder="123456";}
    return e;
  }
  function feedback(parent,text){let p=parent.querySelector(":scope .admin-feedback");if(!p)p=node("p",null,"admin-feedback",parent);p.textContent=text;p.setAttribute("role","alert");}
  function downloadText(name,text){const url=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"})),a=node("a",null,null,document.body);a.href=url;a.download=name;a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function recoveryCodes(parent,codes,done,doneLabel="Continue to Admin Panel"){
    node("p","Each code works once if you lose your phone. Store them somewhere safe, such as a password manager. They will not be shown again.","admin-note",parent);
    const grid=node("ol",null,"admin-2fa-recovery",parent);for(const c of codes)node("li",c,null,grid);
    const text="OrbiTrading Admin Panel recovery codes\nGenerated "+new Date().toLocaleString("en-GB")+"\nEach code can be used once.\n\n"+codes.join("\n")+"\n";
    const bar=node("div",null,"admin-2fa-actions",parent);
    const copy=node("button","Copy codes","button compact",bar);copy.type="button";copy.onclick=async()=>{try{await navigator.clipboard.writeText(text);copy.textContent="Copied";}catch{copy.textContent="Copy failed";}};
    const save=node("button","Download .txt","button compact",bar);save.type="button";save.onclick=()=>downloadText("orbitrading-admin-recovery-codes.txt",text);
    const ack=node("label",null,"admin-2fa-ack",parent),box=node("input",null,null,ack);box.type="checkbox";ack.append(" I have saved these recovery codes");
    const go=node("button",doneLabel,parent.classList.contains("admin-2fa-card")?"button primary admin-2fa-submit":"button primary",parent);go.type="button";go.disabled=true;box.onchange=()=>{go.disabled=!box.checked;};go.onclick=done;
  }
  // Centred sign-in card (design A). One real input sits over six digit boxes,
  // so paste, password managers and iOS/Android code autofill all work.
  const LOCK='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7"/><circle cx="12" cy="15.5" r="1.3"/></svg>';
  function digitBoxes(parent,label,onComplete){
    const wrap=node("div",null,"admin-otp",parent),input=node("input",null,"admin-otp-input",wrap);
    input.setAttribute("aria-label",label);input.inputMode="numeric";input.autocomplete="one-time-code";input.maxLength=6;input.pattern="[0-9]*";input.spellcheck=false;
    const cells=[];for(let i=0;i<6;i++){cells.push(node("span",null,"admin-otp-cell",wrap));if(i===2)node("i",null,"admin-otp-gap",wrap);}
    for(const c of cells)c.setAttribute("aria-hidden","true");
    const paint=()=>{const v=input.value,focus=document.activeElement===input;cells.forEach((c,i)=>{c.textContent=v[i]||"";c.classList.toggle("on",focus&&i===Math.min(v.length,5));});};
    input.addEventListener("input",()=>{const clean=input.value.replace(/\D/g,"").slice(0,6);if(clean!==input.value)input.value=clean;wrap.classList.remove("bad");paint();if(clean.length===6)onComplete?.();});
    input.addEventListener("focus",paint);input.addEventListener("blur",paint);input.addEventListener("keyup",paint);input.addEventListener("click",()=>{const n=input.value.length;input.setSelectionRange(n,n);});
    paint();
    return {input,wrap,reset(){input.value="";wrap.classList.add("bad");paint();input.focus();}};
  }
  function gateCard(){
    const card=node("section",null,"admin-2fa-card",root),icon=node("div",null,"admin-2fa-icon",card);icon.innerHTML=LOCK;return card;
  }
  async function secondFactor(user,id){
    clear();document.body.classList.add("admin-2fa-mode");workspace.hidden=false;root.dataset.view="2fa";status.textContent="Two-step verification required";
    const signal=(controller=new AbortController()).signal;
    let st;
    try{st=await api("2fa/status",signal);}catch(e){if(id!==epoch||signal.aborted)return;denied(e.status===401||e.status===403?"Administrator access is required.":"Two-step verification is temporarily unavailable.",e.status!==401&&e.status!==403);return;}
    if(id!==epoch||auth.user!==user)return;
    const card=gateCard();
    const form=node("form",null,"admin-2fa-body",null);
    const fail=(e,field)=>{if(e.status===401||e.status===403){denied("Administrator access is required.");return;}feedback(form,e.message||"Verification failed.");const msg=form.querySelector(".admin-feedback"),btn=form.querySelector("button[type=submit]");if(msg&&btn)form.insertBefore(msg,btn);field.reset?field.reset():(field.select(),field.focus());};
    const run=async(button,field,task)=>{if(button.disabled)return;button.disabled=true;form.querySelector(".admin-feedback")?.remove();try{await task();}catch(e){fail(e,field);}finally{button.disabled=false;}};
    if(!st.enrolled){
      node("h2","Protect the Admin Panel",null,card);
      node("p","Scan this code with Google Authenticator, then enter the 6 digits it shows.","admin-2fa-lead",card);
      const qr=node("div",null,"admin-2fa-qr",card);node("p","Loading QR code…","admin-note",qr);
      let setup;
      try{setup=await api("2fa/enroll",signal,{});}catch(e){if(id!==epoch||signal.aborted)return;qr.remove();feedback(card,e.message||"Setup unavailable.");return;}
      if(id!==epoch||auth.user!==user)return;
      qr.replaceChildren();const img=node("img",null,null,qr);img.alt="QR code for Google Authenticator";img.width=168;img.height=168;img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(setup.qr);
      node("div","or enter key","admin-2fa-divider",card);
      const key=node("code",setup.secret,"admin-2fa-key",card);key.title="Setup key (time based)";
      card.append(form);
      const button=node("button","Turn on two-step verification","button primary admin-2fa-submit",null);button.type="submit";
      const boxes=digitBoxes(form,"6-digit code from Google Authenticator",()=>form.requestSubmit(button));form.append(button);
      form.onsubmit=ev=>{ev.preventDefault();run(button,boxes,async()=>{
        if(boxes.input.value.length!==6)throw Error("Enter all 6 digits.");
        const r=await api("2fa/confirm",signal,{code:boxes.input.value});if(id!==epoch)return;
        card.replaceChildren(card.querySelector(".admin-2fa-icon"));
        node("h2","Save your recovery codes",null,card);status.textContent="Google Authenticator is on";
        recoveryCodes(card,r.recoveryCodes,()=>refresh());
      });};
      boxes.input.focus();
      return;
    }
    const heading=node("h2","Two-step verification",null,card);
    const lead=node("p","Enter the 6-digit code from Google Authenticator for OrbiTrading Admin.","admin-2fa-lead",card);
    card.append(form);
    let recovery=false,field=null;
    const button=node("button","Verify","button primary admin-2fa-submit",null);button.type="submit";
    const swap=node("button","Use a recovery code","admin-2fa-link",card);swap.type="button";
    const mount=()=>{
      form.replaceChildren();
      if(recovery){const l=node("label",null,"admin-2fa-recovery-field",form),e=node("input",null,"admin-2fa-code",l);e.setAttribute("aria-label","Recovery code");e.maxLength=11;e.placeholder="XXXXX-XXXXX";e.autocapitalize="characters";e.autocomplete="off";e.spellcheck=false;field=e;}
      else field=digitBoxes(form,"6-digit code from Google Authenticator",()=>form.requestSubmit(button));
      form.append(button);(field.input||field).focus();
    };
    swap.onclick=()=>{recovery=!recovery;heading.textContent=recovery?"Use a recovery code":"Two-step verification";
      lead.textContent=recovery?"Enter one of the recovery codes you saved when you set up Google Authenticator. Each code works once.":"Enter the 6-digit code from Google Authenticator for OrbiTrading Admin.";
      swap.textContent=recovery?"Use Google Authenticator instead":"Use a recovery code";mount();};
    form.onsubmit=ev=>{ev.preventDefault();run(button,field,async()=>{
      const code=(field.input||field).value.trim();if(!code)throw Error(recovery?"Enter a recovery code.":"Enter all 6 digits.");
      const r=await api("2fa/verify",signal,{code});if(id!==epoch)return;
      if(r.method==="recovery"){card.replaceChildren(card.querySelector(".admin-2fa-icon"));node("h2","Recovery code accepted",null,card);node("p",(r.recoveryRemaining??0)+" recovery codes left. You can make new ones or move to a new phone in Operations → Two-step verification.","admin-2fa-lead",card);const go=node("button","Continue to Admin Panel","button primary admin-2fa-submit",card);go.type="button";go.onclick=()=>refresh();go.focus();return;}
      refresh();
    });};
    mount();
  }
  function twoStepSettings(signal){
    const sec=section("Two-step verification"),target=node("div",null,null,sec);
    function load(){fetchInto(target,"2fa/status",signal,x=>{
      rows(target,[["Google Authenticator",x.enrolled?"On":"Off",x.enrolled],["Set up",x.enabledAt?date(x.enabledAt):"—"],["Recovery codes left",String(x.recoveryRemaining),x.recoveryRemaining>2?true:"admin-warn"],["Verified until",x.sessionExpiresAt?date(x.sessionExpiresAt):"—"]]);
      if(!x.required)note(target,"Two-step verification is switched off in the Worker settings (ADMIN_2FA=off).");
      const f=node("form",null,"admin-form admin-2fa-form",target),code=codeInput(f,"Current 6-digit code");
      const bar=node("div",null,"admin-2fa-actions",target),out=node("div",null,null,target);
      const run=async(route,question)=>{if(!code.value.trim())throw Error("Enter the current code from Google Authenticator first.");if(question&&!window.confirm(question))return null;return api(route,signal,{code:code.value.trim()});};
      action(bar,"New recovery codes",async()=>{const r=await run("2fa/recovery-codes","Replace your recovery codes? The old ones will stop working.");if(!r)return;code.value="";out.replaceChildren();node("h3","New recovery codes",null,out);recoveryCodes(out,r.recoveryCodes,()=>load(),"Done");});
      action(bar,"Move to a new phone",async()=>{const r=await run("2fa/reset","Remove Google Authenticator from this account? You'll scan a new QR code straight away.");if(r)refresh();});
      f.onsubmit=e=>e.preventDefault();
    });}
    load();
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
      document.body?.classList.remove("admin-2fa-mode");lastSummary=d;renderSummary(d,currentView(),request.signal);
      root.removeAttribute("aria-busy");workspace.hidden=false;nav.hidden=false;
      status.textContent="Updated "+date(d.at);
    }catch(e){
      if(id!==epoch)return;
      if(e.status===428){clearTimeout(timer);secondFactor(user,id);return;}
      denied(e.status===401||e.status===403?"Administrator access is required.":"Administration is temporarily unavailable.",e.status!==401&&e.status!==403);
    }finally{clearTimeout(timer);}
  }
  retry.onclick=()=>ready?refresh():location.reload();by("admin-refresh").onclick=()=>{if(currentView()==="tracker"&&!workspace.hidden)window.OrbiTrackerAdmin?.refresh();else refresh();};
  window.addEventListener("hashchange",()=>{
    root.closest("main")?.scrollTo(0,0);
    if(!lastSummary||workspace.hidden||auth?.user!==active){refresh();return;}
    if(currentView()==="tracker"||!trackerPane?.hidden){
      ++epoch;controller?.abort();controller=new AbortController();renderSummary(lastSummary,currentView(),controller.signal);root.removeAttribute("aria-busy");status.textContent="Updated "+date(lastSummary.at);
    }else refresh();
  });
  window.addEventListener("pagehide",()=>{++epoch;clear();});
  window.addEventListener("pageshow",e=>{if(e.persisted)refresh();});
  document.addEventListener("visibilitychange",()=>{if(document.hidden){++epoch;clear();}else refresh();});
  if(!auth){denied("Authentication is unavailable.",true);return;}
  const bootTimer=setTimeout(()=>denied("Sign-in service did not load. Try again.",true),12000);
  Promise.resolve().then(()=>auth.ready()).then(()=>{
    clearTimeout(bootTimer);
    ready=true;auth.onChange?.(user=>{if(user!==active)refresh();});refresh();
  }).catch(()=>{clearTimeout(bootTimer);denied("Authentication is unavailable.",true);});
})();