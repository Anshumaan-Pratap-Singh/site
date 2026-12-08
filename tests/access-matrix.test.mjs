// One table for every kind of visitor: who the gateway lets into the paid workspace assets.
// Access is decided on the server from the session row, the entitlement row, the access policy
// and the administrator role. Nothing the browser sends other than the session cookie matters.
import {createHash} from "node:crypto";
import {readFileSync, readdirSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/billing.mjs";

const DAY=86400000;
function database(){
 const db=new DatabaseSync(":memory:");
 const dir=new URL("../migrations/",import.meta.url);
 for(const file of readdirSync(dir).filter(f=>f.endsWith(".sql")).sort())db.exec(readFileSync(new URL(file,dir),"utf8"));
 return {db,d1:{
  prepare(sql){return {bind(...args){const q=db.prepare(sql);return {first:async()=>q.get(...args)??null,all:async()=>({results:q.all(...args)}),run:async()=>q.run(...args)};}};},
  async batch(writes){for(const w of writes)await w.run();}
 }};
}
const cookieFor=name=>createHash("sha256").update("cookie:"+name).digest("hex");
const digest=token=>createHash("sha256").update(token).digest("hex");

test("the paid workspace opens only for active, trialling, complimentary and administrator sessions",async()=>{
 const {db,d1}=database(),at=Date.now();
 const env={PAYWALL_MODE:"enforced",STRIPE_MODE:"test",STRIPE_PRICE_ID:"price_Test",STRIPE_SECRET_KEY:"sk_test_fake",STRIPE_WEBHOOK_SECRET:"whsec_fake",
  BILLING_DB:d1,ADMIN_UIDS:JSON.stringify(["admin-paid","admin-free"]),
  ASSETS:{fetch:async()=>new Response("asset",{headers:{"content-type":"text/javascript"}})}};
 const session=(uid,expires=at+DAY)=>db.prepare("INSERT INTO sessions VALUES (?,?,?)").run(digest(cookieFor(uid)),uid,expires);
 const entitlement=(uid,active,status,checked=at)=>db.prepare("INSERT INTO entitlements VALUES (?,?,?,?)").run(uid,active,status,checked);
 const policy=(uid,kind,expires)=>db.prepare("INSERT INTO admin_access_policy VALUES (?,?,?,?,?)").run(uid,kind,expires,"test",at);

 // [who, expected status for a paid asset]
 const cases=[
  ["signed-out",403],            // no cookie at all
  ["new-account",403],           // signed in, never subscribed: session row but no entitlement
  ["non-subscriber",403],        // entitlement row says inactive, status none
  ["active",200],
  ["trialing",200],
  ["expired",403],               // subscription lapsed (past_due / unpaid)
  ["cancelled",403],
  ["stale-check",403],           // was active, but not re-verified with Stripe inside the allowed window
  ["session-expired",403],       // active subscriber whose server session has run out
  ["complimentary",200],
  ["complimentary-ended",403],
  ["suspended-subscriber",403],  // paying, but suspended by an administrator
  ["admin-paid",200],
  ["admin-free",200],            // administrator with no subscription
  ["delegate",200],              // delegated administrator with no subscription
  ["former-admin",403]           // has a session, is neither owner nor delegate, no subscription
 ];
 for(const [uid] of cases.slice(1))session(uid,uid==="session-expired"?at-1000:at+DAY);
 entitlement("non-subscriber",0,"none");
 entitlement("active",1,"active");
 entitlement("trialing",1,"trialing");
 entitlement("expired",0,"past_due");
 entitlement("cancelled",0,"canceled");
 entitlement("stale-check",1,"active",at-30*DAY);
 entitlement("session-expired",1,"active");
 entitlement("suspended-subscriber",1,"active");
 entitlement("admin-paid",1,"active");
 policy("complimentary","complimentary",at+DAY);
 policy("complimentary-ended","complimentary",at-1000);
 policy("suspended-subscriber","suspended",at+DAY);
 db.prepare("INSERT INTO admin_delegates VALUES (?,?)").run("delegate",at);

 const paid=["/app-orbital-v21.js","/data/trading.json","/sections/tracker.js","/api/coding/"+"a".repeat(64)+"/top-of-book/question"];
 for(const [uid,expected] of cases){
  const headers=uid==="signed-out"?{}:{cookie:"__Host-orbi_session="+cookieFor(uid)};
  for(const path of paid){
   const res=await worker.fetch(new Request("https://example.com"+path,{headers}),env);
   // The coding route answers 404/409/503 for an unknown bank once access is granted; only the gate matters here.
   if(expected===403)assert.equal(res.status,403,uid+" must not open "+path);
   else assert.notEqual(res.status,403,uid+" must open "+path);
  }
  // The public shell and sign-in assets stay reachable for everyone.
  assert.equal((await worker.fetch(new Request("https://example.com/paywall.js",{headers}),env)).status,200,uid+" paywall.js");
 }
 // A forged or guessed cookie that matches no stored session is refused.
 const forged=await worker.fetch(new Request("https://example.com/app-orbital-v21.js",{headers:{cookie:"__Host-orbi_session="+"f".repeat(64)}}),env);
 assert.equal(forged.status,403);
 // The administrator API needs a verified sign-in token, never the session cookie alone.
 const views=["access","summary","finance","analytics","content","question","operations","infrastructure","builds","usage","health-history","subscriber-practice","promotions","access-policies","roles","cohorts","campaigns","checkout-funnel","practice-presets","connections","stripe-live","markets"];
 for(const uid of ["admin-paid","active","signed-out"])for(const view of views){
  const res=await worker.fetch(new Request("https://example.com/api/admin/"+view,{headers:{cookie:"__Host-orbi_session="+cookieFor(uid),origin:"https://example.com"}}),env);
  assert.equal(res.status,401,uid+" admin "+view+" without a token");
 }
 for(const view of ["accounts","manage"]){
  const res=await worker.fetch(new Request("https://example.com/api/admin/"+view,{method:"POST",body:"{}",headers:{cookie:"__Host-orbi_session="+cookieFor("admin-paid"),origin:"https://example.com","content-type":"application/json"}}),env);
  assert.equal(res.status,401,"admin "+view+" without a token");
  const cross=await worker.fetch(new Request("https://example.com/api/admin/"+view,{method:"POST",body:"{}",headers:{origin:"https://evil.example","content-type":"application/json"}}),env);
  assert.equal(cross.status,403,"admin "+view+" cross-origin");
 }
});
