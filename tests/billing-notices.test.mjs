import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import test from "node:test";
import assert from "node:assert/strict";
import {subscriptionNotices,coolingOffOffer,coolingOffCancel,sendRenewalReminders,sendEarlyAnnualReminders,runNotifications,deleteAccountRecords} from "../worker/billing.mjs";
import {proRataRefund,cancellationText,endedText,coolingOffText,refundText,renewalReminderText,DAY} from "../worker/notices.mjs";

const KEY="re_test_fake",PRICE="price_Test";
function database(){
  const db=new DatabaseSync(":memory:");
  for(const f of ["0001_billing","0002_contract_confirmations","0003_rankings","0004_trial_cards","0005_trial_reminders","0006_subscription_notices","0013_annual_renewal_notices"])db.exec(readFileSync(new URL("../migrations/"+f+".sql",import.meta.url),"utf8"));
  db.prepare("INSERT INTO customers(uid,stripe_customer,updated_at) VALUES('u1','cus_1',0)").run();
  const bound=(sql,args)=>{const q=db.prepare(sql);return {first:async()=>q.get(...args),run:async()=>q.run(...args),all:async()=>({results:q.all(...args)})};};
  return {db,BILLING_DB:{prepare(sql){return {...bound(sql,[]),bind:(...args)=>bound(sql,args)};},batch:async list=>{for(const s of list)await s.run();}}};
}
const envFor=BILLING_DB=>({BILLING_DB,RESEND_API_KEY:KEY,STRIPE_MODE:"live",STRIPE_PRICE_ID:PRICE,STRIPE_SECRET_KEY:"rk_live_fake"});
function resend(){const sent=[];return {sent,fetcher:async(url,o)=>{sent.push({key:o.headers["idempotency-key"],...JSON.parse(o.body)});return Response.json({id:"e"+sent.length});}};}
// Minimal Stripe fake: routes by path; records POSTs.
function fakeStripe(routes){
  const calls=[];
  globalThis.fetch=async(url,o={})=>{
    const path=String(url).replace("https://api.stripe.com/v1/","");calls.push({path,method:o.method||"GET",body:o.body?String(o.body):"",idem:o.headers?.["idempotency-key"]});
    for(const [re,fn] of routes){const m=path.match(re);if(m)return Response.json(typeof fn==="function"?fn(m,o):fn);}
    return Response.json({error:{code:"resource_missing"}},{status:404});
  };
  return calls;
}
const item=(start,end,amount=999)=>({items:{data:[{price:{id:PRICE,unit_amount:amount,currency:"gbp"},current_period_start:start,current_period_end:end}]}});

test("pro-rata refund counts a started day as used and never over-refunds",()=>{
  const start=Date.UTC(2027,0,1),end=start+31*DAY;
  assert.deepEqual(proRataRefund(999,start,end,start+1000),{totalDays:31,usedDays:1,refund:966});
  assert.deepEqual(proRataRefund(999,start,end,start+3*DAY+1),{totalDays:31,usedDays:4,refund:870});
  assert.equal(proRataRefund(999,start,end,end+DAY).refund,0);
});

test("notice texts carry the legally relevant facts",()=>{
  const at=Date.UTC(2027,0,10,12);
  assert.match(cancellationText({trial:true,endsAt:at}),/will not be charged/);
  assert.match(cancellationText({trial:false,endsAt:at}),/No further payments/);
  assert.match(endedText({endedAt:at,reason:"payment_failed"}),/could not be taken/);
  const c=coolingOffText({amount:"£9.99",chargedAt:at,until:at+14*DAY});
  assert.match(c,/14 days/);assert.match(c,/Cancel and refund/);assert.match(c,/£9\.99/);
  assert.match(coolingOffText({chargedAt:at,until:at,managed:true}),/support@orbitrading\.org/);
  assert.match(refundText({refund:"£8.70",paid:"£9.99",usedDays:4,totalDays:31,endedAt:at}),/27 unused days/);
  assert.match(renewalReminderText({amount:"£9.99",dueAt:at}),/every 6 months/);
});

