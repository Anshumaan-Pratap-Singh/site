const assert = require("node:assert/strict");
const fs = require("node:fs");
const { createServer } = require("node:http");
const { join } = require("node:path");
const { chromium } = require("playwright");

(async () => {
  const { adminPage } = await import("../worker/tracker-admin-page.mjs");
  const { adminDashboardPage } = await import("../worker/admin-dashboard.mjs");
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, "http://localhost").pathname;
    if (path.startsWith("/admin/")) {
      const page=adminDashboardPage(path,req.method);
      res.writeHead(page.status,Object.fromEntries(page.headers));return res.end(await page.text());
    }
    if (path.startsWith("/tracker-admin/")) {
      const page = adminPage(path, req.method);
      res.writeHead(page.status, Object.fromEntries(page.headers));
      return res.end(await page.text());
    }
    if (["/workspace.css","/auth.css","/branding.css","/orbital-v21.css","/public-site.css","/landing-orbit.css","/theme-control.css"].includes(path)) {
      res.setHeader("content-type","text/css");
      return res.end(fs.readFileSync("_site"+path));
    }
    if (["/theme-control.js","/orbital-v21.js","/admin-math.js","/auth.js"].includes(path)) {
      res.setHeader("content-type","text/javascript");return res.end(fs.readFileSync("_site"+path));
    }
    if (path === "/icons/icon-192.png") return res.end(fs.readFileSync("_site"+path));
    if (path === "/icons/icon-wordmark.svg") { res.setHeader("content-type","image/svg+xml"); return res.end(fs.readFileSync("_site"+path)); }
    res.writeHead(404).end();
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:"+server.address().port;
  const browser = await chromium.launch({ headless: true, executablePath: process.env.ORBI_CHROMIUM_PATH });
  try {
    // The Admin Panel uses the app shell: shared header, rail and a scrolling view.
    async function assertCompact(page,width,height,tracker=false){
      const layout=await page.evaluate(({tracker,width})=>{
        const rect=el=>el.getBoundingClientRect();
        const main=document.querySelector(".admin-main"),header=document.querySelector("#root .app>.top"),nav=document.querySelector("#root .app>.top .tabs"),title=main.querySelector("h1");
        const panel=main.querySelector(tracker?".panel":".admin-panel"),metric=main.querySelector(tracker?".metrics dd":".admin-metric strong");
        const tabs=[...nav.querySelectorAll(".tab")].map(rect),overlap=tabs.some(t=>{const m=rect(main.querySelector(".admin-title-card"));return width>=1000&&t.right>m.left+1&&t.bottom>m.top&&t.top<m.bottom;});
        return {viewport:innerHeight,mainBottom:rect(main).bottom,navTop:rect(nav).top,headerHeight:rect(header).height,titleSize:parseFloat(getComputedStyle(title).fontSize),panelPad:parseFloat(getComputedStyle(panel).paddingTop),metricSize:metric?parseFloat(getComputedStyle(metric).fontSize):0,scrollMode:getComputedStyle(main).overflowY,scrollWidth:document.documentElement.scrollWidth,clientWidth:innerWidth,core:main.querySelector(".admin-core")?rect(main.querySelector(".admin-core")).width:0,logo:getComputedStyle(document.querySelector(".top .brand .logo"),"::before").backgroundImage!=="none",overlap};
      },{tracker:tracker,width});
      assert.ok(layout.titleSize<=24&&layout.panelPad<=16&&layout.metricSize<=17,JSON.stringify(layout));
      assert.ok(layout.scrollWidth<=layout.clientWidth&&layout.mainBottom<=height+1,JSON.stringify(layout));
      assert.equal(layout.scrollMode,"auto");
      assert.ok(layout.logo,"Shared brand logo missing "+JSON.stringify(layout));
      assert.ok(!layout.overlap,"Rail overlaps the content "+JSON.stringify(layout));
      if(!tracker)assert.ok(layout.core>0&&layout.core<=181,JSON.stringify(layout));
    }
    const failures=[];
    const viewports=[[1440,960,"dark"],[1024,660,"light"],[820,1180,"light"],[1180,820,"dark"],[360,640,"dark"],[390,844,"light"],[844,390,"dark"]];
    // ORBI_ADMIN_VIEWPORT=1440 runs one viewport while iterating locally; CI runs all.
    for (const [width,height,scheme] of viewports.filter(v=>!process.env.ORBI_ADMIN_VIEWPORT||String(v[0])===process.env.ORBI_ADMIN_VIEWPORT)) {
      const context = await browser.newContext({viewport:{width,height},colorScheme:scheme,serviceWorkers:"block",hasTouch:width<=1180});
      try {
      await context.route(/fonts\.(googleapis|gstatic)\.com/,route=>route.abort());
      if(process.env.ORBI_ADMIN_TIMEOUT)context.setDefaultTimeout(Number(process.env.ORBI_ADMIN_TIMEOUT));
      await context.route("**/cloud.js",route=>route.fulfill({contentType:"application/javascript",body:`
        // Match the real cloud.js contract: text-access and dashboard code both
        // subscribe, and every listener must receive the sign-out notification.
        const listeners=new Set();
        const account={uid:"fixture-owner",getIdToken:async()=> "test-browser-identity"};
        window.tipCloud={on:true,user:account,ready:async()=>{},onChange:f=>{listeners.add(f);return ()=>listeners.delete(f);},
          signOut:async()=>{window.tipCloud.on=false;window.tipCloud.user=null;for(const f of [...listeners])f(null);}};
      `}));
      await context.route("**/api/admin/access",route=>{assert.equal(route.request().headers().authorization,"Bearer test-browser-identity");return route.fulfill({json:{admin:true}});});
      const at = Date.now();
      const summary = {
        at,firms:220,sources:105,registeredInCode:105,enabled:85,disabled:20,permission:8,technical:12,attempted:86,
        successful:68,failed:18,pending:0,administratorPaused:0,paused:0,stale:0,inProgress:0,dispatchedAwaitingCheck:0,
        sourceSuccessRate:68/86,enabledFirms:76,successfulFirms:62,firmsWithoutSource:144,stored:129,initialSeeds:18,reviewedSeeds:0,
        discovered:111,addedToday:111,updatedToday:2,
        cron:{attempted:at-3000,succeeded:at-2800,nextExpected:at+600000,stale:false},
        audit:{at:at-864000,stale:true,counts:[{code:"partial_coverage",total:79},{code:"classification_review",total:11}]},
        usage:{limits:{dispatch:1350,source:1150,external:3500},counts:{dispatch:400,source:240,external:570},workerCpu:null},
        availability:[{kind:"Spring",availability:"open",total:1},{kind:"Spring",availability:"unknown",total:4},
          {kind:"Summer",availability:"unknown",total:124}],
      };
      let failures=false,overviewCalls=0;
      await context.route("**/api/tracker-admin/**",route=>{
        const {pathname,searchParams}=new URL(route.request().url());
        assert.equal(route.request().headers().authorization,"Bearer test-browser-identity");
        if(pathname.endsWith("/overview")){
          overviewCalls++;
          return failures?route.fulfill({status:503}):route.fulfill({json:summary});
        }
        if(pathname.endsWith("/infrastructure"))return route.fulfill({json:{at,windowStart:at,configured:false}});
        if(pathname.endsWith("/sources")){
          const after=searchParams.get("after"), q=searchParams.get("q");
          const row=(firmName,id)=>({firmName,id,adapter:"greenhouse",coverage:"board snapshot",registry_state:"enabled",enabled:1,attempted:at,
            succeeded:at,error:null,failures:0,detected:12,accepted:1,duration_ms:402,detail:{phase:"board",status:200,robots:"allowed"}});
          const rows=q?[row("D. E. Shaw","careers:deshaw-campus")]:after?[row("Second page firm","greenhouse:second")]:[row("IMC","greenhouse:imc")];
          return route.fulfill({json:{at,rows,after:q||after?null:"greenhouse:imc",
            platformCounts:[{platform:"greenhouse",sources:85,enabled:85,success:67},{platform:"lever",sources:3,enabled:3,success:1}]}});
        }
        if(pathname.endsWith("/opportunities"))return route.fulfill({json:{at,rows:[{
          id:"deshaw-london-insight-2027",firmName:"D. E. Shaw",programme:{prog:"London Insight Programme 2027",kind:"Spring",loc:["London"]},
          availability:"open",url:"https://apply.deshaw.com/programs/Adv/IP27/InsightProgram2027",seen_at:at,created_at:at,
        }],after:null}});
        if(pathname.endsWith("/reports"))return route.fulfill({json:{at,rows:[{id:"fixture-report",submitted:at,details:"Calendar listing needs verification.",state:"open",reviewed:null}],after:null}});
        if(pathname.endsWith("/history"))return route.fulfill({json:{at,rows:[{at,state:"open",reason:"first_observation"}],after:null}});
        return route.fulfill({json:{at,rows:[],after:null}});
      });
      const page=await context.newPage(), errors=[];
      page.on("pageerror",error=>errors.push(error.message));
      await page.goto(origin+"/tracker-admin/");
      await page.getByRole("heading",{name:"Live source coverage"}).waitFor();
      assert.equal(await page.locator(".admin-title-card h1").textContent(),"Recruitment tracker");
      await assertCompact(page,width,height,true);
      assert.equal(await page.locator("html").getAttribute("data-theme"),scheme);
      assert.equal(await page.locator("body").evaluate(body=>getComputedStyle(body).backgroundColor),
        scheme==="dark" ? "rgb(23, 24, 32)" : await page.evaluate(()=>{const e=document.createElement("i");e.style.color=getComputedStyle(document.documentElement).getPropertyValue("--bg");document.body.append(e);const c=getComputedStyle(e).color;e.remove();return c;}));
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
      assert.ok(await page.getByText("Awaiting runtime telemetry",{exact:true}).count()===0);
      assert.ok(await page.getByText("Unavailable",{exact:true}).count()>0);
      await page.getByText("Awaiting refresh",{exact:true}).waitFor();
      if (process.env.ORBI_SCREENSHOT_DIR) {
        fs.mkdirSync(process.env.ORBI_SCREENSHOT_DIR,{recursive:true});
        await page.screenshot({path:join(process.env.ORBI_SCREENSHOT_DIR,width===1440?"06-tracker.png":"tracker-"+width+"-"+scheme+".png"),fullPage:true});
      }
      failures=true;
      await page.getByRole("button",{name:"Refresh"}).click();
      await page.getByText("Refresh failed.",{exact:false}).waitFor();
      assert.ok(await page.getByRole("heading",{name:"Live source coverage"}).isVisible());
      await page.getByRole("button",{name:"Infrastructure",exact:true}).click();
      await page.getByRole("heading",{name:"Cloudflare account infrastructure"}).waitFor();
      await page.getByText("Read-only analytics token not configured",{exact:true}).waitFor();
      failures=false;
      await page.getByRole("button",{name:"Overview",exact:true}).click();
      await page.getByRole("heading",{name:"Live source coverage"}).waitFor();
      await page.evaluate(()=>Object.defineProperty(document,"hidden",{configurable:true,value:true}));
      const before=overviewCalls;
      await page.getByRole("button",{name:"Refresh"}).click();
      assert.equal(overviewCalls,before);
      await page.evaluate(()=>Object.defineProperty(document,"hidden",{configurable:true,value:false}));
      await page.getByRole("button",{name:"Sources",exact:true}).click();
      await page.getByRole("heading",{name:"Platform health"}).waitFor();
      await page.getByRole("button",{name:"Next page"}).click();
      await page.getByText("Second page firm").waitFor();
      await page.getByRole("button",{name:"Previous page"}).click();
      await page.getByText("greenhouse:imc",{exact:true}).waitFor();
      await page.getByRole("searchbox",{name:"Search"}).fill("shaw");
      await page.getByRole("button",{name:"Apply filters"}).click();
      await page.locator("summary").filter({hasText:"careers:deshaw-campus"}).waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
      await page.getByRole("button",{name:"Opportunities"}).click();
      await page.getByText("London Insight Programme 2027",{exact:false}).first().click();
      await page.getByRole("button",{name:"Load history"}).click();
      await page.getByText("first_observation",{exact:false}).waitFor();
      await page.getByRole("button",{name:"User reports",exact:true}).click();
      await page.locator("summary").filter({hasText:"Report ·"}).click();
      await page.getByText("Calendar listing needs verification.",{exact:true}).waitFor();
      await page.getByRole("button",{name:"Resolve report",exact:true}).waitFor();
      assert.equal(await page.getByRole("navigation",{name:"Admin Panel navigation"}).isVisible(),true);
      await page.getByRole("button",{name:"Sign out"}).click();
      await page.getByRole("heading",{name:"Administrator sign-in"}).waitFor();
      assert.equal(await page.getByText("London Insight Programme 2027",{exact:false}).count(),0);

      assert.equal(await page.getByRole("navigation",{name:"Admin Panel navigation"}).isVisible(),false);
      let adminStatus=200;
      const fixtureAt=Date.now(),points=Array.from({length:30},(_,i)=>({label:new Date(fixtureAt-(29-i)*86400000).toISOString().slice(0,10),value:Math.round(20+Math.sin(i*.53)*10+i*2)}));
      const finance={paid:32,trials:9,scheduled:3,newSubs:8,ended:2,partial:false,currencies:[{currency:"gbp",mrr:31968,gross:34965,refunds:999,fees:1810,net:32156,days:points.map(p=>({...p,value:p.value*10}))}]};
      let config={configured:true,checkoutPaused:false,trackerPaused:false,announcement:"Practice updates are now available."},tickets=[{id:1,email:"subscriber@example.invalid",subject:"Practice question feedback",message:"Please review the explanation on question 14.",state:"open",at:fixtureAt}],events=[{id:1,actor:"fixture",action:"settings",target:"announcement",outcome:"ok",at:fixtureAt}],expenseRows=[{id:1,day:new Date().toISOString().slice(0,10),category:"Infrastructure",description:"Hosting",currency:"gbp",amount:500}],history=[],revisionId=0,renewal=false;
      await context.route("**/api/admin/checkout-funnel?*",r=>r.fulfill({json:{created:10,completed:6,expired:3,open:1,paidAtCheckout:2,noPaymentRequired:4,paymentPending:0,resolvedConversion:6/9,customerConversion:6/8,daily:points.map(p=>({label:p.label,created:p.value,completed:0,expired:0,open:0}))}}));
      await context.route("**/api/admin/usage?*",r=>r.fulfill({json:{dau:12,wau:30,mau:48,consenting:50,returning:25,retainedAcrossWeeks:14,features:[{feature:"trading",users:30,samples:120}],devices:[{device:"tablet",users:20}],errors:[{feature:"coding",category:"runtime",total:2}],days:points}}));
      await context.route("**/api/admin/health-history?*",r=>r.fulfill({json:{samples:48,expectedHours:50,trackerAvailability:.98,latest:fixtureAt,subscribers:points,failed:[]}}));
      await context.route("**/api/admin/subscriber-practice?*",r=>r.fulfill({json:{completed:7,accuracy:.8,lastAttempt:fixtureAt}}));
      await context.route("**/api/admin/roles",r=>r.fulfill({json:{role:"owner",owners:["fixture-owner"],delegates:[]}}));
      await context.route("**/api/admin/access-policies",r=>r.fulfill({json:{rows:[]}}));
      await context.route("**/api/admin/campaigns",r=>r.fulfill({json:{eligible:5,campaigns:[]}}));
      let promoCodes=[{id:"promo_Fixture1",code:"RV50",active:true,redeemed:0,limit:1,expires:null,firstTime:true,managed:false,appliesToProduct:true,coupon:{id:"yErb5csH",percent:50,duration:"once",valid:true}},{id:"promo_Fixture2",code:"WELCOME20",active:true,redeemed:3,limit:20,expires:Math.floor(fixtureAt/1000)+86400*20,managed:true,appliesToProduct:true,coupon:{percent:20,duration:"forever",valid:true}}];
      await context.route("**/api/admin/promotions",r=>r.fulfill({json:{price:{amount:999,currency:"gbp",intervalCount:1,interval:"month",currencies:[{currency:"gbp",amount:999}]},regions:{direct:["GB"],managed:["US","CA"]},codes:promoCodes,partial:false}}));
      await context.route("**/api/admin/connections",r=>r.fulfill({json:{at:fixtureAt,summary:{working:5,total:9},checks:[
        {name:"Billing database (D1)",state:"working",detail:"Responding in 4 ms."},{name:"Stripe",state:"working",detail:"Live mode, restricted key. Price verified in 210 ms."},
        {name:"Stripe webhooks",state:"working",detail:"Signing secret configured. Last event processed 3 hours ago."},{name:"Firebase sign-in",state:"working",detail:"Token signing keys available."},
        {name:"Recruitment tracker",state:"working",detail:"Tracker Worker responding in 80 ms."},{name:"Turso (tracker recovery database)",state:"error",detail:"Turso rejected TURSO_AUTH_TOKEN (expired or for another database)."},
        {name:"Cloudflare analytics",state:"missing",detail:"Missing on the orbitrading Worker: CF_ANALYTICS_TOKEN.",secrets:["CF_ANALYTICS_TOKEN"]},
        {name:"GitHub",state:"partial",detail:"Unauthenticated (shared 60 requests/hour limit). Latest workflow run: success."},
        {name:"Resend email",state:"missing",detail:"RESEND_API_KEY is not set on the orbitrading Worker.",secrets:["RESEND_API_KEY"]}]}}));
      await context.route("**/api/admin/stripe-live?*",r=>{const kind=new URL(r.request().url()).searchParams.get("kind"),t=Math.floor(fixtureAt/1000);
        if(kind==="subscriptions")return r.fulfill({json:{partial:false,counts:{trialing:2,active:1,canceled:1},subscriptions:[
          {id:"sub_1",status:"trialing",created:t-86400,trialEnd:t+2*86400,periodEnd:t+2*86400,cancelAtPeriodEnd:false,customer:{id:"cus_1",email:"trial@example.invalid"},amount:999,currency:"gbp",interval:"month",configuredPrice:true},
          {id:"sub_2",status:"active",created:t-40*86400,periodEnd:t+20*86400,cancelAtPeriodEnd:true,cancelAt:t+20*86400,customer:{id:"cus_2",email:"paid@example.invalid"},amount:999,currency:"gbp",interval:"month",configuredPrice:true,discounted:true},
          {id:"sub_3",status:"trialing",created:t-3600,trialEnd:t+3*86400,periodEnd:t+3*86400,customer:{id:"cus_3",name:"Trial Two"},amount:999,currency:"gbp",interval:"month"},
          {id:"sub_4",status:"canceled",created:t-90*86400,endedAt:t-10*86400,customer:{id:"cus_4",email:"former@example.invalid"},amount:999,currency:"gbp",interval:"month"}]}});
        if(kind==="coupons")return r.fulfill({json:{partial:false,coupons:[{id:"yErb5csH",name:"RV50",percent:50,duration:"once",valid:true,redeemed:0,limit:null}]}});
        if(kind==="catalogue")return r.fulfill({json:{partial:false,products:[{id:"prod_1",name:"OrbiTrading Premium"}],prices:[{id:"price_1",product:"prod_1",productName:"OrbiTrading Premium",amount:999,currency:"gbp",type:"recurring",interval:"month",intervalCount:1,taxBehavior:"inclusive",currencies:3,configured:true}]}});
        return r.fulfill({json:{charges:[{id:"ch_1",created:t-3600,amount:999,refunded:0,currency:"gbp",status:"succeeded",email:"paid@example.invalid"}],invoices:[{id:"in_1",number:"ORBI-0001",created:t-3600,status:"paid",total:999,paid:999,currency:"gbp",email:"paid@example.invalid"}],refunds:[],chargesError:null,invoicesError:null,refundsError:null}});});
      await context.route("**/api/admin/cohorts?*",r=>r.fulfill({json:{cohortComplete:true,opening:30,lost:2,paidCustomers:40,churn:2/30,partial:false,currencies:[{currency:"gbp",observedGrossPerCustomer:1500,periodGross:34965,invoiceTax:5000,paidPayouts:30000}],countries:[{country:"GB",currency:"gbp",amount:30000}]}}));
      await context.route("**/api/admin/finance?*",r=>r.fulfill({json:{finance,expenses:expenseRows}}));
      await context.route("**/api/admin/analytics?*",r=>r.fulfill({json:{participants:48,completed:165,returning:36,accuracy:.74,averageMs:120000,days:points}}));
      let practiceValues={};
      await context.route("**/api/admin/practice-presets",r=>r.fulfill({json:{catalogue:[{id:"seq",name:"Sequence Trainer",fields:{count:{label:"Questions",min:5,max:50},time:{label:"Seconds per question",min:5,max:90}}}],values:practiceValues}}));
      await context.route("**/api/admin/content?*",r=>{const bank=new URL(r.request().url()).searchParams.get("bank");return r.fulfill({json:bank==="lessons"?{total:45,rows:[{id:"lesson-fixture",title:"Counting and combinations",topic:"prob",difficulty:"Lesson",state:"published"}],history:[]}:{total:326,rows:[{id:"question-fixture",title:"Probability challenge",topic:"Probability",difficulty:"Medium"},{id:"question-fixture-2",title:"Market-making puzzle",topic:"Expected Value",difficulty:"Hard"}],history}});});
      await context.route("**/api/admin/question?*",r=>{const bank=new URL(r.request().url()).searchParams.get("bank");return r.fulfill({json:bank==="lessons"?{id:"lesson-fixture",fields:{title:"Counting and combinations",desc:"Counting outcomes",intro:"Count equally likely outcomes.",sections:[{h:"Rule",p:["Use combinations."]}],examples:[],tips:[],traps:[]},history:[]}:{id:"question-fixture",fields:{title:"Probability challenge",topic:"Probability",difficulty:"Medium",prompt:"What is the expected value of $\\frac{1}{2}$?",hints:["Use the distribution."],solution:["Sum the weighted outcomes."],answer:{value:1,tolerance:.001,display:"1"}},history}});});
      await context.route("**/api/admin/infrastructure",r=>r.fulfill({json:{configured:true,d1:{reads:12452,writes:326,databases:[{name:"Billing",reads:452,writes:26},{name:"Tracker",reads:12000,writes:300}]},workers:{requests:3456,errors:2},delivery:{cacheHitRate:.94}}}));
      await context.route("**/api/admin/builds",r=>r.fulfill({json:{runs:[{id:123,name:"Web build",status:"completed",conclusion:"success"},{id:124,name:"Web build",status:"completed",conclusion:"success"}],release:{tag:"Fixture build"}}}));
      await context.route("**/api/admin/operations",r=>r.fulfill({json:{config,tickets,events}}));
      await context.route("**/api/admin/manage",r=>{const x=r.request().postDataJSON();assert.equal(x.confirm,"CONFIRM");
        if(x.action==="subscription-detail")return r.fulfill({json:{status:"active",cancelAtPeriodEnd:renewal,periodEnd:Math.floor(fixtureAt/1000)+86400}});
        if(x.action==="cancel-renewal")renewal=true;
        if(x.action==="resume-renewal")renewal=false;
        if(x.action==="settings")config={...config,...x.value};
        if(x.action==="practice-save")practiceValues={...practiceValues,[x.id]:x.values};
        if(x.action==="practice-reset")delete practiceValues[x.id];
        if(x.action==="ticket-state")tickets=tickets.map(t=>t.id===x.id?{...t,state:x.state}:t);
        if(x.action==="draft")history.unshift({id:++revisionId,question_id:x.id,state:"draft",at:fixtureAt});
        if(x.action==="publish"||x.action==="rollback")history=history.map(h=>h.id===x.id?{...h,state:x.action==="publish"?"published":"retired"}:h);
        if(x.action==="expense-add")expenseRows.push({id:expenseRows.length+1,day:x.day,category:x.category,description:x.description,currency:x.currency,amount:x.amount});
        if(x.action==="expense-void")expenseRows=expenseRows.filter(e=>e.id!==x.id);
        events.unshift({id:events.length+1,actor:"fixture",action:x.action,target:"fixture",outcome:"ok",at:fixtureAt});return r.fulfill({json:{ok:true}});
      });
      await context.route("**/api/admin/summary",route=>route.fulfill({status:adminStatus,json:adminStatus===200?{at:Date.now(),billing:{customers:2,active:1,entitlements:2,sessions:1,statuses:[]},practice:{participants:1,completed:2,correct:5},tracker:{firms:3,sources:2,enabled:2,stored:4,failed:0,stale:0},system:{environment:"test",mode:"test",paywall:"enforced",billingConfiguration:true,version:"test"}}:{error:"Administrator access required"}}));
      await context.route("**/api/admin/accounts",route=>{const body=route.request().postDataJSON();assert.equal(route.request().headers().authorization,"Bearer test-browser-identity");return route.fulfill({json:{rows:[{uid:"example-uid",name:body.q?"Example Subscriber":null,email:body.q?"subscriber@example.invalid":null,country:"GB",status:"active",active:1,checkedAt:Date.now()}],after:null}});});
      await page.goto(origin+"/admin/");
      await page.getByRole("navigation",{name:"Admin Panel navigation"}).waitFor();
      await page.getByRole("button",{name:"Theme",exact:true}).waitFor();
      await page.getByRole("button",{name:"Account",exact:true}).waitFor();
      assert.equal(await page.getByRole("link",{name:"Back to app",exact:true}).count(),0);
      const controls=await page.evaluate(()=>({theme:document.querySelector("#admin-theme").getBoundingClientRect().right,profile:document.querySelector(".au-acc").getBoundingClientRect().left}));assert.ok(controls.theme<=controls.profile+1,JSON.stringify(controls));
      await page.getByRole("button",{name:"Account",exact:true}).click();await page.getByRole("menuitem",{name:"Open workspace"}).waitFor();await page.keyboard.press("Escape");
      await page.getByText("List-price MRR",{exact:true}).waitFor();
      assert.equal(await page.locator("#admin-navigation>.tab").count(),8);
      await page.waitForFunction(()=>{const nav=document.querySelector("#admin-navigation");return !!nav?.querySelector(".orb-nav-halo")&&[...nav.querySelectorAll(".tab")].every(n=>n.style.getPropertyValue(innerWidth<1000?"--orb-x":"--nav-y"));});
      const positions=await page.locator("#admin-navigation>.tab").evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};}));
      const distances=positions.slice(1).map((p,i)=>Math.hypot(p.x-positions[i].x,p.y-positions[i].y));
      assert.ok(Math.max(...distances)/Math.min(...distances)<1.15,JSON.stringify({positions,distances}));
      await assertCompact(page,width,height);
      await page.evaluate(()=>{window.originalAdminNav=document.querySelector("#admin-navigation");});
      await page.locator('[data-admin-view="tracker"]').click();
      await page.getByRole("heading",{name:"Live source coverage"}).waitFor();
      const trackerCalls=overviewCalls;
      await page.getByRole("button",{name:"Sources",exact:true}).click();
      await page.getByRole("heading",{name:"Platform health"}).waitFor();
      await page.locator('[data-admin-view="overview"]').click();
      await page.getByText("List-price MRR",{exact:true}).waitFor();
      await page.locator('[data-admin-view="tracker"]').click();
      await page.getByRole("heading",{name:"Platform health"}).waitFor();
      assert.equal(new URL(page.url()).hash,"#tracker");assert.equal(overviewCalls,trackerCalls);
      assert.equal(await page.evaluate(()=>window.originalAdminNav===document.querySelector("#admin-navigation")),true);
      await page.locator('[data-admin-view="overview"]').click();
      await page.getByText("List-price MRR",{exact:true}).waitFor();
      // Measure after the finite panel entrance, not its initial translated frame.
      await page.locator("#admin-content").evaluate(async el=>{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        await Promise.allSettled(el.getAnimations({subtree:true}).filter(a=>Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished));
      });
      const overviewLayout=await page.locator(".admin-main").evaluate(el=>({
        clientHeight:el.clientHeight,scrollHeight:el.scrollHeight,
        width:el.clientWidth,grid: getComputedStyle(el.querySelector("#admin-content")).gridTemplateColumns,
        panels:[...el.querySelectorAll(".admin-panel")].map(p=>({name:p.querySelector("h2").textContent,width:p.offsetWidth,height:p.offsetHeight})),
        core:el.querySelector(".admin-core").offsetWidth
      }));
      console.log("Admin overview geometry",width,height,JSON.stringify(overviewLayout));
      if(width>=1000&&height>=900)assert.ok(overviewLayout.scrollHeight<=overviewLayout.clientHeight+2,"Overview should fit desktop viewport "+JSON.stringify(overviewLayout));
      else{
        const bottom=await page.locator(".admin-main").evaluate(el=>{
          el.scrollTop=el.scrollHeight;
          const last=el.querySelector("#admin-content>.admin-panel:last-child"),r=last.getBoundingClientRect(),v=el.getBoundingClientRect();
          return {remaining:el.scrollHeight-el.clientHeight-el.scrollTop,lastBottom:r.bottom,viewportBottom:v.bottom};
        });
        assert.ok(bottom.remaining<=2&&bottom.lastBottom<=bottom.viewportBottom+1,JSON.stringify(bottom));
        await page.locator(".admin-main").evaluate(el=>el.scrollTop=0);
      }
      if(process.env.ORBI_SCREENSHOT_DIR&&width===1440)await page.screenshot({path:join(process.env.ORBI_SCREENSHOT_DIR,"01-overview.png")});
      await page.getByRole("link",{name:"Users",exact:true}).click();
      await page.getByLabel("Email address or Firebase UID",{exact:true}).waitFor();
      await page.getByText("example-uid",{exact:true}).waitFor();
      await page.getByRole("searchbox",{name:"Search name, email or Firebase UID"}).fill("subscriber@example.invalid");
      await page.getByRole("button",{name:"Find account"}).click();
      await page.getByText("Example Subscriber",{exact:true}).waitFor();
      const practiceButton=page.getByRole("button",{name:"Practice statistics"});
      for(let i=0;i<3;i++){await practiceButton.click();await page.locator(".admin-practice-results .admin-metrics").waitFor();}
      assert.equal(await page.locator(".admin-practice-results .admin-metrics").count(),1);
      await page.getByRole("button",{name:"Manage renewal"}).click();
      await page.getByRole("button",{name:"Cancel at period end"}).waitFor();
      if(process.env.ORBI_SCREENSHOT_DIR&&width===1440)await page.screenshot({path:join(process.env.ORBI_SCREENSHOT_DIR,"02-users.png")});
      page.on("dialog",dialog=>dialog.accept());
      await page.getByRole("button",{name:"Cancel at period end"}).click();
      await page.getByRole("button",{name:"Manage renewal"}).click();
      await page.getByRole("button",{name:"Resume automatic renewal"}).waitFor();
      await page.getByRole("button",{name:"Resume automatic renewal"}).click();
      for(const [tab,heading,ready,filename] of [
        ["Finance","Revenue and subscriptions","List-price MRR","03-finance.png"],
        ["Analytics","Ranked practice intelligence","Repeat participation","04-analytics.png"],
        ["Content","Question banks","Probability challenge","05-content.png"],
        ["Systems","Infrastructure and costs","D1 reads today","07-systems.png"],
        ["Operations","Feature management","Subscriber announcement","08-operations.png"]
      ]){
        await page.getByRole("link",{name:tab,exact:true}).click();
        await page.getByRole("heading",{name:heading,exact:true}).waitFor();
        assert.equal(await page.locator(".admin-title-card h1").textContent(),tab);
        assert.equal(await page.locator(".admin-title-art").isVisible(),true);
        if(tab==="Operations")await page.getByLabel(ready,{exact:true}).waitFor();else await page.getByText(ready,{exact:true}).waitFor();
        if(tab==="Finance"){await page.getByRole("button",{name:"Create promotion"}).waitFor();await page.getByText("Observed paid-customer churn",{exact:true}).waitFor();}
        if(tab==="Analytics"){await page.getByText("Daily active users",{exact:true}).waitFor();await page.getByText("Resolved checkout conversion",{exact:true}).waitFor();}
        if(tab==="Systems")await page.getByText("Recorded hourly samples",{exact:true}).waitFor();
        if(tab==="Operations"){await page.getByRole("button",{name:"Grant administration"}).waitFor();await page.getByRole("button",{name:"Save service email draft"}).waitFor();}
        if(tab==="Content"){
          const questionRows=page.locator(".admin-question-table tbody tr");await questionRows.first().waitFor();
          if(width>640){const layout=await questionRows.first().evaluate(row=>({height:row.getBoundingClientRect().height,actions:[...row.querySelectorAll("button")].map(b=>b.getBoundingClientRect().top)}));assert.ok(layout.height<=48,JSON.stringify(layout));assert.ok(layout.actions.every(y=>Math.abs(y-layout.actions[0])<2),JSON.stringify(layout));}
          await page.getByRole("button",{name:"Save practice preset",exact:true}).waitFor();
          await page.getByRole("button",{name:"Edit",exact:true}).first().click();
          await page.getByRole("button",{name:"Save draft"}).waitFor();
          await page.getByRole("button",{name:"Preview"}).click();
          await page.locator(".admin-math-preview math mfrac").waitFor();
          if(width===1440){const editor=page.getByLabel("Editable fields",{exact:true});const fields=JSON.parse(await editor.inputValue());fields.title="Revised probability challenge";await editor.fill(JSON.stringify(fields,null,2));await page.getByRole("button",{name:"Save draft"}).click();await page.getByRole("button",{name:"Publish",exact:true}).waitFor();await page.getByRole("button",{name:"Publish",exact:true}).click();await page.getByRole("button",{name:"Roll back",exact:true}).waitFor();}
          if(width===1440){
            await page.getByLabel("Bank",{exact:true}).selectOption("lessons");
            await page.getByText("Counting and combinations",{exact:true}).waitFor();
            await page.getByRole("button",{name:"Edit",exact:true}).first().click();
            await page.getByLabel("Editable fields",{exact:true}).waitFor();
            await page.getByRole("button",{name:"Preview",exact:true}).click();
            await page.getByText("Count equally likely outcomes.",{exact:true}).waitFor();
            await page.getByLabel("Questions (5–50)",{exact:true}).fill("15");
            await page.getByRole("button",{name:"Save practice preset",exact:true}).click();
            await page.getByRole("button",{name:"Reset practice preset",exact:true}).waitFor();
            assert.equal(practiceValues.seq.count,15);
            await page.getByRole("button",{name:"Reset practice preset",exact:true}).click();
            await page.getByRole("button",{name:"Save practice preset",exact:true}).waitFor();
            assert.equal(Object.hasOwn(practiceValues,"seq"),false);
            await page.locator(".admin-main").evaluate(el=>el.scrollTop=0);
          }
        }
        if(tab==="Operations"&&width===1440){await page.getByLabel("Pause new checkouts").check();await page.getByRole("button",{name:"Save settings"}).click();await page.getByLabel("Pause new checkouts").waitFor();assert.equal(config.checkoutPaused,true);}
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        if(process.env.ORBI_SCREENSHOT_DIR&&width===1440){await page.mouse.move(width-8,height-8);await page.evaluate(async()=>{await Promise.allSettled(document.getAnimations().filter(a=>Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished));});await page.locator("#admin-content").evaluate(async el=>{await Promise.allSettled(el.getAnimations({subtree:true}).filter(a=>Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished));});await page.screenshot({path:join(process.env.ORBI_SCREENSHOT_DIR,filename)});}
      }
      await page.getByRole("link",{name:"Users",exact:true}).click();
      await page.getByText("example-uid",{exact:true}).waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
      adminStatus=503;await page.getByRole("button",{name:"Refresh",exact:true}).click();
      await page.getByText("Administration is temporarily unavailable.",{exact:true}).waitFor();
      assert.equal(await page.getByRole("navigation",{name:"Admin Panel navigation"}).isVisible(),false);
      assert.equal(await page.getByText("example-uid",{exact:true}).count(),0);
      adminStatus=200;await page.getByRole("button",{name:"Retry",exact:true}).click();
      await page.getByText("example-uid",{exact:true}).waitFor();
      adminStatus=403;await page.getByRole("button",{name:"Refresh",exact:true}).click();
      await page.getByText("Administrator access is required.",{exact:true}).waitFor();
      assert.equal(await page.getByRole("navigation",{name:"Admin Panel navigation"}).isVisible(),false);
      assert.equal(await page.getByText("example-uid",{exact:true}).count(),0);
      assert.equal(await page.getByRole("button",{name:"Retry",exact:true}).isVisible(),false);
      await page.reload();
      await page.getByText("Administrator access is required.",{exact:true}).waitFor();
      assert.equal(await page.getByRole("navigation",{name:"Admin Panel navigation"}).isVisible(),false);
      assert.equal(await page.getByText("example-uid",{exact:true}).count(),0);
      assert.deepEqual(errors,[]);
      console.log("Tracker admin",width,height,scheme,"passed");
      }catch(e){
        failures.push(new Error("Admin "+width+"x"+height+" "+scheme+": "+e.message,{cause:e}));
        console.error("Admin viewport failed",width,height,scheme,e);
      }finally{await context.close();}
    }
    if(failures.length)throw new AggregateError(failures,"Admin browser checks failed in "+failures.length+" viewport(s)");
  }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
