import {createHash, generateKeyPairSync, sign} from "node:crypto";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import test from "node:test";
import assert from "node:assert/strict";
import worker,{verifyFirebase,verifyWebhook,subscriptionState,publishableKey,elementCheckoutFields,ownedPlan,validSetup,validCheckoutConsent,consentMetadata,POLICY_VERSION,confirmationRecord,checkoutEnabled,hostedCheckoutFields,safeCheckoutUrl} from "../worker/billing.mjs";
const env={PAYWALL_MODE:"enforced",STRIPE_MODE:"test",STRIPE_PRICE_ID:"price_Test",STRIPE_SECRET_KEY:"sk_test_fake",STRIPE_WEBHOOK_SECRET:"whsec_fake",BILLING_DB:{prepare(){throw Error("Unexpected database query");}},ASSETS:{fetch:async req=>new Response(new URL(req.url).pathname==="/workspace/"?'<html><body><script src="cloud.js"></script><script src="app-orbital-v21.js"></script><script src="dice3d.js"></script></body></html>':"asset",{headers:{"content-type":new URL(req.url).pathname==="/workspace/"?"text/html":"text/javascript"}})}};
const request=(p,opts)=>new Request("https://example.com"+p,opts);
test("premium assets are denied without a session, including direct data, old bundles and encoded paths",async()=>{
 for(const p of ["/data/trading.json","/app-orbital-v21.js","/sections/firms.js","/sections/tracker.js","/sections/art.js","/app.js","/pyodide/pyodide.asm.wasm","/data%2ftrading.json","/sw.js","/src/tip_core.jsx.txt"]){const r=await worker.fetch(request(p),env);assert.equal(r.status,403,p);}
});
test("public shell does not disclose protected script tags",async()=>{
 const r=await worker.fetch(request("/workspace/"),env);assert.equal(r.status,200);assert.match(r.headers.get("cache-control"),/no-store/);const s=await r.text();assert.match(s,/paywall\.js/);assert.doesNotMatch(s,/app-orbital-v21\.js|dice3d\.js/);
});
test("API denies cross-origin and unauthenticated requests; disabled billing cannot initiate a checkout",async()=>{
 const opt={method:"POST",headers:{origin:"https://example.com"}};
 assert.equal((await worker.fetch(request("/api/billing/checkout",opt),env)).status,401);
 assert.equal((await worker.fetch(request("/api/billing/checkout",{method:"POST",headers:{origin:"https://evil.example"}}),env)).status,403);
 assert.equal((await worker.fetch(request("/api/billing/checkout",opt),{...env,PAYWALL_MODE:"off"})).status,503);
 assert.equal((await worker.fetch(request("/api/billing/checkout",opt),{...env,STRIPE_SECRET_KEY:"sk_live_bad"})).status,503);
});
test("only eligible subscription on configured price grants access",()=>{
 const sub=(status,price="price_Test",pause=null)=>({status,pause_collection:pause,items:{data:[{price:{id:price}}]}});
 for(const status of ["canceled","unpaid","past_due","incomplete","incomplete_expired","paused"])assert.equal(subscriptionState([sub(status)],"price_Test").active,false);
 assert.equal(subscriptionState([sub("active","price_other")],"price_Test").active,false);
 assert.equal(subscriptionState([sub("active","price_Test",{})],"price_Test").active,false);
 assert.equal(subscriptionState([sub("active")],"price_Test").active,true);
 assert.equal(subscriptionState([sub("trialing")],"price_Test").active,true);
});
test("webhook rejects forged and stale signatures",async()=>{
 const secret="whsec_example",raw='{"hello":"world"}',t=Math.floor(Date.now()/1000),enc=new TextEncoder();
 const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const sig=Buffer.from(await crypto.subtle.sign("HMAC",key,enc.encode(t+"."+raw))).toString("hex");
 assert.equal(await verifyWebhook(raw,"t="+t+",v1="+sig,secret),true);
 assert.equal(await verifyWebhook(raw+"!","t="+t+",v1="+sig,secret),false);
 assert.equal(await verifyWebhook(raw,"t="+t+",v1="+sig,secret,(t+301)*1000),false);
});
test("rejects malformed and unsigned Firebase tokens",async()=>{
 for(const t of ["","bad","eyJhbGciOiJub25lIn0.e30."])await assert.rejects(verifyFirebase(t),e=>e.status===401);
});
test("existing app is not locked out while billing remains disabled",async()=>{
 const r=await worker.fetch(request("/app-orbital-v21.js"),{...env,PAYWALL_MODE:"off"});assert.equal(r.status,503);
});