test("cancellation request sends one confirmation; resuming and other updates send nothing",async()=>{
  const {db,BILLING_DB}=database(),env=envFor(BILLING_DB),{sent,fetcher}=resend();
  fakeStripe([[/^customers\/cus_1$/,{id:"cus_1",email:"buyer@example.com",metadata:{}}]]);
  const sub={object:"subscription",id:"sub_1",customer:"cus_1",status:"active",cancel_at_period_end:true,cancel_at:null,start_date:1,...item(1798761600,1801440000)};
  const ev=prev=>({type:"customer.subscription.updated",data:{object:sub,previous_attributes:prev}});
  await subscriptionNotices(env,ev({cancel_at_period_end:false}),fetcher);
  await subscriptionNotices(env,ev({cancel_at_period_end:false}),fetcher);
  await subscriptionNotices(env,ev({metadata:{}}),fetcher);
  assert.equal(sent.length,1);
  assert.equal(sent[0].subject,"Your OrbiTrading cancellation is confirmed");
  assert.match(sent[0].text,/No further payments/);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM email_outbox WHERE sent_at IS NOT NULL").get().n,1);
});

test("subscription end sends an end-of-contract notice, except after account deletion or a cooling-off refund",async()=>{
  const {BILLING_DB}=database(),env=envFor(BILLING_DB),{sent,fetcher}=resend();
  let deleted=false;
  fakeStripe([[/^customers\/cus_1$/,()=>({id:"cus_1",email:"buyer@example.com",metadata:deleted?{orbi_account_deleted_at:"1"}:{}})]]);
  const base={object:"subscription",customer:"cus_1",status:"canceled",ended_at:1801440000,cancellation_details:{reason:"cancellation_requested"},...item(1,2)};
  await subscriptionNotices(env,{type:"customer.subscription.deleted",data:{object:{...base,id:"sub_a"}}},fetcher);
  await subscriptionNotices(env,{type:"customer.subscription.deleted",data:{object:{...base,id:"sub_b",metadata:{orbi_end_notice:"sent"}}}},fetcher);
  deleted=true;
  await subscriptionNotices(env,{type:"customer.subscription.deleted",data:{object:{...base,id:"sub_c"}}},fetcher);
  assert.equal(sent.length,1);
  assert.equal(sent[0].subject,"Your OrbiTrading subscription has ended");
  assert.match(sent[0].text,/as you requested/);
});

test("first payment after a trial sends the 14-day cooling-off notice; later renewals do not",async()=>{
  const {BILLING_DB}=database(),env=envFor(BILLING_DB),{sent,fetcher}=resend();
  const trialEnd=1798761600;
  fakeStripe([[/^subscriptions\/sub_1$/,{id:"sub_1",object:"subscription",trial_end:trialEnd,metadata:{},...item(trialEnd,trialEnd+31*86400)}]]);
  const inv=(id,start)=>({type:"invoice.paid",data:{object:{object:"invoice",id,billing_reason:"subscription_cycle",amount_paid:999,currency:"gbp",customer:"cus_1",customer_email:"buyer@example.com",parent:{subscription_details:{subscription:"sub_1"}},lines:{data:[{period:{start}}]},status_transitions:{paid_at:start}}}});
  await subscriptionNotices(env,inv("in_1",trialEnd),fetcher);
  await subscriptionNotices(env,inv("in_2",trialEnd+31*86400),fetcher);
  assert.equal(sent.length,1);
  assert.match(sent[0].subject,/right to cancel/);
  assert.match(sent[0].text,/£9\.99/);
});

