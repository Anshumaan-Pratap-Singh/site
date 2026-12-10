import {roleFitReview,roleFitStatus,roleFitTips,roleFitSaveDocs,roleFitDoc,roleFitHistory,roleFitResult,roleFitDelete,roleFitForget,workersAiReport} from "./role-fit.mjs";
import {leaderboard} from "./leaderboard.mjs";
import {profile,forgetProfile} from "./profile.mjs";
import {referralSummary,claimReferral,referredTrial,referralPaid,processReferrals,forgetReferrals,REFERRAL_TRIAL_DAYS} from "./referrals.mjs";
import {adminPage} from "./tracker-admin-page.mjs";
import {adminDashboardPage,readAdminSummary} from "./admin-dashboard.mjs";
import {subscriberAccounts,financeSnapshot,rankedAnalytics,githubBuilds,paidCohorts,checkoutCohort} from "./admin-data.mjs";
import {stripeLive,stripeProblem} from "./admin-stripe.mjs";
import {connectionReport} from "./admin-connections.mjs";
import {promotionInput,promotionReport,createPromotion,disablePromotion,addRegionalPrice} from "./admin-promotions.mjs";
import {readMarkets,marketReport,saveMarket,createMarketPrice,priceMonths} from "./admin-markets.mjs";
import {catalogue as practiceCatalogue,practicePresets,practiceMutation} from "./admin-practice.mjs";
import {marketingPreference,marketingConsent,unsubscribe,campaignReport,campaignMutation,dispatchCampaigns,deleteMarketingRecords} from "./admin-campaigns.mjs";
import {preference as analyticsPreference,consent as analyticsConsent,recordActivity,usageReport,subscriberPractice,observeHealth,healthHistory,removeAnalytics} from "./admin-analytics.mjs";
import {mfaSession,mfaStatus,startEnrolment,confirmEnrolment,verifyFactor,regenerateRecovery,resetOwnFactor,clearFactor,factorStates,mfaCookieHeader} from "./admin-mfa.mjs";
import {accessPolicy,subscriberSession,setPolicy,resolvePolicyAccount,resolveFirebasePolicyAccount,listPolicies,delegated,listDelegates,changeDelegate,removeAccessRecords} from "./admin-access.mjs";
import {firebaseDirectoryLookup} from "./firebase-directory.mjs";
import {settings as adminSettings,operations,expenses,contentList,contentQuestion,contentAsset,codingPart,mutate as adminMutate,audit as adminAudit,submitTicket,publishScheduled,publishedLessonOverrides} from "./admin-store.mjs";
import {infrastructure} from "./infrastructure.mjs";
import {contractPdf} from "./contract-pdf.mjs";
import {sendEmail,emailConfigured,base64} from "./email.mjs";
import {DAY,formatLondon,money,cancellationText,endedText,coolingOffText,refundText,renewalReminderText,proRataRefund} from "./notices.mjs";
export {formatLondon};
/* OrbiTrading subscription gateway. No Stripe secrets or premium files are exposed by this module. */
const enc=new TextEncoder(),dec=new TextDecoder();
const PROJECT="trading-practice-aps",COOKIE="__Host-orbi_session",TTL=300,MAX_CHECK_AGE=300000;
// The canonical web and Android endpoints must never serve test billing.
const LIVE_HOSTS=new Set(["orbitrading.org","orbitrading.amsmzk07.workers.dev"]);
const PAGES=new Set(["dashboard","trading","coding","lessons","trainers","games","firms"]);
// The app's single web address; tabs follow the hash, as in /admin/#section.
const WORKSPACE="/workspace/";
const PUBLIC=new Set(["admin-math.js","cloud.js","auth.js","routing.js","paywall.js","paywall.css","manifest.webmanifest","app.css","ui.css","cards.css","anim.css","tip.css","motion.css","lesson.css","auth.css","orbital-v21.css","branding.css","game-fit.css","workspace.css","icons/icon-source.svg","icons/icon-wordmark.svg","icons/icon-192.png","icons/icon-512.png","icons/apple-touch-icon.png","icons/icon-maskable.png","404.html"]);
const PREMIUM_SCRIPTS=["dice3d.js","app-orbital-v21.js","anim.js","motion-orbital-v21.js","orbital-v21.js","frac.js"];
const now=()=>Date.now(),hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,"0")).join("");
const hash=async s=>hex(await crypto.subtle.digest("SHA-256",enc.encode(s)));
function bytes(s){return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));}
const decode=s=>JSON.parse(dec.decode(bytes(s)));
class HttpError extends Error{constructor(status,message){super(message);this.status=status;}}
const deny=(status,message)=>{throw new HttpError(status,message);};
function json(value,status=200,headers={}){return new Response(JSON.stringify(value),{status,headers:{"content-type":"application/json","cache-control":"private, no-store","x-content-type-options":"nosniff",...headers}});}
function revalidate(res){const h=new Headers(res.headers);h.set("cache-control","public, max-age=0, must-revalidate");h.set("x-content-type-options","nosniff");return new Response(res.body,{status:res.status,statusText:res.statusText,headers:h});}
function uncached(res){const h=new Headers(res.headers);h.set("cache-control","private, no-store");h.delete("etag");h.delete("last-modified");h.set("x-content-type-options","nosniff");return new Response(res.body,{status:res.status,statusText:res.statusText,headers:h});}
function originCheck(req){const origin=req.headers.get("origin");if(origin!==new URL(req.url).origin)deny(403,"Cross-origin request blocked");}
export function billingConfigIssues(env){
  const issues=[];
  if(!env.BILLING_DB)issues.push("BILLING_DB missing");
  if(!/^price_[A-Za-z0-9]+$/.test(env.STRIPE_PRICE_ID||""))issues.push("STRIPE_PRICE_ID invalid");
  if(env.STRIPE_INDIA_PRICE_ID&&(!/^price_[A-Za-z0-9]+$/.test(env.STRIPE_INDIA_PRICE_ID)||env.STRIPE_INDIA_PRICE_ID===env.STRIPE_PRICE_ID))issues.push("STRIPE_INDIA_PRICE_ID invalid");
  if(!["test","live"].includes(env.STRIPE_MODE))issues.push("STRIPE_MODE invalid");
  if((env.ORBI_ENVIRONMENT==="production"&&env.STRIPE_MODE!=="live")||
    (env.ORBI_ENVIRONMENT==="sandbox"&&env.STRIPE_MODE!=="test"))issues.push("Stripe mode does not match the Worker environment");
  if(typeof env.STRIPE_SECRET_KEY!=="string"||!env.STRIPE_SECRET_KEY)issues.push("STRIPE_SECRET_KEY missing");
  else if(!((env.STRIPE_MODE==="test"&&/^[sr]k_test_/.test(env.STRIPE_SECRET_KEY))||(env.STRIPE_MODE==="live"&&/^[sr]k_live_/.test(env.STRIPE_SECRET_KEY))))issues.push("STRIPE_SECRET_KEY prefix does not match STRIPE_MODE");
  if(typeof env.STRIPE_WEBHOOK_SECRET!=="string"||!env.STRIPE_WEBHOOK_SECRET)issues.push("STRIPE_WEBHOOK_SECRET missing");
  else if(!env.STRIPE_WEBHOOK_SECRET.startsWith("whsec_"))issues.push("STRIPE_WEBHOOK_SECRET prefix invalid");
  return issues;
}
function config(env){return billingConfigIssues(env).length===0;}
let jwks=null,jwksExpiry=0,jwksRefreshedAt=0;
let importedKeys=new Map();
const upstreamTimeout=()=>AbortSignal.timeout(10000);