test("auth helper is restricted to fixed Firebase origin in both environments",async()=>{
 const original=globalThis.fetch;let seen;
 globalThis.fetch=async (url,options)=>{seen={url:String(url),headers:options.headers};return new Response("helper",{status:200});};
 try{const r=await worker.fetch(request("/__/auth/handler?apiKey=test",{headers:{cookie:"private",authorization:"Bearer private"}}),env);assert.equal(r.status,200);assert.equal(seen.url,"https://trading-practice-aps.firebaseapp.com/__/auth/handler?apiKey=test");assert.equal(seen.headers.has("cookie"),false);assert.equal(seen.headers.has("authorization"),false);assert.equal((await worker.fetch(request("/__/auth/handler"),{...env,STRIPE_MODE:"live"})).status,200);assert.equal((await worker.fetch(request("/__/auth/handler",{method:"PUT"}),env)).status,405);}finally{globalThis.fetch=original;}
});


test("sandbox health reports safe billing failures without exposing Stripe response",async()=>{
 const original=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify({error:{code:"resource_missing",message:"sensitive internal diagnostic"}}),{status:404});
 try{const r=await worker.fetch(request("/api/billing/health"),env);assert.equal(r.status,503);assert.deepEqual(await r.json(),{ready:false,reason:"resource_missing"});const live=await worker.fetch(request("/api/billing/health"),{...env,STRIPE_MODE:"live",STRIPE_SECRET_KEY:"sk_live_fake"});assert.equal(live.status,405);}finally{globalThis.fetch=original;}
});


test("paywall stylesheet is publicly accessible without exposing protected assets",async()=>{assert.equal((await worker.fetch(request("/paywall.css"),env)).status,200);});


test("inline checkout uses trusted price, customer and custom UI without hosted checkout redirects",()=>{
 const e={...env,STRIPE_PUBLISHABLE_KEY:"pk_test_example"};assert.equal(publishableKey(e),"pk_test_example");assert.equal(publishableKey({...e,STRIPE_PUBLISHABLE_KEY:"pk_live_example"}),null);
 const f=elementCheckoutFields(e,{uid:"firebase_test"},"cus_example","https://example.com/");assert.equal(f.ui_mode,"custom");assert.equal(f.mode,"subscription");assert.equal(f["line_items[0][price]"],e.STRIPE_PRICE_ID);assert.equal(f.customer,"cus_example");assert.equal(f.return_url,"https://example.com/?billing=success&session_id={CHECKOUT_SESSION_ID}");assert.equal(f.success_url,undefined);assert.equal(f.cancel_url,undefined);assert.equal(f["payment_method_types[0]"],"card");
});


test("management scopes subscriptions to the authenticated customer and configured plan",()=>{
 const sub=(id,customer,price,status="active")=>({id,customer,status,items:{data:[{price:{id:price}}]}});
 const list=[sub("other","cus_other","price_Test"),sub("wrong","cus_me","price_other"),sub("mine","cus_me","price_Test"),sub("old","cus_me","price_Test","canceled")];
 assert.equal(ownedPlan(list,"cus_me","price_Test").subscription.id,"mine");
 assert.equal(ownedPlan([...list,sub("duplicate","cus_me","price_Test")],"cus_me","price_Test").ambiguous,true);
 assert.equal(ownedPlan(list,"cus_unknown","price_Test").subscription,null);
});
test("new card must be verified, fresh and owned by the authenticated subscription",()=>{
 const time=Date.now(),intent={status:"succeeded",customer:"cus_me",payment_method:"pm_me",livemode:false,created:Math.floor(time/1000),metadata:{purpose:"orbi_card_update",firebase_uid:"me",subscription:"sub_me"}},method={id:"pm_me",customer:"cus_me",type:"card"};
 const valid=(i,m)=>validSetup(i,m,"me","cus_me","sub_me","test",time);
 assert.equal(valid(intent,method),true);
 for(const i of [{...intent,status:"requires_action"},{...intent,customer:"cus_other"},{...intent,livemode:true},{...intent,metadata:{...intent.metadata,subscription:"sub_other"}},{...intent,created:Math.floor(time/1000)-3601}])assert.equal(valid(i,method),false);
 assert.equal(valid(intent,{...method,customer:"cus_other"}),false);
 assert.equal(valid(intent,{...method,id:"pm_other"}),false);
});
test("native billing endpoints require verified identity and same origin",async()=>{
 for(const action of ["overview","cancel","resume","card-setup","card-save"]){
  assert.equal((await worker.fetch(request("/api/billing/"+action,{method:"POST",headers:{origin:"https://example.com"}}),env)).status,401);
  assert.equal((await worker.fetch(request("/api/billing/"+action,{method:"POST",headers:{origin:"https://evil.example"}}),env)).status,403);
 }
});


