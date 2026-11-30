/* OrbiTrading subscription gateway. No Stripe secrets or premium files are exposed by this module. */
const enc=new TextEncoder(),dec=new TextDecoder();
const PROJECT="trading-practice-aps",COOKIE="__Host-orbi_session",TTL=300,MAX_CHECK_AGE=300000;
const PAGES=new Set(["dashboard","trading","coding","lessons","trainers","games","firms","glossary"]);
const PUBLIC=new Set(["cloud.js","auth.js","routing.js","paywall.js","paywall.css","manifest.webmanifest","app.css","ui.css","cards.css","anim.css","tip.css","motion.css","lesson.css","auth.css","orbital-v21.css","branding.css","icons/icon-source.svg","icons/icon-192.png","icons/icon-512.png","icons/apple-touch-icon.png","icons/icon-maskable.png","404.html"]);
const PREMIUM_SCRIPTS=["dice3d.js","app-orbital-v21.js","anim.js","motion-orbital-v21.js","orbital-v21.js","frac.js"];
const now=()=>Date.now(),hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,"0")).join("");
const hash=async s=>hex(await crypto.subtle.digest("SHA-256",enc.encode(s)));
function bytes(s){return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));}
const decode=s=>JSON.parse(dec.decode(bytes(s)));
class HttpError extends Error{constructor(status,message){super(message);this.status=status;}}
const deny=(status,message)=>{throw new HttpError(status,message);};
function json(value,status=200,headers={}){return new Response(JSON.stringify(value),{status,headers:{"content-type":"application/json","cache-control":"private, no-store","x-content-type-options":"nosniff",...headers}});}
function uncached(res){const h=new Headers(res.headers);h.set("cache-control","private, no-store");h.delete("etag");h.delete("last-modified");h.set("x-content-type-options","nosniff");return new Response(res.body,{status:res.status,statusText:res.statusText,headers:h});}
function originCheck(req){const origin=req.headers.get("origin");if(origin!==new URL(req.url).origin)deny(403,"Cross-origin request blocked");}
function config(env){return !!env.BILLING_DB&&/^price_[A-Za-z0-9]+$/.test(env.STRIPE_PRICE_ID||"")&&typeof env.STRIPE_SECRET_KEY==="string"&&typeof env.STRIPE_WEBHOOK_SECRET==="string"&&env.STRIPE_WEBHOOK_SECRET.startsWith("whsec_")&&((env.STRIPE_MODE==="test"&&/^[sr]k_test_/.test(env.STRIPE_SECRET_KEY))||(env.STRIPE_MODE==="live"&&/^[sr]k_live_/.test(env.STRIPE_SECRET_KEY)));}
let jwks=null,jwksExpiry=0;
export async function verifyFirebase(token,fetcher=fetch){
  if(typeof token!=="string"||token.length>16000)deny(401,"Sign in again");
  let parts=token.split("."),h,p;try{if(parts.length!==3)throw Error();h=decode(parts[0]);p=decode(parts[1]);}catch{deny(401,"Invalid identity token");}
  const t=Math.floor(now()/1000);
  if(h.alg!=="RS256"||typeof h.kid!=="string"||p.aud!==PROJECT||p.iss!=="https://securetoken.google.com/"+PROJECT||typeof p.sub!=="string"||!p.sub||p.sub.length>128||!Number.isFinite(p.exp)||p.exp<=t||!Number.isFinite(p.iat)||p.iat>t+30||!Number.isFinite(p.auth_time)||p.auth_time>t+30||p.firebase?.sign_in_provider==="anonymous"||!p.email_verified)deny(401,"Verified sign-in required");
  if(!jwks||jwksExpiry<now()||!jwks.some(k=>k.kid===h.kid)){
    const r=await fetcher("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com");
    if(!r.ok)deny(503,"Identity verification unavailable");
    const d=await r.json();if(!Array.isArray(d.keys))deny(503,"Identity verification unavailable");
    jwks=d.keys;jwksExpiry=now()+Math.min(3600,Number((r.headers.get("cache-control")||"").match(/max-age=(\d+)/)?.[1]||300))*1000;
  }
  const k=jwks.find(x=>x.kid===h.kid);if(!k)deny(401,"Unknown signing key");
  const pub=await crypto.subtle.importKey("jwk",k,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
  if(!await crypto.subtle.verify("RSASSA-PKCS1-v1_5",pub,bytes(parts[2]),enc.encode(parts[0]+"."+parts[1])))deny(401,"Invalid identity signature");
  return {uid:p.sub,email:typeof p.email==="string"?p.email:null,exp:p.exp};
}
async function identity(req){const value=req.headers.get("authorization")||"";if(!value.startsWith("Bearer "))deny(401,"Sign in first");return verifyFirebase(value.slice(7));}
async function stripe(env,path,fields,idem){
  const headers={authorization:"Bearer "+env.STRIPE_SECRET_KEY,"stripe-version":path.startsWith("checkout/sessions")?"2025-09-30.clover":"2025-06-30.basil"};
  if(idem)headers["idempotency-key"]=idem;
  let options={headers};
  if(fields){options.method="POST";headers["content-type"]="application/x-www-form-urlencoded";options.body=new URLSearchParams(fields);}
  const r=await fetch("https://api.stripe.com/v1/"+path,options),data=await r.json();
  if(!r.ok){
    const code=data.error?.code||"unknown";
    const reason=r.status===401?"invalid_key":r.status===403?"permission_denied":code==="resource_missing"?"resource_missing":code==="invalid_request_error"||data.error?.type==="invalid_request_error"?"invalid_request":r.status===429?"rate_limited":"stripe_unavailable";
    console.warn("Stripe API request failed",r.status,code,path.split("?")[0].split("/")[0]);
    const error=new HttpError(503,env.STRIPE_MODE==="test"?(reason==="resource_missing"?"Billing setup: test price or customer not found in the connected Stripe sandbox.":reason==="invalid_key"?"Billing setup: Stripe rejected the sandbox secret key.":reason==="permission_denied"?"Billing setup: Stripe key lacks required permissions.":"Billing temporarily unavailable ("+reason+")."):"Billing temporarily unavailable");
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
export function subscriptionState(subs,price){
  const relevant=subs.filter(s=>s.items?.data?.some(i=>i.price?.id===price));
  const eligible=relevant.find(s=>["active","trialing"].includes(s.status)&&!s.pause_collection);
  const existing=relevant.find(s=>!["canceled","incomplete_expired"].includes(s.status));
  return {active:!!eligible,status:eligible?.status||existing?.status||relevant[0]?.status||"none",existing:!!existing};
}
async function allSubscriptions(env,id){
  const subs=[];let after="";
  for(let i=0;i<20;i++){const q=new URLSearchParams({customer:id,status:"all",limit:"100"});if(after)q.set("starting_after",after);
    const r=await stripe(env,"subscriptions?"+q);subs.push(...r.data);if(!r.has_more)return subs;after=r.data.at(-1)?.id;if(!after)break;}
  deny(503,"Unable to verify all subscriptions");
}
async function sync(env,uid,id){
  const checked=now(),state=id?subscriptionState(await allSubscriptions(env,id),env.STRIPE_PRICE_ID):{active:false,status:"none",existing:false};
  await stmt(env,"INSERT INTO entitlements(uid,active,status,checked_at) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET active=excluded.active,status=excluded.status,checked_at=excluded.checked_at WHERE entitlements.checked_at<=excluded.checked_at",uid,Number(state.active),state.status,checked).run();
  return state;
}
function cookie(req){return (req.headers.get("cookie")||"").split(";").map(s=>s.trim()).find(s=>s.startsWith(COOKIE+"="))?.slice(COOKIE.length+1)||"";}
function cookieHeader(token,max){return COOKIE+"="+token+"; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age="+max;}
async function revoke(req,env){const token=cookie(req);if(/^[a-f0-9]{64}$/.test(token))await stmt(env,"DELETE FROM sessions WHERE token_hash=?",await hash(token)).run();}
async function session(req,env,user,state){
  await revoke(req,env);
  if(!state.active)return cookieHeader("",0);
  const token=hex(crypto.getRandomValues(new Uint8Array(32))),age=Math.min(TTL,user.exp-Math.floor(now()/1000));
  if(age<=0)deny(401,"Sign in again");
  await stmt(env,"INSERT INTO sessions(token_hash,uid,expires_at) VALUES(?,?,?)",await hash(token),user.uid,now()+age*1000).run();
  return cookieHeader(token,age);
}
async function entitled(req,env){
  const token=cookie(req);if(!/^[a-f0-9]{64}$/.test(token))return false;
  const row=await stmt(env,"SELECT s.uid FROM sessions s JOIN entitlements e ON s.uid=e.uid WHERE s.token_hash=? AND s.expires_at>? AND e.active=1 AND e.checked_at>?",await hash(token),now(),now()-MAX_CHECK_AGE).first();
  return !!row;
}
function isPage(p){if(p==="/"||p==="/index.html")return true;const m=p.match(/^\/([a-z]+)(?:\/(?:index\.html)?|\.html)?$/);return !!m&&PAGES.has(m[1]);}
async function shell(req,env){
  const res=await env.ASSETS.fetch(req);
  if(!res.ok||!res.headers.get("content-type")?.includes("text/html"))return uncached(res);
  let html=await res.text();
  html=html.replace(/<html\b/i,"<html data-orbi-paywall");
  for(const name of PREMIUM_SCRIPTS)html=html.replace('<script src="'+name+'"></script>',"");
  html=html.replace("</body>",'<script src="paywall.js"></script></body>');
  if(!html.includes('src="paywall.js"')||PREMIUM_SCRIPTS.some(n=>html.includes('src="'+n+'"')))deny(503,"Application shell unavailable");
  return uncached(new Response(html,{status:200,headers:{"content-type":"text/html; charset=utf-8"}}));
}
async function plan(env){
  const p=await stripe(env,"prices/"+encodeURIComponent(env.STRIPE_PRICE_ID));
  if(!p.active||!p.recurring||p.type!=="recurring"||p.livemode!==(env.STRIPE_MODE==="live"))deny(503,"Subscription plan unavailable");
  return {currency:p.currency,amount:p.unit_amount,interval:p.recurring.interval,intervalCount:p.recurring.interval_count};
}
function checkoutURL(req){return new URL(req.url).origin+"/";}
export function publishableKey(env){
  const key=env.STRIPE_PUBLISHABLE_KEY||"";
  const prefix=env.STRIPE_MODE==="test"?"pk_test_":env.STRIPE_MODE==="live"?"pk_live_":"";
  return prefix&&key.startsWith(prefix)&&/^pk_(test|live)_[A-Za-z0-9]+$/.test(key)?key:null;
}
export const POLICY_VERSION="2026-11-30-v1";
export const CONSENT_TEXT="I expressly request immediate access to the digital content and acknowledge that, where the law permits, I lose my initial 14-day cancellation right once digital content is supplied. Statutory rights for services, faulty content and other legally required refunds remain unaffected.";
export function validCheckoutConsent(body){return body?.policyVersion===POLICY_VERSION&&body.adultUk===true&&body.acceptTerms===true&&body.immediateAccess===true;}
export function consentMetadata(timestamp){return {"metadata[orbi_policy]":POLICY_VERSION,"metadata[orbi_adult_uk]":"true","metadata[orbi_terms]":"true","metadata[orbi_immediate_access]":"true","metadata[orbi_consent_at]":String(timestamp),"subscription_data[metadata][orbi_policy]":POLICY_VERSION};}
export function elementCheckoutFields(env,user,id,origin){
  return {mode:"subscription",ui_mode:"custom",customer:id,
    "line_items[0][price]":env.STRIPE_PRICE_ID,"line_items[0][quantity]":"1",
    "payment_method_types[0]":"card",client_reference_id:user.uid,
    "metadata[firebase_uid]":user.uid,"metadata[orbi_price]":env.STRIPE_PRICE_ID,
    "subscription_data[metadata][firebase_uid]":user.uid,
    "subscription_data[billing_mode][type]":"flexible",
    return_url:origin+"?billing=success&session_id={CHECKOUT_SESSION_ID}"};
}
async function checkout(req,env,user){
  if(env.STRIPE_MODE==="live"&&env.LEGAL_READY!=="true")deny(503,"Subscriptions are not available yet.");
  let body;try{const raw=await req.text();if(raw.length>2048)deny(400,"Invalid checkout request");body=JSON.parse(raw);}catch{deny(400,"Please confirm eligibility, terms and immediate access.");}
  if(!validCheckoutConsent(body))deny(400,"Please confirm eligibility, terms and immediate access.");
  if(env.STRIPE_MODE==="live"&&req.cf?.country!=="GB")deny(403,"Subscriptions are available in the UK only.");
  const key=publishableKey(env);
  if(!key)deny(503,"Payment form is not configured. Add the matching Stripe publishable key.");
  await plan(env);
  const id=await getCustomer(env,user),state=await sync(env,user.uid,id);
  if(state.existing)deny(409,"A subscription already exists. Manage it instead.");
  const lock=await stmt(env,"INSERT INTO checkout_locks(uid,expires_at) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET expires_at=excluded.expires_at WHERE checkout_locks.expires_at<?",user.uid,now()+60000,now()).run();
  if(!lock.meta?.changes)deny(409,"Checkout is already being created. Try again shortly.");
  try{
    const open=await stripe(env,"checkout/sessions?"+new URLSearchParams({customer:id,status:"open",limit:"100"}));
    if(open.has_more)deny(409,"Too many open checkout sessions. Please contact support.");
    const owned=open.data.filter(s=>s.mode==="subscription"&&s.metadata?.firebase_uid===user.uid);
    const existing=owned.find(s=>s.ui_mode==="custom"&&s.metadata?.orbi_price===env.STRIPE_PRICE_ID&&s.metadata?.orbi_policy===POLICY_VERSION&&s.metadata?.orbi_adult_uk==="true"&&s.metadata?.orbi_terms==="true"&&s.metadata?.orbi_immediate_access==="true"&&s.metadata?.orbi_consent_at&&s.client_secret);
    // Never leave two payable sessions for the same subscription after migration.
    for(const other of owned){if(other.id!==existing?.id)await stripe(env,"checkout/sessions/"+encodeURIComponent(other.id)+"/expire",{});}
    if((await sync(env,user.uid,id)).existing)deny(409,"A subscription already exists.");
    if(existing)return json({clientSecret:existing.client_secret,publishableKey:key});
    const s=await stripe(env,"checkout/sessions",{...elementCheckoutFields(env,user,id,checkoutURL(req)),...consentMetadata(now())},
      "orbi-elements-consent-"+await hash(id+":"+env.STRIPE_PRICE_ID+":"+POLICY_VERSION+":"+crypto.randomUUID()));
    if(!s.client_secret||s.status!=="open")deny(503,"Payment form unavailable. Refresh access and try again.");
    return json({clientSecret:s.client_secret,publishableKey:key});
  }finally{await stmt(env,"DELETE FROM checkout_locks WHERE uid=?",user.uid).run();}
}
// All billing mutations resolve the customer and subscription server-side from the verified UID.
export function ownedPlan(subs,id,price){
  const relevant=subs.filter(s=>s.customer===id&&s.items?.data?.some(i=>i.price?.id===price));
  const current=relevant.filter(s=>!["canceled","incomplete_expired"].includes(s.status));
  return {subscription:current.length===1?current[0]:null,ambiguous:current.length>1,relevant};
}
export function validSetup(intent,method,uid,id,sub,mode,time=now()){
  return intent?.status==="succeeded"&&intent.customer===id&&intent.payment_method===method?.id&&method?.customer===id&&method?.type==="card"&&intent.livemode===(mode==="live")&&intent.metadata?.purpose==="orbi_card_update"&&intent.metadata?.firebase_uid===uid&&intent.metadata?.subscription===sub&&Number.isFinite(intent.created)&&intent.created*1000<=time+30000&&intent.created*1000>time-3600000;
}
function safeInvoiceUrl(url){try{const u=new URL(url);return u.protocol==="https:"&&u.hostname==="pay.stripe.com"?u.href:null;}catch{return null;}}
async function managementContext(env,user){
  const id=await customer(env,user.uid);if(!id)deny(404,"No billing account yet");
  const plans=ownedPlan(await allSubscriptions(env,id),id,env.STRIPE_PRICE_ID);
  return {id,...plans};
}
function mutableSubscription(ctx){
  if(ctx.ambiguous||!ctx.subscription)deny(409,"No single current subscription to manage.");
  return ctx.subscription;
}
async function managementOverview(env,user){
  const ctx=await managementContext(env,user),s=ctx.subscription||ctx.relevant[0],price=await plan(env);
  const invoiceResult=await stripe(env,"invoices?"+new URLSearchParams({customer:ctx.id,limit:"20"}));
  const ids=new Set(ctx.relevant.map(x=>x.id));
  const invoices=invoiceResult.data.filter(i=>i.customer===ctx.id&&ids.has(i.parent?.subscription_details?.subscription||i.subscription)&&i.status!=="draft").map(i=>({number:i.number||"Invoice",date:i.created,total:i.total,currency:i.currency,status:i.status,url:safeInvoiceUrl(i.hosted_invoice_url),pdf:safeInvoiceUrl(i.invoice_pdf)}));
  let card=null;
  if(s&&ctx.subscription){
    let pm=s.default_payment_method;
    if(!pm){const c=await stripe(env,"customers/"+encodeURIComponent(ctx.id));pm=c.invoice_settings?.default_payment_method;}
    if(typeof pm==="string"){const p=await stripe(env,"payment_methods/"+encodeURIComponent(pm));if(p.customer===ctx.id&&p.type==="card")card={brand:p.card.brand,last4:p.card.last4,expMonth:p.card.exp_month,expYear:p.card.exp_year};}
  }
  const item=s?.items?.data?.find(i=>i.price?.id===env.STRIPE_PRICE_ID);
  const canRenew=!!ctx.subscription&&!ctx.ambiguous&&["active","trialing","past_due","unpaid"].includes(s.status);
  return json({mode:env.STRIPE_MODE,price,status:s?.status||"none",periodEnd:s?.cancel_at||item?.current_period_end||s?.current_period_end||null,cancelAtPeriodEnd:!!s?.cancel_at_period_end,canCancel:canRenew&&!s.cancel_at_period_end,canResume:canRenew&&s.cancel_at_period_end,canUpdate:!!ctx.subscription&&!ctx.ambiguous&&!!publishableKey(env),ambiguous:ctx.ambiguous,card,invoices,moreInvoices:!!invoiceResult.has_more});
}
async function managementMutation(req,env,user,action){
  const ctx=await managementContext(env,user),s=mutableSubscription(ctx);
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
    const raw=await req.text();if(raw.length>1024)deny(400,"Invalid request");
    let body;try{body=JSON.parse(raw);}catch{deny(400,"Invalid request");}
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
async function portal(req,env,user){
  const id=await customer(env,user.uid);if(!id)deny(404,"No billing account yet");
  const s=await stripe(env,"billing_portal/sessions",{customer:id,return_url:checkoutURL(req)});
  return json({url:s.url});
}
export async function verifyWebhook(raw,header,secret,time=now()){
  const fields=String(header||"").split(",").map(x=>x.split("=")),timestamp=Number(fields.find(x=>x[0]==="t")?.[1]);
  if(!Number.isFinite(timestamp)||Math.abs(time/1000-timestamp)>300)return false;
  const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
  for(const [name,sig] of fields){if(name!=="v1"||!/^[a-f0-9]{64}$/.test(sig))continue;
    if(await crypto.subtle.verify("HMAC",key,Uint8Array.from(sig.match(/../g),x=>parseInt(x,16)),enc.encode(timestamp+"."+raw)))return true;}
  return false;
}
// Durable, idempotent confirmation outbox. A delivery service must send these records before paid launch.
async function queueContractConfirmation(env,event){
  if(!["checkout.session.completed","checkout.session.async_payment_succeeded"].includes(event.type))return;
  const s=event.data?.object,m=s?.metadata;
  if(s?.payment_status!=="paid"||s.mode!=="subscription"||m?.orbi_policy!==POLICY_VERSION||m.orbi_terms!=="true"||m.orbi_immediate_access!=="true"||m.orbi_adult_uk!=="true"||m.orbi_price!==env.STRIPE_PRICE_ID||!m.orbi_consent_at)return;
  const customerId=typeof s.customer==="string"?s.customer:s.customer?.id;
  const row=await stmt(env,"SELECT uid FROM customers WHERE stripe_customer=?",customerId).first();
  if(!row||row.uid!==m.firebase_uid)return;
  const email=s.customer_details?.email||s.customer_email;
  if(typeof email!=="string"||!email.includes("@"))deny(503,"Confirmation recipient unavailable");
  const body=["OrbiTrading Premium — subscription confirmation","Plan: GBP 9.99 per month, automatically renews until cancelled.","Accepted terms version: "+POLICY_VERSION,"Consent recorded (UTC): "+new Date(Number(m.orbi_consent_at)).toISOString(),"I confirm I am 18 or older and ordinarily resident in the United Kingdom.","I agree to the Terms of service and Subscription and refund policy.",CONSENT_TEXT,"Cancel renewal via Account > Manage subscription, or contact anshumaan@hotmail.co.uk for statutory cancellation or refund requests.","Trader: Anshumaan Pratap Singh, trading as OrbiTrading. Room 217D, Trinity View, 31 Friars' Road, Coventry, CV1 2JE, United Kingdom.","Your statutory rights remain unaffected. Final contract information must accompany this confirmation before live launch."].join("\n\n");
  await stmt(env,"INSERT OR IGNORE INTO contract_confirmations(session_id,uid,email,policy_version,consent_at,body,created_at) VALUES(?,?,?,?,?,?,?)",s.id,row.uid,email,POLICY_VERSION,Number(m.orbi_consent_at),body,now()).run();
}
async function webhook(req,env){
  const raw=await req.text();
  if(raw.length>1000000||!await verifyWebhook(raw,req.headers.get("stripe-signature"),env.STRIPE_WEBHOOK_SECRET))deny(400,"Invalid webhook");
  const event=JSON.parse(raw);
  if(event.livemode!==(env.STRIPE_MODE==="live"))deny(400,"Wrong Stripe mode");
  if(!/^(checkout\.session\.(completed|async_payment_succeeded|async_payment_failed)|customer\.subscription\.(created|updated|deleted|paused|resumed)|invoice\.(paid|payment_failed))$/.test(event.type))return json({received:true});
  if(await stmt(env,"SELECT id FROM webhook_events WHERE id=?",event.id).first())return json({received:true});
  const o=event.data?.object,id=typeof o?.customer==="string"?o.customer:o?.customer?.id;
  if(id){const row=await stmt(env,"SELECT uid FROM customers WHERE stripe_customer=?",id).first();if(row)await sync(env,row.uid,id);}
  await queueContractConfirmation(env,event);
  await stmt(env,"INSERT OR IGNORE INTO webhook_events(id,processed_at) VALUES(?,?)",event.id,now()).run();
  return json({received:true});
}
// Read-only production preflight while payments are staged. No customer or payment is created.
let preflight=null,preflightUntil=0,preflightPending=null;
async function livePreflight(env){
  if(!config(env)||!publishableKey(env))return {ready:false,paymentsEnabled:false};
  if(preflightUntil>now()&&preflight)return preflight;
  if(!preflightPending)preflightPending=(async()=>{
    try{
      const price=await plan(env);
      await stmt(env,"SELECT COUNT(*) AS n FROM entitlements").first();
      const ready=price.currency==="gbp"&&price.amount===999&&price.interval==="month"&&price.intervalCount===1;
      preflight={ready,paymentsEnabled:false};
    }catch(e){preflight={ready:false,paymentsEnabled:false};}
    preflightUntil=now()+60000;return preflight;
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
async function api(req,env,p){
  if(p==="/api/billing/health"&&env.STRIPE_MODE==="test"&&req.method==="GET"){
    const status=await billingHealth(env);return json(status,status.ready?200:503);
  }
  if(!config(env))deny(503,"Subscription billing is not configured");
  if(req.method!=="POST")deny(405,"POST required");
  if(p==="/api/billing/webhook")return webhook(req,env);
  originCheck(req);
  if(p==="/api/billing/logout"){await revoke(req,env);return json({ok:true},200,{"set-cookie":cookieHeader("",0)});}
  const user=await identity(req);
  if(p==="/api/billing/session"){
    const id=await customer(env,user.uid),state=await sync(env,user.uid,id);
    const price=await plan(env);
    return json({...state,hasCustomer:!!id,price,mode:env.STRIPE_MODE,paymentFormReady:!!publishableKey(env),policyVersion:POLICY_VERSION},200,{"set-cookie":await session(req,env,user,state)});
  }
  if(p==="/api/billing/checkout")return checkout(req,env,user);
  if(p==="/api/billing/overview")return managementOverview(env,user);
  if(["/api/billing/cancel","/api/billing/resume","/api/billing/card-setup","/api/billing/card-save"].includes(p))return managementMutation(req,env,user,p.split("/").at(-1));
  if(p==="/api/billing/portal")return portal(req,env,user);
  deny(404,"Not found");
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
export default {async fetch(req,env){
  try{
    const p=new URL(req.url).pathname;
    if(env.STRIPE_MODE==="test" && (/^\/__\/auth\/[a-zA-Z0-9_.-]+$/.test(p)||p==="/__/firebase/init.json"))return await authHelper(req,p);
    if(p==="/api/billing/preflight"&&req.method==="GET"&&env.STRIPE_MODE==="live"&&env.PAYWALL_MODE==="off"){
      const result=await livePreflight(env);return json(result,result.ready?200:503);
    }
    if(p.startsWith("/api/")){if(env.PAYWALL_MODE!=="enforced")deny(503,"Billing is not enabled");return await api(req,env,p);}
    if(env.PAYWALL_MODE!=="enforced")return env.ASSETS.fetch(req);
    if(req.method!=="GET"&&req.method!=="HEAD")deny(405,"Method not allowed");
    if(isPage(p))return await shell(req,env);
    if(PUBLIC.has(p.slice(1))||/^\/legal\/(?:legal\.css|(?:terms|privacy|subscriptions)(?:\/|\/index\.html)?)$/.test(p))return await env.ASSETS.fetch(req);
    if(!config(env)||!await entitled(req,env))deny(403,"Subscription required");
    return uncached(await env.ASSETS.fetch(req));
  }catch(e){if(e instanceof HttpError)return json({error:e.message},e.status);console.error("OrbiTrading gateway failure",e?.name||"Error");return json({error:"Service temporarily unavailable"},503);}
}};