async function readText(req,limit){
  if(Number(req.headers.get("content-length"))>limit)deny(413,"Request body too large");
  if(!req.body)return "";
  const reader=req.body.getReader(),decoder=new TextDecoder();
  let size=0,text="";
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)return text+decoder.decode();
      size+=value.byteLength;
      if(size>limit){
        void reader.cancel().catch(()=>{});
        deny(413,"Request body too large");
      }
      text+=decoder.decode(value,{stream:true});
    }
  }finally{reader.releaseLock();}
}
async function readJson(req,limit,message="Invalid request"){
  const raw=await readText(req,limit);
  try{return JSON.parse(raw);}catch{deny(400,message);}
}
export async function verifyFirebase(token,fetcher=fetch){
  if(typeof token!=="string"||token.length>16000)deny(401,"Sign in again");
  const parts=token.split(".");let h,p,signature;try{if(parts.length!==3||parts.some(s=>!(/^[A-Za-z0-9_-]+$/.test(s))||s.length%4===1))throw Error();h=decode(parts[0]);p=decode(parts[1]);signature=bytes(parts[2]);if(!h||typeof h!=="object"||Array.isArray(h)||!p||typeof p!=="object"||Array.isArray(p))throw Error();}catch{deny(401,"Invalid identity token");}
  const t=Math.floor(now()/1000);
  if(h.alg!=="RS256"||typeof h.kid!=="string"||p.aud!==PROJECT||p.iss!=="https://securetoken.google.com/"+PROJECT||typeof p.sub!=="string"||!p.sub||p.sub.length>128||!Number.isFinite(p.exp)||p.exp<=t||!Number.isFinite(p.iat)||p.iat>t+30||!Number.isFinite(p.auth_time)||p.auth_time>t+30||p.firebase?.sign_in_provider==="anonymous"||p.email_verified!==true)deny(401,"Verified sign-in required");
  const at=now();
  const unknown=jwks&&!jwks.some(k=>k.kid===h.kid);
  if(!jwks||jwksExpiry<=at||(unknown&&at-jwksRefreshedAt>=30000)){
    jwksRefreshedAt=at;
    const r=await fetcher("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",{signal:upstreamTimeout()});
    if(!r.ok)deny(503,"Identity verification unavailable");
    const d=await r.json();if(!Array.isArray(d.keys))deny(503,"Identity verification unavailable");
    jwks=d.keys;importedKeys=new Map();jwksExpiry=now()+Math.min(3600,Number((r.headers.get("cache-control")||"").match(/max-age=(\d+)/)?.[1]||300))*1000;
  }
  const k=jwks.find(x=>x.kid===h.kid);if(!k)deny(401,"Unknown signing key");
  // Cache only the public cryptographic key, never identity or entitlement decisions.
  const keys=importedKeys;
  let imported=keys.get(h.kid);
  if(!imported){imported=crypto.subtle.importKey("jwk",k,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);keys.set(h.kid,imported);}
  let pub;try{pub=await imported;}catch(error){if(keys.get(h.kid)===imported)keys.delete(h.kid);throw error;}
  if(!await crypto.subtle.verify("RSASSA-PKCS1-v1_5",pub,signature,enc.encode(parts[0]+"."+parts[1])))deny(401,"Invalid identity signature");
  return {uid:p.sub,email:typeof p.email==="string"?p.email:null,exp:p.exp,authTime:p.auth_time,emailVerified:p.email_verified===true};
}
async function identity(req){const value=req.headers.get("authorization")||"";if(!value.startsWith("Bearer "))deny(401,"Sign in first");return verifyFirebase(value.slice(7));}
async function stripe(env,path,fields,idem,method,version){
  const headers={authorization:"Bearer "+env.STRIPE_SECRET_KEY,"stripe-version":version||(path.startsWith("checkout/sessions")?"2025-09-30.clover":"2025-06-30.basil")};
  if(idem)headers["idempotency-key"]=idem;
  let options={headers,signal:upstreamTimeout()};
  if(method)options.method=method;
  if(fields){options.method=method||"POST";headers["content-type"]="application/x-www-form-urlencoded";options.body=new URLSearchParams(fields);}
  const r=await fetch("https://api.stripe.com/v1/"+path,options),data=await r.json();
  if(!r.ok){
    const code=data.error?.code||"unknown";
    const reason=r.status===401?"invalid_key":r.status===403?"permission_denied":code==="resource_missing"?"resource_missing":code==="invalid_request_error"||data.error?.type==="invalid_request_error"?"invalid_request":r.status===429?"rate_limited":"stripe_unavailable";
    console.warn("Stripe API request failed",r.status,code,path.split("?")[0].split("/")[0]);
    const error=new HttpError(503,env.STRIPE_MODE==="test"?(reason==="resource_missing"?"Billing setup: test price or customer not found in the connected Stripe sandbox.":reason==="invalid_key"?"Billing setup: Stripe rejected the sandbox secret key.":reason==="permission_denied"?"Billing setup: Stripe key lacks required permissions.":"Billing temporarily unavailable ("+reason+(data.error?.message?": "+String(data.error.message).slice(0,300):"")+")."):"Billing temporarily unavailable");
    error.billingReason=reason;throw error;
  }
  return data;
}
const stmt=(e,q,...args)=>e.BILLING_DB.prepare(q).bind(...args);
async function customer(env,uid){return (await stmt(env,"SELECT stripe_customer FROM customers WHERE uid=?",uid).first())?.stripe_customer||null;}
async function getCustomer(env,user){
  let id=await customer(env,user.uid);if(id)return id;
  const fields={"metadata[firebase_uid]":user.uid};if(user.email)fields.email=user.email;
  const c=await stripe(env,"customers",fields,"orbi-customer-"+await hash(user.uid));
  await stmt(env,"INSERT INTO customers(uid,stripe_customer,updated_at) VALUES(?,?,?) ON CONFLICT(uid) DO NOTHING",user.uid,c.id,now()).run();
  return await customer(env,user.uid);
}
// Live prices that were sold before a base-price change. Existing subscribers on them must keep access,
// management, notices and refunds even when no D1 price-history row exists (8 Dec 2026: £9.99 -> £6.99).
export const LEGACY_LIVE_PRICES=Object.freeze(["price_1UhPxF3q0YxabAGfNx6OWRFr","price_1UkEfO3q0YxabAGfbtJHBPaP","price_1UkEfe3q0YxabAGfyhHpSbys"]);
export const configuredPrices=env=>[...new Set([env.STRIPE_PRICE_ID,env.STRIPE_INDIA_PRICE_ID,...(env.STRIPE_MODE==="live"?LEGACY_LIVE_PRICES:[]),...(env.BILLING_MARKETS?.history||[])].filter(Boolean))];
const hasPrice=(price,id)=>Array.isArray(price)?price.includes(id):price===id;
export function subscriptionState(subs,price){
  const relevant=subs.filter(s=>s.items?.data?.some(i=>hasPrice(price,i.price?.id)));
  const eligible=relevant.find(s=>["active","trialing"].includes(s.status)&&!s.pause_collection);
  const existing=relevant.find(s=>!["canceled","incomplete_expired"].includes(s.status));
  // `ever` covers every past subscription on the account, so a trial is offered only once per account.
  return {active:!!eligible,status:eligible?.status||existing?.status||relevant[0]?.status||"none",existing:!!existing,ever:subs.length>0};
}
async function allSubscriptions(env,id){
  const subs=[];let after="";
  for(let i=0;i<20;i++){const q=new URLSearchParams({customer:id,status:"all",limit:"100"});if(after)q.set("starting_after",after);
    const r=await stripe(env,"subscriptions?"+q);subs.push(...r.data);if(!r.has_more)return subs;after=r.data.at(-1)?.id;if(!after)break;}
  deny(503,"Unable to verify all subscriptions");
}
async function sync(env,uid,id,validatedPlan){
  // Every entitlement writer, including webhooks, verifies the configured
  // price first. Provider/configuration errors cannot write inactive state.
  if(!validatedPlan)await plan(env);
  const checked=now(),state=id?subscriptionState(await allSubscriptions(env,id),configuredPrices(env)):{active:false,status:"none",existing:false,ever:false};
  await stmt(env,"INSERT INTO entitlements(uid,active,status,checked_at) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET active=excluded.active,status=excluded.status,checked_at=excluded.checked_at WHERE entitlements.checked_at<=excluded.checked_at",uid,Number(state.active),state.status,checked).run();
  return state;
}
function cookie(req){return (req.headers.get("cookie")||"").split(";").map(s=>s.trim()).find(s=>s.startsWith(COOKIE+"="))?.slice(COOKIE.length+1)||"";}
function cookieHeader(token,max){return COOKIE+"="+token+"; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age="+max;}
async function revoke(req,env){const token=cookie(req);if(/^[a-f0-9]{64}$/.test(token))await stmt(env,"DELETE FROM sessions WHERE token_hash=?",await hash(token)).run();}
// Bound maintenance work and use the existing expiry index; no schema change.
export async function pruneExpiredSessions(env,at=now()){
  return stmt(env,"DELETE FROM sessions WHERE token_hash IN (SELECT token_hash FROM sessions WHERE expires_at<=? ORDER BY expires_at LIMIT 256)",at).run();
}
async function session(req,env,user,state){
  if(!state.active){
    await revoke(req,env);
    return {header:cookieHeader("",0),expiresAt:0};
  }
  const token=hex(crypto.getRandomValues(new Uint8Array(32))),age=Math.min(TTL,user.exp-Math.floor(now()/1000));
  if(age<=0)deny(401,"Sign in again");
  await pruneExpiredSessions(env);
  const expiresAt=now()+age*1000;
  const prior=cookie(req);
  const writes=[stmt(env,"INSERT INTO sessions(token_hash,uid,expires_at) VALUES(?,?,?)",await hash(token),user.uid,expiresAt)];
  if(/^[a-f0-9]{64}$/.test(prior)){
    // Rotate only if the replacement can be written in the same transaction.
    writes.push(stmt(env,"DELETE FROM sessions WHERE token_hash=?",await hash(prior)));
  }
  await env.BILLING_DB.batch(writes);
  return {header:cookieHeader(token,age),expiresAt};
}
async function verifiedSession(req,env,uid=null,tracker=false){
  const token=cookie(req);
  if(!env.BILLING_DB||!/^[a-f0-9]{64}$/.test(token))return null;
  const at=now();
  const digest=await hash(token);
  let row;
  try{row=await subscriberSession(env.BILLING_DB,digest,at,MAX_CHECK_AGE,tracker);}
  catch(e){
    // Compatibility for an older schema without access overrides. Other database
    // errors must not grant access. Install the additive migration before rollout.
    if(!/no such table/i.test(String(e?.message)))throw e;
    const prior=await stmt(env,"SELECT s.uid,s.expires_at,e.checked_at FROM sessions s JOIN entitlements e ON s.uid=e.uid WHERE s.token_hash=? AND s.expires_at>? AND e.active=1 AND e.checked_at>?",digest,at,at-MAX_CHECK_AGE).first();
    row=prior?{uid:prior.uid,expiresAt:Math.min(prior.expires_at,prior.checked_at+MAX_CHECK_AGE)}:null;
  }
  // Administrative access is role-derived, never represented as a paid entitlement.
  // Only look up the role on the uncommon path where ordinary access is absent.
  if(!row){
    const owners=adminUids(env);
    if(owners.length){
      const placeholders=owners.map(()=>"?").join(",");
      const prefix="SELECT s.uid,s.expires_at FROM sessions s WHERE s.token_hash=? AND s.expires_at>? AND ";
      try{
        const admin=await stmt(env,prefix+"(s.uid IN ("+placeholders+") OR EXISTS (SELECT 1 FROM admin_delegates d WHERE d.uid=s.uid))",digest,at,...owners).first();
        if(admin)row={uid:admin.uid,expiresAt:admin.expires_at};
      }catch(e){
        // Owner-only compatibility before the delegate migration; never infer a delegate.
        if(!/no such table.*admin_delegates/i.test(String(e?.message)))throw e;
        const owner=await stmt(env,prefix+"s.uid IN ("+placeholders+")",digest,at,...owners).first();
        if(owner)row={uid:owner.uid,expiresAt:owner.expires_at};
      }
    }
  }
  return row&&(!uid||row.uid===uid)?row:null;
}
async function entitled(req,env,uid=null){return !!await verifiedSession(req,env,uid);}
function isPage(p){return p==="/"||p==="/index.html"||/^\/workspace(?:\/(?:index\.html)?)?$/.test(p);}
// /dashboard/, /coding/?view=python, /firms.html → /workspace/#dashboard, #coding-python, #firms.
function workspaceRedirect(u){
  const m=u.pathname.match(/^\/([a-z]+)(?:\/(?:index\.html)?|\.html)?$/),tab=m&&(m[1]==="glossary"?"dashboard":m[1]);
  if(!tab||!PAGES.has(tab))return null;
  const target=new URL(WORKSPACE,u),view=u.searchParams.get("view")||"";
  target.search=u.search;target.searchParams.delete("view");
  target.hash=tab+(/^[a-z0-9-]{1,80}$/i.test(view)?"-"+view:"");
  return Response.redirect(target.href,308);
}
async function shell(req,env){
  const head=req.method==="HEAD";
  const res=await env.ASSETS.fetch(head?new Request(req,{method:"GET"}):req);
  if(!res.ok||!res.headers.get("content-type")?.includes("text/html"))return uncached(res);
  let html=await res.text();
  html=html.replace(/<html\b/i,"<html data-orbi-paywall");
  for(const name of PREMIUM_SCRIPTS)html=html.replace('<script src="'+name+'"></script>',"");
  html=html.replace("</body>",'<script src="paywall.js"></script></body>');
  if(!html.includes('src="paywall.js"')||PREMIUM_SCRIPTS.some(n=>html.includes('src="'+n+'"')))deny(503,"Application shell unavailable");
  return uncached(new Response(head?null:html,{status:200,headers:{"content-type":"text/html; charset=utf-8"}}));
}
async function plan(env,priceId=env.STRIPE_PRICE_ID,existing=false){
  const p=await stripe(env,"prices/"+encodeURIComponent(priceId));
  if((!p.active&&!existing)||!p.recurring||p.type!=="recurring"||p.livemode!==(env.STRIPE_MODE==="live"))deny(503,"Subscription plan unavailable");
  if(priceId!==env.STRIPE_PRICE_ID&&(!priceMonths(p)||!Number.isSafeInteger(p.unit_amount)||p.unit_amount<1))deny(503,"Regional subscription plan unavailable");
  return {currency:p.currency,amount:p.unit_amount,interval:p.recurring.interval,intervalCount:p.recurring.interval_count};
}
function checkoutURL(req){return new URL(WORKSPACE,req.url).href;}
export function publishableKey(env){
  const key=env.STRIPE_PUBLISHABLE_KEY||"";
  const prefix=env.STRIPE_MODE==="test"?"pk_test_":env.STRIPE_MODE==="live"?"pk_live_":"";
  return prefix&&key.startsWith(prefix)&&/^pk_(test|live)_[A-Za-z0-9]+$/.test(key)?key:null;
}
export const POLICY_VERSION="2026-12-09-v13";
// New accounts get a short card-required trial. One trial per account and per payment card.
export const TRIAL_DAYS=3;
export const trialDaysFor=state=>state?.ever?0:TRIAL_DAYS;
// A friend who joined through a referral link gets a 30-day trial instead (worker/referrals.mjs).
async function trialDaysForUser(env,uid,state){return state?.ever?0:await referredTrial(env.BILLING_DB,uid)?REFERRAL_TRIAL_DAYS:TRIAL_DAYS;}
const PREVIOUS_CONTRACT_SNAPSHOT="1. What OrbiTrading provides\n\nOrbiTrading provides digital educational material and interactive practice for quantitative trading interviews: question banks, coding exercises, lessons, trainers, simulations and related resources. The platform is not a brokerage or investment service. Games use simulated outcomes; no real financial trades or prizes are offered.\n\nMaterials are for learning and interview preparation, not personalised financial, investment, legal or tax advice. We do not promise an interview, job offer, trading return or affiliation with any firm named in the materials.\n\n2. Accounts and eligibility\n\nUse accurate account information, protect your sign-in credentials and do not share your account. A single account is intended to provide access to the website and supported Android app. You can delete your account at any time from the account menu; this ends any subscription or free trial immediately. Customers must be aged 18 or over and ordinarily resident in the United Kingdom or in the United States, Canada, Australia, New Zealand, Japan, Singapore, Hong Kong, South Korea, Taiwan, Malaysia, Switzerland, Mexico, the Cayman Islands, the British Virgin Islands and Bermuda (see section 8).\n\nAccess requires a compatible internet-connected browser or supported Android device, email or supported Google sign-in, and a verified account. Premium content is delivered online; offline access is not promised. Some practice tools may require JavaScript and current browser features.\n\n3. Subscription agreement\n\nPremium is £9.99 per month, including any tax, and renews automatically every month unless cancelled. New members get a 3-day free trial: a payment card is required to start it, nothing is charged during the trial, and the first £9.99 payment is taken when the trial ends unless you cancel before then. The free trial is available once per account and once per payment card; if your account has had a subscription before, or the card has already been used for an OrbiTrading trial, no trial applies and the first payment is taken immediately. There is no fixed minimum term beyond the monthly subscription. Review the subscription and refund policy before buying. Payment processing is handled by Stripe. The contract is formed when the customer has accepted the final terms and completed checkout, whether checkout starts a free trial or takes a first payment. Immediate access requires your separate express request and your acknowledgement that you lose your first 14-day cancellation right once access begins. Your right to cancel for a part refund within 14 days after a free trial turns into a paid subscription is explained in the subscription and refund policy.\n\n4. Licence and fair use\n\nSubject to your subscription, you receive a personal, non-exclusive, non-transferable licence to use the service for your own study. Do not redistribute, resell or systematically extract proprietary question banks, code or materials, share credentials, interfere with security or infringe third-party rights. This does not restrict rights granted by law or by applicable open-source licences.\n\nFirm names and marks belong to their respective owners. References are for preparation and identification, not endorsement. We must respect third-party copyright and confidentiality.\n\n5. Changes and service availability\n\nWe may improve, correct or update materials. Material adverse changes to paid access or future prices will be notified reasonably in advance, with an opportunity to cancel before the change takes effect. We will not apply a higher price retrospectively. We may temporarily restrict access when reasonably necessary for security, unlawful conduct or serious breach, with notice and an opportunity to resolve where appropriate. Refund rights and statutory remedies remain available.\n\n6. Your consumer rights\n\nWe must provide digital content and services meeting applicable legal standards, including the Consumer Rights Act 2015. Nothing here limits rights that cannot lawfully be excluded, including remedies for faulty or misdescribed content, or liability for death or personal injury caused by negligence, fraud or fraudulent misrepresentation. We are responsible for foreseeable loss caused by our breach, subject to applicable law. Educational outcomes are not guaranteed.\n\n7. Complaints and applicable law\n\nContact us using the details below. We aim to reply within 5 working days and to resolve complaints fairly. The agreement is governed by the law of England and Wales, without removing mandatory consumer protections or rights to bring proceedings in a court available under the law of your home jurisdiction. Subscriptions are available to UK consumers and to consumers in the countries listed in section 8.\n\nRead the privacy notice for information about personal data.\n\n8. Customers outside the United Kingdom\n\nOrbiTrading is available outside the UK in the United States, Canada, Australia, New Zealand, Japan, Singapore, Hong Kong, South Korea, Taiwan, Malaysia, Switzerland, Mexico, the Cayman Islands, the British Virgin Islands and Bermuda. For these customers, payment is handled by Stripe's merchant of record service: the subscription is sold through Onelink, a Stripe company, which is the seller for the payment, calculates and collects any local sales tax, VAT or GST, and issues your receipts and tax invoices. Prices are shown at checkout, can be shown in your local currency, and may include local tax. OrbiTrading still provides the service, your account and support under these terms. Onelink's own customer terms, shown at checkout, apply to the payment, and Onelink may offer refunds or cooling-off rights required in your country. Nothing in these terms removes rights you have under the consumer law of the country where you live.\n\nTrader and contact details\n\nOrbiTrading is operated by an individual trading under the name OrbiTrading in the United Kingdom.\n\nLegal trader / data controller\n\nAnshumaan Pratap Singh\n\nBusiness geographical address\n\nRoom 217D, Trinity View, 31 Friars' Road, Coventry, CV1 2JE, United Kingdom\n\nSupport, complaints and privacy requests\n\nsupport@orbitrading.org\n\nBusiness telephone\n\n+44 7380 615158\n\nSUBSCRIPTION AND REFUND POLICY\n\n1. Plan and payment\n\nOrbiTrading Premium — £9.99 per month. One subscription covers the same account on the website and supported Android app. New members start with a 3-day free trial. A payment card is required to start it, nothing is charged during the trial, and the first £9.99 payment is taken automatically when the trial ends unless you cancel before then. We email you a reminder about 24 hours before the trial ends, with the date of the first payment and how to cancel. Each later monthly period renews automatically until cancelled, and we email you a reminder about 3 days before a payment at least every 6 months. The free trial is available once per account and once per payment card: if your account has had a subscription before, or the card has already been used for an OrbiTrading trial, the trial does not apply and the first payment is taken immediately. To check this we keep a one-way code derived from the card by Stripe, which cannot be turned back into card details. There is no annual commitment or setup fee. Accepted payment methods are shown at checkout. Access begins when checkout is completed and your entitlement is verified.\n\n£9.99 is the total monthly price for UK customers, including any tax. Subscriptions are available to people aged 18 or over who live in the United Kingdom or in the United States, Canada, Australia, New Zealand, Japan, Singapore, Hong Kong, South Korea, Taiwan, Malaysia, Switzerland, Mexico, the Cayman Islands, the British Virgin Islands and Bermuda. Any future price change will be explained in advance and customers can cancel before it takes effect.\n\nOutside the UK: in the countries listed above, the subscription is sold through Onelink (a Stripe company) as merchant of record. The price at checkout may be shown in your local currency and include local tax; the same 3-day free trial, renewal and cancellation steps apply.\n\n2. Stop future renewals\n\nOpen your profile menu, choose Manage subscription, select Cancel subscription and confirm. This stops automatic renewal. If you cancel during the free trial, you will not be charged and access continues until the trial ends. Otherwise, access continues until the end of the period you have paid for, and no further payments are taken. You can resume a cancelled subscription before that date. Uninstalling the app does not cancel the subscription. Deleting your account (account menu, Delete account) ends the subscription or free trial immediately instead of at the end of the period.\n\nWe email you a confirmation as soon as you cancel, with the date your subscription ends, and another email when it has ended. If you cannot sign in, email support@orbitrading.org and we will cancel for you and confirm by email.\n\n3. Cooling-off and refunds\n\nWhen you first subscribe: you have a 14-day cancellation right from the day the contract starts (the day your free trial starts, if you have one). Before checkout you are asked to request immediate access to the digital content and to acknowledge that you lose this first cancellation right once access begins. Because access starts straight away, this first right ends at that point.\n\nAfter your free trial turns into a paid subscription: you have a further 14 days, starting on the day of the first payment, to cancel and get a refund for the unused part of that month. A started day counts as used: for example, if you cancel on day 4 of a 31-day month, you get 27/31 of the payment back. We email you when the first payment is taken to tell you about this right and the date it ends. To use it, open Manage subscription and select Cancel and refund, or email us. Customers outside the UK should email us (see section 4). Your access ends at once, and the refund is sent to the card you paid with straight away. Banks usually show it within 5 to 10 working days.\n\nOther cancellations stop the next renewal; the current month is not refunded. This never limits your legal rights, including refunds for faulty, unavailable or misdescribed content and for unauthorised payments.\n\n4. How to cancel or ask for a refund by email\n\nYou can always cancel or ask for a refund by email instead of using your account. Send a clear request to support@orbitrading.org from your account email address. You can use this wording, but you do not have to:\n\nI give notice that I wish to cancel my OrbiTrading Premium subscription contract. Ordered on: [date]. Name: [name]. Account email: [email]. Date: [date].\n\nWe will confirm by email within one working day. Any refund you are due is made to the card you paid with within 14 days of your request. Never send your full card number or security code. Customers outside the UK pay Onelink (a Stripe company), which handles refunds under its customer terms shown at checkout and any rights you have under local law; email us and we will arrange it.\n\n5. Emails we send about your subscription\n\nWe send these emails to your account address, from noreply@orbitrading.org:\n\na contract confirmation when you subscribe, with a PDF copy of these terms;\n\na reminder about 24 hours before a free trial ends;\n\na cooling-off notice when your free trial turns into a paid subscription;\n\na reminder about 3 days before a payment, at least every 6 months;\n\na confirmation when you cancel, and a notice when your subscription ends;\n\na refund confirmation if you use your cooling-off right.\n\nYou can reply to any of them to reach us.\n\nTrader and contact details\n\nOrbiTrading is operated by an individual trading under the name OrbiTrading in the United Kingdom.\n\nLegal trader / data controller\n\nAnshumaan Pratap Singh\n\nBusiness geographical address\n\nRoom 217D, Trinity View, 31 Friars' Road, Coventry, CV1 2JE, United Kingdom\n\nSupport, complaints and privacy requests\n\nsupport@orbitrading.org\n\nBusiness telephone\n\n+44 7380 615158";
const V9_CONTRACT_SNAPSHOT="1. What OrbiTrading provides\n\nOrbiTrading provides digital educational material and interactive practice for quantitative trading interviews: question banks, coding exercises, lessons, trainers, simulations and related resources. The platform is not a brokerage or investment service. Games use simulated outcomes; no real financial trades or prizes are offered.\n\nMaterials are for learning and interview preparation, not personalised financial, investment, legal or tax advice. We do not promise an interview, job offer, trading return or affiliation with any firm named in the materials.\n\n2. Accounts and eligibility\n\nUse accurate account information, protect your sign-in credentials and do not share your account. A single account is intended to provide access to the website and supported Android app. You can delete your account at any time from the account menu; this ends any subscription or free trial immediately. Customers must be aged 18 or over and ordinarily resident in the United Kingdom or in the United States, Canada, Australia, New Zealand, Japan, Singapore, Hong Kong, South Korea, Taiwan, Malaysia, Switzerland, Mexico, the Cayman Islands, the British Virgin Islands, Bermuda and India (see section 8).\n\nAccess requires a compatible internet-connected browser or supported Android device, email or supported Google sign-in, and a verified account. Premium content is delivered online; offline access is not promised. Some practice tools may require JavaScript and current browser features.\n\n3. Subscription agreement\n\nPremium is £9.99 per month in the UK and ₹200 per month in India, including any tax; other supported countries see their price at checkout. The subscription renews automatically every month unless cancelled. New members get a 3-day free trial: a payment card is required to start it, nothing is charged during the trial, and the first monthly payment at the price disclosed at checkout is taken when the trial ends unless you cancel before then. The free trial is available once per account and once per payment card; if your account has had a subscription before, or the card has already been used for an OrbiTrading trial, no trial applies and the first payment is taken immediately. There is no fixed minimum term beyond the monthly subscription. Review the subscription and refund policy before buying. Payment processing is handled by Stripe. The contract is formed when the customer has accepted the final terms and completed checkout, whether checkout starts a free trial or takes a first payment. Immediate access requires your separate express request and your acknowledgement that you lose your first 14-day cancellation right once access begins. Your right to cancel for a part refund within 14 days after a free trial turns into a paid subscription is explained in the subscription and refund policy.\n\n4. Licence and fair use\n\nSubject to your subscription, you receive a personal, non-exclusive, non-transferable licence to use the service for your own study. Do not redistribute, resell or systematically extract proprietary question banks, code or materials, share credentials, interfere with security or infringe third-party rights. This does not restrict rights granted by law or by applicable open-source licences.\n\nFirm names and marks belong to their respective owners. References are for preparation and identification, not endorsement. We must respect third-party copyright and confidentiality.\n\n5. Changes and service availability\n\nWe may improve, correct or update materials. Material adverse changes to paid access or future prices will be notified reasonably in advance, with an opportunity to cancel before the change takes effect. We will not apply a higher price retrospectively. We may temporarily restrict access when reasonably necessary for security, unlawful conduct or serious breach, with notice and an opportunity to resolve where appropriate. Refund rights and statutory remedies remain available.\n\n6. Your consumer rights\n\nWe must provide digital content and services meeting applicable legal standards, including the Consumer Rights Act 2015. Nothing here limits rights that cannot lawfully be excluded, including remedies for faulty or misdescribed content, or liability for death or personal injury caused by negligence, fraud or fraudulent misrepresentation. We are responsible for foreseeable loss caused by our breach, subject to applicable law. Educational outcomes are not guaranteed.\n\n7. Complaints and applicable law\n\nContact us using the details below. We aim to reply within 5 working days and to resolve complaints fairly. The agreement is governed by the law of England and Wales, without removing mandatory consumer protections or rights to bring proceedings in a court available under the law of your home jurisdiction. Subscriptions are available to UK consumers and to consumers in the countries listed in section 8.\n\nRead the privacy notice for information about personal data.\n\n8. Customers outside the United Kingdom\n\nOrbiTrading is available outside the UK in the United States, Canada, Australia, New Zealand, Japan, Singapore, Hong Kong, South Korea, Taiwan, Malaysia, Switzerland, Mexico, the Cayman Islands, the British Virgin Islands, Bermuda and India. For these customers, payment is handled by Stripe's merchant of record service: the subscription is sold through Onelink, a Stripe company, which is the seller for the payment, calculates and collects any local sales tax, VAT or GST, and issues your receipts and tax invoices. Prices are shown at checkout, can be shown in your local currency, and may include local tax. OrbiTrading still provides the service, your account and support under these terms. Onelink's own customer terms, shown at checkout, apply to the payment, and Onelink may offer refunds or cooling-off rights required in your country. Nothing in these terms removes rights you have under the consumer law of the country where you live.\n\nTrader and contact details\n\nOrbiTrading is operated by an individual trading under the name OrbiTrading in the United Kingdom.\n\nLegal trader / data controller\n\nAnshumaan Pratap Singh\n\nBusiness geographical address\n\nRoom 217D, Trinity View, 31 Friars' Road, Coventry, CV1 2JE, United Kingdom\n\nSupport, complaints and privacy requests\n\nsupport@orbitrading.org\n\nBusiness telephone\n\n+44 7380 615158\n\nSUBSCRIPTION AND REFUND POLICY\n\n1. Plan and payment\n\nOrbiTrading Premium — monthly subscription. One subscription covers the same account on the website and supported Android app. New members start with a 3-day free trial. A payment card is required to start it, nothing is charged during the trial, and the first monthly payment at the price disclosed at checkout is taken automatically when the trial ends unless you cancel before then. We email you a reminder about 24 hours before the trial ends, with the date of the first payment and how to cancel. Each later monthly period renews automatically until cancelled, and we email you a reminder about 3 days before a payment at least every 6 months. The free trial is available once per account and once per payment card: if your account has had a subscription before, or the card has already been used for an OrbiTrading trial, the trial does not apply and the first payment is taken immediately. To check this we keep a one-way code derived from the card by Stripe, which cannot be turned back into card details. There is no annual commitment or setup fee. Accepted payment methods are shown at checkout. Access begins when checkout is completed and your entitlement is verified.\n\n£9.99 is the total monthly price for UK customers and ₹200 is the total monthly price for Indian customers, including any tax. Other supported countries see their price at checkout. Subscriptions are available to people aged 18 or over who live in the United Kingdom or in the United States, Canada, Australia, New Zealand, Japan, Singapore, Hong Kong, South Korea, Taiwan, Malaysia, Switzerland, Mexico, the Cayman Islands, the British Virgin Islands, Bermuda and India. Any future price change will be explained in advance and customers can cancel before it takes effect.\n\nOutside the UK: in the countries listed above, the subscription is sold through Onelink (a Stripe company) as merchant of record. The price at checkout may be shown in your local currency and include local tax; the same 3-day free trial, renewal and cancellation steps apply.\n\n2. Stop future renewals\n\nOpen your profile menu, choose Manage subscription, select Cancel subscription and confirm. This stops automatic renewal. If you cancel during the free trial, you will not be charged and access continues until the trial ends. Otherwise, access continues until the end of the period you have paid for, and no further payments are taken. You can resume a cancelled subscription before that date. Uninstalling the app does not cancel the subscription. Deleting your account (account menu, Delete account) ends the subscription or free trial immediately instead of at the end of the period.\n\nWe email you a confirmation as soon as you cancel, with the date your subscription ends, and another email when it has ended. If you cannot sign in, email support@orbitrading.org and we will cancel for you and confirm by email.\n\n3. Cooling-off and refunds\n\nWhen you first subscribe: you have a 14-day cancellation right from the day the contract starts (the day your free trial starts, if you have one). Before checkout you are asked to request immediate access to the digital content and to acknowledge that you lose this first cancellation right once access begins. Because access starts straight away, this first right ends at that point.\n\nAfter your free trial turns into a paid subscription: you have a further 14 days, starting on the day of the first payment, to cancel and get a refund for the unused part of that month. A started day counts as used: for example, if you cancel on day 4 of a 31-day month, you get 27/31 of the payment back. We email you when the first payment is taken to tell you about this right and the date it ends. To use it, open Manage subscription and select Cancel and refund, or email us. Customers outside the UK should email us (see section 4). Your access ends at once, and the refund is sent to the card you paid with straight away. Banks usually show it within 5 to 10 working days.\n\nOther cancellations stop the next renewal; the current month is not refunded. This never limits your legal rights, including refunds for faulty, unavailable or misdescribed content and for unauthorised payments.\n\n4. How to cancel or ask for a refund by email\n\nYou can always cancel or ask for a refund by email instead of using your account. Send a clear request to support@orbitrading.org from your account email address. You can use this wording, but you do not have to:\n\nI give notice that I wish to cancel my OrbiTrading Premium subscription contract. Ordered on: [date]. Name: [name]. Account email: [email]. Date: [date].\n\nWe will confirm by email within one working day. Any refund you are due is made to the card you paid with within 14 days of your request. Never send your full card number or security code. Customers outside the UK pay Onelink (a Stripe company), which handles refunds under its customer terms shown at checkout and any rights you have under local law; email us and we will arrange it.\n\n5. Emails we send about your subscription\n\nWe send these emails to your account address, from noreply@orbitrading.org:\n\na contract confirmation when you subscribe, with a PDF copy of these terms;\n\na reminder about 24 hours before a free trial ends;\n\na cooling-off notice when your free trial turns into a paid subscription;\n\na reminder about 3 days before a payment, at least every 6 months;\n\na confirmation when you cancel, and a notice when your subscription ends;\n\na refund confirmation if you use your cooling-off right.\n\nYou can reply to any of them to reach us.\n\nTrader and contact details\n\nOrbiTrading is operated by an individual trading under the name OrbiTrading in the United Kingdom.\n\nLegal trader / data controller\n\nAnshumaan Pratap Singh\n\nBusiness geographical address\n\nRoom 217D, Trinity View, 31 Friars' Road, Coventry, CV1 2JE, United Kingdom\n\nSupport, complaints and privacy requests\n\nsupport@orbitrading.org\n\nBusiness telephone\n\n+44 7380 615158";
const V10_CONTRACT_SNAPSHOT="1. What OrbiTrading provides\n\nOrbiTrading provides digital educational material and interactive practice for quantitative trading interviews: question banks, coding exercises, lessons, trainers, simulations and related resources. The platform is not a brokerage or investment service. Games use simulated outcomes; no real financial trades or prizes are offered.\n\nMaterials are for learning and interview preparation, not personalised financial, investment, legal or tax advice. We do not promise an interview, job offer, trading return or affiliation with any firm named in the materials.\n\n2. Accounts and eligibility\n\nUse accurate account information, protect your sign-in credentials and do not share your account. A single account is intended to provide access to the website and supported Android app. You can delete your account at any time from the account menu; this ends any subscription or free trial immediately. Customers must be aged 18 or over and ordinarily resident in the United Kingdom or another country where OrbiTrading currently offers subscriptions (see section 8).\n\nAccess requires a compatible internet-connected browser or supported Android device, email or supported Google sign-in, and a verified account. Premium content is delivered online; offline access is not promised. Some practice tools may require JavaScript and current browser features.\n\n3. Subscription agreement\n\nThe monthly subscription price, including any applicable tax, is disclosed before payment at checkout. The subscription renews automatically every month unless cancelled. New members get a 3-day free trial: a payment card is required to start it, nothing is charged during the trial, and the first monthly payment at the price disclosed at checkout is taken when the trial ends unless you cancel before then. The free trial is available once per account and once per payment card; if your account has had a subscription before, or the card has already been used for an OrbiTrading trial, no trial applies and the first payment is taken immediately. There is no fixed minimum term beyond the monthly subscription. Review the subscription and refund policy before buying. Payment processing is handled by Stripe. The contract is formed when the customer has accepted the final terms and completed checkout, whether checkout starts a free trial or takes a first payment. Immediate access requires your separate express request and your acknowledgement that you lose your first 14-day cancellation right once access begins. Your right to cancel for a part refund within 14 days after a free trial turns into a paid subscription is explained in the subscription and refund policy.\n\n4. Licence and fair use\n\nSubject to your subscription, you receive a personal, non-exclusive, non-transferable licence to use the service for your own study. Do not redistribute, resell or systematically extract proprietary question banks, code or materials, share credentials, interfere with security or infringe third-party rights. This does not restrict rights granted by law or by applicable open-source licences.\n\nFirm names and marks belong to their respective owners. References are for preparation and identification, not endorsement. We must respect third-party copyright and confidentiality.\n\n5. Changes and service availability\n\nWe may improve, correct or update materials. Material adverse changes to paid access or future prices will be notified reasonably in advance, with an opportunity to cancel before the change takes effect. We will not apply a higher price retrospectively. We may temporarily restrict access when reasonably necessary for security, unlawful conduct or serious breach, with notice and an opportunity to resolve where appropriate. Refund rights and statutory remedies remain available.\n\n6. Your consumer rights\n\nWe must provide digital content and services meeting applicable legal standards, including the Consumer Rights Act 2015. Nothing here limits rights that cannot lawfully be excluded, including remedies for faulty or misdescribed content, or liability for death or personal injury caused by negligence, fraud or fraudulent misrepresentation. We are responsible for foreseeable loss caused by our breach, subject to applicable law. Educational outcomes are not guaranteed.\n\n7. Complaints and applicable law\n\nContact us using the details below. We aim to reply within 5 working days and to resolve complaints fairly. The agreement is governed by the law of England and Wales, without removing mandatory consumer protections or rights to bring proceedings in a court available under the law of your home jurisdiction. Subscriptions are available to UK consumers and to consumers in other countries where we currently offer checkout (see section 8).\n\nRead the privacy notice for information about personal data.\n\n8. Customers outside the United Kingdom\n\nOrbiTrading is available outside the UK in selected countries where subscriptions are currently offered. Availability is confirmed before checkout. For these customers, payment is handled by Stripe's merchant of record service: the subscription is sold through Onelink, a Stripe company, which is the seller for the payment, calculates and collects any local sales tax, VAT or GST, and issues your receipts and tax invoices. Prices are shown at checkout, can be shown in your local currency, and may include local tax. OrbiTrading still provides the service, your account and support under these terms. Onelink's own customer terms, shown at checkout, apply to the payment, and Onelink may offer refunds or cooling-off rights required in your country. Nothing in these terms removes rights you have under the consumer law of the country where you live.\n\nTrader and contact details\n\nOrbiTrading is operated by an individual trading under the name OrbiTrading in the United Kingdom.\n\nLegal trader / data controller\n\nAnshumaan Pratap Singh\n\nBusiness geographical address\n\nRoom 217D, Trinity View, 31 Friars' Road, Coventry, CV1 2JE, United Kingdom\n\nSupport, complaints and privacy requests\n\nsupport@orbitrading.org\n\nBusiness telephone\n\n+44 7380 615158\n\nSUBSCRIPTION AND REFUND POLICY\n\n1. Plan and payment\n\nOrbiTrading Premium — monthly subscription. One subscription covers the same account on the website and supported Android app. New members start with a 3-day free trial. A payment card is required to start it, nothing is charged during the trial, and the first monthly payment at the price disclosed at checkout is taken automatically when the trial ends unless you cancel before then. We email you a reminder about 24 hours before the trial ends, with the date of the first payment and how to cancel. Each later monthly period renews automatically until cancelled, and we email you a reminder about 3 days before a payment at least every 6 months. The free trial is available once per account and once per payment card: if your account has had a subscription before, or the card has already been used for an OrbiTrading trial, the trial does not apply and the first payment is taken immediately. To check this we keep a one-way code derived from the card by Stripe, which cannot be turned back into card details. There is no annual commitment or setup fee. Accepted payment methods are shown at checkout. Access begins when checkout is completed and your entitlement is verified.\n\nThe total monthly subscription price, including any applicable tax, is disclosed before payment at checkout. Changes to prices offered to new customers do not change the agreed price of existing subscribers. Subscriptions are available to people aged 18 or over who live in the United Kingdom or another country where OrbiTrading currently offers subscriptions. Any future price change will be explained in advance and customers can cancel before it takes effect.\n\nOutside the UK: in the countries listed above, the subscription is sold through Onelink (a Stripe company) as merchant of record. The price at checkout may be shown in your local currency and include local tax; the same 3-day free trial, renewal and cancellation steps apply.\n\n2. Stop future renewals\n\nOpen your profile menu, choose Manage subscription, select Cancel subscription and confirm. This stops automatic renewal. If you cancel during the free trial, you will not be charged and access continues until the trial ends. Otherwise, access continues until the end of the period you have paid for, and no further payments are taken. You can resume a cancelled subscription before that date. Uninstalling the app does not cancel the subscription. Deleting your account (account menu, Delete account) ends the subscription or free trial immediately instead of at the end of the period.\n\nWe email you a confirmation as soon as you cancel, with the date your subscription ends, and another email when it has ended. If you cannot sign in, email support@orbitrading.org and we will cancel for you and confirm by email.\n\n3. Cooling-off and refunds\n\nWhen you first subscribe: you have a 14-day cancellation right from the day the contract starts (the day your free trial starts, if you have one). Before checkout you are asked to request immediate access to the digital content and to acknowledge that you lose this first cancellation right once access begins. Because access starts straight away, this first right ends at that point.\n\nAfter your free trial turns into a paid subscription: you have a further 14 days, starting on the day of the first payment, to cancel and get a refund for the unused part of that month. A started day counts as used: for example, if you cancel on day 4 of a 31-day month, you get 27/31 of the payment back. We email you when the first payment is taken to tell you about this right and the date it ends. To use it, open Manage subscription and select Cancel and refund, or email us. Customers outside the UK should email us (see section 4). Your access ends at once, and the refund is sent to the card you paid with straight away. Banks usually show it within 5 to 10 working days.\n\nOther cancellations stop the next renewal; the current month is not refunded. This never limits your legal rights, including refunds for faulty, unavailable or misdescribed content and for unauthorised payments.\n\n4. How to cancel or ask for a refund by email\n\nYou can always cancel or ask for a refund by email instead of using your account. Send a clear request to support@orbitrading.org from your account email address. You can use this wording, but you do not have to:\n\nI give notice that I wish to cancel my OrbiTrading Premium subscription contract. Ordered on: [date]. Name: [name]. Account email: [email]. Date: [date].\n\nWe will confirm by email within one working day. Any refund you are due is made to the card you paid with within 14 days of your request. Never send your full card number or security code. Customers outside the UK pay Onelink (a Stripe company), which handles refunds under its customer terms shown at checkout and any rights you have under local law; email us and we will arrange it.\n\n5. Emails we send about your subscription\n\nWe send these emails to your account address, from noreply@orbitrading.org:\n\na contract confirmation when you subscribe, with a PDF copy of these terms;\n\na reminder about 24 hours before a free trial ends;\n\na cooling-off notice when your free trial turns into a paid subscription;\n\na reminder about 3 days before a payment, at least every 6 months;\n\na confirmation when you cancel, and a notice when your subscription ends;\n\na refund confirmation if you use your cooling-off right.\n\nYou can reply to any of them to reach us.\n\nTrader and contact details\n\nOrbiTrading is operated by an individual trading under the name OrbiTrading in the United Kingdom.\n\nLegal trader / data controller\n\nAnshumaan Pratap Singh\n\nBusiness geographical address\n\nRoom 217D, Trinity View, 31 Friars' Road, Coventry, CV1 2JE, United Kingdom\n\nSupport, complaints and privacy requests\n\nsupport@orbitrading.org\n\nBusiness telephone\n\n+44 7380 615158";
const V11_CONTRACT_SNAPSHOT="1. What OrbiTrading provides\n\nOrbiTrading provides digital educational material and interactive practice for quantitative trading interviews: question banks, coding exercises, lessons, trainers, simulations and related resources. The platform is not a brokerage or investment service. Games use simulated outcomes; no real financial trades or prizes are offered.\n\nMaterials are for learning and interview preparation, not personalised financial, investment, legal or tax advice. We do not promise an interview, job offer, trading return or affiliation with any firm named in the materials.\n\n2. Accounts and eligibility\n\nUse accurate account information, protect your sign-in credentials and do not share your account. A single account is intended to provide access to the website and supported Android app. You can delete your account at any time from the account menu; this ends any subscription or free trial immediately. Customers must be aged 18 or over and ordinarily resident in the United Kingdom or another country where OrbiTrading currently offers subscriptions (see section 8).\n\nAccess requires a compatible internet-connected browser or supported Android device, email or supported Google sign-in, and a verified account. Premium content is delivered online; offline access is not promised. Some practice tools may require JavaScript and current browser features.\n\n3. Subscription agreement\n\nThe subscription price for the selected billing period, including any applicable tax, is disclosed before payment at checkout. The subscription renews automatically every month, every three months or every year, according to the selected plan, unless cancelled. New members get a 3-day free trial: a payment card is required to start it, nothing is charged during the trial, and the first payment at the price disclosed at checkout is taken when the trial ends unless you cancel before then. The free trial is available once per account and once per payment card; if your account has had a subscription before, or the card has already been used for an OrbiTrading trial, no trial applies and the first payment is taken immediately. There is no minimum commitment beyond the selected paid billing period. Review the subscription and refund policy before buying. Payment processing is handled by Stripe. The contract is formed when the customer has accepted the final terms and completed checkout, whether checkout starts a free trial or takes a first payment. Immediate access requires your separate express request and your acknowledgement that you lose your first 14-day cancellation right once access begins. Your right to cancel for a part refund within 14 days after a free trial turns into a paid subscription is explained in the subscription and refund policy.\n\n4. Licence and fair use\n\nSubject to your subscription, you receive a personal, non-exclusive, non-transferable licence to use the service for your own study. Do not redistribute, resell or systematically extract proprietary question banks, code or materials, share credentials, interfere with security or infringe third-party rights. This does not restrict rights granted by law or by applicable open-source licences.\n\nFirm names and marks belong to their respective owners. References are for preparation and identification, not endorsement. We must respect third-party copyright and confidentiality.\n\n5. Changes and service availability\n\nWe may improve, correct or update materials. Material adverse changes to paid access or future prices will be notified reasonably in advance, with an opportunity to cancel before the change takes effect. We will not apply a higher price retrospectively. We may temporarily restrict access when reasonably necessary for security, unlawful conduct or serious breach, with notice and an opportunity to resolve where appropriate. Refund rights and statutory remedies remain available.\n\n6. Your consumer rights\n\nWe must provide digital content and services meeting applicable legal standards, including the Consumer Rights Act 2015. Nothing here limits rights that cannot lawfully be excluded, including remedies for faulty or misdescribed content, or liability for death or personal injury caused by negligence, fraud or fraudulent misrepresentation. We are responsible for foreseeable loss caused by our breach, subject to applicable law. Educational outcomes are not guaranteed.\n\n7. Complaints and applicable law\n\nContact us using the details below. We aim to reply within 5 working days and to resolve complaints fairly. The agreement is governed by the law of England and Wales, without removing mandatory consumer protections or rights to bring proceedings in a court available under the law of your home jurisdiction. Subscriptions are available to UK consumers and to consumers in other countries where we currently offer checkout (see section 8).\n\nRead the privacy notice for information about personal data.\n\n8. Customers outside the United Kingdom\n\nOrbiTrading is available outside the UK in selected countries where subscriptions are currently offered. Availability is confirmed before checkout. For these customers, payment is handled by Stripe's merchant of record service: the subscription is sold through Onelink, a Stripe company, which is the seller for the payment, calculates and collects any local sales tax, VAT or GST, and issues your receipts and tax invoices. Prices are shown at checkout, can be shown in your local currency, and may include local tax. OrbiTrading still provides the service, your account and support under these terms. Onelink's own customer terms, shown at checkout, apply to the payment, and Onelink may offer refunds or cooling-off rights required in your country. Nothing in these terms removes rights you have under the consumer law of the country where you live.\n\nTrader and contact details\n\nOrbiTrading is operated by an individual trading under the name OrbiTrading in the United Kingdom.\n\nLegal trader / data controller\n\nAnshumaan Pratap Singh\n\nBusiness geographical address\n\nRoom 217D, Trinity View, 31 Friars' Road, Coventry, CV1 2JE, United Kingdom\n\nSupport, complaints and privacy requests\n\nsupport@orbitrading.org\n\nBusiness telephone\n\n+44 7380 615158\n\nSUBSCRIPTION AND REFUND POLICY\n\n1. Plan and payment\n\nOrbiTrading Premium — monthly, quarterly or annual subscription. One subscription covers the same account on the website and supported Android app. New members start with a 3-day free trial. A payment card is required to start it, nothing is charged during the trial, and the first payment at the price disclosed at checkout is taken automatically when the trial ends unless you cancel before then. We email you a reminder about 24 hours before the trial ends, with the date of the first payment and how to cancel. Each later billing period renews automatically until cancelled, and we email you a reminder about 3 days before a payment at least every 6 months. The free trial is available once per account and once per payment card: if your account has had a subscription before, or the card has already been used for an OrbiTrading trial, the trial does not apply and the first payment is taken immediately. To check this we keep a one-way code derived from the card by Stripe, which cannot be turned back into card details. There is no setup fee or commitment beyond the selected billing period. Accepted payment methods are shown at checkout. Access begins when checkout is completed and your entitlement is verified.\n\nThe total subscription price for the selected billing period, including any applicable tax, is disclosed before payment at checkout. Changes to prices offered to new customers do not change the agreed price of existing subscribers. Subscriptions are available to people aged 18 or over who live in the United Kingdom or another country where OrbiTrading currently offers subscriptions. Any future price change will be explained in advance and customers can cancel before it takes effect.\n\nOutside the UK: in the countries listed above, the subscription is sold through Onelink (a Stripe company) as merchant of record. The price at checkout may be shown in your local currency and include local tax; the same 3-day free trial, renewal and cancellation steps apply.\n\n2. Stop future renewals\n\nOpen your profile menu, choose Manage subscription, select Cancel subscription and confirm. This stops automatic renewal. If you cancel during the free trial, you will not be charged and access continues until the trial ends. Otherwise, access continues until the end of the period you have paid for, and no further payments are taken. You can resume a cancelled subscription before that date. Uninstalling the app does not cancel the subscription. Deleting your account (account menu, Delete account) ends the subscription or free trial immediately instead of at the end of the period.\n\nWe email you a confirmation as soon as you cancel, with the date your subscription ends, and another email when it has ended. If you cannot sign in, email support@orbitrading.org and we will cancel for you and confirm by email.\n\n3. Cooling-off and refunds\n\nWhen you first subscribe: you have a 14-day cancellation right from the day the contract starts (the day your free trial starts, if you have one). Before checkout you are asked to request immediate access to the digital content and to acknowledge that you lose this first cancellation right once access begins. Because access starts straight away, this first right ends at that point.\n\nAfter your free trial turns into a paid subscription: you have a further 14 days, starting on the day of the first payment, to cancel and get a refund for the unused part of the first paid billing period. A started day counts as used: for example, if you cancel on day 4 of a 31-day month, you get 27/31 of the payment back. We email you when the first payment is taken to tell you about this right and the date it ends. To use it, open Manage subscription and select Cancel and refund, or email us. Customers outside the UK should email us (see section 4). Your access ends at once, and the refund is sent to the card you paid with straight away. Banks usually show it within 5 to 10 working days.\n\nOther cancellations stop the next renewal; the current paid billing period is not refunded. This never limits your legal rights, including refunds for faulty, unavailable or misdescribed content and for unauthorised payments.\n\n4. How to cancel or ask for a refund by email\n\nYou can always cancel or ask for a refund by email instead of using your account. Send a clear request to support@orbitrading.org from your account email address. You can use this wording, but you do not have to:\n\nI give notice that I wish to cancel my OrbiTrading Premium subscription contract. Ordered on: [date]. Name: [name]. Account email: [email]. Date: [date].\n\nWe will confirm by email within one working day. Any refund you are due is made to the card you paid with within 14 days of your request. Never send your full card number or security code. Customers outside the UK pay Onelink (a Stripe company), which handles refunds under its customer terms shown at checkout and any rights you have under local law; email us and we will arrange it.\n\n5. Emails we send about your subscription\n\nWe send these emails to your account address, from noreply@orbitrading.org:\n\na contract confirmation when you subscribe, with a PDF copy of these terms;\n\na reminder about 24 hours before a free trial ends;\n\na cooling-off notice when your free trial turns into a paid subscription;\n\na reminder about 3 days before a payment, at least every 6 months;\n\na confirmation when you cancel, and a notice when your subscription ends;\n\na refund confirmation if you use your cooling-off right.\n\nYou can reply to any of them to reach us.\n\nTrader and contact details\n\nOrbiTrading is operated by an individual trading under the name OrbiTrading in the United Kingdom.\n\nLegal trader / data controller\n\nAnshumaan Pratap Singh\n\nBusiness geographical address\n\nRoom 217D, Trinity View, 31 Friars' Road, Coventry, CV1 2JE, United Kingdom\n\nSupport, complaints and privacy requests\n\nsupport@orbitrading.org\n\nBusiness telephone\n\n+44 7380 615158";
const V12_CONTRACT_SNAPSHOT="1. What OrbiTrading provides\n\nOrbiTrading provides digital educational material and interactive practice for quantitative trading interviews: question banks, coding exercises, lessons, trainers, simulations and related resources. The platform is not a brokerage or investment service. Games use simulated outcomes; no real financial trades or prizes are offered.\n\nMaterials are for learning and interview preparation, not personalised financial, investment, legal or tax advice. We do not promise an interview, job offer, trading return or affiliation with any firm named in the materials.\n\n2. Accounts and eligibility\n\nUse accurate account information, protect your sign-in credentials and do not share your account. A single account is intended to provide access to the website and supported Android app. You can delete your account at any time from the account menu; this ends any subscription or free trial immediately. Customers must be aged 18 or over and ordinarily resident in the United Kingdom or another country where OrbiTrading currently offers subscriptions (see section 8).\n\nAccess requires a compatible internet-connected browser or supported Android device, email or supported Google sign-in, and a verified account. Premium content is delivered online; offline access is not promised. Some practice tools may require JavaScript and current browser features.\n\n3. Subscription agreement\n\nThe subscription price for the selected billing period, including any applicable tax, is disclosed before payment at checkout. The subscription renews automatically every month, every three months or every year, according to the selected plan, unless cancelled. New members get a 3-day free trial: a payment card is required to start it, nothing is charged during the trial, and the first payment at the price disclosed at checkout is taken when the trial ends unless you cancel before then. The free trial is available once per account and once per payment card; if your account has had a subscription before, or the card has already been used for an OrbiTrading trial, no trial applies and the first payment is taken immediately. There is no minimum commitment beyond the selected paid billing period. Review the subscription and refund policy before buying. Payment processing is handled by Stripe. The contract is formed when the customer has accepted the final terms and completed checkout, whether checkout starts a free trial or takes a first payment. Immediate access requires your separate express request and your acknowledgement that you lose your first 14-day cancellation right once access begins. Your right to cancel for a part refund within 14 days after a free trial turns into a paid subscription, or after an annual subscription renews for another year, is explained in the subscription and refund policy.\n\n4. Licence and fair use\n\nSubject to your subscription, you receive a personal, non-exclusive, non-transferable licence to use the service for your own study. Do not redistribute, resell or systematically extract proprietary question banks, code or materials, share credentials, interfere with security or infringe third-party rights. This does not restrict rights granted by law or by applicable open-source licences.\n\nFirm names and marks belong to their respective owners. References are for preparation and identification, not endorsement. We must respect third-party copyright and confidentiality.\n\n5. Changes and service availability\n\nWe may improve, correct or update materials. Material adverse changes to paid access or future prices will be notified reasonably in advance, with an opportunity to cancel before the change takes effect. We will not apply a higher price retrospectively. We may temporarily restrict access when reasonably necessary for security, unlawful conduct or serious breach, with notice and an opportunity to resolve where appropriate. Refund rights and statutory remedies remain available.\n\n6. Your consumer rights\n\nWe must provide digital content and services meeting applicable legal standards, including the Consumer Rights Act 2015. Nothing here limits rights that cannot lawfully be excluded, including remedies for faulty or misdescribed content, or liability for death or personal injury caused by negligence, fraud or fraudulent misrepresentation. We are responsible for foreseeable loss caused by our breach, subject to applicable law. Educational outcomes are not guaranteed.\n\n7. Complaints and applicable law\n\nContact us using the details below. We aim to reply within 5 working days and to resolve complaints fairly. The agreement is governed by the law of England and Wales, without removing mandatory consumer protections or rights to bring proceedings in a court available under the law of your home jurisdiction. Subscriptions are available to UK consumers and to consumers in other countries where we currently offer checkout (see section 8).\n\nRead the privacy notice for information about personal data.\n\n8. Customers outside the United Kingdom\n\nOrbiTrading is available outside the UK in selected countries where subscriptions are currently offered. Availability is confirmed before checkout. For these customers, payment is handled by Stripe's merchant of record service: the subscription is sold through Onelink, a Stripe company, which is the seller for the payment, calculates and collects any local sales tax, VAT or GST, and issues your receipts and tax invoices. Prices are shown at checkout, can be shown in your local currency, and may include local tax. OrbiTrading still provides the service, your account and support under these terms. Onelink's own customer terms, shown at checkout, apply to the payment, and Onelink may offer refunds or cooling-off rights required in your country. Nothing in these terms removes rights you have under the consumer law of the country where you live.\n\nTrader and contact details\n\nOrbiTrading is operated by an individual trading under the name OrbiTrading in the United Kingdom.\n\nLegal trader / data controller\n\nAnshumaan Pratap Singh\n\nBusiness geographical address\n\nRoom 217D, Trinity View, 31 Friars' Road, Coventry, CV1 2JE, United Kingdom\n\nSupport, complaints and privacy requests\n\nsupport@orbitrading.org\n\nBusiness telephone\n\n+44 7380 615158\n\nSUBSCRIPTION AND REFUND POLICY\n\n1. Plan and payment\n\nOrbiTrading Premium — monthly, quarterly or annual subscription. One subscription covers the same account on the website and supported Android app. New members start with a 3-day free trial. A payment card is required to start it, nothing is charged during the trial, and the first payment at the price disclosed at checkout is taken automatically when the trial ends unless you cancel before then. We email you a reminder about 24 hours before the trial ends, with the date of the first payment and how to cancel. Each later billing period renews automatically until cancelled, and we email you a reminder about 3 days before a payment at least every 6 months. On an annual plan we also email you about 30 days before each yearly renewal, and again about 3 days before it. The free trial is available once per account and once per payment card: if your account has had a subscription before, or the card has already been used for an OrbiTrading trial, the trial does not apply and the first payment is taken immediately. To check this we keep a one-way code derived from the card by Stripe, which cannot be turned back into card details. There is no setup fee or commitment beyond the selected billing period. Accepted payment methods are shown at checkout. Access begins when checkout is completed and your entitlement is verified.\n\nThe total subscription price for the selected billing period, including any applicable tax, is disclosed before payment at checkout. Changes to prices offered to new customers do not change the agreed price of existing subscribers. Subscriptions are available to people aged 18 or over who live in the United Kingdom or another country where OrbiTrading currently offers subscriptions. Any future price change will be explained in advance and customers can cancel before it takes effect.\n\nOutside the UK: in the other countries where OrbiTrading currently offers subscriptions (availability is confirmed before checkout), the subscription is sold through Onelink (a Stripe company) as merchant of record. The price at checkout may be shown in your local currency and include local tax; the same 3-day free trial, renewal and cancellation steps apply.\n\n2. Stop future renewals\n\nOpen your profile menu, choose Manage subscription, select Cancel subscription and confirm. This stops automatic renewal. If you cancel during the free trial, you will not be charged and access continues until the trial ends. Otherwise, access continues until the end of the period you have paid for, and no further payments are taken. You can resume a cancelled subscription before that date. Uninstalling the app does not cancel the subscription. Deleting your account (account menu, Delete account) ends the subscription or free trial immediately instead of at the end of the period.\n\nWe email you a confirmation as soon as you cancel, with the date your subscription ends, and another email when it has ended. If you cannot sign in, email support@orbitrading.org and we will cancel for you and confirm by email.\n\n3. Cooling-off and refunds\n\nWhen you first subscribe: you have a 14-day cancellation right from the day the contract starts (the day your free trial starts, if you have one). Before checkout you are asked to request immediate access to the digital content and to acknowledge that you lose this first cancellation right once access begins. Because access starts straight away, this first right ends at that point.\n\nAfter your free trial turns into a paid subscription: you have a further 14 days, starting on the day of the first payment, to cancel and get a refund for the unused part of the first paid billing period. A started day counts as used: for example, if you cancel on day 4 of a 31-day month, you get 27/31 of the payment back. We email you when the first payment is taken to tell you about this right and the date it ends. To use it, open Manage subscription and select Cancel and refund, or email us. Customers outside the UK should email us (see section 4). Your access ends at once, and the refund is sent to the card you paid with straight away. Banks usually show it within 5 to 10 working days.\n\nWhen an annual subscription renews for another year: you have 14 days, starting on the day of the renewal payment, to cancel and get a refund for the unused part of the new year. A started day counts as used, in the same way. We email you on the day of the renewal to tell you about this right and the date it ends, and you use it in the same way: Manage subscription, then Cancel and refund, or email us. Customers outside the UK should email us (see section 4).\n\nOther cancellations stop the next renewal; the current paid billing period is not refunded. This never limits your legal rights, including refunds for faulty, unavailable or misdescribed content and for unauthorised payments.\n\n4. How to cancel or ask for a refund by email\n\nYou can always cancel or ask for a refund by email instead of using your account. Send a clear request to support@orbitrading.org from your account email address. You can use this wording, but you do not have to:\n\nI give notice that I wish to cancel my OrbiTrading Premium subscription contract. Ordered on: [date]. Name: [name]. Account email: [email]. Date: [date].\n\nWe will confirm by email within one working day. Any refund you are due is made to the card you paid with within 14 days of your request. Never send your full card number or security code. Customers outside the UK pay Onelink (a Stripe company), which handles refunds under its customer terms shown at checkout and any rights you have under local law; email us and we will arrange it.\n\n5. Emails we send about your subscription\n\nWe send these emails to your account address, from noreply@orbitrading.org:\n\na contract confirmation when you subscribe, with a PDF copy of these terms;\n\na reminder about 24 hours before a free trial ends;\n\na cooling-off notice when your free trial turns into a paid subscription, and when an annual subscription renews for another year;\n\na reminder about 3 days before a payment, at least every 6 months;\n\non an annual plan, an extra reminder about 30 days before each yearly renewal;\n\na confirmation when you cancel, and a notice when your subscription ends;\n\na refund confirmation if you use your cooling-off right.\n\nYou can reply to any of them to reach us.\n\nTrader and contact details\n\nOrbiTrading is operated by an individual trading under the name OrbiTrading in the United Kingdom.\n\nLegal trader / data controller\n\nAnshumaan Pratap Singh\n\nBusiness geographical address\n\nRoom 217D, Trinity View, 31 Friars' Road, Coventry, CV1 2JE, United Kingdom\n\nSupport, complaints and privacy requests\n\nsupport@orbitrading.org\n\nBusiness telephone\n\n+44 7380 615158";
const CONTRACT_SNAPSHOT="1. What OrbiTrading provides\n\nOrbiTrading provides digital educational material and interactive practice for quantitative trading interviews: question banks, coding exercises, lessons, trainers, simulations and related resources. The platform is not a brokerage or investment service. Games use simulated outcomes; no real financial trades or prizes are offered.\n\nMaterials are for learning and interview preparation, not personalised financial, investment, legal or tax advice. We do not promise an interview, job offer, trading return or affiliation with any firm named in the materials.\n\n2. Accounts and eligibility\n\nUse accurate account information, protect your sign-in credentials and do not share your account. A single account is intended to provide access to the website and supported Android app. You can delete your account at any time from the account menu; this ends any subscription or free trial immediately. Customers must be aged 18 or over and ordinarily resident in the United Kingdom or another country where OrbiTrading currently offers subscriptions (see section 8).\n\nAccess requires a compatible internet-connected browser or supported Android device, email or supported Google sign-in, and a verified account. Premium content is delivered online; offline access is not promised. Some practice tools may require JavaScript and current browser features.\n\n3. Subscription agreement\n\nThe subscription price for the selected billing period, including any applicable tax, is disclosed before payment at checkout. The subscription renews automatically every month, every three months or every year, according to the selected plan, unless cancelled. New members get a 3-day free trial (30 days if they join through a friend's referral link, see section 9): a payment card is required to start it, nothing is charged during the trial, and the first payment at the price disclosed at checkout is taken when the trial ends unless you cancel before then. The free trial is available once per account and once per payment card; if your account has had a subscription before, or the card has already been used for an OrbiTrading trial, no trial applies and the first payment is taken immediately. There is no minimum commitment beyond the selected paid billing period. Review the subscription and refund policy before buying. Payment processing is handled by Stripe. The contract is formed when the customer has accepted the final terms and completed checkout, whether checkout starts a free trial or takes a first payment. Immediate access requires your separate express request and your acknowledgement that you lose your first 14-day cancellation right once access begins. Your right to cancel for a part refund within 14 days after a free trial turns into a paid subscription, or after an annual subscription renews for another year, is explained in the subscription and refund policy.\n\n4. Licence and fair use\n\nSubject to your subscription, you receive a personal, non-exclusive, non-transferable licence to use the service for your own study. Do not redistribute, resell or systematically extract proprietary question banks, code or materials, share credentials, interfere with security or infringe third-party rights. This does not restrict rights granted by law or by applicable open-source licences.\n\nFirm names and marks belong to their respective owners. References are for preparation and identification, not endorsement. We must respect third-party copyright and confidentiality.\n\n5. Changes and service availability\n\nWe may improve, correct or update materials. Material adverse changes to paid access or future prices will be notified reasonably in advance, with an opportunity to cancel before the change takes effect. We will not apply a higher price retrospectively. We may temporarily restrict access when reasonably necessary for security, unlawful conduct or serious breach, with notice and an opportunity to resolve where appropriate. Refund rights and statutory remedies remain available.\n\n6. Your consumer rights\n\nWe must provide digital content and services meeting applicable legal standards, including the Consumer Rights Act 2015. Nothing here limits rights that cannot lawfully be excluded, including remedies for faulty or misdescribed content, or liability for death or personal injury caused by negligence, fraud or fraudulent misrepresentation. We are responsible for foreseeable loss caused by our breach, subject to applicable law. Educational outcomes are not guaranteed.\n\n7. Complaints and applicable law\n\nContact us using the details below. We aim to reply within 5 working days and to resolve complaints fairly. The agreement is governed by the law of England and Wales, without removing mandatory consumer protections or rights to bring proceedings in a court available under the law of your home jurisdiction. Subscriptions are available to UK consumers and to consumers in other countries where we currently offer checkout (see section 8).\n\nRead the privacy notice for information about personal data.\n\n8. Customers outside the United Kingdom\n\nOrbiTrading is available outside the UK in selected countries where subscriptions are currently offered. Availability is confirmed before checkout. For these customers, payment is handled by Stripe's merchant of record service: the subscription is sold through Onelink, a Stripe company, which is the seller for the payment, calculates and collects any local sales tax, VAT or GST, and issues your receipts and tax invoices. Prices are shown at checkout, can be shown in your local currency, and may include local tax. OrbiTrading still provides the service, your account and support under these terms. Onelink's own customer terms, shown at checkout, apply to the payment, and Onelink may offer refunds or cooling-off rights required in your country. Nothing in these terms removes rights you have under the consumer law of the country where you live.\n\n9. Refer a friend\n\nSubscribers can share a personal referral link from the account menu. A friend who signs up through the link, and whose account has never had an OrbiTrading subscription, gets a 30-day free trial instead of the usual 3 days. The usual trial rules apply: a payment card is required, the trial is available once per account and once per payment card, and the first payment at the price disclosed at checkout is taken when the trial ends unless the friend cancels before then. A link must be used before the friend's first subscription; only one referrer can be credited for each friend.\n\nThe referrer earns one free month once the friend's first paid payment has been made and 14 days have passed without that payment being refunded, reversed or disputed. The free month is applied as a one-off discount on the referrer's next subscription payment, worth one month at the referrer's current plan price (for a quarterly or annual plan, one third or one twelfth of the plan price). Earned months are applied one payment at a time while the referrer has an active subscription that is not set to cancel; they have no cash value, cannot be transferred and are lost if the referrer's account is deleted. A referrer can earn at most 12 free months in any 12-month period. No free month is earned for referring yourself, including through a second account or by paying with one of your own cards, and we may withhold or reverse a free month obtained by misuse. We may change or end the referral scheme for new referrals with reasonable notice; months already earned will still be applied.\n\nTrader and contact details\n\nOrbiTrading is operated by an individual trading under the name OrbiTrading in the United Kingdom.\n\nLegal trader / data controller\n\nAnshumaan Pratap Singh\n\nBusiness geographical address\n\nRoom 217D, Trinity View, 31 Friars' Road, Coventry, CV1 2JE, United Kingdom\n\nSupport, complaints and privacy requests\n\nsupport@orbitrading.org\n\nBusiness telephone\n\n+44 7380 615158\n\nSUBSCRIPTION AND REFUND POLICY\n\n1. Plan and payment\n\nOrbiTrading Premium — monthly, quarterly or annual subscription. One subscription covers the same account on the website and supported Android app. New members start with a 3-day free trial, or a 30-day free trial if they join through a friend's referral link (see the referral terms). A payment card is required to start it, nothing is charged during the trial, and the first payment at the price disclosed at checkout is taken automatically when the trial ends unless you cancel before then. We email you a reminder about 24 hours before the trial ends, with the date of the first payment and how to cancel. Each later billing period renews automatically until cancelled, and we email you a reminder about 3 days before a payment at least every 6 months. On an annual plan we also email you about 30 days before each yearly renewal, and again about 3 days before it. The free trial is available once per account and once per payment card: if your account has had a subscription before, or the card has already been used for an OrbiTrading trial, the trial does not apply and the first payment is taken immediately. To check this we keep a one-way code derived from the card by Stripe, which cannot be turned back into card details. There is no setup fee or commitment beyond the selected billing period. Accepted payment methods are shown at checkout. Access begins when checkout is completed and your entitlement is verified.\n\nThe total subscription price for the selected billing period, including any applicable tax, is disclosed before payment at checkout. Changes to prices offered to new customers do not change the agreed price of existing subscribers. Subscriptions are available to people aged 18 or over who live in the United Kingdom or another country where OrbiTrading currently offers subscriptions. Any future price change will be explained in advance and customers can cancel before it takes effect.\n\nOutside the UK: in the other countries where OrbiTrading currently offers subscriptions (availability is confirmed before checkout), the subscription is sold through Onelink (a Stripe company) as merchant of record. The price at checkout may be shown in your local currency and include local tax; the same 3-day free trial, renewal and cancellation steps apply.\n\n2. Stop future renewals\n\nOpen your profile menu, choose Manage subscription, select Cancel subscription and confirm. This stops automatic renewal. If you cancel during the free trial, you will not be charged and access continues until the trial ends. Otherwise, access continues until the end of the period you have paid for, and no further payments are taken. You can resume a cancelled subscription before that date. Uninstalling the app does not cancel the subscription. Deleting your account (account menu, Delete account) ends the subscription or free trial immediately instead of at the end of the period.\n\nWe email you a confirmation as soon as you cancel, with the date your subscription ends, and another email when it has ended. If you cannot sign in, email support@orbitrading.org and we will cancel for you and confirm by email.\n\n3. Cooling-off and refunds\n\nWhen you first subscribe: you have a 14-day cancellation right from the day the contract starts (the day your free trial starts, if you have one). Before checkout you are asked to request immediate access to the digital content and to acknowledge that you lose this first cancellation right once access begins. Because access starts straight away, this first right ends at that point.\n\nAfter your free trial turns into a paid subscription: you have a further 14 days, starting on the day of the first payment, to cancel and get a refund for the unused part of the first paid billing period. A started day counts as used: for example, if you cancel on day 4 of a 31-day month, you get 27/31 of the payment back. We email you when the first payment is taken to tell you about this right and the date it ends. To use it, open Manage subscription and select Cancel and refund, or email us. Customers outside the UK should email us (see section 4). Your access ends at once, and the refund is sent to the card you paid with straight away. Banks usually show it within 5 to 10 working days.\n\nWhen an annual subscription renews for another year: you have 14 days, starting on the day of the renewal payment, to cancel and get a refund for the unused part of the new year. A started day counts as used, in the same way. We email you on the day of the renewal to tell you about this right and the date it ends, and you use it in the same way: Manage subscription, then Cancel and refund, or email us. Customers outside the UK should email us (see section 4).\n\nOther cancellations stop the next renewal; the current paid billing period is not refunded. This never limits your legal rights, including refunds for faulty, unavailable or misdescribed content and for unauthorised payments.\n\n4. How to cancel or ask for a refund by email\n\nYou can always cancel or ask for a refund by email instead of using your account. Send a clear request to support@orbitrading.org from your account email address. You can use this wording, but you do not have to:\n\nI give notice that I wish to cancel my OrbiTrading Premium subscription contract. Ordered on: [date]. Name: [name]. Account email: [email]. Date: [date].\n\nWe will confirm by email within one working day. Any refund you are due is made to the card you paid with within 14 days of your request. Never send your full card number or security code. Customers outside the UK pay Onelink (a Stripe company), which handles refunds under its customer terms shown at checkout and any rights you have under local law; email us and we will arrange it.\n\n5. Emails we send about your subscription\n\nWe send these emails to your account address, from noreply@orbitrading.org:\n\na contract confirmation when you subscribe, with a PDF copy of these terms;\n\na reminder about 24 hours before a free trial ends;\n\na cooling-off notice when your free trial turns into a paid subscription, and when an annual subscription renews for another year;\n\na reminder about 3 days before a payment, at least every 6 months;\n\non an annual plan, an extra reminder about 30 days before each yearly renewal;\n\na confirmation when you cancel, and a notice when your subscription ends;\n\na refund confirmation if you use your cooling-off right.\n\nYou can reply to any of them to reach us.\n\nTrader and contact details\n\nOrbiTrading is operated by an individual trading under the name OrbiTrading in the United Kingdom.\n\nLegal trader / data controller\n\nAnshumaan Pratap Singh\n\nBusiness geographical address\n\nRoom 217D, Trinity View, 31 Friars' Road, Coventry, CV1 2JE, United Kingdom\n\nSupport, complaints and privacy requests\n\nsupport@orbitrading.org\n\nBusiness telephone\n\n+44 7380 615158";
// Must match the checkout checkboxes in paywall.js word for word (tests/billing-email.test.mjs checks this).
export const ADULT_TEXT="I confirm I am 18 or older and ordinarily resident in the United Kingdom or another country where OrbiTrading is available.";
export const TERMS_TEXT="I agree to the Terms of service and Subscription and refund policy.";
export const CONSENT_TEXT="I expressly request immediate access to the digital content and acknowledge that, where the law permits, I lose my initial 14-day cancellation right once digital content is supplied. Statutory rights for services, faulty content and other legally required refunds remain unaffected.";
export function validCheckoutConsent(body){return body?.policyVersion===POLICY_VERSION&&body.adultUk===true&&body.acceptTerms===true&&body.immediateAccess===true;}
export function consentMetadata(timestamp){return {"metadata[orbi_policy]":POLICY_VERSION,"metadata[orbi_adult_uk]":"true","metadata[orbi_terms]":"true","metadata[orbi_immediate_access]":"true","metadata[orbi_consent_at]":String(timestamp),"subscription_data[metadata][orbi_policy]":POLICY_VERSION};}
export function elementCheckoutFields(env,user,id,origin,trialDays=0){
  const trial=trialDays>0?{"subscription_data[trial_period_days]":String(trialDays),"subscription_data[trial_settings][end_behavior][missing_payment_method]":"cancel"}:{}; // Subscription Checkout always collects a payment method by default.
  return {mode:"subscription",ui_mode:"custom",customer:id,allow_promotion_codes:"true",...trial,"metadata[orbi_trial]":String(trialDays),"subscription_data[metadata][orbi_trial]":String(trialDays),
    "line_items[0][price]":env.STRIPE_PRICE_ID,"line_items[0][quantity]":"1",
    "payment_method_types[0]":"card",...(env.STRIPE_PAYPAL_ENABLED==="true"?{"payment_method_types[1]":"paypal"}:{}),client_reference_id:user.uid,
    "metadata[firebase_uid]":user.uid,"metadata[orbi_price]":env.STRIPE_PRICE_ID,"metadata[orbi_wallets]":env.STRIPE_PAYPAL_ENABLED==="true"?"card-paypal-v1":"card-wallets-v1",
    "subscription_data[metadata][firebase_uid]":user.uid,
    "subscription_data[billing_mode][type]":"flexible",
    return_url:origin+"?billing=success&session_id={CHECKOUT_SESSION_ID}"};
}
// Managed Payments (4 Dec 2026): outside the UK, Stripe (as "Onelink") is the merchant of record and handles
// indirect tax. Only countries where Stripe covers the tax and no local data-protection or consumer-law
// registration or representative is needed at OrbiTrading's size are offered. UK customers keep the direct flow.
export const MANAGED_COUNTRIES=new Set(["US","CA","AU","NZ","JP","SG","HK","KR","TW","MY","CH","MX","KY","VG","BM","IN"]);
export const MANAGED_API_VERSION="2026-04-22.dahlia";
export function checkoutRegion(env,req,body){
  if(env.STRIPE_MODE!=="live")return body?.region==="managed"?"managed":"uk";
  const country=req.cf?.country;
  if(env.BILLING_MARKETS){const rule=env.BILLING_MARKETS.countries[country];return rule?.enabled?(rule.mode==="direct"?"uk":"managed"):null;}
  if(country==="GB")return "uk";
  if(country==="IN"&&!env.STRIPE_INDIA_PRICE_ID)return null;
  if(MANAGED_COUNTRIES.has(country))return "managed";
  return null;
}
export function checkoutPriceId(env,req){if(env.STRIPE_MODE==="live"&&env.BILLING_MARKETS){return env.BILLING_MARKETS.countries[req.cf?.country]?.priceId||env.STRIPE_PRICE_ID;}return env.STRIPE_MODE==="live"&&req.cf?.country==="IN"&&env.STRIPE_INDIA_PRICE_ID?env.STRIPE_INDIA_PRICE_ID:env.STRIPE_PRICE_ID;}
export function checkoutPlanIds(env,req){
 if(env.STRIPE_MODE==="live"&&env.BILLING_MARKETS){
  const rule=env.BILLING_MARKETS.countries[req.cf?.country];
  if(!rule?.enabled)return [];
  const plans=rule.plans||{1:{priceId:rule.priceId,enabled:true}};
  return [1,3,12].filter(n=>plans[n]?.enabled).map(n=>({months:n,priceId:plans[n].priceId}));
 }
 return [{months:1,priceId:checkoutPriceId(env,req)}];
}
export function checkoutSelection(env,req,body){
 const ids=checkoutPlanIds(env,req);
 const selected=ids.find(p=>p.priceId===body.priceId);
 if(selected)return selected;
 // Older clients and sandbox fixtures may omit a price where no regional routing is configured.
 if(!env.BILLING_MARKETS&&!body.priceId)return ids[0];
 return null;
}
async function availablePlans(env,req,basePrice){
 if(!checkoutRegion(env,req,{}))return [];
 const ids=checkoutPlanIds(env,req),results=await Promise.allSettled(ids.map(async p=>{
  const price=p.priceId===env.STRIPE_PRICE_ID?basePrice:await plan(env,p.priceId);
  if(priceMonths({recurring:{interval:price.interval,interval_count:price.intervalCount}})!==p.months)throw Error("Price interval mismatch");
  return {...p,...price};
 }));
 const valid=results.filter(r=>r.status==="fulfilled").map(r=>r.value);
 const currency=valid.find(p=>p.months===1)?.currency||valid[0]?.currency;
 return valid.filter(p=>p.currency===currency);
}
async function marketEnv(env){return env.BILLING_MARKETS_ENABLED==="true"?{...env,BILLING_MARKETS:await readMarkets(env,MANAGED_COUNTRIES)}:env;}
export function managedCheckoutFields(env,user,id,origin,trialDays=0,theme="dark",priceId=env.STRIPE_PRICE_ID){
  const light=theme==="light";
  return {mode:"subscription",ui_mode:"embedded_page",customer:id,allow_promotion_codes:"true","managed_payments[enabled]":"true",
    ...(trialDays>0?{"subscription_data[trial_period_days]":String(trialDays),"subscription_data[trial_settings][end_behavior][missing_payment_method]":"cancel"}:{}),
    "line_items[0][price]":priceId,"line_items[0][quantity]":"1",client_reference_id:user.uid,
    "metadata[firebase_uid]":user.uid,"metadata[orbi_price]":priceId,"metadata[orbi_trial]":String(trialDays),"metadata[orbi_managed]":"true",
    "subscription_data[metadata][firebase_uid]":user.uid,"subscription_data[metadata][orbi_trial]":String(trialDays),"subscription_data[metadata][orbi_managed]":"true",
    "branding_settings[display_name]":"OrbiTrading","branding_settings[border_style]":"rounded",
    "branding_settings[background_color]":light?"#ffffff":"#20222D","branding_settings[button_color]":light?"#3f7de0":"#6aa5ff",
    return_url:origin+"?billing=success&session_id={CHECKOUT_SESSION_ID}"};
}
export function hostedCheckoutFields(env,user,id,origin,trialDays=0){const f=elementCheckoutFields(env,user,id,origin,trialDays);delete f.return_url;return {...f,ui_mode:"hosted",success_url:origin+"?billing=success&session_id={CHECKOUT_SESSION_ID}",cancel_url:origin+"?billing=cancelled"};}
export function safeCheckoutUrl(url){try{const u=new URL(url);return u.origin==="https://checkout.stripe.com"&&!u.username&&!u.password&&u.pathname.startsWith("/c/pay/")?u.href:null;}catch{return null;}}
export function paywallEnabled(env){return env.PAYWALL_MODE==="enabled"||env.PAYWALL_MODE==="enforced";}
function paywallDisabled(env){return env.PAYWALL_MODE==="disabled";}
export function checkoutEnabled(env){return paywallEnabled(env)&&(env.STRIPE_MODE==="test"||(env.STRIPE_MODE==="live"&&env.LIVE_CHECKOUT_ENABLED==="true"));}
// An expired owner must never delete a replacement owner's lease.
export async function acquireCheckoutLease(env,uid,at=now()){
  const expires=at+60000;
  const lock=await stmt(env,"INSERT INTO checkout_locks(uid,expires_at) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET expires_at=excluded.expires_at WHERE checkout_locks.expires_at<=?",uid,expires,at).run();
  if(!lock.meta?.changes)deny(409,"Checkout is already being created. Try again shortly.");
  return expires;
}
export async function releaseCheckoutLease(env,uid,expires){
  return stmt(env,"DELETE FROM checkout_locks WHERE uid=? AND expires_at=?",uid,expires).run();
}
async function checkout(req,env,user){
  if(!checkoutEnabled(env)||(await adminSettings(env.BILLING_DB)).checkoutPaused)deny(503,"Subscriptions are not available yet.");
  if(await accessPolicy(env.BILLING_DB,user.uid))deny(409,"An administrative access policy is active. Contact support before starting a new subscription.");
  const body=await readJson(req,2048,"Please confirm eligibility, terms and immediate access.");
  if(!validCheckoutConsent(body))deny(400,"Please confirm eligibility, terms and immediate access.");
  const region=checkoutRegion(env,req,body);
  if(!region)deny(403,"OrbiTrading subscriptions aren't available in your country yet.");
  const managed=region==="managed",hosted=!managed&&body.checkoutMode==="hosted",uiMode=managed?"embedded_page":hosted?"hosted":"custom";
  const key=publishableKey(env);
  if(!key)deny(503,"Payment form is not configured. Add the matching Stripe publishable key.");
  const selection=checkoutSelection(env,req,body);
  if(!selection)deny(409,"Subscription pricing changed. Refresh access before checking out.");
  const priceId=selection.priceId,price=await plan(env,priceId);
  if(priceMonths({recurring:{interval:price.interval,interval_count:price.intervalCount}})!==selection.months)deny(409,"Subscription period changed. Refresh access before checking out.");
  const checkoutEnv={...env,STRIPE_PRICE_ID:priceId};
  const id=await getCustomer(env,user),state=await sync(env,user.uid,id,price);
  if(state.existing)deny(409,"A subscription already exists. Manage it instead.");
  const trialDays=await trialDaysForUser(env,user.uid,state);
  const lease=await acquireCheckoutLease(env,user.uid);
  try{
    const open=await stripe(env,"checkout/sessions?"+new URLSearchParams({customer:id,status:"open",limit:"100"}));
    if(open.has_more)deny(409,"Too many open checkout sessions. Please contact support.");
    const owned=open.data.filter(s=>s.mode==="subscription"&&s.metadata?.firebase_uid===user.uid);
    const existing=owned.find(s=>s.allow_promotion_codes===true&&(s.ui_mode===uiMode||(managed&&s.ui_mode==="embedded"))&&s.metadata?.orbi_price===priceId&&s.metadata?.orbi_policy===POLICY_VERSION&&s.metadata?.orbi_adult_uk==="true"&&s.metadata?.orbi_terms==="true"&&s.metadata?.orbi_immediate_access==="true"&&s.metadata?.orbi_consent_at&&s.metadata?.orbi_trial===String(trialDays)&&(managed?s.metadata?.orbi_managed==="true":s.metadata?.orbi_wallets===(env.STRIPE_PAYPAL_ENABLED==="true"?"card-paypal-v1":"card-wallets-v1"))&&(hosted?safeCheckoutUrl(s.url):s.client_secret));
    // Never leave two payable sessions for the same subscription after migration.
    for(const other of owned){if(other.id!==existing?.id)await stripe(env,"checkout/sessions/"+encodeURIComponent(other.id)+"/expire",{});}
    if((await sync(env,user.uid,id,price)).existing)deny(409,"A subscription already exists.");
    if(existing)return json(hosted?{checkoutUrl:safeCheckoutUrl(existing.url),trialDays}:{clientSecret:existing.client_secret,publishableKey:key,trialDays,managed,uiMode:existing.ui_mode});
    const fields=managed?managedCheckoutFields(env,user,id,checkoutURL(req),trialDays,body.theme,priceId):hosted?hostedCheckoutFields(checkoutEnv,user,id,checkoutURL(req),trialDays):elementCheckoutFields(checkoutEnv,user,id,checkoutURL(req),trialDays);
    if(trialDays===REFERRAL_TRIAL_DAYS){fields["metadata[orbi_referral]"]="1";fields["subscription_data[metadata][orbi_referral]"]="1";}
    const idem="orbi-elements-consent-"+await hash(id+":"+priceId+":"+POLICY_VERSION+":"+crypto.randomUUID());
    let s;
    try{s=await stripe(env,"checkout/sessions",{...fields,...consentMetadata(now()),"metadata[orbi_country]":req.cf?.country||"","metadata[orbi_base_amount]":String(price.amount),"metadata[orbi_base_currency]":price.currency,"metadata[orbi_months]":String(selection.months)},idem,undefined,managed?MANAGED_API_VERSION:undefined);}
    catch(e){
      // Older API versions call the embedded page "embedded"; retry once with that name.
      if(!managed||e.billingReason!=="invalid_request")throw e;
      s=await stripe(env,"checkout/sessions",{...fields,ui_mode:"embedded",...consentMetadata(now()),"metadata[orbi_country]":req.cf?.country||"","metadata[orbi_base_amount]":String(price.amount),"metadata[orbi_base_currency]":price.currency,"metadata[orbi_months]":String(selection.months)},idem+"-e",undefined,MANAGED_API_VERSION);
    }
    if(s.status!=="open"||(hosted?!safeCheckoutUrl(s.url):!s.client_secret))deny(503,"Payment form unavailable. Refresh access and try again.");
    return json(hosted?{checkoutUrl:safeCheckoutUrl(s.url),trialDays}:{clientSecret:s.client_secret,publishableKey:key,trialDays,managed,uiMode:s.ui_mode});
  }finally{await releaseCheckoutLease(env,user.uid,lease);}
}
// All billing mutations resolve the customer and subscription server-side from the verified UID.
export function ownedPlan(subs,id,price){
  const relevant=subs.filter(s=>s.customer===id&&s.items?.data?.some(i=>hasPrice(price,i.price?.id)));
  const current=relevant.filter(s=>!["canceled","incomplete_expired"].includes(s.status));
  return {subscription:current.length===1?current[0]:null,ambiguous:current.length>1,relevant};
}
export function validSetup(intent,method,uid,id,sub,mode,time=now()){
  return intent?.status==="succeeded"&&intent.customer===id&&intent.payment_method===method?.id&&method?.customer===id&&method?.type==="card"&&intent.livemode===(mode==="live")&&intent.metadata?.purpose==="orbi_card_update"&&intent.metadata?.firebase_uid===uid&&intent.metadata?.subscription===sub&&Number.isFinite(intent.created)&&intent.created*1000<=time+30000&&intent.created*1000>time-3600000;
}
function safeInvoiceUrl(url){try{const u=new URL(url);return u.protocol==="https:"&&u.hostname==="pay.stripe.com"?u.href:null;}catch{return null;}}
async function managementContext(env,user){
  const id=await customer(env,user.uid);if(!id)deny(404,"No billing account yet");
  const plans=ownedPlan(await allSubscriptions(env,id),id,configuredPrices(env));
  return {id,...plans};
}
function mutableSubscription(ctx){
  if(ctx.ambiguous||!ctx.subscription)deny(409,"No single current subscription to manage.");
  return ctx.subscription;
}
async function managementOverview(env,user){
  const ctx=await managementContext(env,user),s=ctx.subscription||ctx.relevant[0],price=await plan(env,s?.items?.data?.find(i=>configuredPrices(env).includes(i.price?.id))?.price?.id||env.STRIPE_PRICE_ID,true);
  const invoiceResult=await stripe(env,"invoices?"+new URLSearchParams({customer:ctx.id,limit:"20"}));
  const ids=new Set(ctx.relevant.map(x=>x.id));
  const invoices=invoiceResult.data.filter(i=>i.customer===ctx.id&&ids.has(i.parent?.subscription_details?.subscription||i.subscription)&&i.status!=="draft").map(i=>({number:i.number||"Invoice",date:i.created,total:i.total,currency:i.currency,status:i.status,url:safeInvoiceUrl(i.hosted_invoice_url),pdf:safeInvoiceUrl(i.invoice_pdf)}));
  let card=null;
  if(s&&ctx.subscription){
    let pm=s.default_payment_method;
    if(!pm){const c=await stripe(env,"customers/"+encodeURIComponent(ctx.id));pm=c.invoice_settings?.default_payment_method;}
    if(typeof pm==="string"){const p=await stripe(env,"payment_methods/"+encodeURIComponent(pm));if(p.customer===ctx.id&&p.type==="card")card={brand:p.card.brand,last4:p.card.last4,expMonth:p.card.exp_month,expYear:p.card.exp_year};}
  }
  const item=s?.items?.data?.find(i=>configuredPrices(env).includes(i.price?.id));
  const canRenew=!!ctx.subscription&&!ctx.ambiguous&&["active","trialing","past_due","unpaid"].includes(s.status);
  const cooling=ctx.subscription&&!ctx.ambiguous?await coolingOffOffer(env,ctx.subscription).catch(()=>null):null;
  return json({coolingOff:cooling?{until:Math.floor(cooling.until/1000),refund:cooling.refund,currency:cooling.currency}:null,mode:env.STRIPE_MODE,price,status:s?.status||"none",periodEnd:s?.cancel_at||item?.current_period_end||s?.current_period_end||null,cancelAtPeriodEnd:!!s?.cancel_at_period_end,canCancel:canRenew&&!s.cancel_at_period_end,canResume:canRenew&&s.cancel_at_period_end,canUpdate:!!ctx.subscription&&!ctx.ambiguous&&!!publishableKey(env),ambiguous:ctx.ambiguous,card,invoices,moreInvoices:!!invoiceResult.has_more});
}
async function managementMutation(req,env,user,action){
  const ctx=await managementContext(env,user),s=mutableSubscription(ctx);
  if(action==="cooling-off-cancel")return coolingOffCancel(req,env,user,ctx,s);
  if(action==="cancel"||action==="resume"){
    if(!["active","trialing","past_due","unpaid"].includes(s.status))deny(409,"This subscription cannot be changed.");
    await stripe(env,"subscriptions/"+encodeURIComponent(s.id),{cancel_at_period_end:action==="cancel"?"true":"false",proration_behavior:"none"});
    await sync(env,user.uid,ctx.id);return json({ok:true});
  }
  if(action==="card-setup"){
    const key=publishableKey(env);if(!key)deny(503,"Payment form is not configured");
    const intent=await stripe(env,"setup_intents",{customer:ctx.id,usage:"off_session","payment_method_types[0]":"card","metadata[purpose]":"orbi_card_update","metadata[firebase_uid]":user.uid,"metadata[subscription]":s.id});
    if(!intent.client_secret)deny(503,"Card setup unavailable");
    return json({clientSecret:intent.client_secret,publishableKey:key});
  }
  if(action==="card-save"){
    const body=await readJson(req,1024);
    if(typeof body?.setupIntent!=="string"||!/^seti_[A-Za-z0-9]+$/.test(body.setupIntent))deny(400,"Invalid card setup");
    const intent=await stripe(env,"setup_intents/"+encodeURIComponent(body.setupIntent));
    if(intent.customer!==ctx.id||typeof intent.payment_method!=="string"||!/^pm_[A-Za-z0-9]+$/.test(intent.payment_method))deny(403,"Card setup does not belong to this account");
    const method=await stripe(env,"payment_methods/"+encodeURIComponent(intent.payment_method));
    if(!validSetup(intent,method,user.uid,ctx.id,s.id,env.STRIPE_MODE))deny(403,"Card setup could not be verified");
    await stripe(env,"subscriptions/"+encodeURIComponent(s.id),{default_payment_method:method.id,proration_behavior:"none"},"orbi-card-"+intent.id);
    return json({ok:true});
  }
  deny(404,"Not found");
}
export async function verifyWebhook(raw,header,secret,time=now()){
  const fields=String(header||"").split(",").map(x=>x.split("=")),timestamp=Number(fields.find(x=>x[0]==="t")?.[1]);
  if(!Number.isFinite(timestamp)||Math.abs(time/1000-timestamp)>300)return false;
  const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
  for(const [name,sig] of fields){if(name!=="v1"||!/^[a-f0-9]{64}$/.test(sig))continue;
    if(await crypto.subtle.verify("HMAC",key,Uint8Array.from(sig.match(/../g),x=>parseInt(x,16)),enc.encode(timestamp+"."+raw)))return true;}
  return false;
}
// One free trial per payment card, across all accounts. Stripe's card fingerprint is the same
// whichever customer saves the card; only its one-way hash is stored.
export async function trialCardKey(method){
  if(method?.type==="card"&&typeof method.card?.fingerprint==="string"&&method.card.fingerprint)return hash("orbi-trial-card:"+method.card.fingerprint);
  const payer=method?.type==="paypal"?(method.paypal?.payer_id||(typeof method.paypal?.payer_email==="string"?method.paypal.payer_email.toLowerCase():"")):"";
  return payer?hash("orbi-trial-paypal:"+payer):null;
}
// Returns skip | seen | pending | allowed | ended. A trial whose card cannot be identified or has
// already had a trial is ended immediately, which takes the first payment straight away.
export async function checkTrialSubscription(env,sub){
  if(sub?.object!=="subscription"||typeof sub.id!=="string"||sub.status!=="trialing"||!(Number(sub.metadata?.orbi_trial)>0))return "skip";
  if(await stmt(env,"SELECT card_hash FROM trial_cards WHERE subscription=?",sub.id).first())return "seen";
  const live=await stripe(env,"subscriptions/"+encodeURIComponent(sub.id));
  if(live.status!=="trialing")return "skip";
  const customerId=typeof live.customer==="string"?live.customer:live.customer?.id;
  let pm=live.default_payment_method;if(pm&&typeof pm==="object")pm=pm.id;
  if(!pm&&customerId){const c=await stripe(env,"customers/"+encodeURIComponent(customerId));pm=c.invoice_settings?.default_payment_method;if(pm&&typeof pm==="object")pm=pm.id;}
  if(typeof pm!=="string"||!/^pm_[A-Za-z0-9]+$/.test(pm))return "pending";
  const method=await stripe(env,"payment_methods/"+encodeURIComponent(pm));
  const key=method.customer===customerId?await trialCardKey(method):null;
  if(key){
    const owner=(await stmt(env,"SELECT uid FROM customers WHERE stripe_customer=?",customerId).first())?.uid||"";
    await stmt(env,"INSERT INTO trial_cards(card_hash,subscription,uid,created_at) VALUES(?,?,?,?) ON CONFLICT(card_hash) DO NOTHING",key,live.id,owner,now()).run();
    if((await stmt(env,"SELECT subscription FROM trial_cards WHERE card_hash=?",key).first())?.subscription===live.id)return "allowed";
  }
  await stripe(env,"subscriptions/"+encodeURIComponent(live.id),{trial_end:"now",proration_behavior:"none","metadata[orbi_trial_ended]":key?"repeat_card":"unidentified_card"},"orbi-trial-end-"+live.id);
  console.warn("Trial ended at signup",key?"repeat_card":"unidentified_card");
  return "ended";
}
async function enforceTrialCard(env,event){
  if(/^customer\.subscription\.(created|updated)$/.test(event.type))await checkTrialSubscription(env,event.data?.object);
  // Backstop: checkout completion also checks the card, in case the subscription events arrived before the card was attached.
  else if(event.type==="checkout.session.completed"){
    const s=event.data?.object,subId=typeof s?.subscription==="string"?s.subscription:s?.subscription?.id;
    if(s?.mode==="subscription"&&Number(s.metadata?.orbi_trial)>0&&typeof subId==="string")await checkTrialSubscription(env,{object:"subscription",id:subId,status:"trialing",metadata:{orbi_trial:s.metadata.orbi_trial}});
  }
}
// Durable, idempotent confirmation outbox, emailed through Resend (worker/email.mjs).
async function queueContractConfirmation(env,event){
  if(!["checkout.session.completed","checkout.session.async_payment_succeeded"].includes(event.type))return;
  const s=event.data?.object,m=s?.metadata,trialDays=Number(m?.orbi_trial)||0;
  const settled=s?.payment_status==="paid"||(trialDays>0&&s?.payment_status==="no_payment_required");
  if(!settled||s.mode!=="subscription"||![POLICY_VERSION,"2026-12-09-v12","2026-12-08-v11","2026-12-06-v10","2026-12-06-v9","2026-12-05-v8"].includes(m?.orbi_policy)||m.orbi_terms!=="true"||m.orbi_immediate_access!=="true"||m.orbi_adult_uk!=="true"||!configuredPrices(env).includes(m.orbi_price)||!m.orbi_consent_at)return;
  const customerId=typeof s.customer==="string"?s.customer:s.customer?.id;
  const row=await stmt(env,"SELECT uid FROM customers WHERE stripe_customer=?",customerId).first();
  if(!row||row.uid!==m.firebase_uid)return;
  const email=s.customer_details?.email||s.customer_email;
  // Never fail the webhook over a missing address: entitlement is already synced, and a 503 here would make
  // Stripe retry this event for days without ever succeeding.
  if(typeof email!=="string"||!email.includes("@")){console.warn("Contract confirmation skipped: no recipient email");return;}
  const india=m.orbi_price===env.STRIPE_INDIA_PRICE_ID,acceptedVersion=m.orbi_policy,acceptedSnapshot=acceptedVersion===POLICY_VERSION?CONTRACT_SNAPSHOT:acceptedVersion==="2026-12-09-v12"?V12_CONTRACT_SNAPSHOT:acceptedVersion==="2026-12-08-v11"?V11_CONTRACT_SNAPSHOT:acceptedVersion==="2026-12-06-v10"?V10_CONTRACT_SNAPSHOT:acceptedVersion==="2026-12-06-v9"?V9_CONTRACT_SNAPSHOT:PREVIOUS_CONTRACT_SNAPSHOT;
  const body=[env.STRIPE_MODE==="test"?"TEST MODE - no real purchase. Test-mode policy snapshot.":"OrbiTrading Premium - subscription confirmation",((acceptedVersion===POLICY_VERSION||acceptedVersion==="2026-12-09-v12"||acceptedVersion==="2026-12-08-v11"||acceptedVersion==="2026-12-06-v10")&&/^\d+$/.test(m.orbi_base_amount||"")&&/^[a-z]{3}$/.test(m.orbi_base_currency||"")?"Standard plan: "+money(Number(m.orbi_base_amount),m.orbi_base_currency)+" "+(m.orbi_months==="3"?"every 3 months":m.orbi_months==="12"?"per year":"per month")+" (final local currency and tax as disclosed at checkout).":india?"Standard plan: INR 200.00 per month, including tax.":"Standard plan: GBP 9.99 per month (local currency and tax may vary at Managed Payments checkout).")+" Automatically renews until cancelled; any applied discount follows its disclosed terms.",...(trialDays>0?["Free trial: "+trialDays+" days from today. Nothing is charged during the trial. The first payment at the checkout price is taken when the trial ends unless you cancel before then.","One free trial per person and payment card. If this card has already been used for an OrbiTrading trial, the trial ends at once and the first payment is taken immediately."]:[]),...(Number.isInteger(s.amount_total)&&/^[a-z]{3}$/.test(s.currency||"")?["Initial charge: "+money(s.amount_total,s.currency),"Initial discount: "+money(s.total_details?.amount_discount||0,s.currency)]:[]),"Accepted terms version: "+acceptedVersion,"Consent recorded (UTC): "+new Date(Number(m.orbi_consent_at)).toISOString(),ADULT_TEXT,TERMS_TEXT,CONSENT_TEXT,"Cancel renewal via Account > Manage subscription, or contact support@orbitrading.org for statutory cancellation or refund requests.","Trader: Anshumaan Pratap Singh, trading as OrbiTrading. Room 217D, Trinity View, 31 Friars' Road, Coventry, CV1 2JE, United Kingdom.","Your statutory rights remain unaffected.","Terms and subscription policy as recorded at contract creation:",acceptedSnapshot].join("\n\n");
  await stmt(env,"INSERT OR IGNORE INTO contract_confirmations(session_id,uid,email,policy_version,consent_at,body,created_at) VALUES(?,?,?,?,?,?,?)",s.id,row.uid,email,acceptedVersion,Number(m.orbi_consent_at),body,now()).run();
  // A failed send never fails the webhook: the hourly cron retries unsent confirmations.
  try{await deliverContractConfirmation(env,s.id);}catch(e){console.error("Contract confirmation email deferred",e?.message||"error");}
}
// Emails the stored confirmation (full terms in the body, PDF attached) once, then records sent_at.
export async function deliverContractConfirmation(env,sessionId,fetcher=fetch){
  if(!emailConfigured(env))return "unconfigured";
  const row=await stmt(env,"SELECT session_id,email,policy_version,consent_at,body,created_at FROM contract_confirmations WHERE session_id=? AND sent_at IS NULL",sessionId).first();
  if(!row)return "skip";
  const test=env.STRIPE_MODE==="test";
  const text=["Thank you for subscribing to OrbiTrading Premium.","This email confirms your contract. It includes the terms you accepted and the subscription and refund policy. A PDF copy is attached. You can also download it at any time from Manage subscription > Contract confirmations on orbitrading.org.","Contract reference: "+row.session_id+"\nTerms version: "+row.policy_version+"\nConsent recorded (UTC): "+new Date(row.consent_at).toISOString(),row.body,"Questions or cancellation requests: reply to this email or write to support@orbitrading.org."].join("\n\n");
  await sendEmail(env,{to:row.email,subject:(test?"[TEST] ":"")+"Your OrbiTrading contract confirmation",text,key:"orbi-contract-"+row.session_id,attachments:[{filename:"OrbiTrading-contract-confirmation.pdf",content:base64(contractPdf(row))}]},fetcher);
  await stmt(env,"UPDATE contract_confirmations SET sent_at=? WHERE session_id=? AND sent_at IS NULL",now(),row.session_id).run();
  return "sent";
}
const HOUR=3600000,REMINDER_LEAD=26*HOUR,REMINDER_MIN=30*60000,ANNUAL=360*DAY;
// Tracks trialing subscriptions so the cron can send the pre-conversion reminder.
export async function recordTrialReminder(env,event){
  if(!/^customer\.subscription\.(created|updated|deleted|paused)$/.test(event.type))return;
  const sub=event.data?.object;if(sub?.object!=="subscription"||typeof sub.id!=="string")return;
  const trialing=sub.status==="trialing"&&Number.isInteger(sub.trial_end)&&!sub.cancel_at_period_end&&!sub.cancel_at&&!sub.pause_collection&&event.type!=="customer.subscription.deleted"&&event.type!=="customer.subscription.paused";
  if(!trialing){await stmt(env,"UPDATE trial_reminders SET sent_at=0 WHERE subscription=? AND sent_at IS NULL",sub.id).run();return;}
  const customerId=typeof sub.customer==="string"?sub.customer:sub.customer?.id;
  const owner=(await stmt(env,"SELECT uid FROM customers WHERE stripe_customer=?",customerId).first())?.uid;
  if(!owner)return;
  // A resumed trial (sent_at=0) or a moved trial end becomes pending again; a sent reminder stays sent.
  await stmt(env,"INSERT INTO trial_reminders(subscription,uid,trial_end,sent_at,created_at) VALUES(?,?,?,NULL,?) ON CONFLICT(subscription) DO UPDATE SET trial_end=excluded.trial_end,sent_at=CASE WHEN trial_reminders.sent_at=0 OR trial_reminders.trial_end<>excluded.trial_end THEN NULL ELSE trial_reminders.sent_at END",sub.id,owner,sub.trial_end*1000,now()).run();
}
// ---- Subscription notices (outbox, cancellation, end of contract, cooling-off, 6-monthly reminders) ----
const subject=(env,text)=>(env.STRIPE_MODE==="test"?"[TEST] ":"")+text;
const periodOf=sub=>{const item=sub?.items?.data?.find(i=>i.price?.id)||sub?.items?.data?.[0];return {start:(item?.current_period_start??sub?.current_period_start)*1000,end:(item?.current_period_end??sub?.current_period_end)*1000};};
const customerIdOf=o=>typeof o?.customer==="string"?o.customer:o?.customer?.id;
async function uidFor(env,customerId){return customerId?(await stmt(env,"SELECT uid FROM customers WHERE stripe_customer=?",customerId).first())?.uid||null:null;}
// Queues a notice and tries to send it now; the hourly cron retries anything unsent.
export async function queueNotice(env,{key,uid,to,subject:subj,text},fetcher=fetch){
  if(typeof to!=="string"||!to.includes("@"))return "no-recipient";
  await stmt(env,"INSERT OR IGNORE INTO email_outbox(key,uid,to_email,subject,body,created_at) VALUES(?,?,?,?,?,?)",key,uid||null,to,subj,text,now()).run();
  try{return await sendOutboxRow(env,key,fetcher);}catch(e){console.error("Notice deferred",e?.message||"error");return "deferred";}
}
async function sendOutboxRow(env,key,fetcher=fetch){
  if(!emailConfigured(env))return "unconfigured";
  const row=await stmt(env,"SELECT key,to_email,subject,body FROM email_outbox WHERE key=? AND sent_at IS NULL",key).first();
  if(!row)return "skip";
  await stmt(env,"UPDATE email_outbox SET attempts=attempts+1 WHERE key=?",key).run();
  await sendEmail(env,{to:row.to_email,subject:row.subject,text:row.body,key:row.key},fetcher);
  await stmt(env,"UPDATE email_outbox SET sent_at=? WHERE key=? AND sent_at IS NULL",now(),key).run();
  return "sent";
}
async function flushOutbox(env,at,fetcher){
  let sent=0;
  await env.BILLING_DB.prepare("DELETE FROM email_outbox WHERE sent_at IS NOT NULL AND sent_at<?").bind(at-30*DAY).run();
  const rows=await env.BILLING_DB.prepare("SELECT key FROM email_outbox WHERE sent_at IS NULL AND created_at>? AND attempts<20 ORDER BY created_at LIMIT 20").bind(at-30*DAY).all();
  for(const {key} of rows.results||[]){try{if(await sendOutboxRow(env,key,fetcher)==="sent")sent++;}catch(e){console.error("Notice retry failed",e?.message||"error");}}
  return sent;
}
async function customerEmail(env,customerId){
  if(!customerId)return {email:null,deleted:false};
  const c=await stripe(env,"customers/"+encodeURIComponent(customerId));
  return {email:typeof c.email==="string"?c.email:null,deleted:c.deleted===true||!!c.metadata?.orbi_account_deleted_at};
}
const ours=(env,sub)=>sub?.items?.data?.some(i=>configuredPrices(env).includes(i.price?.id));
export async function subscriptionNotices(env,event,fetcher=fetch){
  const o=event.data?.object,test=env.STRIPE_MODE==="test";
  if(event.type==="customer.subscription.created"||event.type==="customer.subscription.updated"){if(o?.object==="subscription"&&ours(env,o))await trackRenewal(env,o);}
  if(event.type==="customer.subscription.updated"&&o?.object==="subscription"&&ours(env,o)){
    const prev=event.data?.previous_attributes||{},nowCancelling=!!o.cancel_at_period_end||!!o.cancel_at,wasCancelling=("cancel_at_period_end" in prev?!!prev.cancel_at_period_end:!!o.cancel_at_period_end)||("cancel_at" in prev?!!prev.cancel_at:!!o.cancel_at);
    if(nowCancelling&&!wasCancelling&&["trialing","active","past_due"].includes(o.status)){
      const trial=o.status==="trialing",endsAt=o.cancel_at?o.cancel_at*1000:trial&&o.trial_end?o.trial_end*1000:periodOf(o).end;
      const {email,deleted}=await customerEmail(env,customerIdOf(o));
      if(!deleted&&Number.isFinite(endsAt))await queueNotice(env,{key:"orbi-cancel-"+o.id+"-"+endsAt,uid:await uidFor(env,customerIdOf(o)),to:email,subject:subject(env,trial?"Your OrbiTrading free trial has been cancelled":"Your OrbiTrading cancellation is confirmed"),text:cancellationText({trial,endsAt,isTest:test})},fetcher);
    }
  }
  if(event.type==="customer.subscription.deleted"&&o?.object==="subscription"&&ours(env,o)){
    await stmt(env,"UPDATE renewal_reminders SET active=0 WHERE subscription=?",o.id).run();
    if(o.metadata?.orbi_end_notice==="sent")return;
    const {email,deleted}=await customerEmail(env,customerIdOf(o));
    if(deleted)return;
    const endedAt=(o.ended_at||o.canceled_at||Math.floor(now()/1000))*1000;
    await queueNotice(env,{key:"orbi-ended-"+o.id,uid:await uidFor(env,customerIdOf(o)),to:email,subject:subject(env,"Your OrbiTrading subscription has ended"),text:endedText({endedAt,reason:o.cancellation_details?.reason,isTest:test})},fetcher);
  }
  if(event.type==="invoice.paid"&&o?.object==="invoice"&&o.billing_reason==="subscription_cycle"&&o.amount_paid>0){
    const subId=o.parent?.subscription_details?.subscription||(typeof o.subscription==="string"?o.subscription:o.subscription?.id);
    if(typeof subId!=="string")return;
    const sub=await stripe(env,"subscriptions/"+encodeURIComponent(subId));
    if(!ours(env,sub))return;
    const period=o.lines?.data?.[0]?.period,start=(period?.start??o.period_start)*1000,end=(period?.end??o.period_end)*1000;
    // Renewal cooling-off arises on the first payment after a free trial, and when an annual plan renews for
    // another year (billing_reason subscription_cycle is always a renewal, never the first purchase).
    const afterTrial=Number.isInteger(sub.trial_end)&&Math.abs(start-sub.trial_end*1000)<=DAY,annual=end-start>=ANNUAL;
    if(!afterTrial&&!annual)return;
    const chargedAt=(o.status_transitions?.paid_at||o.created)*1000,until=(afterTrial?sub.trial_end*1000:start)+14*DAY;
    await queueNotice(env,{key:"orbi-cooling-"+o.id,uid:await uidFor(env,customerIdOf(o)),to:o.customer_email||(await customerEmail(env,customerIdOf(o))).email,subject:subject(env,afterTrial?"Your OrbiTrading subscription has started: your right to cancel":"Your OrbiTrading subscription has renewed: your right to cancel"),text:coolingOffText({amount:money(o.amount_paid,o.currency),chargedAt,until,renewal:!afterTrial,managed:sub.metadata?.orbi_managed==="true",isTest:test})},fetcher);
  }
}
// ---- 14-day renewal cooling-off: cancel with a pro-rata refund ----
// Arises when a free trial converts to the first paid period, and when an annual (12-month) plan renews for
// another year. A first annual period bought without a trial is covered by the initial cooling-off instead.
export function renewalCoolingStarts(sub){
  const out=[];
  if(Number.isInteger(sub?.trial_end))out.push(sub.trial_end*1000);
  const p=periodOf(sub),started=(sub?.start_date||sub?.created)*1000;
  if(p.end-p.start>=ANNUAL&&p.start-started>DAY&&!out.some(t=>Math.abs(t-p.start)<=DAY))out.push(p.start);
  return out;
}
export async function coolingOffOffer(env,sub,at=now()){
  if(sub?.status!=="active"||sub.metadata?.orbi_managed==="true"||!ours(env,sub))return null;
  const trialEnd=renewalCoolingStarts(sub).find(t=>at>=t&&at<t+14*DAY);
  if(trialEnd===undefined)return null;
  const until=trialEnd+14*DAY;
  const invoices=await stripe(env,"invoices?"+new URLSearchParams({subscription:sub.id,status:"paid",limit:"5","expand[]":"data.payments"}));
  const inv=invoices.data?.find(i=>i.billing_reason==="subscription_cycle"&&i.amount_paid>0&&Math.abs((i.lines?.data?.[0]?.period?.start??i.period_start)*1000-trialEnd)<=DAY);
  if(!inv)return null;
  const pi=inv.payments?.data?.map(x=>x.payment?.payment_intent).find(Boolean)||inv.payment_intent;
  const piId=typeof pi==="string"?pi:pi?.id;
  if(typeof piId!=="string")return null;
  const line=inv.lines?.data?.[0]?.period,start=(line?.start??inv.period_start)*1000,end=(line?.end??inv.period_end)*1000;
  const r=proRataRefund(inv.amount_paid,start,end,at);
  return {...r,until,invoice:inv.id,paymentIntent:piId,paid:inv.amount_paid,currency:inv.currency,customerEmail:inv.customer_email};
}
export async function coolingOffCancel(req,env,user,ctx,s){
  const offer=await coolingOffOffer(env,s);
  if(!offer)deny(409,"The 14-day cooling-off period has ended. You can still cancel future payments.");
  if(offer.refund>0)await stripe(env,"refunds",{payment_intent:offer.paymentIntent,amount:String(offer.refund),reason:"requested_by_customer","metadata[orbi_reason]":"renewal_cooling_off","metadata[subscription]":s.id},"orbi-cooling-refund-"+offer.invoice);
  await stripe(env,"subscriptions/"+encodeURIComponent(s.id),{"metadata[orbi_end_notice]":"sent","metadata[orbi_ended_reason]":"cooling_off_refund"},"orbi-cooling-mark-"+s.id);
  await stripe(env,"subscriptions/"+encodeURIComponent(s.id),null,"orbi-cooling-cancel-"+s.id,"DELETE");
  await sync(env,user.uid,ctx.id);
  await queueNotice(env,{key:"orbi-refund-"+offer.invoice,uid:user.uid,to:offer.customerEmail||user.email,subject:subject(env,"Your OrbiTrading cancellation and refund"),text:refundText({refund:money(offer.refund,offer.currency),paid:money(offer.paid,offer.currency),usedDays:offer.usedDays,totalDays:offer.totalDays,endedAt:now(),isTest:env.STRIPE_MODE==="test"})});
  return json({ok:true,refund:offer.refund,currency:offer.currency});
}
// ---- Reminder at least every 6 months before a renewal payment; annual plans get an extra, earlier one ----
const SIX_MONTHS=180*DAY,EARLY_LEAD=30*DAY;
async function trackRenewal(env,sub){
  const uid=await uidFor(env,customerIdOf(sub));if(!uid)return;
  const active=sub.status==="active"&&!sub.cancel_at_period_end&&!sub.cancel_at&&!sub.pause_collection?1:0,next=periodOf(sub).end;
  await stmt(env,"INSERT INTO renewal_reminders(subscription,uid,started_at,next_payment_at,active,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(subscription) DO UPDATE SET next_payment_at=excluded.next_payment_at,active=excluded.active,updated_at=excluded.updated_at",sub.id,uid,(sub.start_date||sub.created)*1000,Number.isFinite(next)?next:null,active,now()).run();
  await recordPeriod(env,sub);
}
// period_ms (migration 0013) marks annual plans for the earlier reminder. Guarded so a database without
// the column keeps every other notice working.
async function recordPeriod(env,sub){
  const p=periodOf(sub),len=p.end-p.start;
  if(!Number.isFinite(len)||len<=0)return;
  try{await stmt(env,"UPDATE renewal_reminders SET period_ms=? WHERE subscription=?",len,sub.id).run();}catch(e){console.error("Renewal period not recorded",e?.message||"error");}
}
// Additional reminder about 30 days before an annual renewal (DMCCA s.259(6)); the usual one follows ~3 days before.
export async function sendEarlyAnnualReminders(env,at=now(),fetcher=fetch){
  let sent=0,due;
  try{
    const missing=await env.BILLING_DB.prepare("SELECT subscription FROM renewal_reminders WHERE active=1 AND period_ms IS NULL LIMIT 10").all();
    for(const row of missing.results||[]){try{await recordPeriod(env,await stripe(env,"subscriptions/"+encodeURIComponent(row.subscription)));}catch(e){console.error("Renewal period backfill failed",e?.message||"error");}}
    due=await env.BILLING_DB.prepare("SELECT subscription,uid,next_payment_at FROM renewal_reminders WHERE active=1 AND period_ms>=? AND next_payment_at>? AND next_payment_at<=? AND (early_notice_for IS NULL OR early_notice_for<>next_payment_at) LIMIT 20").bind(ANNUAL,at+3*DAY,at+EARLY_LEAD).all();
  }catch(e){console.error("Annual reminders unavailable",e?.message||"error");return 0;}
  for(const row of due.results||[]){
    try{
      const sub=await stripe(env,"subscriptions/"+encodeURIComponent(row.subscription)+"?expand[]=customer");
      const p=periodOf(sub),next=p.end,live=sub.status==="active"&&!sub.cancel_at_period_end&&!sub.cancel_at&&!sub.pause_collection&&ours(env,sub);
      if(!live||next!==row.next_payment_at||p.end-p.start<ANNUAL){await stmt(env,"UPDATE renewal_reminders SET active=?,next_payment_at=? WHERE subscription=?",live?1:0,Number.isFinite(next)?next:row.next_payment_at,row.subscription).run();await recordPeriod(env,sub);continue;}
      const price=sub.items?.data?.find(i=>configuredPrices(env).includes(i.price?.id))?.price;
      const r=await queueNotice(env,{key:"orbi-renewal-early-"+sub.id+"-"+next,uid:row.uid,to:sub.customer?.email,subject:subject(env,"Your annual OrbiTrading subscription renews on "+formatLondon(next,false)),text:renewalReminderText({amount:sub.metadata?.orbi_managed==="true"?null:money(price?.unit_amount,price?.currency),dueAt:next,annual:true,isTest:env.STRIPE_MODE==="test"})},fetcher);
      if(r!=="no-recipient"){await stmt(env,"UPDATE renewal_reminders SET early_notice_for=? WHERE subscription=?",next,row.subscription).run();if(r==="sent")sent++;}
    }catch(e){console.error("Annual reminder failed",e?.message||"error");}
  }
  return sent;
}
export async function sendRenewalReminders(env,at=now(),fetcher=fetch){
  let sent=0;
  const due=await env.BILLING_DB.prepare("SELECT subscription,uid,started_at,next_payment_at,last_notice_for FROM renewal_reminders WHERE active=1 AND next_payment_at>? AND next_payment_at<=? AND next_payment_at-started_at>=? AND (last_notice_for IS NULL OR next_payment_at-last_notice_for>=?) LIMIT 20").bind(at+3600000,at+3*DAY,SIX_MONTHS,SIX_MONTHS).all();
  for(const row of due.results||[]){
    try{
      const sub=await stripe(env,"subscriptions/"+encodeURIComponent(row.subscription)+"?expand[]=customer");
      const next=periodOf(sub).end,still=sub.status==="active"&&!sub.cancel_at_period_end&&!sub.cancel_at&&!sub.pause_collection&&ours(env,sub);
      if(!still||next!==row.next_payment_at){await stmt(env,"UPDATE renewal_reminders SET active=?,next_payment_at=? WHERE subscription=?",still?1:0,Number.isFinite(next)?next:row.next_payment_at,row.subscription).run();continue;}
      const price=sub.items?.data?.find(i=>configuredPrices(env).includes(i.price?.id))?.price;
      const r=await queueNotice(env,{key:"orbi-renewal-"+sub.id+"-"+next,uid:row.uid,to:sub.customer?.email,subject:subject(env,"Reminder: your OrbiTrading subscription renews on "+formatLondon(next,false)),text:renewalReminderText({amount:sub.metadata?.orbi_managed==="true"?null:money(price?.unit_amount,price?.currency),dueAt:next,isTest:env.STRIPE_MODE==="test"})},fetcher);
      if(r!=="no-recipient"){await stmt(env,"UPDATE renewal_reminders SET last_notice_for=? WHERE subscription=?",next,row.subscription).run();if(r==="sent")sent++;}
    }catch(e){console.error("Renewal reminder failed",e?.message||"error");}
  }
  return sent;
}
export function trialReminderText(sub,test=false){
  const price=sub.items?.data?.[0]?.price,end=sub.trial_end*1000,months=priceMonths(price)||1,frequency=months===3?"every 3 months":months===12?"every year":"every month";
  const amount=Number.isInteger(price?.unit_amount)&&["gbp","inr"].includes(price?.currency)?new Intl.NumberFormat("en-GB",{style:"currency",currency:price.currency.toUpperCase()}).format(price.unit_amount/100):"the subscription price shown at checkout (including any local tax)";
  return [...(test?["TEST MODE - no real payment will be taken."]:[]),"Your "+(Number.isInteger(sub.trial_start)&&sub.trial_end>sub.trial_start?Math.round((sub.trial_end-sub.trial_start)/86400):3)+"-day free trial of OrbiTrading Premium ends on "+formatLondon(end)+".","Unless you cancel before then, your subscription will continue automatically. On that date you will be charged "+amount+" for your first billing period, and then the same amount "+frequency+" until you cancel.","To cancel: sign in at https://orbitrading.org/workspace/, open your profile menu, choose Manage subscription, select Cancel subscription and confirm. If you cancel before the trial ends, you will not be charged.","Your cooling-off and refund rights are explained in the Subscription and refund policy: https://orbitrading.org/legal/subscriptions/","Questions? Reply to this email or write to support@orbitrading.org.","OrbiTrading is operated by Anshumaan Pratap Singh, Room 217D, Trinity View, 31 Friars' Road, Coventry, CV1 2JE, United Kingdom."].join("\n\n");
}
// Hourly cron: retries unsent contract confirmations and sends reminders due within the next ~26 hours.
export async function runNotifications(env,at=now(),fetcher=fetch){
  const result={confirmations:0,reminders:0,skipped:0,failed:0};
  if(!env.BILLING_DB||!emailConfigured(env))return result;
  const unsent=await env.BILLING_DB.prepare("SELECT session_id FROM contract_confirmations WHERE sent_at IS NULL AND created_at>? ORDER BY created_at LIMIT 20").bind(at-30*24*HOUR).all();
  for(const {session_id} of unsent.results||[]){try{if(await deliverContractConfirmation(env,session_id,fetcher)==="sent")result.confirmations++;}catch(e){result.failed++;console.error("Contract confirmation retry failed",e?.message||"error");}}
  const due=await env.BILLING_DB.prepare("SELECT subscription,trial_end FROM trial_reminders WHERE sent_at IS NULL AND trial_end>? AND trial_end<=? ORDER BY trial_end LIMIT 20").bind(at+REMINDER_MIN,at+REMINDER_LEAD).all();
  for(const row of due.results||[]){
    try{
      const sub=await stripe(env,"subscriptions/"+encodeURIComponent(row.subscription)+"?expand[]=customer");
      const still=sub.status==="trialing"&&!sub.cancel_at_period_end&&!sub.cancel_at&&!sub.pause_collection&&Number.isInteger(sub.trial_end)&&sub.items?.data?.some(i=>configuredPrices(env).includes(i.price?.id));
      const email=sub.customer?.email;
      if(!still||sub.trial_end*1000!==row.trial_end||typeof email!=="string"){
        if(still&&sub.trial_end*1000!==row.trial_end)await stmt(env,"UPDATE trial_reminders SET trial_end=? WHERE subscription=? AND sent_at IS NULL",sub.trial_end*1000,row.subscription).run();
        else await stmt(env,"UPDATE trial_reminders SET sent_at=0 WHERE subscription=? AND sent_at IS NULL",row.subscription).run();
        result.skipped++;continue;
      }
      await sendEmail(env,{to:email,subject:(env.STRIPE_MODE==="test"?"[TEST] ":"")+"Your OrbiTrading free trial ends tomorrow",text:trialReminderText(sub,env.STRIPE_MODE==="test"),key:"orbi-trial-reminder-"+sub.id+"-"+sub.trial_end},fetcher);
      await stmt(env,"UPDATE trial_reminders SET sent_at=? WHERE subscription=? AND sent_at IS NULL",at,row.subscription).run();
      result.reminders++;
    }catch(e){result.failed++;console.error("Trial reminder failed",e?.message||"error");}
  }
  result.notices=await flushOutbox(env,at,fetcher);
  result.renewals=await sendRenewalReminders(env,at,fetcher);
  result.annualReminders=await sendEarlyAnnualReminders(env,at,fetcher);
  return result;
}
async function webhook(req,env){
  const signature=req.headers.get("stripe-signature");
  if(!signature)deny(400,"Invalid webhook");
  const raw=await readText(req,1000000);
  if(!await verifyWebhook(raw,signature,env.STRIPE_WEBHOOK_SECRET))deny(400,"Invalid webhook");
  const event=JSON.parse(raw);
  if(event.livemode!==(env.STRIPE_MODE==="live"))deny(400,"Wrong Stripe mode");
  if(!/^(checkout\.session\.(completed|async_payment_succeeded|async_payment_failed)|customer\.subscription\.(created|updated|deleted|paused|resumed)|invoice\.(paid|payment_failed))$/.test(event.type))return json({received:true});
  if(await stmt(env,"SELECT id FROM webhook_events WHERE id=?",event.id).first())return json({received:true});
  env=await marketEnv(env);
  await enforceTrialCard(env,event);
  const o=event.data?.object,id=typeof o?.customer==="string"?o.customer:o?.customer?.id;
  if(id){const row=await stmt(env,"SELECT uid FROM customers WHERE stripe_customer=?",id).first();if(row)await sync(env,row.uid,id);}
  await queueContractConfirmation(env,event);
  await recordTrialReminder(env,event);
  // The friend's first paid payment starts the referral hold. Never fails the webhook.
  if(event.type==="invoice.paid"&&id){try{await referralPaid(env.BILLING_DB,await uidFor(env,id),o);}catch(e){console.error("Referral update failed",e?.message||"error");}}
  // Notices never fail the webhook: entitlement sync above must keep working even if email or Stripe lookups fail.
  try{await subscriptionNotices(env,event);}catch(e){console.error("Subscription notice failed",event.type,e?.message||"error");}
  await stmt(env,"INSERT OR IGNORE INTO webhook_events(id,processed_at) VALUES(?,?)",event.id,now()).run();
  return json({received:true});
}
// Hourly: confirm held referral payments and apply earned month credits (worker/referrals.mjs).
async function runReferrals(env,at=now()){
  if(!env.BILLING_DB||!config(env))return null;
  env=await marketEnv(env);
  const r=await processReferrals(env.BILLING_DB,{
    stripe:(path,fields,idem)=>stripe(env,path,fields,idem),
    customerOf:uid=>customer(env,uid),
    currentSubscription:async id=>ownedPlan(await allSubscriptions(env,id),id,configuredPrices(env)).subscription,
    prices:configuredPrices(env)
  },at);
  if(r.earned||r.applied||r.voided||r.failed)console.log("Referrals",JSON.stringify(r));
  return r;
}
// Read-only production preflight while payments are staged. No customer or payment is created.
let preflight=null,preflightUntil=0,preflightPending=null;
async function livePreflight(env){
  if(!config(env)||!publishableKey(env))return {ready:false,paymentsEnabled:false,reason:"configuration_missing"};
  if(preflightUntil>now()&&preflight)return preflight;
  if(!preflightPending)preflightPending=(async()=>{
    let phase="stripe_plan";
    try{
      const price=await plan(env);
      // Check the real table, but never scan all customers for a health probe.
      phase="billing_database";
      await stmt(env,"SELECT 1 AS ok FROM entitlements LIMIT 1").first();
      const ready=price.currency==="gbp"&&Number.isSafeInteger(price.amount)&&price.amount>0&&price.interval==="month"&&price.intervalCount===1;
      preflight={ready,paymentsEnabled:ready&&checkoutEnabled(env),...(!ready?{reason:"plan_mismatch"}:{})};
    }catch(e){
      const allowed=new Set(["invalid_key","permission_denied","resource_missing","invalid_request","rate_limited","stripe_unavailable"]);
      const reason=phase==="billing_database"?"billing_database_unavailable":allowed.has(e.billingReason)?e.billingReason:"plan_unavailable";
      console.warn("Billing preflight failed",reason);
      preflight={ready:false,paymentsEnabled:false,reason};
    }
    // A failed dependency is retried sooner; successful probes retain normal caching.
    preflightUntil=now()+(preflight.ready?60000:10000);return preflight;
  })().finally(()=>{preflightPending=null;});
  return preflightPending;
}
let healthResult=null,healthUntil=0,healthPending=null;
async function billingHealth(env){
  if(!config(env))return {ready:false,reason:"configuration_missing"};
  if(healthUntil>now()&&healthResult)return healthResult;
  if(!healthPending)healthPending=(async()=>{
    try{await plan(env);healthResult={ready:true,mode:"test"};}
    catch(e){healthResult={ready:false,reason:e.billingReason||"plan_validation_failed"};}
    healthUntil=now()+60000;return healthResult;
  })().finally(()=>{healthPending=null;});
  return healthPending;
}
export async function confirmationRecord(env,uid,id){
 if(typeof id!=="string"||!/^cs_(?:test|live)_[A-Za-z0-9_]{1,200}$/.test(id))deny(400,"Invalid confirmation reference");
 const row=await stmt(env,"SELECT session_id,email,policy_version,consent_at,body,created_at FROM contract_confirmations WHERE session_id=? AND uid=?",id,uid).first();
 if(!row)deny(404,"Confirmation not found");return row;
}
async function confirmationApi(req,env,user,p){
 if(p.endsWith("/confirmations")){
   const r=await stmt(env,"SELECT session_id,policy_version,created_at FROM contract_confirmations WHERE uid=? ORDER BY created_at DESC LIMIT 100",user.uid).all();
   return json({confirmations:r.results||[]});
 }
 const body=await readJson(req,1024);
 const row=await confirmationRecord(env,user.uid,body?.id);
 return new Response(contractPdf(row),{headers:{"content-type":"application/pdf","content-disposition":"attachment; filename=OrbiTrading-contract-confirmation.pdf","cache-control":"private, no-store","x-content-type-options":"nosniff"}});
}
async function workspaceBootstrap(req,env,active){
 if(!active||req.headers.get("x-orbi-workspace-bootstrap")!=="1")return {};
 const [lessons,practice]=await Promise.allSettled([publishedLessonOverrides(env),practicePresets(env.BILLING_DB)]);
 return {lessonOverrides:lessons.status==="fulfilled"?lessons.value:{},practicePresets:practice.status==="fulfilled"?practice.value:{}};
}
async function refreshBillingSession(req,env,user){
  try{
    // A verified current owner/delegate can use the workspace even if Stripe is unavailable.
    // Do not create a Stripe customer, a subscription, or a synthetic paid entitlement.
    const adminRole=await roleForUid(env,user.uid);
    if(adminRole){
      const issued=await session(req,env,user,{active:true});
      const hasCustomer=!!await customer(env,user.uid);
      return json({...await workspaceBootstrap(req,env,true),active:true,existing:false,status:"administrator",adminRole,hasCustomer,mode:env.STRIPE_MODE,sessionExpiresAt:issued.expiresAt,paymentFormReady:false,launchPending:true,policyVersion:POLICY_VERSION,trialDays:0,region:null},200,{"set-cookie":issued.header});
    }
    const policy=await accessPolicy(env.BILLING_DB,user.uid);
    if(policy){
      const active=policy.kind==="complimentary";
      const issued=await session(req,env,user,{active});
      const hasCustomer=!!await customer(env,user.uid);
      return json({...await workspaceBootstrap(req,env,active),active,existing:!active,status:active?"complimentary":"suspended",hasCustomer,mode:env.STRIPE_MODE,sessionExpiresAt:active?Math.min(issued.expiresAt,policy.expires_at):0,paymentFormReady:false,launchPending:true,policyVersion:POLICY_VERSION,trialDays:0,region:null,accessExpiresAt:policy.expires_at},200,{"set-cookie":issued.header});
    }
    const issues=billingConfigIssues(env);
    if(issues.length){
      console.warn("Billing configuration checks failed",issues.join("; "));
      deny(503,"Subscription billing is temporarily unavailable. Please retry.");
    }
    env=await marketEnv(env);
    const basePrice=await plan(env);
    const id=await customer(env,user.uid),state=await sync(env,user.uid,id,basePrice);
    const plans=!state.existing?await availablePlans(env,req,basePrice):[];
    const preferred=plans.find(p=>p.months===1)||plans[0];
    const price=preferred||basePrice;
    const issued=await session(req,env,user,state);
    return json({...state,...await workspaceBootstrap(req,env,state.active),hasCustomer:!!id,price,mode:env.STRIPE_MODE,sessionExpiresAt:issued.expiresAt,
      paymentFormReady:!!publishableKey(env)&&checkoutEnabled(env),launchPending:!checkoutEnabled(env),policyVersion:POLICY_VERSION,trialDays:await trialDaysForUser(env,user.uid,state),region:checkoutRegion(env,req,{}),priceId:preferred?.priceId||checkoutPriceId(env,req),plans},
      200,{"set-cookie":issued.header});
  }catch(e){
    if(e instanceof HttpError&&e.status<500)throw e;
    const prior=await verifiedSession(req,env,user.uid);
    if(!prior)throw e;
    return json({active:true,status:"verification_pending",paymentFormReady:false,launchPending:true,
      verificationPending:true,sessionExpiresAt:prior.expiresAt});
  }
}
const adminViews = new Set(["overview","infrastructure","sources","opportunities","history","audit","discovery","routes","events","firms","candidates","reports","action"]);
function adminUids(env) {
  if (typeof env.ADMIN_UIDS !== "string" || env.ADMIN_UIDS.length > 4096) return [];
  try {
    const ids=JSON.parse(env.ADMIN_UIDS);
    if(Array.isArray(ids) && ids.length<=30 && ids.every(uid=>typeof uid==="string" && uid.length>0 && uid.length<=128))return ids;
  }catch{}
  return [];
}
async function roleForUid(env,uid){
  const owners=adminUids(env);
  if(owners.includes(uid))return "owner";
  if(owners.length&&await delegated(env.BILLING_DB,uid))return "administrator";
  return null;
}
async function adminIdentity(req,env,message="Administrator access required") {
  const site=req.headers.get("sec-fetch-site"), origin=req.headers.get("origin");
  if ((site && site!=="same-origin") || (origin && origin!==new URL(req.url).origin)) deny(403,"Cross-origin request blocked");
  const user=await identity(req);
  const adminRole=await roleForUid(env,user.uid);
  if(adminRole)return {...user,adminRole};
  deny(403,message);
}
// Emergency switch only: ADMIN_2FA="off" in the Worker settings disables the
// second factor (for example if every recovery code is lost). Default is on.
const secondFactorRequired=env=>env.ADMIN_2FA!=="off";
async function requireAdmin(req,env,message="Administrator access required") {
  const admin=await adminIdentity(req,env,message);
  if(secondFactorRequired(env)&&!await mfaSession(env.BILLING_DB,req,admin.uid))deny(428,"Two-step verification required");
  return admin;
}
// Google Authenticator enrolment and verification. These need a verified
// administrator sign-in but, by definition, not an existing second factor.
async function adminSecondFactor(req,env,action){
  const reads=["status"],writes=["enroll","confirm","verify","recovery-codes","reset"];
  if(![...reads,...writes].includes(action))deny(404,"Not found");
  if(req.method!==(reads.includes(action)?"GET":"POST"))deny(405,"Method not allowed");
  if(writes.includes(action)){originCheck(req);if(!(req.headers.get("content-type")||"").startsWith("application/json"))deny(415,"JSON required");}
  const admin=await adminIdentity(req,env),db=env.BILLING_DB,headers={"vary":"Authorization"};
  const body=writes.includes(action)?await readJson(req,512):{};
  if(!body||typeof body!=="object"||Array.isArray(body))deny(400,"Invalid request");
  const code=body.code,log=async name=>{try{await adminAudit(db,await hash("platform-admin:"+admin.uid),name,await hash("2fa:"+admin.uid),"ok");}catch{}};
  if(code!==undefined&&(typeof code!=="string"||code.length>32))deny(400,"Enter the code from Google Authenticator");
  try{
    if(action==="status")return json({required:secondFactorRequired(env),...await mfaStatus(db,req,admin.uid)},200,headers);
    if(action==="enroll")return json(await startEnrolment(db,admin.uid,admin.email),200,headers);
    if(action==="confirm"){const r=await confirmEnrolment(db,admin.uid,code);await log("2fa-enrolled");return json({ok:true,recoveryCodes:r.recoveryCodes,sessionToken:r.token,sessionExpiresAt:r.expiresAt},200,{...headers,"set-cookie":mfaCookieHeader("",0)});}
    if(action==="verify"){const r=await verifyFactor(db,admin.uid,code);if(r.method==="recovery")await log("2fa-recovery-code-used");return json({ok:true,method:r.method,recoveryRemaining:r.recoveryRemaining??null,sessionToken:r.token,sessionExpiresAt:r.expiresAt},200,{...headers,"set-cookie":mfaCookieHeader("",0)});}
    // Changing the factor itself needs a verified session and a fresh code.
    if(!await mfaSession(db,req,admin.uid))deny(428,"Two-step verification required");
    if(action==="recovery-codes")return json(await regenerateRecovery(db,admin.uid,code),200,headers);
    await resetOwnFactor(db,admin.uid,code);
    await log("2fa-reset-self");
    return json({ok:true},200,{...headers,"set-cookie":mfaCookieHeader("",0)});
  }catch(e){if(e instanceof HttpError)throw e;if(Number.isInteger(e.status)&&e.status>=400&&e.status<500)deny(e.status,e.message);console.error("Admin 2FA failure",e?.name||"Error");deny(503,"Two-step verification is temporarily unavailable");}
}
async function platformAdmin(req,env,view) {
  const writes=["accounts","manage"];
  if(!["access","summary","accounts","manage","finance","analytics","content","question","operations","infrastructure","builds","usage","health-history","subscriber-practice","promotions","access-policies","roles","cohorts","campaigns","checkout-funnel","practice-presets","connections","stripe-live","markets","workers-ai"].includes(view))deny(404,"Not found");
  if(req.method!==(writes.includes(view)?"POST":"GET"))deny(405,"Method not allowed");
  if(writes.includes(view))originCheck(req);
  const admin=await requireAdmin(req,env),headers={"vary":"Authorization"};
  if(view==="access")return json({admin:true},200,headers);
  const url=new URL(req.url),db=env.BILLING_DB;
  const validStripe=!billingConfigIssues(env).some(x=>x.includes("STRIPE_SECRET_KEY")||x.includes("Stripe mode")||x.includes("STRIPE_MODE"));
  const list=path=>{if(!validStripe)deny(503,"Stripe unavailable");return stripe(env,path);};
  const period=()=>{const raw=url.searchParams.get("days")||"30";if(!["7","30","90"].includes(raw))deny(400,"Invalid reporting period");return Number(raw);};
  try{
    if(["accounts","finance","promotions","cohorts","checkout-funnel","stripe-live","markets","manage"].includes(view))env=await marketEnv(env);
    if(view==="markets")return json(await marketReport(env,MANAGED_COUNTRIES,list,admin.adminRole==="owner"),200,headers);
    if(view==="accounts"){
      if(!(req.headers.get("content-type")||"").startsWith("application/json"))deny(415,"JSON required");
      const body=await readJson(req,1024,"Invalid account search");
      if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(k=>!["after","uid","q"].includes(k)))deny(400,"Invalid account search");
      const {after="",uid="",q=""}=body;
      if([after,uid,q].some(v=>typeof v!=="string"||v.length>128||/[\x00-\x1f\x7f]/.test(v))||[after,uid,q].filter(Boolean).length>1)deny(400,"Invalid account search");
      return json(await subscriberAccounts(db,list,{after,uid,q:q.trim(),price:configuredPrices(env)}),200,headers);
    }
    if(view==="finance"){const days=period();const [f,e]=await Promise.allSettled([financeSnapshot(list,configuredPrices(env),days),expenses(db,days)]);return json({finance:f.status==="fulfilled"?f.value:null,expenses:e.status==="fulfilled"?e.value:null},200,headers);}
    if(view==="analytics")return json(await rankedAnalytics(db,period()),200,headers);
    if(view==="promotions"){const regions=env.BILLING_MARKETS?{direct:Object.values(env.BILLING_MARKETS.countries).filter(x=>x.enabled&&x.mode==="direct").map(x=>x.country),managed:Object.values(env.BILLING_MARKETS.countries).filter(x=>x.enabled&&x.mode==="managed").map(x=>x.country)}:{direct:["GB"],managed:[...MANAGED_COUNTRIES]};try{const x=await promotionReport(path=>list(path==="prices/"+encodeURIComponent(env.STRIPE_PRICE_ID)?path+"?expand[]=currency_options":path),env.STRIPE_PRICE_ID,env.STRIPE_MODE,env.STRIPE_INDIA_PRICE_ID);return json({...x,regions},200,headers);}catch(e){const priceError=e.billingReason==="permission_denied"?"Stripe key needs Prices: Read permission.":e.billingReason==="resource_missing"?"Configured Stripe price was not found in this account.": "Configured Stripe price unavailable ("+(e.billingReason||"check price configuration")+").";return json({price:null,codes:[],regions,priceError},200,headers);}}
    if(view==="access-policies"){if(admin.adminRole!=="owner")deny(403,"Owner permission required");return json(await listPolicies(db),200,headers);}
    if(view==="roles"){
      const delegates=admin.adminRole==="owner"?await listDelegates(db):[];
      let factors={};try{factors=await factorStates(db,delegates.map(d=>d.uid));}catch{}
      return json({role:admin.adminRole,delegates:delegates.map(d=>({...d,twoFactor:factors[d.uid]===true})),owners:admin.adminRole==="owner"?adminUids(env):[]},200,headers);
    }
    if(view==="campaigns"){if(admin.adminRole!=="owner")deny(403,"Owner permission required");return json(await campaignReport(db),200,headers);}
    if(view==="cohorts")return json(await paidCohorts(list,configuredPrices(env),period()),200,headers);
    if(view==="checkout-funnel")return json(await checkoutCohort(list,configuredPrices(env),period()),200,headers);
    if(view==="practice-presets")return json({catalogue:practiceCatalogue,values:await practicePresets(db)},200,headers);
    if(view==="usage")return json(await usageReport(db,period()),200,headers);
    if(view==="health-history")return json(await healthHistory(db,period()),200,headers);
    if(view==="subscriber-practice"){const uid=url.searchParams.get("uid");if(!uid||uid.length>128)deny(400,"Invalid subscriber");return json(await subscriberPractice(db,uid),200,headers);}
    if(view==="content"){const bank=url.searchParams.get("bank")||"trading",q=url.searchParams.get("q")||"",after=url.searchParams.get("after")||"";if(q.length>160||after.length>160||!["trading","coding","lessons"].includes(bank))deny(400,"Invalid content filter");return json(await contentList(env,bank,q,after),200,headers);}
    if(view==="question"){const bank=url.searchParams.get("bank"),id=url.searchParams.get("id");if(!["trading","coding","lessons"].includes(bank)||!id||id.length>160)deny(400,"Invalid question");return json(await contentQuestion(env,bank,id),200,headers);}
    if(view==="operations")return json(await operations(db),200,headers);
    if(view==="infrastructure"){
      const [i,config,costs,storage]=await Promise.allSettled([infrastructure(env),adminSettings(db),expenses(db,30),Promise.resolve().then(async()=>{const r=await env.TRACKER_ADMIN.fetch(new Request("https://tracker.internal/admin/service-health?fallback=1",{signal:AbortSignal.timeout(8000)}));if(!r.ok)throw Error("Unavailable");return r.json();})]);
      const x=i.status==="fulfilled"?i.value:{configured:null,problems:{infrastructure:"Internal analytics request failed."}},settings=config.status==="fulfilled"?config.value:null,logged=costs.status==="fulfilled"?costs.value:null;
      const storageData=storage.status==="fulfilled"?storage.value:null;let trackerD1=storageData?.trackerD1||null;
      // Compatibility with the previous tracker release. Its overview is cached;
      // never present tracker-only successful-query counts as account billing totals.
      if(!x.d1&&!trackerD1&&storageData?.backend==="d1"){try{const r=await env.TRACKER_ADMIN.fetch(new Request("https://tracker.internal/admin/overview",{signal:AbortSignal.timeout(8000)}));if(r.ok)trackerD1=(await r.json()).usage?.trackerD1||null;}catch{}}
      const provider=x.d1?.databases?.find(row=>row.id==="a97378e0-dde6-4a5a-ae40-4771e4e16f8b");
      const reconciliation=provider&&trackerD1&&trackerD1.windowStart===x.windowStart&&Number.isFinite(trackerD1.reads)&&Number.isFinite(trackerD1.writes)?{providerAt:x.at,internalAt:trackerD1.at,providerReads:provider.reads,providerWrites:provider.writes,internalReads:trackerD1.reads,internalWrites:trackerD1.writes,readDifference:provider.reads-trackerD1.reads,writeDifference:provider.writes-trackerD1.writes}:null;
      return json({at:x.at,configured:x.configured,missingSecrets:x.missingSecrets||[],problems:x.problems||{},usageByCategory:x.usageByCategory||null,reconciliation,d1:x.d1?{reads:x.d1.reads,writes:x.d1.writes,databases:x.d1.databases,projectedReads:x.d1.projectedReads,projectedWrites:x.d1.projectedWrites}:null,workers:x.workers||null,r2:x.r2||null,queues:x.queues||null,delivery:x.delivery?{cacheHitRate:x.delivery.cacheHitRate,requests:x.delivery.requests}:null,storage:storageData,trackerD1,budgets:{reads:settings?.configured?settings.d1ReadBudget:null,writes:settings?.configured?settings.d1WriteBudget:null,cost:settings?.configured?settings.monthlyCostBudgetPence:null},loggedGBP:logged?logged.filter(e=>e.currency==="gbp").reduce((n,e)=>n+e.amount,0):null},200,headers);
    }
    if(view==="builds")return json(await githubBuilds(fetch,env.GITHUB_TOKEN),200,headers);
    if(view==="workers-ai")return json(await workersAiReport(env),200,headers);
    if(view==="connections"){
      let lastWebhook=null;try{lastWebhook=(await db.prepare("SELECT MAX(processed_at) AS latest FROM webhook_events").first())?.latest??null;}catch{}
      return json(await connectionReport(env,{issues:billingConfigIssues(env),list:path=>stripe(env,path),lastWebhook}),200,headers);
    }
    if(view==="stripe-live"){
      const kind=url.searchParams.get("kind")||"";
      if(!["coupons","subscriptions","catalogue","payments"].includes(kind))deny(400,"Invalid Stripe report");
      if(!validStripe)return json({error:"Stripe is not configured on this Worker (check STRIPE_SECRET_KEY and STRIPE_MODE)."},200,headers);
      try{return json(await stripeLive(list,kind,{price:configuredPrices(env)}),200,headers);}
      catch(e){if(e instanceof HttpError&&!e.billingReason)throw e;return json({error:stripeProblem(e,{coupons:"coupons",subscriptions:"subscriptions",catalogue:"prices",payments:"charges"}[kind])},200,headers);}
    }
    if(view==="manage"){
      if(!(req.headers.get("content-type")||"").startsWith("application/json"))deny(415,"JSON required");
      const body=await readJson(req,admin.adminRole==="owner"?1500000:24000);
      if(body?.action!=="campaign-draft"&&JSON.stringify(body).length>24000)deny(413,"Request too large");
      if(!body||typeof body!=="object"||Array.isArray(body)||typeof body.action!=="string"||body.confirm!=="CONFIRM")deny(400,"Confirm administrative action");
      // Every change requires the explicit CONFIRM token above (owner decision,
      // December 2026: no recent-sign-in window). Identity is still verified per request.
      const actor=await hash("platform-admin:"+admin.uid);
      if(["cancel-renewal","resume-renewal","subscription-detail"].includes(body.action)){
        if(typeof body.uid!=="string"||body.uid.length>128||!body.uid)deny(400,"Invalid account");
        if(!config(env))deny(503,"Billing configuration unavailable");
        const ctx=await managementContext(env,{uid:body.uid}),s=mutableSubscription(ctx);
        if(!["active","trialing"].includes(s.status)||s.pause_collection)deny(409,"Only current subscribers can be managed");
        if(body.action==="subscription-detail")return json({status:s.status,cancelAtPeriodEnd:!!s.cancel_at_period_end,periodEnd:s.items?.data?.find(i=>configuredPrices(env).includes(i.price?.id))?.current_period_end||s.current_period_end||null},200,headers);
        const target=await hash("subscriber:"+body.uid);
        await adminAudit(db,actor,body.action,target,"requested");
        try{
          await stripe(env,"subscriptions/"+encodeURIComponent(s.id),{cancel_at_period_end:body.action==="cancel-renewal"?"true":"false",proration_behavior:"none"});
          await adminAudit(db,actor,body.action,target,"provider-confirmed");
        }catch(e){try{await adminAudit(db,actor,body.action,target,"review-required");}catch{}throw e;}
        return json({ok:true},200,headers);
      }
      if(["campaign-draft","campaign-queue","campaign-cancel"].includes(body.action)){
        if(admin.adminRole!=="owner")deny(403,"Owner permission required");
        return json(await campaignMutation(env,actor,body),200,headers);
      }
      if(body.action==="access-policy"){
        if(admin.adminRole!=="owner")deny(403,"Owner permission required");
        if(body.identifier!==undefined&&body.uid!==undefined)deny(400,"Supply one account identifier");
        if(!["complimentary","suspended","clear"].includes(body.kind))deny(400,"Invalid access policy");
        let uid,verifiedUid=null;
        if(body.kind==="clear"&&body.identifier===undefined)uid=body.uid;
        else if(typeof env.FIREBASE_AUTH_SERVICE_ACCOUNT==="string"&&env.FIREBASE_AUTH_SERVICE_ACCOUNT.trim()){
          uid=await resolveFirebasePolicyAccount(criteria=>firebaseDirectoryLookup(env,criteria),body.identifier??body.uid,body.identifier===undefined);
          verifiedUid=uid;
        }else{
          // Preserve existing billing-linked administration until a read-only
          // Firebase directory credential is installed. Never guess a new UID.
          try{uid=await resolvePolicyAccount(db,list,body.identifier??body.uid);}
          catch(e){if(e.status===404)deny(503,"Add FIREBASE_AUTH_SERVICE_ACCOUNT to the Worker to look up users without a Stripe account");throw e;}
        }
        if(typeof uid!=="string"||!uid||uid.length>128)deny(400,"Invalid account");
        if(adminUids(env).includes(uid)||await delegated(db,uid))deny(400,"Administrator accounts cannot receive an access override");
        return json(await setPolicy(db,actor,{...body,uid},undefined,verifiedUid),200,headers);
      }
      if(body.action==="2fa-reset"){
        // Lets the owner help a delegated administrator who lost their phone.
        if(admin.adminRole!=="owner")deny(403,"Owner permission required");
        if(typeof body.uid!=="string"||!body.uid||body.uid.length>128||!await delegated(db,body.uid))deny(400,"Only a delegated administrator's two-step verification can be reset here");
        await clearFactor(db,body.uid);await adminAudit(db,actor,"2fa-reset",await hash("2fa:"+body.uid),"ok");
        return json({ok:true},200,headers);
      }
      if(body.action==="revoke-admin"&&typeof body.uid==="string"&&!adminUids(env).includes(body.uid)){try{await clearFactor(db,body.uid);}catch{}}
      if(["grant-admin","revoke-admin"].includes(body.action)){
        if(admin.adminRole!=="owner")deny(403,"Owner permission required");
        if(body.action==="grant-admin"&&typeof body.uid==="string"&&await accessPolicy(db,body.uid))deny(409,"Clear the access override before delegating administration");
        return json(await changeDelegate(db,actor,adminUids(env),body),200,headers);
      }
      if(["market-save","market-price-create"].includes(body.action)){
        if(admin.adminRole!=="owner")deny(403,"Owner permission required");
        if(env.BILLING_MARKETS_ENABLED!=="true")deny(409,"Market management is not enabled in this environment");
        if(body.action==="market-save")return json({ok:true,market:await saveMarket(env,MANAGED_COUNTRIES,list,actor,body)},200,headers);
        if(!validStripe)deny(503,"Stripe unavailable");
        const target=String(body.currency||"").slice(0,3)+":"+String(body.amount||"").slice(0,12)+":"+String(body.months??1);
        await adminAudit(db,actor,body.action,target,"requested");
        try{const price=await createMarketPrice(env,list,(path,fields,idem)=>stripe(env,path,fields,idem),body,"orbi-market-price-"+await hash(env.STRIPE_MODE+":"+target));await adminAudit(db,actor,body.action,price.id,"provider-confirmed");return json({ok:true,priceId:price.id},200,headers);}
        catch(e){await adminAudit(db,actor,body.action,target,"review-required");if(e.billingReason)deny(503,"Stripe price creation failed ("+e.billingReason+"). Check Prices write permission.");throw e;}
      }
      if(body.action==="regional-price-add"){
        if(admin.adminRole!=="owner")deny(403,"Owner permission required");
        if(body.currency==="inr"&&env.STRIPE_INDIA_PRICE_ID)deny(409,"India already has a dedicated recurring price.");
        if(!validStripe)deny(503,"Stripe unavailable");
        const opts={list,write:(path,fields,idem)=>stripe(env,path,fields,idem),price:env.STRIPE_PRICE_ID,mode:env.STRIPE_MODE,body};
        await adminAudit(db,actor,body.action,String(body.currency||"").slice(0,3),"requested");
        try{const regional=await addRegionalPrice(opts);await adminAudit(db,actor,body.action,regional.currency,"provider-confirmed");return json({ok:true,regional},200,headers);}
        catch(e){try{await adminAudit(db,actor,body.action,String(body.currency||"").slice(0,3),"review-required");}catch{}if(e.billingReason)deny(503,"Stripe price update failed ("+e.billingReason+"). Check Prices write permissions and currency compatibility.");throw e;}
      }
      if(["promotion-create","promotion-disable"].includes(body.action)){
        if(admin.adminRole!=="owner")deny(403,"Owner permission required");
        if(!validStripe)deny(503,"Stripe unavailable");
        const creating=body.action==="promotion-create";
        const input=creating?promotionInput(body):null;
        if(!creating&&(typeof body.id!=="string"||!/^promo_[A-Za-z0-9]+$/.test(body.id)))deny(400,"Invalid promotion");
        const target=creating?input.code:body.id;
        await adminAudit(db,actor,body.action,target,"requested");
        const opts={list,write:(path,fields,idem)=>stripe(env,path,fields,idem),price:env.STRIPE_PRICE_ID,mode:env.STRIPE_MODE};
        try{
          const out=creating?await createPromotion({...opts,body:input,key:"orbi-promo-"+await hash(JSON.stringify(input)+":"+crypto.randomUUID())}):await disablePromotion({...opts,id:body.id});
          await adminAudit(db,actor,body.action,target,"provider-confirmed");return json({ok:true,promotion:out},200,headers);
        }catch(e){try{await adminAudit(db,actor,body.action,target,"review-required");}catch{}if(e.billingReason)deny(503,"Stripe promotion operation failed ("+e.billingReason+"). Check Coupons and Promotion codes read/write permissions.");throw e;}
      }
      if(["practice-save","practice-reset"].includes(body.action))return json(await practiceMutation(db,actor,body),200,headers);
      return json(await adminMutate(env,actor,body),200,headers);
    }
    const data=await readAdminSummary(env);
    data.system={environment:env.ORBI_ENVIRONMENT||"unknown",mode:env.STRIPE_MODE||"unknown",paywall:paywallEnabled(env)?"enforced":paywallDisabled(env)?"disabled":"unconfigured",billingConfiguration:billingConfigIssues(env).length===0,version:env.ORBI_VERSION?.id||null,release:env.ORBI_VERSION?.tag||null,checkoutEnabled:checkoutEnabled(env)};
    return json(data,200,headers);
  }catch(e){if(e instanceof HttpError)throw e;if(Number.isInteger(e.status)&&e.status>=400&&e.status<500)deny(e.status,e.message);deny(503,"Administrative records temporarily unavailable");}
}
async function trackerAdmin(req,env,view) {
  if (!adminViews.has(view)) deny(404,"Not found");
  // Every view is read only except "action", which accepts a small JSON POST.
  if (view==="action" ? req.method!=="POST" : req.method!=="GET") deny(405,view==="action"?"POST required":"Read only");
  if (view==="action" && req.headers.get("origin")!==new URL(req.url).origin) deny(403,"Same-origin request required");
  const user=await requireAdmin(req,env,"Tracker administrator access required");
  if(view==="infrastructure")return json(await infrastructure(env),200,{"vary":"Authorization"});
  if(!env.TRACKER_ADMIN)
    deny(503,"Tracker administration unavailable");
  if (view==="action") {
    if (!(req.headers.get("content-type")||"").startsWith("application/json")) deny(415,"JSON required");
    const text=await req.text();
    if (text.length>1000) deny(413,"Action too large");
    // The actor is recorded as a one-way hash of the Firebase UID, never the UID itself.
    const res=await env.TRACKER_ADMIN.fetch(new Request("https://tracker.internal/admin/action",{method:"POST",
      headers:{"content-type":"application/json","x-tracker-actor":await hash("tracker-admin:"+user.uid)},body:text}));
    return new Response(res.body,{status:res.status,headers:{
      "content-type":"application/json","cache-control":"private, no-store","x-content-type-options":"nosniff","vary":"Authorization",
    }});
  }
  const target=new URL("https://tracker.internal/admin/"+view);
  const params=new URL(req.url).searchParams;
  for(const key of ["q","filter","platform","firm","error","sort","after","id","lifecycle","severity"]){
    const value=params.get(key);if(value && value.length<=300)target.searchParams.set(key,value);
    else if(value)deny(400,"Invalid dashboard filter");
  }
  const res=await env.TRACKER_ADMIN.fetch(new Request(target));
  return new Response(res.body,{status:res.status,headers:{
    "content-type":"application/json","cache-control":"private, no-store","x-content-type-options":"nosniff","vary":"Authorization",
  }});
}

