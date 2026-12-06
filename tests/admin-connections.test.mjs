import test from "node:test";
import assert from "node:assert/strict";
import {connectionReport,tursoStatus,checkResend,checkCloudflare,checkGitHub} from "../worker/admin-connections.mjs";
import {stripeLive,stripeProblem,listAll} from "../worker/admin-stripe.mjs";

const response=(status,body,headers={})=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json",...headers}});

test("connection report names missing secrets instead of failing silently",async()=>{
  const env={BILLING_DB:{prepare:()=>({first:async()=>({ok:1})})},STRIPE_MODE:"live",STRIPE_PRICE_ID:"price_X",STRIPE_SECRET_KEY:"rk_live_x",STRIPE_WEBHOOK_SECRET:"whsec_x",
    TRACKER_ADMIN:{fetch:async req=>new URL(req.url).pathname.endsWith("service-health")?response(200,{backend:"d1",fallbackConfigured:false,missingSecrets:["TURSO_AUTH_TOKEN"]}):response(200,{})}};
  const fetcher=async url=>String(url).includes("googleapis")?response(200,{keys:[{kid:"a"}]}):String(url).includes("github")?response(403,{},{"x-ratelimit-remaining":"0"}):response(500,{});
  const list=async()=>({id:"price_X",active:true,livemode:true});
  const r=await connectionReport(env,{issues:[],list,lastWebhook:Date.now()-7200000,fetcher});
  const by=Object.fromEntries(r.checks.map(c=>[c.name,c]));
  assert.equal(by["Stripe"].state,"working");assert.match(by["Stripe"].detail,/restricted key/);
  assert.equal(by["Stripe webhooks"].state,"working");
  assert.equal(by["Cloudflare analytics"].state,"missing");assert.deepEqual(by["Cloudflare analytics"].secrets,["CF_ANALYTICS_TOKEN","CF_ANALYTICS_ACCOUNT_ID"]);
  assert.equal(by["Resend email"].state,"missing");
  assert.equal(by["Turso (tracker recovery database)"].state,"missing");assert.match(by["Turso (tracker recovery database)"].detail,/TURSO_AUTH_TOKEN/);
  assert.equal(by["GitHub"].state,"missing");assert.match(by["GitHub"].detail,/rate limit/);assert.deepEqual(by["GitHub"].secrets,["GITHUB_TOKEN"]);
  assert.equal(by["Firebase sign-in"].state,"working");
  assert.equal(r.summary.total,9);
  assert.ok(!JSON.stringify(r).includes("rk_live_x")&&!JSON.stringify(r).includes("whsec_x"));
});

test("Stripe and Turso failures carry the reason",async()=>{
  const env={STRIPE_MODE:"live",STRIPE_PRICE_ID:"price_X",STRIPE_SECRET_KEY:"rk_live_x",STRIPE_WEBHOOK_SECRET:"whsec_x"};
  const denied=async()=>{throw Object.assign(Error("no"),{billingReason:"permission_denied"});};
  const r=await connectionReport(env,{issues:[],list:denied,lastWebhook:null,storage:null,fetcher:async()=>response(200,{keys:[1]})});
  const stripe=r.checks.find(c=>c.name==="Stripe");assert.equal(stripe.state,"error");assert.match(stripe.detail,/Prices: Read permission/);
  assert.equal(tursoStatus({fallbackConfigured:true,fallbackReachable:false,fallbackError:"Turso rejected TURSO_AUTH_TOKEN"}).state,"error");
  assert.equal(tursoStatus({fallbackConfigured:true,fallbackReachable:true,fallbackSnapshotReady:true,fallbackAgeMs:3600000,backend:"d1"}).state,"working");
  assert.equal(tursoStatus({fallbackConfigured:true,fallbackReachable:true,fallbackSnapshotReady:true,fallbackAgeMs:40*3600000,backend:"d1"}).state,"partial");
});

