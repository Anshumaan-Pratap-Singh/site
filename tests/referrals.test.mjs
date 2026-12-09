import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {codeFor,referralSummary,claimReferral,referredTrial,referralPaid,processReferrals,forgetReferrals,CODE,REFERRAL_CAP} from "../worker/referrals.mjs";

function d1(){
  const db=new DatabaseSync(":memory:");
  const stmt=(q,a=[])=>({run:async()=>{const r=db.prepare(q).run(...a);return {meta:{changes:Number(r.changes)}};},first:async()=>db.prepare(q).get(...a)??null,all:async()=>({results:db.prepare(q).all(...a)})});
  return {db,prepare:q=>({...stmt(q),bind:(...a)=>stmt(q,a)})};
}
const DAY=86400000;
const invoice=(id="in_1",amount=699)=>({object:"invoice",id,status:"paid",amount_paid:amount,status_transitions:{paid_at:1000},parent:{subscription_details:{subscription:"sub_friend"}}});
function fakeStripe({refunded=false,friendCard="fp_friend",referrerCards=["fp_ref"],discounts=[]}={}){
  const calls=[];
  const stripe=async(path,fields,idem)=>{
    calls.push({path,fields,idem});
    if(path.startsWith("invoices/"))return {status:"paid",amount_paid:699,payments:{data:[{payment:{payment_intent:"pi_1"}}]}};
    if(path.startsWith("payment_intents/"))return {latest_charge:{refunded,amount_refunded:refunded?699:0,disputed:false,payment_method_details:{card:{fingerprint:friendCard}}}};
    if(path.startsWith("payment_methods?"))return {data:referrerCards.map(f=>({card:{fingerprint:f}}))};
    if(path.startsWith("subscriptions/sub_ref?"))return {id:"sub_ref",discounts,items:{data:[{price:{id:"price_m",unit_amount:699,currency:"gbp",recurring:{interval:"month",interval_count:1}}}]}};
    if(path==="coupons")return {id:"co_"+calls.length};
    if(path==="subscriptions/sub_ref")return {id:"sub_ref"};
    throw Error("unexpected "+path);
  };
  return {calls,deps:{stripe,customerOf:async uid=>uid==="ref"?"cus_ref":null,currentSubscription:async()=>({id:"sub_ref",status:"active"}),prices:["price_m"]}};
}
test("codes are stable, readable and unique per subscriber",async()=>{
  const db=d1();const a=await codeFor(db,"ref"),b=await codeFor(db,"ref"),c=await codeFor(db,"other");
  assert.match(a,CODE);assert.equal(a,b);assert.notEqual(a,c);
  const s=await referralSummary(db,"ref","https://orbitrading.org");
  assert.equal(s.link,"https://orbitrading.org/?ref="+a);assert.equal(s.joined,0);assert.equal(s.capLeft,REFERRAL_CAP);
});
test("claims: no self-referral, no existing subscribers, one referrer per friend",async()=>{
  const db=d1();const code=await codeFor(db,"ref");
  await assert.rejects(claimReferral(db,"ref",code,false),e=>e.status===409);
  await assert.rejects(claimReferral(db,"f1","NOTVALID",false),e=>e.status===400);
  await assert.rejects(claimReferral(db,"f1","ABCDEFGH",false),e=>e.status===404);
  await assert.rejects(claimReferral(db,"f2",code,true),e=>e.status===409);
  assert.equal((await claimReferral(db,"f1",code.toLowerCase(),false)).trialDays,30);
  assert.equal(await referredTrial(db,"f1"),true);assert.equal(await referredTrial(db,"f2"),false);
  const other=await codeFor(db,"other");
  assert.equal((await claimReferral(db,"f1",other,false)).trialDays,0,"second code does not move the referral");
});
test("credit only after the hold, then applied once as a one-month discount",async()=>{
  const db=d1();const code=await codeFor(db,"ref");await claimReferral(db,"friend",code,false);
  assert.equal(await referralPaid(db,"friend",{...invoice(),amount_paid:0}),false,"a free trial invoice does not count");
  assert.equal(await referralPaid(db,"friend",invoice()),true);
  assert.equal(await referralPaid(db,"friend",invoice("in_2")),false,"only the first paid invoice");
  assert.equal(await referredTrial(db,"friend"),false);
  const {deps,calls}=fakeStripe();
  let r=await processReferrals(db,deps,1000+13*DAY);assert.equal(r.earned,0,"still in the 14-day hold");
  r=await processReferrals(db,deps,1000+15*DAY);assert.equal(r.earned,1);assert.equal(r.applied,1);
  const coupon=calls.find(c=>c.path==="coupons");
  assert.equal(coupon.fields.amount_off,"699");assert.equal(coupon.fields.duration,"once");assert.equal(coupon.fields.currency,"gbp");
  const apply=calls.find(c=>c.path==="subscriptions/sub_ref");assert.ok(apply.fields["discounts[0][coupon]"]);
  const s=await referralSummary(db,"ref","https://orbitrading.org");
  assert.deepEqual([s.joined,s.earned,s.applied,s.waiting],[1,1,1,0]);
});
test("refunds and the referrer's own card void the credit",async()=>{
  for(const [opts,reason] of [[{refunded:true},"refunded"],[{friendCard:"fp_ref"},"same_card"]]){
    const db=d1();const code=await codeFor(db,"ref");await claimReferral(db,"friend",code,false);await referralPaid(db,"friend",invoice());
    const r=await processReferrals(db,fakeStripe(opts).deps,1000+15*DAY);
    assert.equal(r.voided,1,reason);
    assert.equal((await db.prepare("SELECT reason FROM referrals").first()).reason,reason);
  }
});
test("an unused referral discount is not stacked; credits are capped per year",async()=>{
  const db=d1();const code=await codeFor(db,"ref");
  for(let i=0;i<REFERRAL_CAP+1;i++){await claimReferral(db,"f"+i,code,false);await referralPaid(db,"f"+i,invoice("in_"+i));}
  const {deps}=fakeStripe();
  for(let k=0;k<3;k++)await processReferrals(db,deps,1000+15*DAY);
  const counts=Object.fromEntries((await db.prepare("SELECT status,COUNT(*) AS n FROM referrals GROUP BY status").all()).results.map(r=>[r.status,r.n]));
  assert.equal(counts.void,1);assert.equal((counts.earned||0)+(counts.applied||0),REFERRAL_CAP);
  const stuck=fakeStripe({discounts:[{id:"di_1",source:{coupon:(await db.prepare("SELECT coupon FROM referrals WHERE status='applied'").first()).coupon}}]});
  const before=(await db.prepare("SELECT COUNT(*) AS n FROM referrals WHERE status='applied'").first()).n;
  await processReferrals(db,stuck.deps,1000+16*DAY);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM referrals WHERE status='applied'").first()).n,before);
});
test("account deletion removes codes and links",async()=>{
  const db=d1();const code=await codeFor(db,"ref");await claimReferral(db,"friend",code,false);
  await forgetReferrals(db,"ref");
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM referrals").first()).n,0);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM referral_codes").first()).n,0);
});
