import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import test from "node:test";
import assert from "node:assert/strict";
import {elementCheckoutFields,hostedCheckoutFields,subscriptionState,trialDaysFor,TRIAL_DAYS,checkTrialSubscription,trialCardKey} from "../worker/billing.mjs";

const env={STRIPE_MODE:"live",STRIPE_PRICE_ID:"price_Test",STRIPE_SECRET_KEY:"rk_live_fake"};
const user={uid:"u1"};

test("trial is offered once per account",()=>{
  const sub=status=>({status,items:{data:[{price:{id:"price_Test"}}]}});
  assert.equal(TRIAL_DAYS,3);
  assert.equal(trialDaysFor(subscriptionState([],"price_Test")),3);
  assert.equal(trialDaysFor(subscriptionState([sub("canceled")],"price_Test")),0);
  assert.equal(trialDaysFor(subscriptionState([sub("incomplete_expired")],"price_Test")),0);
  assert.equal(trialDaysFor({active:false,status:"none",existing:false,ever:false}),3);
});

test("checkout carries the trial and marks sessions so non-trial sessions are not reused",()=>{
  const withTrial=elementCheckoutFields(env,user,"cus_1","https://orbitrading.org/dashboard/",3);
  assert.equal(withTrial["subscription_data[trial_period_days]"],"3");
  assert.equal(withTrial["subscription_data[trial_settings][end_behavior][missing_payment_method]"],"cancel");
  assert.equal(withTrial.payment_method_collection,undefined);
  assert.equal(withTrial["metadata[orbi_trial]"],"3");
  assert.equal(withTrial["subscription_data[metadata][orbi_trial]"],"3");
  const none=elementCheckoutFields(env,user,"cus_1","https://orbitrading.org/dashboard/");
  assert.equal(none["subscription_data[trial_period_days]"],undefined);
  assert.equal(none["metadata[orbi_trial]"],"0");
  const hosted=hostedCheckoutFields(env,user,"cus_1","https://orbitrading.org/dashboard/",3);
  assert.equal(hosted["subscription_data[trial_period_days]"],"3");
  assert.equal(hosted.return_url,undefined);
});

test("card keys are one-way and stable across customers",async()=>{
  const a=await trialCardKey({type:"card",card:{fingerprint:"fpX"}});
  assert.equal(a,await trialCardKey({type:"card",card:{fingerprint:"fpX"}}));
  assert.notEqual(a,await trialCardKey({type:"card",card:{fingerprint:"fpY"}}));
  assert.doesNotMatch(a,/fpX/);
  assert.equal(await trialCardKey({type:"card",card:{}}),null);
  assert.ok(await trialCardKey({type:"paypal",paypal:{payer_id:"P1"}}));
});

function database(){
  const db=new DatabaseSync(":memory:");
  for(const f of ["0001_billing.sql","0004_trial_cards.sql"])db.exec(readFileSync(new URL("../migrations/"+f,import.meta.url),"utf8"));
  return {db,BILLING_DB:{prepare(sql){return {bind(...args){const q=db.prepare(sql);return {first:async()=>q.get(...args),run:async()=>q.run(...args)};}};}}};
}

function fakeStripe(subs,methods){
  const calls=[];
  globalThis.fetch=async(url,options={})=>{
    const path=String(url).replace("https://api.stripe.com/v1/","");
    calls.push({path,method:options.method||"GET",body:options.body?String(options.body):"",idem:options.headers?.["idempotency-key"]});
    let m;
    if((m=path.match(/^subscriptions\/(sub_\w+)$/))){
      if(options.method==="POST"){subs[m[1]].status="active";return Response.json(subs[m[1]]);}
      return Response.json(subs[m[1]]);
    }
    if((m=path.match(/^payment_methods\/(pm_\w+)$/)))return Response.json(methods[m[1]]);
    if((m=path.match(/^customers\/(cus_\w+)$/)))return Response.json({id:m[1],invoice_settings:{default_payment_method:null}});
    return Response.json({error:{code:"resource_missing"}},{status:404});
  };
  return calls;
}