test("Resend, Cloudflare and GitHub checks interpret provider answers",async()=>{
  const db={prepare:()=>({first:async()=>({pending:0,failing:0,last:null})})};
  assert.equal((await checkResend({RESEND_API_KEY:"re_x",BILLING_DB:db},async()=>response(200,{data:[{name:"orbitrading.org",status:"verified"}]}))).state,"working");
  assert.equal((await checkResend({RESEND_API_KEY:"re_x",BILLING_DB:db},async()=>response(401,{name:"restricted_api_key"}))).state,"working");
  assert.equal((await checkResend({RESEND_API_KEY:"re_x",BILLING_DB:db},async()=>response(401,{name:"validation_error"}))).state,"error");
  assert.equal((await checkResend({RESEND_API_KEY:"re_x",BILLING_DB:db},async()=>response(200,{data:[{name:"orbitrading.org",status:"pending"}]}))).state,"partial");
  const account="a".repeat(32);
  assert.equal((await checkCloudflare({CF_ANALYTICS_TOKEN:"t",CF_ANALYTICS_ACCOUNT_ID:account},async url=>String(url).includes("graphql")?response(200,{data:{}}):response(200,{success:true,result:{status:"active"}}))).state,"working");
  assert.equal((await checkCloudflare({CF_ANALYTICS_TOKEN:"t",CF_ANALYTICS_ACCOUNT_ID:account},async()=>response(401,{success:false}))).state,"error");
  const seen=[];const gh=await checkGitHub({GITHUB_TOKEN:"ghp_x"},async(url,opts)=>{seen.push(opts.headers.Authorization);return response(200,String(url).includes("runs")?{workflow_runs:[{id:1,name:"Build",run_number:7,status:"completed",conclusion:"success"}]}:{tag_name:"v1"});});
  assert.equal(gh.state,"working");assert.equal(seen[0],"Bearer ghp_x");
  const invalid=await checkGitHub({GITHUB_TOKEN:"invalid_fixture"},async()=>response(401,{}));
  assert.equal(invalid.state,"error");assert.match(invalid.detail,/GitHub rejected GITHUB_TOKEN/);assert.ok(!JSON.stringify(invalid).includes("invalid_fixture"));
});

test("live Stripe reports page through lists and map records",async()=>{
  const calls=[];const list=async path=>{calls.push(path);
    if(path.startsWith("coupons?"))return path.includes("starting_after")?{data:[{id:"c2",percent_off:10,duration:"forever",valid:false}],has_more:false}:{data:[{id:"c1",name:"RV50",percent_off:50,duration:"once",valid:true,times_redeemed:0}],has_more:true};
    if(path.startsWith("subscriptions?"))return {data:[{id:"sub_1",status:"trialing",trial_end:10,customer:{id:"cus_1",email:"a@example.invalid"},items:{data:[{price:{id:"price_X",unit_amount:999,currency:"gbp",recurring:{interval:"month"}},current_period_end:20}]}}],has_more:false};
    if(path.startsWith("products?"))return {data:[{id:"prod_1",name:"Premium"},{id:"prod_2",name:"Old"}]};
    if(path.startsWith("prices?"))return {data:[{id:"price_X",product:"prod_1",unit_amount:999,currency:"gbp",type:"recurring",recurring:{interval:"month",interval_count:1},currency_options:{gbp:{},usd:{}}}]};
    if(path.startsWith("charges"))throw Object.assign(Error("no"),{billingReason:"permission_denied"});
    return {data:[]};};
  const coupons=await stripeLive(list,"coupons");assert.equal(coupons.coupons.length,2);assert.equal(coupons.coupons[0].valid,true);assert.ok(calls.some(c=>c.includes("starting_after=c1")));
  const subs=await stripeLive(list,"subscriptions",{price:"price_X"});assert.equal(subs.counts.trialing,1);assert.equal(subs.subscriptions[0].periodEnd,20);assert.equal(subs.subscriptions[0].customer.email,"a@example.invalid");
  const cat=await stripeLive(list,"catalogue",{price:"price_X"});assert.equal(cat.prices[0].configured,true);assert.equal(cat.prices[0].currencies,2);assert.equal(cat.prices[0].productName,"Premium");
  const pay=await stripeLive(list,"payments");assert.match(pay.chargesError,/Charges: Read permission/);assert.equal(pay.invoicesError,null);
  assert.match(stripeProblem({billingReason:"invalid_key"},"coupons"),/STRIPE_SECRET_KEY/);
  const capped=await listAll(async()=>({data:[{id:"x"}],has_more:true}),"coupons",{},2);assert.equal(capped.partial,true);assert.equal(capped.rows.length,2);
});

test("Turso failures are explained without leaking credentials",async()=>{
  const {tursoProblem}=await import("../tracker/service-health.mjs");
  assert.match(tursoProblem(Error("SERVER_ERROR: 401 Unauthorized")),/TURSO_AUTH_TOKEN/);
  assert.match(tursoProblem(Error("Invalid Turso endpoint")),/TURSO_DATABASE_URL/);
  assert.match(tursoProblem(Error("Cannot find module '@libsql/client/web'")),/Redeploy the tracker Worker/);
  assert.doesNotMatch(tursoProblem(Error("weird eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9 failure")),/eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9/);
});