async function trackerApi(req,env,p){
  const report=p==="/api/tracker/report";
  if(!report&&p!=="/api/tracker/listings")deny(404,"Not found");
  if(req.method!==(report?"POST":"GET"))deny(405,"Method not allowed");
  if(report){
    originCheck(req);
    if(env.ORBI_ENVIRONMENT!=="production")deny(404,"Not found");
  }
  const siteRequest=req.headers.get("sec-fetch-site");
  if(siteRequest&&siteRequest!=="same-origin")deny(403,"Cross-origin request blocked");
  // The free-access sandbox deliberately issues no billing session cookie.
  // Only listing reads are available there; production always requires entitlement.
  const sandboxFreeRead=!report&&env.ORBI_ENVIRONMENT==="sandbox"&&env.STRIPE_MODE==="test"&&paywallDisabled(env);
  if(!sandboxFreeRead&&(!paywallEnabled(env)||!env.BILLING_DB))deny(503,"Tracker unavailable");
  const access=sandboxFreeRead?null:await verifiedSession(req,env,null,true);
  if(!sandboxFreeRead&&!access)deny(403,"Subscription required");
  if(!env.TRACKER||(typeof access?.trackerPaused==="boolean"?access.trackerPaused:(await adminSettings(env.BILLING_DB)).trackerPaused))deny(503,"Live tracker temporarily unavailable");
  const headers=new Headers();
  if(report){
    headers.set("content-type",req.headers.get("content-type")||"");
    headers.set("x-tracker-reporter",await hash("tracker-report:"+access.uid));
    headers.set("x-tracker-reporter-uid",encodeURIComponent(access.uid));
  }else if(req.headers.get("if-none-match")?.length<250){
    headers.set("if-none-match",req.headers.get("if-none-match"));
  }
  const target=new URL(report?"https://tracker.internal/report":"https://tracker.internal/listings");
  if(!report){
    const params=new URL(req.url).searchParams;
    for(const key of ["after","view","q","ids","scope","kind"]){
      const value=params.get(key);
      if(value)target.searchParams.set(key,value);
    }
  }
  const response=await env.TRACKER.fetch(new Request(target,{method:req.method,headers,body:report?req.body:null,duplex:"half"}));
  const out=new Headers({"cache-control":"private, no-store","content-type":"application/json","x-content-type-options":"nosniff"});
  const etag=response.headers.get("etag");
  if(etag)out.set("etag",etag);
  const retryAfter=response.headers.get("retry-after");
  if(retryAfter)out.set("retry-after",retryAfter);
  if(!report&&env.ORBI_ENVIRONMENT==="production")out.set("x-tracker-reporting","enabled");
  return new Response(response.body,{status:response.status,headers:out});
}
async function api(req,env,p){
  if(p==="/api/billing/health"&&env.STRIPE_MODE==="test"&&req.method==="GET"){
    const status=await billingHealth(env);return json(status,status.ready?200:503);
  }
  if(paywallDisabled(env)&&p==="/api/billing/checkout")deny(503,"New subscriptions are disabled");
  if(paywallDisabled(env)&&p==="/api/billing/session"){
    if(req.method!=="POST")deny(405,"POST required");originCheck(req);await identity(req);
    return json({active:true,status:"free_access",existing:false,mode:env.STRIPE_MODE,paymentFormReady:false,launchPending:true,policyVersion:POLICY_VERSION},200,{"set-cookie":cookieHeader("",0)});
  }
  if(req.method!=="POST")deny(405,"POST required");
  if(p!=="/api/billing/webhook")originCheck(req);
  if(p==="/api/billing/logout"){
    try{
      if(env.BILLING_DB)await revoke(req,env);
      return json({ok:true},200,{"set-cookie":cookieHeader("",0)});
    }catch{
      return json({error:"Server session revocation is temporarily unavailable"},503,{"set-cookie":cookieHeader("",0)});
    }
  }
  if(p==="/api/billing/session")return refreshBillingSession(req,env,await identity(req));
  if(p==="/api/account/delete")return deleteAccount(req,env,await identity(req));
  if(!config(env)){
    console.warn("Billing configuration checks failed",billingConfigIssues(env).join("; "));
    deny(503,"Subscription billing is not configured");
  }
  if(p==="/api/billing/webhook")return webhook(req,env);
  const user=await identity(req);
  if(p.startsWith("/api/rankings/")){
    if(!paywallDisabled(env)&&!await entitled(req,env,user.uid))deny(403,"Subscription required");
    const action=p.split("/").at(-1);if(action==="start"&&(await adminSettings(env.BILLING_DB)).rankedPaused)deny(503,"New ranked attempts are temporarily paused");
    return leaderboard(req,env,user,action);
  }
  if(p==="/api/profile/get"||p==="/api/profile/set")return profile(req,env,user,p.split("/").at(-1));
  if(p==="/api/referral/get"){
    if(!await entitled(req,env,user.uid))deny(403,"Your referral link appears once you subscribe.");
    return json(await referralSummary(env.BILLING_DB,user.uid,new URL(req.url).origin));
  }
  if(p==="/api/referral/claim"){
    const body=await readJson(req,256);
    if(await accessPolicy(env.BILLING_DB,user.uid)||await roleForUid(env,user.uid))deny(409,"Referral links are for new subscribers only.");
    const id=await customer(env,user.uid),ever=id?subscriptionState(await allSubscriptions(env,id),configuredPrices(await marketEnv(env))).ever:false;
    try{return json(await claimReferral(env.BILLING_DB,user.uid,body?.code,ever));}
    catch(e){if([400,404,409].includes(e.status))deny(e.status,e.message);throw e;}
  }
  if(["/api/billing/confirmations","/api/billing/confirmation-pdf"].includes(p))return confirmationApi(req,env,user,p);
  if(p==="/api/billing/checkout")return checkout(req,await marketEnv(env),user);
  if(p==="/api/billing/overview")return managementOverview(await marketEnv(env),user);
  if(["/api/billing/cancel","/api/billing/resume","/api/billing/card-setup","/api/billing/card-save","/api/billing/cooling-off-cancel"].includes(p))return managementMutation(req,await marketEnv(env),user,p.split("/").at(-1));
  deny(404,"Not found");
}
// Account deletion (4 Dec 2026). Any current subscription is cancelled at once, then the account's server records
// (sessions, entitlement, checkout lock, leaderboard entries and the customer link) are removed. Stripe billing
// records, contract confirmations and the one-way trial card codes are kept, as the privacy notice explains.
// The browser then deletes the Firestore progress and the Firebase sign-in (cloud.js).
export async function deleteAccountRecords(env,uid){
  try{await deleteMarketingRecords(env.BILLING_DB,uid);}catch(e){if(!/no such table/i.test(String(e?.message)))throw e;}
  // Remove any access grants and delegated role on account deletion.
  try{await removeAccessRecords(env.BILLING_DB,uid);}catch(e){if(!/no such table/i.test(String(e?.message)))throw e;}
  // Delete optional usage measurements and consent on account deletion.
  try{await removeAnalytics(env.BILLING_DB,uid);}catch(e){if(!/no such table/i.test(String(e?.message)))throw e;}
  // Remove subscriber support records on account deletion as well.
  try{await stmt(env,"DELETE FROM admin_support WHERE uid=?",uid).run();}catch(e){if(!/no such table/i.test(String(e?.message)))throw e;}
  // Remove saved Role Fit reviews and usage counters.
  await roleFitForget(env.BILLING_DB,uid,env.ROLE_FIT_DOCS);
  // Remove the optional leaderboard university badge.
  await forgetProfile(env.BILLING_DB,uid);
  // Remove the referral code and any referral links to or from this account.
  await forgetReferrals(env.BILLING_DB,uid);
  await env.BILLING_DB.batch([
    stmt(env,"DELETE FROM sessions WHERE uid=?",uid),
    stmt(env,"DELETE FROM entitlements WHERE uid=?",uid),
    stmt(env,"DELETE FROM checkout_locks WHERE uid=?",uid),
    stmt(env,"DELETE FROM trial_reminders WHERE uid=?",uid),
    stmt(env,"DELETE FROM renewal_reminders WHERE uid=?",uid),
    stmt(env,"DELETE FROM email_outbox WHERE uid=?",uid),
    stmt(env,"DELETE FROM ranked_attempts WHERE uid=?",uid),
    stmt(env,"DELETE FROM customers WHERE uid=?",uid)
  ]);
}
async function deleteAccount(req,env,user){
  const body=await readJson(req,256);
  if(body?.confirm!=="DELETE")deny(400,"Type DELETE to confirm.");
  if(!env.BILLING_DB)deny(503,"Account deletion is temporarily unavailable.");
  const id=await customer(env,user.uid),ended=[];
  if(id){
    if(!config(env))deny(503,"Account deletion is temporarily unavailable. Please try again later.");
    // Marked first, so the end-of-contract webhook knows the deletion email covers it.
    await stripe(env,"customers/"+encodeURIComponent(id),{"metadata[orbi_account_deleted_at]":String(now())});
    const open=(await allSubscriptions(env,id)).filter(s=>!["canceled","incomplete_expired"].includes(s.status));
    for(const s of open){await stripe(env,"subscriptions/"+encodeURIComponent(s.id),null,"orbi-delete-"+s.id,"DELETE");ended.push(s.status==="trialing"?"trial":"paid");}
  }
  await deleteAccountRecords(env,user.uid);
  // Best effort: deletion has already happened, so a failed email is logged, never reported as a failed deletion.
  if(user.email&&emailConfigured(env)){try{await sendEmail(env,{to:user.email,subject:(env.STRIPE_MODE==="test"?"[TEST] ":"")+"Your OrbiTrading account has been deleted",text:accountDeletedText({ended,hadBilling:!!id,at:now(),test:env.STRIPE_MODE==="test"}),key:"orbi-account-deleted-"+user.uid});}catch(e){console.error("Account deletion email failed",e?.message||"error");}}
  return json({ok:true},200,{"set-cookie":cookieHeader("",0)});
}
export function accountDeletedText({ended=[],hadBilling=false,at=Date.now(),test=false}={}){
  const sub=ended.includes("paid")?"Your OrbiTrading Premium subscription was cancelled immediately. No further payments will be taken. Deleting an account does not automatically refund the current paid billing period, but your statutory cooling-off and refund rights are unaffected: see https://orbitrading.org/legal/subscriptions/ or reply to this email.":ended.includes("trial")?"Your free trial was ended immediately. You have not been charged and no payment will be taken.":"You had no active subscription or free trial, so nothing was cancelled and no payment will be taken.";
  return [...(test?["TEST MODE - this is a sandbox account."]:[]),
    "Your OrbiTrading account was deleted on "+formatLondon(at)+", at your request.",
    "Subscription: "+sub,
    "What we deleted:\n- Your sign-in account (email and Google or Microsoft sign-in link)\n- Your synced progress, answers, exercise history, lesson completion, drafts, settings and uploaded practice packs\n- Your ranked practice results and leaderboard alias\n- Your sign-in sessions and access records\n- Your link between this account and our payment records\n- Any pending free-trial reminder emails",
    "What we keep, and why:\n"+(hadBilling?"- Invoices, payment and refund records and your contract confirmations: kept for 6 years after the end of the UK tax year they relate to, because tax and consumer law require them.\n- A one-way code made from your payment card's Stripe fingerprint: kept while we offer free trials, so the card cannot start a second trial. It cannot be turned back into card details.\n- Stripe, our payment provider, keeps its own payment records under its own legal duties (https://stripe.com/privacy).\n":"- We held no payment records for this account.\n")+"- Support emails: kept for up to 2 years after the matter is closed.\n- Copies on your own devices are removed when you sign out there.",
    "You can create a new account at any time, but your previous progress cannot be recovered. A new account does not get another free trial with a payment card that has already had one.",
    "If you did not ask for this, reply to this email straight away or write to support@orbitrading.org. You can also complain to the Information Commissioner's Office: https://ico.org.uk/make-a-complaint/",
    "Full details are in our privacy notice: https://orbitrading.org/legal/privacy/",
    "OrbiTrading is operated by Anshumaan Pratap Singh, Room 217D, Trinity View, 31 Friars' Road, Coventry, CV1 2JE, United Kingdom."].join("\n\n");
}
// Firebase's same-origin helper for browsers that block third-party auth storage.
async function authHelper(req,p){
  if(!["GET","HEAD","POST"].includes(req.method))deny(405,"Method not allowed");
  const incoming=new URL(req.url);
  const target=new URL("https://trading-practice-aps.firebaseapp.com");
  target.pathname=p;target.search=incoming.search;
  const headers=new Headers();
  for(const name of ["accept","accept-language","content-type","user-agent"])if(req.headers.has(name))headers.set(name,req.headers.get(name));
  const r=await fetch(target,{method:req.method,headers,body:req.method==="POST"?req.body:undefined,redirect:"manual"});
  return uncached(r);
}
export default {async scheduled(controller,env,ctx){ctx.waitUntil(observeHealth(env).catch(()=>console.warn("Admin health observation unavailable")));ctx.waitUntil(publishScheduled(env).catch(()=>console.warn("Scheduled content publication unavailable")));ctx.waitUntil(dispatchCampaigns(env,Date.now(),sendEmail,id=>stripe(env,"customers/"+encodeURIComponent(id))).catch(()=>console.warn("Campaign dispatch unavailable")));ctx.waitUntil(marketEnv(env).then(e=>runNotifications(e)).then(r=>{if(r.confirmations||r.reminders||r.failed)console.log("Notifications",JSON.stringify(r));}));ctx.waitUntil(runReferrals(env).catch(e=>console.warn("Referral credits unavailable",e?.message||"error")));},async fetch(req,env){return hardenResponse(await gateway(req,env),req);}};
async function gateway(req,env){
  try{
    const u=new URL(req.url),p=u.pathname;
    // Public Microsoft Entra publisher-domain proof; never gated on billing.
    if(p==="/.well-known/microsoft-identity-association.json"){
      const headers={"content-type":"application/json","cache-control":"no-store","x-content-type-options":"nosniff"};
      if(req.method!=="GET"&&req.method!=="HEAD")return new Response(null,{status:405,headers:{...headers,allow:"GET, HEAD"}});
      return new Response(req.method==="HEAD"?null:JSON.stringify({associatedApplications:[{applicationId:"4341778c-a0a2-45c7-a309-b6475285a719"}]}),{status:200,headers});
    }
    if(LIVE_HOSTS.has(u.hostname)&&(env.ORBI_ENVIRONMENT!=="production"||!paywallEnabled(env)))deny(503,"Production subscription gateway unavailable");
    if((env.STRIPE_MODE==="test"||env.STRIPE_MODE==="live") && (/^\/__\/auth\/[a-zA-Z0-9_.-]+$/.test(p)||p==="/__/firebase/init.json"))return await authHelper(req,p);
    if(p==="/api/billing/preflight"&&req.method==="GET"&&env.STRIPE_MODE==="live"){
      const result=await livePreflight(env);return json(result,result.ready?200:503);
    }
    if(p.startsWith("/api/admin/2fa/"))return await adminSecondFactor(req,env,p.slice("/api/admin/2fa/".length));
    if(p.startsWith("/api/admin/"))return await platformAdmin(req,env,p.slice("/api/admin/".length));
    if(p==="/api/platform/announcement"&&req.method==="GET"){const x=await adminSettings(env.BILLING_DB);return json({message:x.announcement});}
    if(p==="/api/platform/unsubscribe"){
      const value=new URL(req.url).searchParams.get("token")||"";
      if(!/^[a-f0-9]{64}$/.test(value))deny(400,"Invalid unsubscribe link");
      if(req.method==="GET")return new Response('<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Unsubscribe · OrbiTrading</title><body><h1>Unsubscribe from optional OrbiTrading emails</h1><form method="post"><button type="submit">Unsubscribe</button></form><p>Your subscription and essential billing notices are unaffected.</p></body></html>',{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","referrer-policy":"no-referrer","content-security-policy":"default-src 'none'; form-action 'self'; frame-ancestors 'none'"}});
      if(req.method!=="POST")deny(405,"POST required");
      await unsubscribe(env.BILLING_DB,value);return new Response("You have unsubscribed from optional OrbiTrading emails. Essential account messages remain enabled.",{headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store","referrer-policy":"no-referrer"}});
    }
    if(p==="/api/platform/marketing"){
      if(req.method!=="POST")deny(405,"POST required");originCheck(req);
      const user=await identity(req),body=await readJson(req,512);
      try{if(body?.action==="preference")return json(await marketingPreference(env.BILLING_DB,user));
        if(body?.action==="consent"){if(body.enabled===true&&!await entitled(req,env,user.uid))deny(403,"Subscription required");return json(await marketingConsent(env.BILLING_DB,user,body.enabled));}
        deny(400,"Invalid preference");
      }catch(e){if(e instanceof HttpError)throw e;if(e.status===400||e.status===403)deny(e.status,e.message);deny(503,"Email preferences unavailable");}
    }
    if(p==="/api/platform/analytics"){
      if(req.method!=="POST")deny(405,"POST required");originCheck(req);
      const user=await identity(req),body=await readJson(req,512);
      try{
        if(body?.action==="preference")return json(await analyticsPreference(env.BILLING_DB,user.uid));
        if(body?.action==="consent"){
          if(body.enabled===true&&!await entitled(req,env,user.uid))deny(403,"Subscription required");
          return json(await analyticsConsent(env.BILLING_DB,user.uid,body.enabled));
        }
        if(body?.action==="sample"&&await entitled(req,env,user.uid)){if((await adminSettings(env.BILLING_DB)).usagePaused)return json({ok:true});return json(await recordActivity(env.BILLING_DB,user.uid,body));}
        deny(403,"Subscription required");
      }catch(e){if(e instanceof HttpError)throw e;if(e.status===400)deny(400,e.message);deny(503,"Usage preferences temporarily unavailable");}
    }
    if(p==="/api/platform/support"){
      if(req.method!=="POST")deny(405,"POST required");originCheck(req);
      const user=await identity(req);if(!await entitled(req,env,user.uid))deny(403,"Subscription required");
      try{return json(await submitTicket(env.BILLING_DB,user,await readJson(req,4000)),200);}catch(e){if(e instanceof HttpError)throw e;if(e.status===400||e.status===429)deny(e.status,e.message);deny(503,"Support temporarily unavailable");}
    }
    if(/^\/api\/role-fit\/(review|status|tips|history|result|delete|save-docs|doc)$/.test(p)){
      if(!paywallEnabled(env)&&!paywallDisabled(env))deny(503,"Subscription gateway unavailable");
      if(req.method!=="POST")deny(405,"POST required");originCheck(req);
      const user=await identity(req);
      if(!paywallDisabled(env)&&(!env.BILLING_DB||!await entitled(req,env,user.uid)))deny(403,"Subscription required");
      try{
        if(p==="/api/role-fit/status")return json(await roleFitStatus(env,user.uid));
        if(p==="/api/role-fit/save-docs")return json(await roleFitSaveDocs(env,user.uid,await readJson(req,6_000_000)));
        if(p==="/api/role-fit/doc")return await roleFitDoc(env,user.uid,await readJson(req,512));
        if(p==="/api/role-fit/tips")return json(roleFitTips(await readJson(req,8000)));
        if(p==="/api/role-fit/history")return json(await roleFitHistory(env,user.uid));
        if(p==="/api/role-fit/result")return json(await roleFitResult(env,user.uid,await readJson(req,512)));
        if(p==="/api/role-fit/delete")return json(await roleFitDelete(env,user.uid,await readJson(req,512)));
        return json(await roleFitReview(env,user,await readJson(req,6_000_000)));
      }catch(e){if(e instanceof HttpError)throw e;if([400,404,413,422,429,502].includes(e.status))deny(e.status,e.message);console.error("Role Fit failure",e?.name||"Error");deny(503,"The Application Rater is temporarily unavailable");}
    }
    if(p==="/admin"||p==="/admin/"){
      if(!adminUids(env).length)deny(404,"Not found");
      if(!["GET","HEAD"].includes(req.method))deny(405,"Method not allowed");
      if(p==="/admin")return Response.redirect(new URL("/admin/",req.url),308);
      return adminDashboardPage(p,req.method);
    }
    if(["/admin/style.css","/admin/view.js","/admin/theme.js"].includes(p)){
      if(!adminUids(env).length)deny(404,"Not found");
      if(!["GET","HEAD"].includes(req.method))deny(405,"Method not allowed");
      return adminDashboardPage(p,req.method);
    }
    if(p.startsWith("/api/tracker-admin/"))return await trackerAdmin(req,env,p.slice("/api/tracker-admin/".length));
    if(["/tracker-admin","/tracker-admin/","/tracker-admin/style.css","/tracker-admin/view.js"].includes(p)){
      if(!adminUids(env).length)deny(404,"Not found");
      if(!["GET","HEAD"].includes(req.method))deny(405,"Method not allowed");
      if(p==="/tracker-admin"||p==="/tracker-admin/")return Response.redirect(new URL("/admin/#tracker",req.url),302);
      return adminPage(p,req.method);
    }
    if(p.startsWith("/api/tracker/"))return await trackerApi(req,env,p);
    if(p.startsWith("/api/coding/")){
      if(!paywallEnabled(env)&&!paywallDisabled(env))deny(503,"Subscription gateway unavailable");
      if(!env.BILLING_DB||!await entitled(req,env))deny(403,"Subscription required");
      if(req.method!=="GET")deny(405,"Method not allowed");
      const part=p.match(/^\/api\/coding\/([a-f0-9]{64})\/([a-z0-9][a-z0-9-]{0,127})\/(question|hints|editorial|sample|evaluation)$/);
      if(!part)deny(404,"Not found");
      const result=await codingPart(env,part[1],part[2],part[3]);
      if(result.status!==200)deny(result.status,result.status===409?"Coding Bank was updated. Reload to continue.":"Question not found");
      return json(result.content);
    }
    if(p.startsWith("/api/")){if(!paywallEnabled(env)&&!paywallDisabled(env))deny(503,"Billing is not enabled");return await api(req,env,p);}
    if(!paywallEnabled(env)&&!paywallDisabled(env))deny(503,"Subscription gateway unavailable");
    if(req.method!=="GET"&&req.method!=="HEAD")deny(405,"Method not allowed");
    if(p==="/healthz")return json({ok:true,mode:env.STRIPE_MODE,paywall:paywallEnabled(env)?"enforced":"disabled",version:env.ORBI_VERSION?.id,release:env.ORBI_VERSION?.tag});
    if((p==="/"||p==="/index.html")&&!u.searchParams.has("billing")&&!u.searchParams.has("app")){const landing=new URL("/landing/",u);return revalidate(await env.ASSETS.fetch(new Request(landing,{method:req.method,headers:req.headers})));}
    if(/^\/(?:landing|demo)(?:\/(?:index\.html)?)?$/.test(p)||["/public-site.css","/public-site.js","/landing-orbit.css","/landing-orbit.js","/demo-games.css","/demo-shared.css","/demo/games.js","/demo/dice3d.js","/theme-control.js","/theme-control.css","/game-fit.js","/robots.txt","/sitemap.xml"].includes(p))return revalidate(await env.ASSETS.fetch(req));
    if(/^\/landing\/dash-(?:dark|light)\.webp$/.test(p))return revalidate(await env.ASSETS.fetch(req));
    if(/^\/cards\/court\/[JQK][SHDC]\.svg$/.test(p))return await env.ASSETS.fetch(req);
    if(/^\/study(?:\/|\/index\.html)?$/.test(p))return new Response("Not found",{status:404,headers:{"cache-control":"no-store"}});
    if(p==="/workspace"){u.pathname=WORKSPACE;return Response.redirect(u.href,308);}
    {const moved=workspaceRedirect(u);if(moved)return moved;}
    if(isPage(p)){const response=await shell(req,env),h=new Headers(response.headers);h.set("x-robots-tag","noindex, follow");return new Response(response.body,{status:response.status,headers:h});}
    if(["/paywall.js","/paywall.css","/auth.js","/cloud.js","/theme-control.js"].includes(p))return uncached(await env.ASSETS.fetch(req));
    if(PUBLIC.has(p.slice(1))||/^\/legal\/(?:legal\.css|legal-orbit\.js|index\.html|(?:terms|privacy|subscriptions)(?:\/|\/index\.html)?)?$/.test(p)){const response=await env.ASSETS.fetch(req);return revalidate(response);}
    if(!paywallDisabled(env)&&(!env.BILLING_DB||!await entitled(req,env)))deny(403,"Subscription required");
    if(req.method==="GET"&&["/data/trading.json","/data/coding.json"].includes(p)){
      try{return json(await contentAsset(env,p.includes("trading")?"trading":"coding"));}catch{/* Serve repository asset unchanged. */}
    }
    return uncached(await env.ASSETS.fetch(req));
  }catch(e){if(e instanceof HttpError)return json({error:e.message},e.status);console.error("OrbiTrading gateway failure",e?.name||"Error");return json({error:"Service temporarily unavailable"},503);}
}
// Every HTML document (workspace, landing, legal, admin, 404) refuses third-party framing so
// account actions such as cancel or delete cannot be clickjacked. Opaque-origin srcdoc frames
// the workspace creates itself are unaffected. HSTS applies only on the production hosts.
export function hardenResponse(res,req){
  if(!res||res.status===101||res.webSocket)return res;
  const type=res.headers.get("content-type")||"",host=new URL(req.url).hostname;
  if(!type.includes("text/html")&&!LIVE_HOSTS.has(host))return res;
  const h=new Headers(res.headers);
  if(type.includes("text/html")){
    if(!h.has("x-frame-options"))h.set("x-frame-options","SAMEORIGIN");
    const csp=h.get("content-security-policy");
    if(!csp)h.set("content-security-policy","frame-ancestors 'self'");
    else if(!/frame-ancestors/i.test(csp))h.set("content-security-policy",csp+"; frame-ancestors 'self'");
    if(!h.has("referrer-policy"))h.set("referrer-policy","strict-origin-when-cross-origin");
    h.set("x-content-type-options","nosniff");
  }
  if(LIVE_HOSTS.has(host))h.set("strict-transport-security","max-age=31536000");
  return new Response(res.body,{status:res.status,statusText:res.statusText,headers:h});
}
