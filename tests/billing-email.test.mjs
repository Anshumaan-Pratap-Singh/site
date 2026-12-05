import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import test from "node:test";
import assert from "node:assert/strict";
import {sendEmail,textToHtml,base64,EMAIL_FROM,EMAIL_REPLY_TO} from "../worker/email.mjs";
import {deliverContractConfirmation,recordTrialReminder,runNotifications,trialReminderText,deleteAccountRecords,accountDeletedText,ADULT_TEXT,TERMS_TEXT,CONSENT_TEXT} from "../worker/billing.mjs";

const KEY="re_test_fake";
function database(){
  const db=new DatabaseSync(":memory:");
  for(const f of ["0001_billing.sql","0002_contract_confirmations.sql","0003_rankings.sql","0004_trial_cards.sql","0005_trial_reminders.sql","0006_subscription_notices.sql"])db.exec(readFileSync(new URL("../migrations/"+f,import.meta.url),"utf8"));
  const bound=(sql,args)=>{const q=db.prepare(sql);return {first:async()=>q.get(...args),run:async()=>q.run(...args),all:async()=>({results:q.all(...args)})};};
  return {db,BILLING_DB:{prepare(sql){return {...bound(sql,[]),bind:(...args)=>bound(sql,args)};},batch:async list=>{for(const s of list)await s.run();}}};
}
function resend(status=200){
  const sent=[];
  const fetcher=async(url,options)=>{assert.equal(String(url),"https://api.resend.com/emails");sent.push({headers:options.headers,body:JSON.parse(options.body)});return Response.json({id:"email_"+sent.length},{status});};
  return {sent,fetcher};
}
function confirmationRow(db,id="cs_test_1",createdAt=Date.now()){
  db.prepare("INSERT INTO contract_confirmations(session_id,uid,email,policy_version,consent_at,body,created_at) VALUES(?,?,?,?,?,?,?)").run(id,"u1","buyer@example.com","2026-12-05-v7",1764900000000,"Standard plan: GBP 9.99 per month\n\n1. What OrbiTrading provides <terms>",createdAt);
}

test("sendEmail posts from noreply with support reply-to, idempotency key and escaped HTML",async()=>{
  const {sent,fetcher}=resend();
  const id=await sendEmail({RESEND_API_KEY:KEY},{to:"a@example.com",subject:"Hi",text:"Line <b>1</b>\n\nLine 2",key:"k1"},fetcher);
  assert.equal(id,"email_1");
  assert.equal(sent[0].headers["idempotency-key"],"k1");
  assert.equal(sent[0].headers.authorization,"Bearer "+KEY);
  assert.equal(sent[0].body.from,EMAIL_FROM);
  assert.equal(sent[0].body.reply_to,EMAIL_REPLY_TO);
  assert.deepEqual(sent[0].body.to,["a@example.com"]);
  assert.match(sent[0].body.html,/&lt;b&gt;1&lt;\/b&gt;/);
  assert.doesNotMatch(textToHtml("<script>"),/<script>/);
});

test("sendEmail refuses when unconfigured or recipient invalid, and flags retryable provider errors",async()=>{
  await assert.rejects(sendEmail({},{to:"a@example.com",subject:"x",text:"x",key:"k"}),/not configured/);
  await assert.rejects(sendEmail({RESEND_API_KEY:KEY},{to:"bad",subject:"x",text:"x",key:"k"}),/Invalid recipient/);
  await assert.rejects(sendEmail({RESEND_API_KEY:KEY},{to:"a@example.com",subject:"x",text:"x",key:"k"},resend(500).fetcher),e=>e.retryable===true);
  await assert.rejects(sendEmail({RESEND_API_KEY:KEY},{to:"a@example.com",subject:"x",text:"x",key:"k"},resend(422).fetcher),e=>e.retryable===false);
});

test("base64 matches Buffer encoding for binary data",()=>{
  const bytes=new Uint8Array(70000).map((_,i)=>i*7%256);
  assert.equal(base64(bytes),Buffer.from(bytes).toString("base64"));
});