test("staged live preflight fails closed when credentials are absent, without enabling checkout",async()=>{
 const e={...env,PAYWALL_MODE:"off",STRIPE_MODE:"live",STRIPE_SECRET_KEY:undefined};
 const r=await worker.fetch(request("/api/billing/preflight"),e);assert.equal(r.status,503);assert.deepEqual(await r.json(),{ready:false,paymentsEnabled:false,reason:"configuration_missing"});
 assert.equal((await worker.fetch(request("/api/billing/checkout",{method:"POST",headers:{origin:"https://example.com"}}),e)).status,503);
});


test("legal policy assets are public in enforced mode",async()=>{
 for(const path of ["/legal/terms/","/legal/privacy/","/legal/subscriptions/","/legal/legal.css"]){const r=await worker.fetch(request(path),env);assert.equal(r.status,200,path);}
 assert.equal((await worker.fetch(request("/legal/private.json"),env)).status,403);
});


test("checkout consent requires three affirmative declarations and the current policy version",()=>{const yes={policyVersion:POLICY_VERSION,adultUk:true,acceptTerms:true,immediateAccess:true};assert.equal(validCheckoutConsent(yes),true);for(const k of ["adultUk","acceptTerms","immediateAccess"])assert.equal(validCheckoutConsent({...yes,[k]:false}),false);assert.equal(validCheckoutConsent({...yes,policyVersion:"old"}),false);assert.equal(validCheckoutConsent(null),false);assert.equal(consentMetadata(123)["metadata[orbi_consent_at]"],"123");});

import {contractPdf} from "../worker/contract-pdf.mjs";
test("confirmation PDF is private, deterministic and escapes untrusted text",async()=>{const row={session_id:"cs_test_abc",email:"a(b)@example.com",policy_version:POLICY_VERSION,consent_at:1000,created_at:2000,body:"(test) \\ £9.99\n"+("Terms text ".repeat(1000))};let query,args;const e={BILLING_DB:{prepare(q){query=q;return {bind(...v){args=v;return {first:async()=>args[1]==="owner"?row:null};}}}}};assert.equal(await confirmationRecord(e,"owner",row.session_id),row);assert.match(query,/session_id=\? AND uid=\?/);await assert.rejects(confirmationRecord(e,"other",row.session_id),x=>x.status===404);await assert.rejects(confirmationRecord(e,"owner","bad"),x=>x.status===400);const a=contractPdf(row),b=contractPdf(row);assert.deepEqual(a,b);const s=new TextDecoder().decode(a);assert.match(s,/^%PDF-1.4/);assert.match(s,/GBP 9.99/);assert.match(s,/\/Count [2-9]/);const at=Number(s.match(/startxref\n(\d+)/)[1]);assert.equal(s.slice(at,at+4),"xref");});
test("contract download routes require verified authentication and same-origin requests",async()=>{for(const path of ["/api/billing/confirmations","/api/billing/confirmation-pdf"]){assert.equal((await worker.fetch(request(path,{method:"POST",headers:{origin:"https://example.com"}}),env)).status,401);assert.equal((await worker.fetch(request(path,{method:"POST",headers:{origin:"https://evil.example"}}),env)).status,403);}});


test("wallet checkout stays card compatible and includes PayPal only after explicit activation",()=>{const e={STRIPE_PRICE_ID:"price_Test"};const f=elementCheckoutFields(e,{uid:"u"},"cus_test","https://example.com/");assert.equal(f["payment_method_types[0]"],"card");assert.equal(f["payment_method_types[1]"],undefined);assert.equal(f["metadata[orbi_wallets]"],"card-wallets-v1");const q=elementCheckoutFields({...e,STRIPE_PAYPAL_ENABLED:"true"},{uid:"u"},"cus_test","https://example.com/");assert.equal(q["payment_method_types[1]"],"paypal");assert.equal(q["metadata[orbi_wallets]"],"card-paypal-v1");});


test("live checkout requires explicit owner launch switch and enforced paywall",()=>{assert.equal(checkoutEnabled({STRIPE_MODE:"live",PAYWALL_MODE:"enforced",LEGAL_READY:"true"}),false);assert.equal(checkoutEnabled({STRIPE_MODE:"live",PAYWALL_MODE:"enforced",LIVE_CHECKOUT_ENABLED:"true"}),true);assert.equal(checkoutEnabled({STRIPE_MODE:"live",PAYWALL_MODE:"off",LIVE_CHECKOUT_ENABLED:"true"}),false);assert.equal(checkoutEnabled({STRIPE_MODE:"test",PAYWALL_MODE:"enforced"}),true);});