test("cooling-off offer exists only within 14 days of conversion and refunds the unused days",async()=>{
  const {BILLING_DB}=database(),env=envFor(BILLING_DB);
  const trialEnd=1798761600,end=trialEnd+31*86400;
  fakeStripe([[/^invoices\?/,{data:[{id:"in_1",billing_reason:"subscription_cycle",amount_paid:999,currency:"gbp",customer_email:"buyer@example.com",lines:{data:[{period:{start:trialEnd,end}}]},payments:{data:[{payment:{payment_intent:"pi_1"}}]}}]}]]);
  const sub={id:"sub_1",status:"active",trial_end:trialEnd,metadata:{},...item(trialEnd,end)};
  const offer=await coolingOffOffer(env,sub,trialEnd*1000+3*DAY+1);
  assert.equal(offer.refund,870);assert.equal(offer.paymentIntent,"pi_1");assert.equal(offer.until,trialEnd*1000+14*DAY);
  assert.equal(await coolingOffOffer(env,sub,trialEnd*1000+14*DAY),null,"ends after 14 days");
  assert.equal(await coolingOffOffer(env,{...sub,trial_end:null},trialEnd*1000+DAY),null,"no trial, no renewal cooling-off");
  assert.equal(await coolingOffOffer(env,{...sub,metadata:{orbi_managed:"true"}},trialEnd*1000+DAY),null,"Onelink handles non-UK refunds");
});

test("renewal reminder is sent once at least 6 months in, about 3 days before payment",async()=>{
  const {db,BILLING_DB}=database(),env=envFor(BILLING_DB),{sent,fetcher}=resend();
  const start=1798761600,next=start+182*86400;
  const sub={object:"subscription",id:"sub_1",customer:{id:"cus_1",email:"buyer@example.com"},status:"active",start_date:start,cancel_at_period_end:false,metadata:{},...item(next-30*86400,next)};
  fakeStripe([[/^subscriptions\/sub_1\?expand/,sub]]);
  await subscriptionNotices(env,{type:"customer.subscription.updated",data:{object:{...sub,customer:"cus_1"},previous_attributes:{}}},fetcher);
  assert.equal(await sendRenewalReminders(env,next*1000-5*DAY,fetcher),0,"too early");
  assert.equal(await sendRenewalReminders(env,next*1000-2*DAY,fetcher),1);
  assert.equal(await sendRenewalReminders(env,next*1000-DAY,fetcher),0,"never twice");
  assert.match(sent[0].subject,/^Reminder: your OrbiTrading subscription renews on /);
  assert.match(sent[0].text,/£9\.99/);
  // The next reminder is due only 6 months after the last one.
  db.prepare("UPDATE renewal_reminders SET next_payment_at=? WHERE subscription='sub_1'").run((next+31*86400)*1000);
  assert.equal(await sendRenewalReminders(env,(next+29*86400)*1000,fetcher),0);
});

test("a young subscription gets no 6-month reminder",async()=>{
  const {BILLING_DB}=database(),env=envFor(BILLING_DB),{sent,fetcher}=resend();
  const start=1798761600,next=start+31*86400;
  const sub={object:"subscription",id:"sub_1",customer:"cus_1",status:"active",start_date:start,metadata:{},...item(start,next)};
  fakeStripe([]);
  await subscriptionNotices(env,{type:"customer.subscription.created",data:{object:sub}},fetcher);
  assert.equal(await sendRenewalReminders(env,next*1000-2*DAY,fetcher),0);
  assert.equal(sent.length,0);
});

test("failed notices stay in the outbox and the hourly run retries them; account deletion clears them",async()=>{
  const {db,BILLING_DB}=database(),env=envFor(BILLING_DB);
  fakeStripe([[/^customers\/cus_1$/,{id:"cus_1",email:"buyer@example.com",metadata:{}}]]);
  const failing=async()=>new Response("{}",{status:503});
  const sub={object:"subscription",id:"sub_1",customer:"cus_1",status:"canceled",ended_at:1801440000,...item(1,2)};
  await subscriptionNotices(env,{type:"customer.subscription.deleted",data:{object:sub}},failing);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM email_outbox WHERE sent_at IS NULL").get().n,1);
  const {sent,fetcher}=resend();
  const r=await runNotifications(env,Date.now(),fetcher);
  assert.equal(r.notices,1);assert.equal(sent.length,1);
  db.prepare("INSERT INTO email_outbox(key,uid,to_email,subject,body,created_at) VALUES('k2','u1','a@b.c','s','b',1)").run();
  await deleteAccountRecords(env,"u1");
  assert.equal(db.prepare("SELECT COUNT(*) n FROM email_outbox").get().n,0);
});