test("contract confirmation is emailed once with the PDF attached and sent_at recorded",async()=>{
  const {db,BILLING_DB}=database(),env={BILLING_DB,RESEND_API_KEY:KEY,STRIPE_MODE:"live"};
  confirmationRow(db);
  const {sent,fetcher}=resend();
  assert.equal(await deliverContractConfirmation(env,"cs_test_1",fetcher),"sent");
  assert.equal(await deliverContractConfirmation(env,"cs_test_1",fetcher),"skip");
  assert.equal(sent.length,1);
  const mail=sent[0].body;
  assert.equal(mail.to[0],"buyer@example.com");
  assert.equal(mail.subject,"Your OrbiTrading contract confirmation");
  assert.match(mail.text,/1\. What OrbiTrading provides/);
  assert.equal(sent[0].headers["idempotency-key"],"orbi-contract-cs_test_1");
  assert.equal(mail.attachments[0].filename,"OrbiTrading-contract-confirmation.pdf");
  assert.match(Buffer.from(mail.attachments[0].content,"base64").toString("latin1"),/^%PDF-1\.4/);
  assert.ok(db.prepare("SELECT sent_at FROM contract_confirmations").get().sent_at>0);
});

test("test-mode confirmations are labelled; failures leave the row pending for the cron retry",async()=>{
  const {db,BILLING_DB}=database(),env={BILLING_DB,RESEND_API_KEY:KEY,STRIPE_MODE:"test"};
  confirmationRow(db);
  await assert.rejects(deliverContractConfirmation(env,"cs_test_1",resend(503).fetcher));
  assert.equal(db.prepare("SELECT sent_at FROM contract_confirmations").get().sent_at,null);
  const {sent,fetcher}=resend();
  const r=await runNotifications(env,Date.now(),fetcher);
  assert.equal(r.confirmations,1);
  assert.match(sent[0].body.subject,/^\[TEST\] /);
  assert.equal(await deliverContractConfirmation({BILLING_DB},"cs_test_1"),"unconfigured");
});

const subEvent=(type,sub)=>({type,data:{object:{object:"subscription",id:"sub_1",customer:"cus_1",status:"trialing",trial_end:2000000000,...sub}}});
function stripeSub(overrides={}){
  const sub={id:"sub_1",object:"subscription",status:"trialing",trial_end:2000000000,cancel_at_period_end:false,cancel_at:null,customer:{id:"cus_1",email:"buyer@example.com"},items:{data:[{price:{id:"price_Test",unit_amount:999,currency:"gbp"}}]},...overrides};
  globalThis.fetch=async url=>{assert.match(String(url),/^https:\/\/api\.stripe\.com\/v1\/subscriptions\/sub_1\?expand\[\]=customer$/);return Response.json(sub);};
}

test("trial reminders are tracked from webhooks and sent once about 24 hours before the trial ends",async()=>{
  const {db,BILLING_DB}=database(),env={BILLING_DB,RESEND_API_KEY:KEY,STRIPE_MODE:"live",STRIPE_PRICE_ID:"price_Test",STRIPE_SECRET_KEY:"rk_live_fake"};
  db.prepare("INSERT INTO customers(uid,stripe_customer,updated_at) VALUES('u1','cus_1',0)").run();
  await recordTrialReminder(env,subEvent("customer.subscription.created"));
  const end=2000000000*1000,{sent,fetcher}=resend();stripeSub();
  assert.equal((await runNotifications(env,end-30*3600000,fetcher)).reminders,0,"not due 30h before");
  assert.equal((await runNotifications(env,end-25*3600000,fetcher)).reminders,1,"due 25h before");
  assert.equal((await runNotifications(env,end-24*3600000,fetcher)).reminders,0,"never twice");
  assert.equal(sent.length,1);
  const mail=sent[0].body;
  assert.equal(mail.subject,"Your OrbiTrading free trial ends tomorrow");
  assert.match(mail.text,/£9\.99/);
  assert.match(mail.text,/Manage subscription/);
  assert.match(mail.text,/legal\/subscriptions/);
  assert.equal(sent[0].headers["idempotency-key"],"orbi-trial-reminder-sub_1-2000000000");
  // A later webhook for the same trial must not reset a sent reminder.
  await recordTrialReminder(env,subEvent("customer.subscription.updated"));
  assert.ok(db.prepare("SELECT sent_at FROM trial_reminders").get().sent_at>0);
});