test("hosted wallet checkout retains subscription price and customer, and only trusts Stripe checkout URLs",()=>{const f=hostedCheckoutFields({STRIPE_PRICE_ID:"price_Test"},{uid:"u"},"cus_test","https://example.com/");assert.equal(f.ui_mode,"hosted");assert.equal(f.mode,"subscription");assert.equal(f.customer,"cus_test");assert.equal(f["line_items[0][price]"],"price_Test");assert.equal(f.return_url,undefined);assert.equal(f.success_url,"https://example.com/?billing=success&session_id={CHECKOUT_SESSION_ID}");assert.equal(safeCheckoutUrl("https://checkout.stripe.com/c/pay/cs_test_abc"),"https://checkout.stripe.com/c/pay/cs_test_abc");for(const bad of ["https://checkout.stripe.com.evil.test/c/pay/x","http://checkout.stripe.com/c/pay/x","https://checkout.stripe.com/other","https://evil@checkout.stripe.com/c/pay/x"])assert.equal(safeCheckoutUrl(bad),null);});


test("payment UI and authentication scripts are not cached by the browser or APK",async()=>{for(const p of ["/paywall.js","/paywall.css","/auth.js","/cloud.js"]){const r=await worker.fetch(request(p),env);assert.equal(r.status,200);assert.match(r.headers.get("cache-control"),/no-store/);}});

 test("all website hostnames default to public landing; app and billing return paths retain gated shell",async()=>{
 const mock={...env,ASSETS:{fetch:async req=>new Response(new URL(req.url).pathname==="/landing/"?"<html><body>PUBLIC LANDING</body></html>":'<html><body><script src="app-orbital-v21.js"></script></body></html>',{headers:{"content-type":"text/html"}})}};
 for(const host of ["orbitrading.org","orbitrading.amsmzk07.workers.dev","orbitrading-paywall-test.amsmzk07.workers.dev"]){
 const sandbox=host.includes("paywall-test");
 const resolved={...mock,STRIPE_MODE:sandbox?"test":"live",ORBI_ENVIRONMENT:sandbox?"sandbox":"production"};
 const root="https://"+host;const publicPage=await worker.fetch(new Request(root+"/"),resolved);assert.equal(publicPage.status,200);assert.match(await publicPage.text(),/PUBLIC LANDING/);
 for(const p of ["/workspace/","/?app=1","/?billing=success"]){const r=await worker.fetch(new Request(root+p),resolved);assert.equal(r.status,200);const body=await r.text();assert.match(body,/paywall\.js/);assert.doesNotMatch(body,/app-orbital-v21\.js|PUBLIC LANDING/);}}
 });

 test("public navigation assets revalidate, HEAD works, and old .html routes preserve queries",async()=>{
 const mock={...env,ASSETS:{fetch:async req=>new Response(req.method==="HEAD"?null:new URL(req.url).pathname==="/workspace/"?'<html><body><script src="app-orbital-v21.js"></script></body></html>':"public",{headers:{"content-type":"text/html","cache-control":"public, max-age=3600"}})}};
 const head=await worker.fetch(request("/workspace/",{method:"HEAD"}),mock);assert.equal(head.status,200);assert.equal(await head.text(),"");assert.match(head.headers.get("cache-control"),/no-store/);
 const old=await worker.fetch(request("/dashboard.html?view=review"),mock);assert.equal(old.status,308);assert.equal(old.headers.get("location"),"https://example.com/workspace/#dashboard-review");
 for(const [from,to] of [["/dashboard/","/workspace/#dashboard"],["/coding/","/workspace/#coding"],["/trading/?view=probability&from=demo","/workspace/?from=demo#trading-probability"],["/firms/index.html?billing=success","/workspace/?billing=success#firms"],["/workspace","/workspace/"]]){const r=await worker.fetch(request(from),mock);assert.equal(r.status,308,from);assert.equal(r.headers.get("location"),"https://example.com"+to,from);}
 for(const p of ["/","/demo/","/landing-orbit.js","/landing-orbit.css","/demo-shared.css","/demo/games.js","/theme-control.js","/theme-control.css","/orbital-v21.css","/workspace.css","/icons/icon-512.png","/icons/icon-wordmark.svg"]){const r=await worker.fetch(request(p),mock);assert.equal(r.status,200,p);assert.match(r.headers.get("cache-control"),/must-revalidate/,p);}
 for(const p of ["/app-orbital-v21.js","/data/coding.json","/src/sw.template.js.txt"]){assert.equal((await worker.fetch(request(p),mock)).status,403,p);}
 });

test("all twelve court figures remain public; premium bundles stay gated",async()=>{for(const v of "JQK")for(const s of "SHDC"){const p="/cards/court/"+v+s+".svg";assert.equal((await worker.fetch(request(p),env)).status,200,p)}assert.equal((await worker.fetch(request("/app-orbital-v21.js"),env)).status,403);});