test("Cancel and refund refunds the unused days once, then ends the subscription without a second end notice",async()=>{
  const {db,BILLING_DB}=database(),env=envFor(BILLING_DB);
  const nowSec=Math.floor(Date.now()/1000),trialEnd=nowSec-2*86400,end=trialEnd+31*86400;
  const sub={id:"sub_1",status:"active",trial_end:trialEnd,metadata:{},...item(trialEnd,end)};
  const calls=fakeStripe([
    [/^invoices\?/,{data:[{id:"in_1",billing_reason:"subscription_cycle",amount_paid:999,currency:"gbp",customer_email:"buyer@example.com",lines:{data:[{period:{start:trialEnd,end}}]},payments:{data:[{payment:{payment_intent:"pi_1"}}]}}]}],
    [/^refunds$/,{id:"re_1"}],[/^subscriptions\/sub_1$/,sub],[/^subscriptions\?/,{data:[],has_more:false}],[/^prices\//,{id:PRICE,active:true,type:"recurring",livemode:true,unit_amount:999,currency:"gbp",recurring:{interval:"month",interval_count:1}}]
  ]);
  const res=await coolingOffCancel(null,env,{uid:"u1",email:"buyer@example.com"},{id:"cus_1"},sub);
  const body=await res.json();
  assert.equal(body.refund,902,"2 days and a bit = 3 used days of 31");
  const refund=calls.find(c=>c.path==="refunds");
  assert.match(refund.body,/payment_intent=pi_1/);assert.match(refund.body,/amount=902/);assert.equal(refund.idem,"orbi-cooling-refund-in_1");
  const order=calls.filter(c=>c.method!=="GET").map(c=>c.method+" "+c.path);
  assert.deepEqual(order.slice(0,3),["POST refunds","POST subscriptions/sub_1","DELETE subscriptions/sub_1"]);
  assert.match(calls.find(c=>c.method==="POST"&&c.path==="subscriptions/sub_1").body,/orbi_end_notice%5D=sent/);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM email_outbox WHERE key='orbi-refund-in_1'").get().n,1);
});

test("annual renewal sends a renewal cooling-off notice; monthly renewals do not",async()=>{
  const {BILLING_DB}=database(),env=envFor(BILLING_DB),{sent,fetcher}=resend();
  const start=1798761600,year=365*86400;
  fakeStripe([[/^subscriptions\/sub_1$/,{id:"sub_1",object:"subscription",trial_end:null,start_date:start,metadata:{},...item(start+year,start+2*year,9900)}]]);
  const inv=(id,s,e,amount)=>({type:"invoice.paid",data:{object:{object:"invoice",id,billing_reason:"subscription_cycle",amount_paid:amount,currency:"gbp",customer:"cus_1",customer_email:"buyer@example.com",parent:{subscription_details:{subscription:"sub_1"}},lines:{data:[{period:{start:s,end:e}}]},status_transitions:{paid_at:s}}}});
  await subscriptionNotices(env,inv("in_m",start,start+31*86400,999),fetcher);
  await subscriptionNotices(env,inv("in_y",start+year,start+2*year,9900),fetcher);
  assert.equal(sent.length,1);
  assert.match(sent[0].subject,/renewed: your right to cancel/);
  assert.match(sent[0].text,/renewed for another year/);assert.match(sent[0].text,/£99\.00/);assert.match(sent[0].text,/this new year/);
});

test("annual renewal opens a 14-day pro-rata cooling-off; the first annual period without a trial does not",async()=>{
  const {BILLING_DB}=database(),env=envFor(BILLING_DB);
  const start=1798761600,year=365*86400,renewed=start+year;
  fakeStripe([[/^invoices\?/,{data:[{id:"in_y",billing_reason:"subscription_cycle",amount_paid:36500,currency:"gbp",customer_email:"buyer@example.com",lines:{data:[{period:{start:renewed,end:renewed+year}}]},payments:{data:[{payment:{payment_intent:"pi_y"}}]}}]}]]);
  const sub={id:"sub_1",status:"active",trial_end:null,start_date:start,metadata:{},...item(renewed,renewed+year,36500)};
  const offer=await coolingOffOffer(env,sub,renewed*1000+9*DAY+1);
  assert.equal(offer.totalDays,365);assert.equal(offer.usedDays,10);assert.equal(offer.refund,35500);assert.equal(offer.until,renewed*1000+14*DAY);
  assert.equal(await coolingOffOffer(env,sub,renewed*1000+14*DAY),null,"ends after 14 days");
  assert.equal(await coolingOffOffer(env,{...sub,...item(start,start+year,36500)},start*1000+DAY),null,"first year is covered by the initial right");
  assert.equal(await coolingOffOffer(env,{...sub,metadata:{orbi_managed:"true"}},renewed*1000+DAY),null,"Onelink handles non-UK refunds");
});

test("annual plans get an extra reminder about 30 days before renewal, once",async()=>{
  const {db,BILLING_DB}=database(),env=envFor(BILLING_DB),{sent,fetcher}=resend();
  const start=1798761600,year=365*86400,next=start+year;
  const sub={object:"subscription",id:"sub_1",customer:{id:"cus_1",email:"buyer@example.com"},status:"active",start_date:start,cancel_at_period_end:false,metadata:{},...item(start,next,9900)};
  fakeStripe([[/^subscriptions\/sub_1/,sub]]);
  await subscriptionNotices(env,{type:"customer.subscription.updated",data:{object:{...sub,customer:"cus_1"},previous_attributes:{}}},fetcher);
  assert.equal(db.prepare("SELECT period_ms FROM renewal_reminders").get().period_ms,year*1000);
  assert.equal(await sendEarlyAnnualReminders(env,next*1000-40*DAY,fetcher),0,"too early");
  assert.equal(await sendEarlyAnnualReminders(env,next*1000-29*DAY,fetcher),1);
  assert.equal(await sendEarlyAnnualReminders(env,next*1000-20*DAY,fetcher),0,"never twice");
  assert.match(sent[0].subject,/annual OrbiTrading subscription renews on/);
  assert.match(sent[0].text,/advance reminder/);assert.match(sent[0].text,/£99\.00/);assert.match(sent[0].text,/14 days from the renewal payment/);
  // The usual reminder still follows about 3 days before.
  assert.equal(await sendRenewalReminders(env,next*1000-2*DAY,fetcher),1);
  assert.equal(sent.length,2);
});

test("monthly plans get no early annual reminder, and a database without migration 0013 is tolerated",async()=>{
  const {BILLING_DB}=database(),env=envFor(BILLING_DB),{sent,fetcher}=resend();
  const start=1798761600,next=start+182*86400;
  const sub={object:"subscription",id:"sub_1",customer:"cus_1",status:"active",start_date:start,metadata:{},...item(next-30*86400,next)};
  fakeStripe([]);
  await subscriptionNotices(env,{type:"customer.subscription.updated",data:{object:sub,previous_attributes:{}}},fetcher);
  assert.equal(await sendEarlyAnnualReminders(env,next*1000-20*DAY,fetcher),0);
  const old=new DatabaseSync(":memory:");
  for(const f of ["0001_billing","0002_contract_confirmations","0003_rankings","0004_trial_cards","0005_trial_reminders","0006_subscription_notices"])old.exec(readFileSync(new URL("../migrations/"+f+".sql",import.meta.url),"utf8"));
  const bound=(sql,args)=>{const q=old.prepare(sql);return {first:async()=>q.get(...args),run:async()=>q.run(...args),all:async()=>({results:q.all(...args)})};};
  const oldDb={prepare(sql){return {...bound(sql,[]),bind:(...args)=>bound(sql,args)};}};
  assert.equal(await sendEarlyAnnualReminders(envFor(oldDb),Date.now(),fetcher),0);
  assert.equal(sent.length,0);
});