test("a card that already had a trial ends the new trial immediately; the first card keeps its trial",async()=>{
  const original=globalThis.fetch,{db,BILLING_DB}=database();
  db.prepare("INSERT INTO customers VALUES (?,?,?)").run("first","cus_a",1);
  db.prepare("INSERT INTO customers VALUES (?,?,?)").run("second","cus_b",1);
  const meta={orbi_trial:"3"};
  const subs={
    sub_1:{object:"subscription",id:"sub_1",status:"trialing",customer:"cus_a",default_payment_method:"pm_1",metadata:meta},
    sub_2:{object:"subscription",id:"sub_2",status:"trialing",customer:"cus_b",default_payment_method:"pm_2",metadata:meta},
  };
  const methods={pm_1:{id:"pm_1",customer:"cus_a",type:"card",card:{fingerprint:"same"}},pm_2:{id:"pm_2",customer:"cus_b",type:"card",card:{fingerprint:"same"}}};
  const calls=fakeStripe(subs,methods),e={...env,BILLING_DB};
  try{
    assert.equal(await checkTrialSubscription(e,{...subs.sub_1}),"allowed");
    assert.equal(await checkTrialSubscription(e,{...subs.sub_1}),"seen");
    assert.equal(await checkTrialSubscription(e,{...subs.sub_2}),"ended");
    const end=calls.find(c=>c.method==="POST"&&c.path==="subscriptions/sub_2");
    assert.ok(end,"trial end request sent");
    assert.match(end.body,/trial_end=now/);
    assert.match(end.body,/proration_behavior=none/);
    assert.equal(end.idem,"orbi-trial-end-sub_2");
    assert.equal(calls.some(c=>c.method==="POST"&&c.path==="subscriptions/sub_1"),false);
    const rows=db.prepare("SELECT card_hash,subscription,uid FROM trial_cards").all();
    assert.equal(rows.length,1);assert.equal(rows[0].subscription,"sub_1");assert.equal(rows[0].uid,"first");
    assert.doesNotMatch(rows[0].card_hash,/same/);
    // After the trial was ended Stripe reports the subscription as active: nothing more happens.
    assert.equal(await checkTrialSubscription(e,{...subs.sub_2,status:"trialing"}),"skip");
  }finally{globalThis.fetch=original;}
});

test("unidentifiable cards get no trial, non-trial and missing-card subscriptions are left alone",async()=>{
  const original=globalThis.fetch,{BILLING_DB}=database();
  const meta={orbi_trial:"3"};
  const subs={
    sub_3:{object:"subscription",id:"sub_3",status:"trialing",customer:"cus_c",default_payment_method:"pm_3",metadata:meta},
    sub_4:{object:"subscription",id:"sub_4",status:"trialing",customer:"cus_d",default_payment_method:null,metadata:meta},
  };
  const methods={pm_3:{id:"pm_3",customer:"cus_c",type:"card",card:{}}};
  const calls=fakeStripe(subs,methods),e={...env,BILLING_DB};
  try{
    assert.equal(await checkTrialSubscription(e,subs.sub_3),"ended");
    assert.equal(await checkTrialSubscription(e,subs.sub_4),"pending");
    assert.equal(calls.some(c=>c.method==="POST"&&c.path==="subscriptions/sub_4"),false);
    const before=calls.length;
    assert.equal(await checkTrialSubscription(e,{object:"subscription",id:"sub_5",status:"active",metadata:meta}),"skip");
    assert.equal(await checkTrialSubscription(e,{object:"subscription",id:"sub_6",status:"trialing",metadata:{orbi_trial:"0"}}),"skip");
    assert.equal(calls.length,before);
  }finally{globalThis.fetch=original;}
});

test("trial card check skips subscriptions that are not trialing or have no trial",async()=>{
  assert.equal(await checkTrialSubscription({...env,BILLING_DB:null},{object:"subscription",id:"sub_1",status:"active",metadata:{orbi_trial:"3"}}),"skip");
  assert.equal(await checkTrialSubscription({...env,BILLING_DB:null},{object:"subscription",id:"sub_1",status:"trialing",metadata:{orbi_trial:"0"}}),"skip");
});

test("Managed Payments: country routing and checkout fields",async()=>{
  const {checkoutRegion,managedCheckoutFields,MANAGED_COUNTRIES}=await import("../worker/billing.mjs");
  const live={STRIPE_MODE:"live"},req=c=>({cf:{country:c}});
  assert.equal(checkoutRegion(live,req("GB"),{}),"uk");
  assert.equal(checkoutRegion(live,req("US"),{region:"uk"}),"managed");
  for(const c of ["IN","DE","FR","IE","TR","SA","TH","ZA","RU"])assert.equal(checkoutRegion(live,req(c),{}),null,c);
  assert.equal(checkoutRegion({STRIPE_MODE:"test"},req("GB"),{region:"managed"}),"managed");
  assert.equal(checkoutRegion({STRIPE_MODE:"test"},req("US"),{}),"uk");
  assert.equal(MANAGED_COUNTRIES.size,16);
  assert.ok(MANAGED_COUNTRIES.has("IN"));
  assert.equal(checkoutRegion({...live,STRIPE_INDIA_PRICE_ID:"price_India"},req("IN"),{}),"managed");
  assert.equal(checkoutRegion({...live,STRIPE_INDIA_PRICE_ID:"price_India"},req("GB"),{region:"managed"}),"uk");
  const f=managedCheckoutFields(env,user,"cus_1","https://orbitrading.org/dashboard/",3,"light");
  assert.equal(f["managed_payments[enabled]"],"true");assert.equal(f.ui_mode,"embedded_page");
  assert.equal(f["subscription_data[trial_period_days]"],"3");assert.equal(f["metadata[orbi_trial]"],"3");
  for(const k of Object.keys(f))assert.ok(!/payment_method_types|payment_method_options|automatic_tax|payment_method_collection|tax_id_collection/.test(k),k);
  assert.equal(f["branding_settings[background_color]"],"#ffffff");
});