test("explicit enabled mode preserves subscription gating",async()=>{
  assert.equal(checkoutEnabled({...env,PAYWALL_MODE:"enabled"}),true);
  assert.equal((await worker.fetch(request("/app-orbital-v21.js"),{...env,PAYWALL_MODE:"enabled"})).status,403);
});
test("disabled mode opens assets, stops new checkout and retains identity checks",async()=>{
  const free={...env,PAYWALL_MODE:"disabled",STRIPE_SECRET_KEY:undefined,BILLING_DB:undefined};
  assert.equal(checkoutEnabled(free),false);
  for(const p of ["/app-orbital-v21.js","/data/coding.json","/healthz"])assert.equal((await worker.fetch(request(p),free)).status,200,p);
  assert.equal((await worker.fetch(request("/api/billing/checkout",{method:"POST",headers:{origin:"https://example.com"}}),free)).status,503);
  assert.equal((await worker.fetch(request("/api/billing/session",{method:"POST",headers:{origin:"https://example.com"}}),free)).status,401);
  assert.equal((await worker.fetch(request("/api/billing/session",{method:"POST",headers:{origin:"https://evil.example"}}),free)).status,403);
});

test("retired glossary links redirect to the dashboard",async()=>{for(const path of ["/glossary","/glossary/","/glossary.html","/glossary/index.html"]){const r=await worker.fetch(request(path),env);assert.equal(r.status,308);assert.equal(r.headers.get("location"),"https://example.com/workspace/#dashboard");}});


test("malformed Firebase JSON values and signature encoding fail before key lookup",async()=>{
 const encode=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
 const header=encode({alg:"RS256",kid:"test"}),claims=encode({});
 const never=async()=>{throw Error("Unexpected key lookup")};
 for(const token of [encode(null)+"."+claims+".AA",header+"."+encode(null)+".AA",encode([])+"."+claims+".AA",header+"."+encode([])+".AA",header+"."+claims+".!",header+"."+claims+".A",header+"."+claims+"."]){await assert.rejects(verifyFirebase(token,never),e=>e.status===401,token);}
});

test("checkout lease release cannot remove a replacement lease",async()=>{
 const {acquireCheckoutLease,releaseCheckoutLease}=await import("../worker/billing.mjs");
 const rows=new Map();
 const env={BILLING_DB:{prepare(sql){return {bind(...args){return {async run(){let changes=0;const [uid,expires,at]=args;if(sql.startsWith("INSERT")){if(!rows.has(uid)||rows.get(uid)<=at){rows.set(uid,expires);changes=1;}}else{assert.match(sql,/WHERE uid=\? AND expires_at=\?/);if(rows.get(uid)===expires){rows.delete(uid);changes=1;}}return {meta:{changes}};}};}};}}};
 const first=await acquireCheckoutLease(env,"u",1000);
 await assert.rejects(acquireCheckoutLease(env,"u",2000),e=>e.status===409);
 const second=await acquireCheckoutLease(env,"u",first);
 assert.notEqual(first,second);
 await releaseCheckoutLease(env,"u",first);assert.equal(rows.get("u"),second);
 await releaseCheckoutLease(env,"u",second);assert.equal(rows.has("u"),false);
});
test("session maintenance is bounded and excludes unexpired tokens",async()=>{
 const {pruneExpiredSessions}=await import("../worker/billing.mjs");
 let query,values;
 const env={BILLING_DB:{prepare(q){query=q;return {bind(...args){values=args;return {run:async()=>({meta:{changes:1}})};}};}}};
 await pruneExpiredSessions(env,12345);
 assert.match(query,/expires_at<=\? ORDER BY expires_at LIMIT 256/);assert.deepEqual(values,[12345]);
});

test("production hosts reject sandbox billing and disabled access",async()=>{
 for(const host of ["orbitrading.org","orbitrading.amsmzk07.workers.dev"]){
   for(const bad of [env,{...env,STRIPE_MODE:"live",PAYWALL_MODE:"disabled"}]){
     for(const path of ["/healthz","/api/billing/preflight","/data/trading.json"])
       assert.equal((await worker.fetch(new Request("https://"+host+path),bad)).status,503);
   }
 }
});

