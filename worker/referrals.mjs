// Refer a friend (9 Dec 2026): "give a month, get a month".
// - Each subscriber has a short code. A friend who signs up through it and has never had an OrbiTrading
//   subscription gets a 30-day free trial instead of the usual 3 days (still card-required, one trial per card).
// - The referrer earns one month's credit once the friend's first paid payment has stood for 14 days
//   (the friend's cooling-off window) without a refund or dispute, and was not paid with one of the referrer's cards.
// - Credits are capped at REFERRAL_CAP per rolling year and applied one at a time as a one-off Stripe discount
//   worth one month of the referrer's plan on their next payment.
// Only the two account ids, the code and the status are stored. No email or card details.
export const REFERRAL_TRIAL_DAYS=30,REFERRAL_HOLD_DAYS=14,REFERRAL_CAP=12;
const DAY=86400000,YEAR=365*DAY;
const ALPHABET="ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE=/^[A-HJ-NP-Z2-9]{8}$/;
const ready=new WeakMap();
// Created on first use; migration 0017 does the same for fresh databases.
export function ensureReferrals(db){
  if(!ready.has(db))ready.set(db,(async()=>{
    await db.prepare("CREATE TABLE IF NOT EXISTS referral_codes (uid TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL)").run();
    await db.prepare("CREATE TABLE IF NOT EXISTS referrals (friend_uid TEXT PRIMARY KEY, referrer_uid TEXT NOT NULL, status TEXT NOT NULL, claimed_at INTEGER NOT NULL, subscription TEXT, invoice TEXT, paid_at INTEGER, eligible_at INTEGER, credited_at INTEGER, coupon TEXT, reason TEXT)").run();
    await db.prepare("CREATE INDEX IF NOT EXISTS referrals_referrer ON referrals (referrer_uid, status)").run();
    await db.prepare("CREATE INDEX IF NOT EXISTS referrals_due ON referrals (status, eligible_at)").run();
  })().catch(e=>{ready.delete(db);throw e;}));
  return ready.get(db);
}
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
function newCode(){const b=crypto.getRandomValues(new Uint8Array(8));return [...b].map(x=>ALPHABET[x%ALPHABET.length]).join("");}
export async function codeFor(db,uid,at=Date.now()){
  await ensureReferrals(db);
  for(let i=0;i<5;i++){
    const row=await db.prepare("SELECT code FROM referral_codes WHERE uid=?").bind(uid).first();
    if(row)return row.code;
    await db.prepare("INSERT INTO referral_codes(uid,code,created_at) VALUES(?,?,?) ON CONFLICT DO NOTHING").bind(uid,newCode(),at).run();
  }
  fail(503,"Referral link unavailable. Please try again.");
}
export async function referralSummary(db,uid,origin,at=Date.now()){
  const code=await codeFor(db,uid,at);
  const {results}=await db.prepare("SELECT status,credited_at FROM referrals WHERE referrer_uid=?").bind(uid).all();
  const rows=results||[],count=s=>rows.filter(r=>s.includes(r.status)).length;
  const lastYear=rows.filter(r=>["earned","applied"].includes(r.status)&&r.credited_at>at-YEAR).length;
  return {code,link:new URL("/?ref="+code,origin).href,joined:count(["claimed","pending","earned","applied"]),waiting:count(["pending"]),earned:count(["earned","applied"]),applied:count(["applied"]),banked:count(["earned"]),capLeft:Math.max(0,REFERRAL_CAP-lastYear),cap:REFERRAL_CAP,trialDays:REFERRAL_TRIAL_DAYS,holdDays:REFERRAL_HOLD_DAYS};
}
// A friend claims a code after signing in, before their first subscription. `everSubscribed` comes from Stripe.
export async function claimReferral(db,uid,code,everSubscribed,at=Date.now()){
  await ensureReferrals(db);
  code=String(code||"").trim().toUpperCase();
  if(!CODE.test(code))fail(400,"That referral link isn't valid.");
  const owner=await db.prepare("SELECT uid FROM referral_codes WHERE code=?").bind(code).first();
  if(!owner)fail(404,"That referral link isn't valid.");
  if(owner.uid===uid)fail(409,"You can't use your own referral link.");
  const existing=await db.prepare("SELECT referrer_uid FROM referrals WHERE friend_uid=?").bind(uid).first();
  if(existing)return {ok:true,already:true,trialDays:existing.referrer_uid===owner.uid&&!everSubscribed?REFERRAL_TRIAL_DAYS:0};
  if(everSubscribed)fail(409,"Referral links are for new subscribers only.");
  await db.prepare("INSERT INTO referrals(friend_uid,referrer_uid,status,claimed_at) VALUES(?,?,'claimed',?) ON CONFLICT(friend_uid) DO NOTHING").bind(uid,owner.uid,at).run();
  return {ok:true,trialDays:REFERRAL_TRIAL_DAYS};
}
export async function referredTrial(db,uid){
  try{await ensureReferrals(db);return !!await db.prepare("SELECT 1 AS x FROM referrals WHERE friend_uid=? AND status='claimed'").bind(uid).first();}
  catch(e){console.error("Referral lookup failed",e?.message||"error");return false;}
}
// invoice.paid: the friend's first real payment starts the hold.
export async function referralPaid(db,uid,invoice,at=Date.now()){
  if(!uid||invoice?.object!=="invoice"||!(invoice.amount_paid>0)||invoice.status!=="paid")return false;
  await ensureReferrals(db);
  const sub=invoice.parent?.subscription_details?.subscription||(typeof invoice.subscription==="string"?invoice.subscription:invoice.subscription?.id)||null;
  const paid=(invoice.status_transitions?.paid_at||Math.floor(at/1000))*1000;
  const r=await db.prepare("UPDATE referrals SET status='pending',invoice=?,subscription=?,paid_at=?,eligible_at=? WHERE friend_uid=? AND status='claimed'").bind(invoice.id,sub,paid,paid+REFERRAL_HOLD_DAYS*DAY,uid).run();
  return !!r.meta?.changes;
}
const months=price=>{const r=price?.recurring;if(!r)return 1;const n=Number(r.interval_count)||1;return r.interval==="year"?12*n:r.interval==="month"?n:1;};
// Hourly. deps: {stripe(path,fields,idem,method), customerOf(uid), currentSubscription(customerId), prices}
export async function processReferrals(db,deps,at=Date.now()){
  const out={earned:0,applied:0,voided:0,failed:0};
  try{await ensureReferrals(db);}catch{return out;}
  const set=(friend,status,extra={})=>db.prepare("UPDATE referrals SET status=?,reason=?,credited_at=COALESCE(?,credited_at),coupon=COALESCE(?,coupon) WHERE friend_uid=?").bind(status,extra.reason||null,extra.credited||null,extra.coupon||null,friend).run();
  const due=(await db.prepare("SELECT friend_uid,referrer_uid,invoice FROM referrals WHERE status='pending' AND eligible_at<=? ORDER BY eligible_at LIMIT 10").bind(at).all()).results||[];
  for(const row of due){
    try{
      const inv=await deps.stripe("invoices/"+encodeURIComponent(row.invoice)+"?expand[]=payments");
      const pi=inv.payments?.data?.map(x=>x.payment?.payment_intent).find(Boolean)||inv.payment_intent;
      const piId=typeof pi==="string"?pi:pi?.id;
      if(inv.status!=="paid"||!(inv.amount_paid>0)||typeof piId!=="string"){await set(row.friend_uid,"void",{reason:"unpaid"});out.voided++;continue;}
      const intent=await deps.stripe("payment_intents/"+encodeURIComponent(piId)+"?expand[]=latest_charge");
      const charge=intent.latest_charge;
      if(!charge||typeof charge!=="object"||charge.refunded||charge.amount_refunded>0||charge.disputed){await set(row.friend_uid,"void",{reason:"refunded"});out.voided++;continue;}
      // Same card as the referrer's own: a self-referral, so no credit.
      const fp=charge.payment_method_details?.card?.fingerprint;
      const refCustomer=await deps.customerOf(row.referrer_uid);
      if(!refCustomer){await set(row.friend_uid,"void",{reason:"referrer_gone"});out.voided++;continue;}
      if(fp){
        const cards=await deps.stripe("payment_methods?"+new URLSearchParams({customer:refCustomer,type:"card",limit:"50"}));
        if((cards.data||[]).some(m=>m.card?.fingerprint===fp)){await set(row.friend_uid,"void",{reason:"same_card"});out.voided++;continue;}
      }
      const year=await db.prepare("SELECT COUNT(*) AS n FROM referrals WHERE referrer_uid=? AND status IN ('earned','applied') AND credited_at>?").bind(row.referrer_uid,at-YEAR).first();
      if((year?.n||0)>=REFERRAL_CAP){await set(row.friend_uid,"void",{reason:"cap"});out.voided++;continue;}
      await set(row.friend_uid,"earned",{credited:at});out.earned++;
    }catch(e){out.failed++;console.error("Referral check failed",e?.message||"error");}
  }
  // Apply banked credits: one unused referral discount on a subscription at a time.
  const banked=(await db.prepare("SELECT friend_uid,referrer_uid FROM referrals WHERE status='earned' ORDER BY credited_at LIMIT 10").all()).results||[];
  const seen=new Set();
  for(const row of banked){
    if(seen.has(row.referrer_uid))continue;seen.add(row.referrer_uid);
    try{
      const refCustomer=await deps.customerOf(row.referrer_uid);if(!refCustomer)continue;
      const current=await deps.currentSubscription(refCustomer);
      if(!current||!["active","trialing","past_due"].includes(current.status)||current.cancel_at_period_end||current.cancel_at)continue;
      const sub=await deps.stripe("subscriptions/"+encodeURIComponent(current.id)+"?expand[]=discounts");
      const discounts=(sub.discounts||[]).filter(d=>d&&typeof d==="object");
      const ours=new Set(((await db.prepare("SELECT coupon FROM referrals WHERE referrer_uid=? AND status='applied' AND coupon IS NOT NULL").bind(row.referrer_uid).all()).results||[]).map(r=>r.coupon));
      const couponOf=d=>{const c=d.source?.coupon??d.coupon;return typeof c==="string"?c:c?.id;};
      // A once-only discount drops off the subscription when it is used, so an attached one is still unused.
      if(discounts.some(d=>ours.has(couponOf(d))))continue;
      const price=sub.items?.data?.find(i=>deps.prices.includes(i.price?.id))?.price;
      if(!price||!Number.isSafeInteger(price.unit_amount)||price.unit_amount<1)continue;
      const amount=Math.round(price.unit_amount/months(price));
      const key=(await hex(row.friend_uid)).slice(0,24);
      const coupon=await deps.stripe("coupons",{amount_off:String(amount),currency:price.currency,duration:"once",max_redemptions:"1",name:"Referral credit: 1 month free","metadata[orbi_referral]":key},"orbi-ref-coupon-"+key);
      const fields={};discounts.forEach((d,i)=>{fields["discounts["+i+"][discount]"]=d.id;});
      fields["discounts["+discounts.length+"][coupon]"]=coupon.id;
      fields["proration_behavior"]="none";
      await deps.stripe("subscriptions/"+encodeURIComponent(sub.id),fields,"orbi-ref-apply-"+key);
      await set(row.friend_uid,"applied",{coupon:coupon.id});out.applied++;
    }catch(e){out.failed++;console.error("Referral credit not applied",e?.message||"error");}
  }
  return out;
}
async function hex(s){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("orbi-referral:"+s));return [...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,"0")).join("");}
export async function forgetReferrals(db,uid){
  for(const q of ["DELETE FROM referral_codes WHERE uid=?","DELETE FROM referrals WHERE friend_uid=?1 OR referrer_uid=?1"]){
    try{await db.prepare(q).bind(uid).run();}catch(e){if(!/no such table/i.test(String(e?.message)))throw e;}
  }
}