test("no reminder when the trial was cancelled, and cancellation is re-checked with Stripe before sending",async()=>{
  const {db,BILLING_DB}=database(),env={BILLING_DB,RESEND_API_KEY:KEY,STRIPE_MODE:"live",STRIPE_PRICE_ID:"price_Test",STRIPE_SECRET_KEY:"rk_live_fake"};
  db.prepare("INSERT INTO customers(uid,stripe_customer,updated_at) VALUES('u1','cus_1',0)").run();
  const end=2000000000*1000;
  await recordTrialReminder(env,subEvent("customer.subscription.created"));
  await recordTrialReminder(env,subEvent("customer.subscription.updated",{cancel_at_period_end:true}));
  assert.equal(db.prepare("SELECT sent_at FROM trial_reminders").get().sent_at,0);
  const {sent,fetcher}=resend();
  assert.equal((await runNotifications(env,end-25*3600000,fetcher)).reminders,0);
  // Resuming makes it pending again; a cancellation Stripe knows about but the webhook missed still blocks it.
  await recordTrialReminder(env,subEvent("customer.subscription.updated"));
  assert.equal(db.prepare("SELECT sent_at FROM trial_reminders").get().sent_at,null);
  stripeSub({cancel_at_period_end:true});
  const r=await runNotifications(env,end-25*3600000,fetcher);
  assert.equal(r.reminders,0);assert.equal(r.skipped,1);assert.equal(sent.length,0);
  // Trial converted early (repeat card): no reminder.
  await recordTrialReminder(env,subEvent("customer.subscription.updated",{status:"active"}));
  assert.equal(db.prepare("SELECT sent_at FROM trial_reminders").get().sent_at,0);
});

test("reminder text covers managed-payments prices and test mode",()=>{
  const text=trialReminderText({trial_end:2000000000,items:{data:[{price:{unit_amount:1299,currency:"usd"}}]}},true);
  assert.match(text,/TEST MODE/);
  assert.match(text,/price shown at checkout/);
  assert.match(text,/2033/);
});

test("deleting an account removes its pending trial reminders",async()=>{
  const {db,BILLING_DB}=database(),env={BILLING_DB};
  db.prepare("INSERT INTO trial_reminders(subscription,uid,trial_end,sent_at,created_at) VALUES('sub_1','u1',1,NULL,0),('sub_2','u2',1,NULL,0)").run();
  await deleteAccountRecords(env,"u1");
  assert.deepEqual(db.prepare("SELECT uid FROM trial_reminders").all().map(r=>r.uid),["u2"]);
});

test("account deletion email explains cancellation, what was deleted and what is kept",()=>{
  const paid=accountDeletedText({ended:["paid"],hadBilling:true,at:2000000000000});
  assert.match(paid,/cancelled immediately/);
  assert.match(paid,/What we deleted:/);
  assert.match(paid,/6 years/);
  assert.match(paid,/one-way code/);
  assert.match(paid,/ico\.org\.uk/);
  assert.match(accountDeletedText({ended:["trial"],hadBilling:true}),/not been charged/);
  const none=accountDeletedText({});
  assert.match(none,/no active subscription/);
  assert.match(none,/held no payment records/);
  assert.match(accountDeletedText({test:true}),/TEST MODE/);
});

test("confirmation repeats the checkout checkbox statements word for word",()=>{
  const paywall=readFileSync(new URL("../paywall.js",import.meta.url),"utf8");
  for(const text of [ADULT_TEXT,TERMS_TEXT,CONSENT_TEXT])assert.ok(paywall.includes(JSON.stringify(text)),text.slice(0,40));
});