test("expired sessions, provider errors, confirmed cancellation and logout preserve the intended access boundary",async()=>{
 const db=new DatabaseSync(":memory:");
 db.exec(readFileSync(new URL("../migrations/0001_billing.sql",import.meta.url),"utf8"));
 const billingDb={
   prepare(sql){return {bind(...args){const query=db.prepare(sql);return {
     first:async()=>query.get(...args),all:async()=>({results:query.all(...args)}),run:()=>query.run(...args)
   };}};},
   async batch(writes){db.exec("BEGIN");try{for(const write of writes)write.run();db.exec("COMMIT");}catch(e){db.exec("ROLLBACK");throw e;}}
 };
 const uid="subscriber",sessionToken="a".repeat(64);
 const hash=createHash("sha256").update(sessionToken).digest("hex"),at=Date.now(),expires=at+20000,checked=at-280000;
 db.prepare("INSERT INTO customers VALUES (?,?,?)").run(uid,"cus_subscriber",at);
 db.prepare("INSERT INTO entitlements VALUES (?,?,?,?)").run(uid,1,"active",checked);
 db.prepare("INSERT INTO sessions VALUES (?,?,?)").run(hash,uid,expires);

 const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
 const jwk={...publicKey.export({format:"jwk"}),kid:"billing-regression"};
 const encode=p=>Buffer.from(JSON.stringify(p)).toString("base64url");
 const time=Math.floor(at/1000);
 function token(sub){
   const signed=encode({alg:"RS256",kid:jwk.kid})+"."+encode({
     sub,aud:"trading-practice-aps",iss:"https://securetoken.google.com/trading-practice-aps",
     exp:time+1800,iat:time,auth_time:time,email_verified:true,firebase:{sign_in_provider:"password"}
   });
   return signed+"."+sign("RSA-SHA256",Buffer.from(signed),privateKey).toString("base64url");
 }
 let planAvailable=false,status="active";
 const original=globalThis.fetch;
 globalThis.fetch=async url=>{
   const parsed=new URL(url);
   if(parsed.hostname==="www.googleapis.com")return Response.json({keys:[jwk]});
   if(parsed.pathname.startsWith("/v1/prices/")){
     if(!planAvailable)return Response.json({error:{code:"resource_missing"}},{status:404});
     return Response.json({active:true,type:"recurring",livemode:false,currency:"gbp",unit_amount:999,recurring:{interval:"month",interval_count:1}});
   }
   if(parsed.pathname==="/v1/subscriptions")return Response.json({has_more:false,data:[{status,items:{data:[{price:{id:"price_Test"}}]}}]});
   throw Error("Unexpected provider request");
 };
 const configured={...env,BILLING_DB:billingDb};
 const cookie="__Host-orbi_session="+sessionToken;
 function post(path,opts={},sub=uid){return worker.fetch(request("/api/billing/"+path,{method:"POST",headers:{
   origin:"https://example.com",authorization:"Bearer "+token(sub),cookie
 }}),{...configured,...opts});}
 try{
   // Administrative APIs require a verified UID on the configured allowlist.
   // The second factor is covered by tests/admin-2fa.test.mjs; this checks the role boundary.
   const adminEnv={...configured,ADMIN_UIDS:JSON.stringify([uid]),ADMIN_2FA:"off"};
   const adminGet=(path,sub=uid,extra={})=>worker.fetch(request("/api/admin/"+path,{headers:{authorization:"Bearer "+token(sub),...extra}}),adminEnv);
   assert.equal((await worker.fetch(request("/api/admin/access"),adminEnv)).status,401);
   assert.equal((await adminGet("access","another-user")).status,403);
   assert.equal((await adminGet("summary","another-user")).status,403);
   for(const route of ["finance","analytics","content","question","operations","infrastructure","builds","usage","health-history","subscriber-practice","promotions","access-policies","roles","cohorts","campaigns"])assert.equal((await adminGet(route,"another-user")).status,403);
   assert.equal((await adminGet("analytics?days=999")).status,400);
   assert.equal((await adminGet("access",uid,{origin:"https://evil.example"})).status,403);
   const access=await adminGet("access");assert.equal(access.status,200);assert.deepEqual(await access.json(),{admin:true});
   assert.match(access.headers.get("cache-control"),/no-store/);
   const adminSummary=await adminGet("summary");assert.equal(adminSummary.status,200);const overview=await adminSummary.json();assert.equal(overview.billing.customers,1);assert.equal(overview.billing.active,1);assert.equal(overview.practice,null);
   const accountRequest=(sub,origin="https://example.com")=>worker.fetch(request("/api/admin/accounts",{method:"POST",headers:{origin,authorization:"Bearer "+token(sub),"content-type":"application/json"},body:JSON.stringify({uid})}),adminEnv);
   assert.equal((await accountRequest("another-user")).status,403);assert.equal((await accountRequest(uid,"https://evil.example")).status,403);
   const found=await accountRequest(uid);assert.equal(found.status,200);assert.equal((await found.json()).rows[0].uid,uid);
   assert.equal((await worker.fetch(request("/admin/"),configured)).status,404);
   const adminShell=await worker.fetch(request("/admin/"),adminEnv);assert.equal(adminShell.status,200);assert.match(await adminShell.text(),/admin-workspace/);
   // Owners and delegates with no Stripe account can access protected assets
   // even during a Stripe outage. Role revocation removes that access immediately.
   db.exec(readFileSync(new URL("../migrations/0010_admin_access.sql",import.meta.url),"utf8"));
   db.prepare("INSERT INTO admin_delegates VALUES (?,?)").run("delegate-only",at);
   const freeAdminEnv={ADMIN_UIDS:JSON.stringify(["owner-only"]),STRIPE_SECRET_KEY:undefined};
   const adminCookies={};
   for(const [id,role] of [["owner-only","owner"],["delegate-only","administrator"]]){
     const res=await post("session",freeAdminEnv,id);
     assert.equal(res.status,200,id);
     const state=await res.json();
     assert.equal(state.active,true);assert.equal(state.status,"administrator");assert.equal(state.adminRole,role);assert.equal(state.hasCustomer,false);assert.equal(state.paymentFormReady,false);
     const issued=res.headers.get("set-cookie").split(";")[0];adminCookies[id]=issued;
     assert.equal((await worker.fetch(request("/app-orbital-v21.js",{headers:{cookie:issued}}),{...configured,...freeAdminEnv})).status,200);
     assert.equal(db.prepare("SELECT uid FROM entitlements WHERE uid=?").get(id),undefined);
     assert.equal(db.prepare("SELECT uid FROM customers WHERE uid=?").get(id),undefined);
   }
   // Promotion codes change what customers pay, so only the owner may create or disable them.
   const promo=await worker.fetch(request("/api/admin/manage",{method:"POST",headers:{origin:"https://example.com",authorization:"Bearer "+token("delegate-only"),"content-type":"application/json"},body:JSON.stringify({action:"promotion-create",confirm:"CONFIRM",code:"FREEFOREVER",percent:100,duration:"forever"})}),{...configured,ADMIN_UIDS:JSON.stringify(["owner-only"]),ADMIN_2FA:"off"});
   assert.equal(promo.status,403);assert.equal((await promo.json()).error,"Owner permission required");
   db.prepare("DELETE FROM admin_delegates WHERE uid=?").run("delegate-only");
   assert.equal((await worker.fetch(request("/app-orbital-v21.js",{headers:{cookie:adminCookies["delegate-only"]}}),{...configured,...freeAdminEnv})).status,403);
   assert.equal((await worker.fetch(request("/app-orbital-v21.js",{headers:{cookie:adminCookies["owner-only"]}}),{...configured,...freeAdminEnv,ADMIN_UIDS:'["different-owner"]'})).status,403);
   assert.equal((await post("session",freeAdminEnv,"not-admin")).status,503);
   // The test helper rotates the original cookie, so restore the independent paid fixture.
   db.prepare("INSERT OR IGNORE INTO sessions VALUES (?,?,?)").run(hash,uid,expires);
   const failedPrice=await post("session");
   assert.equal(failedPrice.status,200);
   assert.equal(failedPrice.headers.get("set-cookie"),null);
   const pending=await failedPrice.json();
   assert.equal(pending.verificationPending,true);
   assert.equal(pending.sessionExpiresAt,Math.min(expires,checked+300000));
   assert.equal(db.prepare("SELECT checked_at FROM entitlements WHERE uid=?").get(uid).checked_at,checked);
   assert.equal((await post("session",{STRIPE_SECRET_KEY:"rk_live_wrong"})).status,200);
   assert.equal((await post("session",{BILLING_DB:undefined})).status,503);
   assert.equal((await post("session",{},"another-user")).status,503);
   assert.equal((await worker.fetch(request("/data/trading.json",{headers:{cookie}}),configured)).status,200);

   db.prepare("UPDATE sessions SET expires_at=? WHERE token_hash=?").run(at-1000,hash);
   assert.equal((await post("session")).status,503);
   db.prepare("UPDATE sessions SET expires_at=? WHERE token_hash=?").run(expires,hash);
   planAvailable=true;
   const recovered=await post("session");
   assert.equal(recovered.status,200);
   assert.equal((await recovered.json()).active,true);
   assert.match(recovered.headers.get("set-cookie"),/__Host-orbi_session=[a-f0-9]{64}/);
   assert.equal(db.prepare("SELECT 1 FROM sessions WHERE token_hash=?").get(hash),undefined);

   db.prepare("INSERT INTO sessions VALUES (?,?,?)").run(hash,uid,expires);
   status="canceled";
   const cancelled=await post("session");
   assert.equal((await cancelled.json()).active,false);
   assert.match(cancelled.headers.get("set-cookie"),/Max-Age=0/);
   planAvailable=false;
   assert.equal((await post("session")).status,503);
   assert.equal((await worker.fetch(request("/data/trading.json",{headers:{cookie}}),configured)).status,403);

   db.prepare("INSERT INTO sessions VALUES (?,?,?)").run(hash,uid,expires);
   const loggedOut=await post("logout",{STRIPE_SECRET_KEY:undefined});
   assert.equal(loggedOut.status,200);
   assert.match(loggedOut.headers.get("set-cookie"),/Max-Age=0/);
   assert.equal(db.prepare("SELECT 1 FROM sessions WHERE token_hash=?").get(hash),undefined);
 }finally{globalThis.fetch=original;db.close();}
});

