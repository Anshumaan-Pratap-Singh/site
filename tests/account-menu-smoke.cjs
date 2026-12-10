const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("node:fs");
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const context=await browser.newContext({serviceWorkers:"block"}),origin="http://127.0.0.1:8765";
 const fixture=fs.readFileSync("_site/index.html","utf8").replace(/<script src="(?!theme-control\.js")[^"]+"><\/script>/g,"").replace("</body>",'<script>window.tipCloud={on:true,user:{uid:"fixture",displayName:"Example Account",email:"example.long.email@example.com",providerData:[{providerId:"password"}],getIdToken:async()=>"fixture"},ready:async()=>{},onChange:()=>{},signOut:async()=>{},resetPassword:async()=>{},deleteAccount:async()=>{window.deleteCalls=(window.deleteCalls||0)+1;}};</script><script src="auth.js"></script><script src="paywall.js"></script></body>');
 await context.route(origin+"/",r=>r.fulfill({contentType:"text/html",body:fixture}));
 for(const file of ["dice3d.js","anim.js","motion-orbital-v21.js","frac.js"])await context.route("**/"+file,r=>r.fulfill({contentType:"application/javascript",body:""}));
 await context.route("**/app-orbital-v21.js",r=>r.fulfill({contentType:"application/javascript",body:'document.getElementById("root").innerHTML=\'<div class="app"><header class="top" style="display:flex;justify-content:flex-end;padding:12px"><div class="theme-dd"><button>Theme</button></div></header></div>\';'}));
 await context.route(origin+"/api/billing/session",r=>r.fulfill({json:{active:true,existing:true,hasCustomer:true,mode:"test"}}));
 let adminAllowed=false;
 await context.route(origin+"/api/admin/access",r=>{assert.equal(r.request().headers().authorization,"Bearer fixture");return r.fulfill({status:adminAllowed?200:403,json:adminAllowed?{admin:true}:{error:"Administrator access required"}});});
 let overviewCalls=0,cancelled=false;
 await context.route(origin+"/api/billing/overview",r=>{overviewCalls++;return r.fulfill({json:{mode:"test",price:{amount:999,currency:"gbp",interval:"month",intervalCount:1},status:"active",periodEnd:1800000000,cancelAtPeriodEnd:cancelled,canCancel:!cancelled,canResume:cancelled,canUpdate:false,card:{brand:"visa",last4:"4242",expMonth:12,expYear:2029},invoices:[]}});});
 await context.route(origin+"/api/billing/cancel",r=>{cancelled=true;return r.fulfill({json:{ok:true}});});
 await context.route(origin+"/api/billing/resume",r=>{cancelled=false;return r.fulfill({json:{ok:true}});});
 const page=await context.newPage();
 for(const [width,height] of [[1440,900],[1180,820],[390,844],[320,568]]){
   await page.setViewportSize({width,height});await page.goto(origin+"/");await page.waitForFunction(()=>typeof window.OrbiBilling?.manage==="function"&&!!document.querySelector(".au-acc"));
   await page.locator(".au-acc .au-av").click();
   const menu=page.getByRole("menu",{name:"Account options"});await menu.waitFor();
   assert.equal(await menu.getByRole("menuitem",{name:"Admin Panel"}).count(),0);
   assert.equal(await page.getByText("Manage subscription",{exact:true}).count(),1);
   assert.equal(await menu.getByRole("menuitem",{name:"Manage subscription"}).count(),1);
   assert.equal(await menu.locator(".au-minfo").isVisible(),false);
   const bounds=await menu.boundingBox();assert.ok(bounds.x>=-1&&bounds.x+bounds.width<=width+1,JSON.stringify(bounds));
   await menu.getByRole("menuitem",{name:"Manage subscription"}).click();const dialog=page.getByRole("dialog",{name:"Manage subscription"});await dialog.getByText("Current plan").waitFor();await dialog.getByText("December 2029",{exact:true}).waitFor();
   await dialog.getByRole("button",{name:"Cancel subscription",exact:true}).click();await dialog.getByRole("button",{name:"Confirm cancellation"}).click();await dialog.getByRole("button",{name:"Resume subscription"}).click();await dialog.getByRole("button",{name:"Cancel subscription",exact:true}).waitFor();
   assert.equal(page.url(),origin+"/");await dialog.getByRole("button",{name:"Close subscription settings"}).click();await page.locator(".au-acc .au-av").click();
   await menu.getByRole("menuitem",{name:"Change password"}).click();await menu.getByRole("status").filter({hasText:"Password reset link sent"}).waitFor();
   await page.keyboard.press("Escape");await menu.waitFor({state:"hidden"});
   // Delete account: confirmation dialog, disabled until DELETE is typed, then calls tipCloud.deleteAccount.
   await page.locator(".au-acc .au-av").click();await menu.getByRole("menuitem",{name:"Delete account"}).click();
   const del=page.getByRole("dialog",{name:"Delete account"});await del.waitFor();
   const go=del.getByRole("button",{name:"Delete account",exact:true});assert.equal(await go.isDisabled(),true);
   const box=await del.locator(".pw-billing-content").boundingBox();assert.ok(box.x>=-1&&box.x+box.width<=width+1,JSON.stringify(box));
   await del.getByRole("textbox",{name:"Type DELETE to confirm"}).fill("delete");assert.equal(await go.isDisabled(),false);
   const before=await page.evaluate(()=>window.deleteCalls||0);await go.click();await page.waitForFunction(n=>(window.deleteCalls||0)>n,before);
   // A real deletion leaves the page; the fixture does not, so close the (still busy) dialog directly.
   assert.equal(await del.getByRole("button",{name:"Close"}).isDisabled(),true);assert.equal(await del.getByRole("button",{name:"Keep account"}).count(),0);
   await page.evaluate(()=>document.querySelector("dialog.au-delete").remove());
 }
 assert.equal(overviewCalls,12);console.log("Account menu and native billing cancellation/resume controls passed at four viewports");
 adminAllowed=true;
 await context.route(origin+"/admin/",r=>r.fulfill({contentType:"text/html",body:"<h1>Admin Panel</h1>"}));
 await page.goto(origin+"/");await page.waitForFunction(()=>!!document.querySelector(".au-acc"));
 await page.waitForFunction(()=>document.getElementById("orbi-text-protection")?.media==="not all");
 const clipboard=()=>page.evaluate(()=>{const el=document.createElement("p");el.textContent="Protected example";document.body.append(el);try{return {selection:getComputedStyle(el).userSelect,allowed:["copy","cut","paste","selectstart","contextmenu"].every(type=>el.dispatchEvent(new Event(type,{bubbles:true,cancelable:true})))}}finally{el.remove()}});
 const adminClipboard=await clipboard();assert.notEqual(adminClipboard.selection,"none");assert.equal(adminClipboard.allowed,true);
 adminAllowed=false;assert.equal(await page.evaluate(()=>window.OrbiTextAccess.refresh()),false);
 const regularClipboard=await clipboard();assert.equal(regularClipboard.selection,"none");assert.equal(regularClipboard.allowed,false);
 adminAllowed=true;
 await page.locator(".au-acc .au-av").click();
 await page.getByRole("menuitem",{name:"Admin Panel"}).click();
 await page.waitForURL(origin+"/admin/");
 console.log("Admin profile entry is enabled only after server approval");
 // Verify the actual sign-in control dispatches the correct auth flow, not a popup.
 for(const native of [false,true]){
   const authPage=await context.newPage();
   const authFixture=fs.readFileSync("_site/index.html","utf8").replace(/<script src="(?!theme-control\.js")[^"]+"><\/script>/g,"").replace("</body>",'<script>window.tipCloud={on:false,user:null,ready:async()=>{},needsVerify:()=>false,onChange:()=>{},googleRedirect:async()=>{window.authFlow="redirect";},microsoftRedirect:async()=>{window.authFlow="microsoft";},google:async()=>{window.authFlow="native";}};'+(native?'window.WBAndroid={googleSignIn:()=>{},openMicrosoftBrowser:()=>{window.authFlow="microsoft-browser";}};':'')+'</script><script src="auth.js"></script></body>');
   await authPage.route(origin+"/",r=>r.fulfill({contentType:"text/html",body:authFixture}));
   await authPage.goto(origin+"/");
   const google=authPage.getByRole("button",{name:"Continue with Google",exact:true}),microsoft=authPage.getByRole("button",{name:/Continue with Microsoft/});
   await google.waitFor();await authPage.waitForFunction(()=>getComputedStyle(document.querySelector(".au-brand-mark")).backgroundImage.includes("/icons/icon-wordmark.svg"));const mark=await authPage.request.get(origin+"/icons/icon-wordmark.svg");assert.equal(mark.status(),200);assert.equal(await mark.text(),fs.readFileSync("_site/icons/icon-wordmark.svg","utf8"));const back=authPage.getByRole("link",{name:"Back",exact:true});assert.equal(await back.getAttribute("href"),origin+"/landing/");assert.equal(await google.getAttribute("class"),await microsoft.getAttribute("class"));const theme=authPage.getByRole("button",{name:"Theme",exact:true});await theme.click();await authPage.getByRole("menuitemradio",{name:"Light"}).click();assert.equal(await authPage.evaluate(()=>localStorage.getItem("tradermath-theme")),"light");
   for(const choice of ["Dark","System","Light"]){await theme.click();await authPage.getByRole("menuitemradio",{name:choice,exact:true}).click();await theme.click();const selected=authPage.getByRole("menuitemradio",{name:choice,exact:true});assert.equal(await selected.getAttribute("aria-checked"),"true");assert.equal(await selected.locator(".theme-check").isVisible(),true);assert.equal(await authPage.locator(".orbi-theme-control .theme-check:visible").count(),1);assert.equal(await selected.locator(".theme-check").getAttribute("hidden"),null);await theme.click();}
   assert.equal(await authPage.evaluate(()=>document.documentElement.dataset.theme),"light");
   assert.equal(await authPage.locator(".au-google-mount, iframe[src*='accounts.google.com']").count(),0);
   assert.equal(await microsoft.isEnabled(),true);assert.equal(await microsoft.textContent(),"Continue with Microsoft");
   await microsoft.click();await authPage.waitForFunction(expected=>window.authFlow===expected,native?"microsoft-browser":"microsoft");
   await authPage.reload();await google.waitFor();
   await google.click();await authPage.waitForFunction(expected=>window.authFlow===expected,native?"native":"redirect");
   await authPage.close();
 }
 console.log("Matching Google/Microsoft buttons and same-tab web/native Android auth dispatch passed");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
