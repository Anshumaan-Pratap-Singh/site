import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/billing.mjs";
import {platformAdminSnapshot,platformAdminPage} from "../worker/platform-admin.mjs";
const env={PAYWALL_MODE:"enforced",STRIPE_MODE:"test",ADMIN_UIDS:'["admin-user"]'};
const req=(path,options)=>new Request("https://example.com"+path,options);
test("admin endpoints fail closed without a verified bearer identity",async()=>{
  for(const path of ["/api/admin/access","/api/admin/overview"]){
    assert.equal((await worker.fetch(req(path),env)).status,401);
    assert.equal((await worker.fetch(req(path,{headers:{authorization:"Bearer invalid"}}),env)).status,401);
    assert.equal((await worker.fetch(req(path,{headers:{origin:"https://other.example"}}),env)).status,403);
    assert.equal((await worker.fetch(req(path,{method:"POST"}),env)).status,405);
  }
  assert.equal((await worker.fetch(req("/api/admin/unknown"),env)).status,404);
  assert.equal((await worker.fetch(req("/admin/"),{...env,ADMIN_UIDS:"invalid"})).status,404);
});
test("admin bootstrap does not expose credentials or the UID allowlist",async()=>{
  const res=await worker.fetch(req("/admin/"),env);
  assert.equal(res.status,200);assert.match(res.headers.get("cache-control"),/no-store/);
  const html=await res.text();assert.doesNotMatch(html,/admin-user|ADMIN_UIDS/);assert.match(html,/id="admin-workspace" hidden/);
  assert.match(html,/landing-orbit/);assert.match(html,/Admin/i);
  const script=await platformAdminPage("/admin/view.js","GET").text();new Function(script);
});
test("missing bindings and broken aggregates are unavailable rather than zero",async()=>{
  const s=await platformAdminSnapshot({},{});assert.equal(s.billing.customers,null);assert.equal(s.recruitment,null);assert.equal(s.system.billingDatabase,false);
  const good=await platformAdminSnapshot({BILLING_DB:{prepare:()=>({bind:()=>({first:async()=>({n:3})})})},TRACKER_ADMIN:{fetch:async()=>Response.json({firms:4,secret:"hidden",cron:{stale:false,succeeded:1}})}},{billingReady:true,checkoutReady:true,paywall:"enforced"});
  assert.equal(good.billing.customers,3);assert.equal(good.recruitment.firms,4);assert.equal(good.recruitment.secret,undefined);assert.equal(good.system.billingDatabase,true);
});