test("oversized webhook body is rejected before signature verification",async()=>{
 const options={method:"POST",headers:{"stripe-signature":"example"},body:"x".repeat(1000001)};
 assert.equal((await worker.fetch(request("/api/billing/webhook",options),env)).status,413);
});

test("both checkout modes allow Stripe-validated promotion codes without changing the trusted plan",()=>{const e={STRIPE_PRICE_ID:"price_Test"};for(const make of [elementCheckoutFields,hostedCheckoutFields]){const f=make(e,{uid:"u"},"cus_test","https://example.com/");assert.equal(f.allow_promotion_codes,"true");assert.equal(f["line_items[0][price]"],"price_Test");assert.equal(f["discounts[0][coupon]"],undefined);}});

test("Microsoft publisher-domain proof is public, exact and independent of billing",async()=>{
 const p="/.well-known/microsoft-identity-association.json";
 const proofEnv={ORBI_ENVIRONMENT:"production",PAYWALL_MODE:"enforced"};
 const get=method=>worker.fetch(new Request("https://orbitrading.org"+p,{method}),proofEnv);
 const r=await get("GET");assert.equal(r.status,200);assert.equal(r.headers.get("content-type"),"application/json");assert.equal(r.headers.get("cache-control"),"no-store");
 assert.deepEqual(await r.json(),{associatedApplications:[{applicationId:"4341778c-a0a2-45c7-a309-b6475285a719"}]});
 const head=await get("HEAD");assert.equal(head.status,200);assert.equal(await head.text(),"");
 const post=await get("POST");assert.equal(post.status,405);assert.equal(post.headers.get("allow"),"GET, HEAD");
 assert.equal((await worker.fetch(request("/.well-known/unrelated.json"),env)).status,403);
});

 test("India uses only the server-detected country and its dedicated Managed Payments price",async()=>{
 const {checkoutRegion,checkoutPriceId,managedCheckoutFields,configuredPrices}=await import("../worker/billing.mjs");
 const e={STRIPE_MODE:"live",STRIPE_PRICE_ID:"price_GBP",STRIPE_INDIA_PRICE_ID:"price_INR"};
 const india={cf:{country:"IN"}},uk={cf:{country:"GB"}},us={cf:{country:"US"}},fr={cf:{country:"FR"}};
 assert.equal(checkoutRegion(e,india,{}),"managed");assert.equal(checkoutPriceId(e,india),"price_INR");
 assert.equal(checkoutRegion(e,uk,{region:"managed"}),"uk");assert.equal(checkoutPriceId(e,uk),"price_GBP");
 assert.equal(checkoutRegion(e,us,{}),"managed");assert.equal(checkoutPriceId(e,us),"price_GBP");assert.equal(checkoutRegion(e,fr,{}),null);
 assert.equal(checkoutRegion({...e,STRIPE_INDIA_PRICE_ID:undefined},india,{}),null);
 const f=managedCheckoutFields(e,{uid:"u"},"cus_Test","https://example.com/",3,"dark",checkoutPriceId(e,india));
 assert.equal(f["line_items[0][price]"],"price_INR");assert.equal(f["metadata[orbi_price]"],"price_INR");assert.equal(f["managed_payments[enabled]"],"true");
 const sub={customer:"cus_Test",status:"active",items:{data:[{price:{id:"price_INR"}}]}};
 assert.equal(subscriptionState([sub],configuredPrices(e)).active,true);assert.equal(ownedPlan([sub],"cus_Test",configuredPrices(e)).subscription,sub);
 assert.equal(subscriptionState([{...sub,items:{data:[{price:{id:"price_Unknown"}}]}}],configuredPrices(e)).active,false);
 });

test("live preflight accepts the current positive GBP monthly price instead of a hard-coded 999",async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async()=>Response.json({active:true,type:"recurring",livemode:true,currency:"gbp",unit_amount:699,recurring:{interval:"month",interval_count:1}});
 try{const e={...env,ORBI_ENVIRONMENT:"production",STRIPE_MODE:"live",STRIPE_SECRET_KEY:"sk_live_fake",STRIPE_PUBLISHABLE_KEY:"pk_live_fake",LIVE_CHECKOUT_ENABLED:"true",BILLING_DB:{prepare(){return {bind(){return {first:async()=>({ok:1})}}}}}};const r=await worker.fetch(request("/api/billing/preflight"),e);assert.equal(r.status,200);assert.equal((await r.json()).ready,true);}finally{globalThis.fetch=original;}
});
