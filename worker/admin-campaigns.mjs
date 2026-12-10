import {auditStmt} from "./admin-store.mjs";
import {sendEmail,emailConfigured} from "./email.mjs";
const stmt=(db,sql,...args)=>db.prepare(sql).bind(...args),fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const plain=(s,n)=>typeof s==="string"&&s.trim().length>0&&s.length<=n&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s);
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,"0")).join("");
export async function marketingPreference(db,user){
 const r=await stmt(db,"SELECT enabled,email FROM admin_marketing_consent WHERE uid=?",user.uid).first();
 return {enabled:r?.enabled===1&&r.email===user.email,eligible:user.emailVerified===true};
}
export async function marketingConsent(db,user,enabled,at=Date.now()){
 if(typeof enabled!=="boolean")fail("Invalid preference");
 if(enabled){
  if(!user.emailVerified||typeof user.email!=="string"||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(user.email))fail("A verified email is required");
  if(!await stmt(db,"SELECT uid FROM entitlements WHERE uid=? AND active=1",user.uid).first())fail("Active subscription required",403);
  await stmt(db,"INSERT INTO admin_marketing_consent(uid,email,token,enabled,at) VALUES(?,?,?,1,?) ON CONFLICT(uid) DO UPDATE SET email=excluded.email,enabled=1,at=excluded.at",user.uid,user.email,token(),at).run();
 }else await stmt(db,"UPDATE admin_marketing_consent SET enabled=0,at=? WHERE uid=?",at,user.uid).run();
 return {enabled};
}
export async function unsubscribe(db,value){
 if(typeof value!=="string"||!/^[a-f0-9]{64}$/.test(value))return false;
 await stmt(db,"UPDATE admin_marketing_consent SET enabled=0,at=? WHERE token=?",Date.now(),value).run();return true;
}
const kinds=new Set(["service","security","contract"]);
const audience="FROM entitlements e JOIN customers c ON e.uid=c.uid WHERE e.active=1";
function serviceAttachments(items=[]){
 if(!Array.isArray(items)||items.length>5)fail("Choose up to five attachments");
 let bytes=0;const names=new Set();
 for(const a of items){
   if(!a||typeof a.filename!=="string"||a.filename.length>120||/[\\/\x00-\x1f\x7f]/.test(a.filename)||!/\.(pdf|png|jpe?g|gif|webp|txt|csv|docx|xlsx|pptx)$/i.test(a.filename)||names.has(a.filename.toLowerCase())||typeof a.content!=="string"||a.content.length>1398104||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(a.content))fail("Invalid attachment");
   names.add(a.filename.toLowerCase());bytes+=a.content.length/4*3-(a.content.endsWith("==")?2:a.content.endsWith("=")?1:0);
 }
 if(bytes>1048576)fail("Attachments exceed 1 MiB");return items.map(({filename,content})=>({filename,content}));
}
export async function campaignReport(db){
 const [count,rows]=await Promise.all([stmt(db,"SELECT COUNT(*) total "+audience).first(),stmt(db,"SELECT c.id,c.subject,c.message,c.state,c.at,(SELECT COUNT(*) FROM admin_campaign_delivery d WHERE d.campaign_id=c.id) total,(SELECT COUNT(*) FROM admin_campaign_delivery d WHERE d.campaign_id=c.id AND d.state='sent') sent,(SELECT COUNT(*) FROM admin_campaign_delivery d WHERE d.campaign_id=c.id AND d.state='review') review,(SELECT COUNT(*) FROM admin_campaign_delivery d WHERE d.campaign_id=c.id AND d.state='skipped') skipped FROM admin_campaigns c WHERE c.service_kind IS NOT NULL ORDER BY c.id DESC LIMIT 30").all()]);
 return {eligible:count.total,campaigns:rows.results};
}
export async function campaignMutation(env,actor,b,at=Date.now()){
 const db=env.BILLING_DB;
 if(b.action==="campaign-draft"){
  if(!plain(b.subject,120)||/[\r\n]/.test(b.subject)||!plain(b.message,5000)||b.essential!==true||!kinds.has(b.kind))fail("Confirm essential service purpose and enter a subject and message");
  const attachments=serviceAttachments(b.attachments);
  const out=await db.batch([stmt(db,"INSERT INTO admin_campaigns(subject,message,state,at,service_kind,attachments) VALUES(?,?,'draft',?,?,?)",b.subject.trim(),b.message.trim(),at,b.kind,JSON.stringify(attachments)),auditStmt(db,actor,b.action,b.subject.trim())]);
  // The new draft's id lets the Admin Panel's Send button queue it straight away.
  let id=out?.[0]?.meta?.last_row_id;
  if(!Number.isSafeInteger(id))id=(await stmt(db,"SELECT id FROM admin_campaigns WHERE subject=? AND at=? AND state='draft' ORDER BY id DESC LIMIT 1",b.subject.trim(),at).first())?.id;
  return Number.isSafeInteger(id)?{ok:true,id}:{ok:true};
 }
 if(!Number.isSafeInteger(b.id)||b.id<1)fail("Invalid campaign");
 const r=await stmt(db,"SELECT state FROM admin_campaigns WHERE id=? AND service_kind IS NOT NULL",b.id).first();
 if(!r)fail("Campaign not found",404);
 if(b.action==="campaign-queue"){
  if(env.STRIPE_MODE!=="live"||!emailConfigured(env))fail("Live email sending is not configured",409);
  if(r.state!=="draft")fail("Campaign is not a draft",409);
  const count=await stmt(db,"SELECT COUNT(*) total "+audience).first();
  if(!count.total)fail("No active billing-linked subscribers",409);
  // The first statement atomically claims the draft. The second snapshots the
  // active billing-linked audience. Subscription status is rechecked at dispatch.
  await db.batch([stmt(db,"UPDATE admin_campaigns SET state='queued' WHERE id=? AND state='draft'",b.id),stmt(db,"INSERT OR IGNORE INTO admin_campaign_delivery(campaign_id,uid,state,updated) SELECT ?,c.uid,'pending',? FROM entitlements e JOIN customers c ON c.uid=e.uid WHERE e.active=1 AND EXISTS(SELECT 1 FROM admin_campaigns WHERE id=? AND state='queued' AND service_kind IS NOT NULL) AND NOT EXISTS(SELECT 1 FROM admin_campaign_delivery WHERE campaign_id=?)",b.id,at,b.id,b.id),auditStmt(db,actor,b.action,String(b.id))]);return {ok:true};
 }
 if(b.action==="campaign-cancel"){
  if(!["draft","queued"].includes(r.state))fail("Campaign cannot be cancelled",409);
  await db.batch([stmt(db,"UPDATE admin_campaigns SET state='cancelled' WHERE id=? AND state IN ('draft','queued')",b.id),stmt(db,"UPDATE admin_campaign_delivery SET state='skipped',updated=? WHERE campaign_id=? AND state='pending'",at,b.id),auditStmt(db,actor,b.action,String(b.id))]);return {ok:true};
 }
 fail("Unknown campaign action",404);
}
export async function dispatchCampaigns(env,at=Date.now(),sender=sendEmail,resolveCustomer){
 if(env.STRIPE_MODE!=="live"||!emailConfigured(env))return {sent:0};
 const db=env.BILLING_DB;
 // An ambiguous send is never automatically retried. This avoids duplicate
 // campaigns when a provider accepts an email but the response is lost.
 await stmt(db,"UPDATE admin_campaign_delivery SET state='review',updated=? WHERE state='sending' AND updated<?",at,at-3600000).run();
 const r=await stmt(db,"SELECT d.campaign_id,d.uid,c.subject,c.message,c.attachments FROM admin_campaign_delivery d JOIN admin_campaigns c ON c.id=d.campaign_id WHERE c.service_kind IS NOT NULL AND c.state='queued' AND d.state='pending' ORDER BY d.campaign_id,d.uid LIMIT 20").all();
 let sent=0;
 for(const row of r.results){
  const claim=await stmt(db,"UPDATE admin_campaign_delivery SET state='sending',updated=? WHERE campaign_id=? AND uid=? AND state='pending' AND EXISTS(SELECT 1 FROM admin_campaigns WHERE id=? AND state='queued')",at,row.campaign_id,row.uid,row.campaign_id).run();
  if(!claim.meta?.changes)continue;
  let state="skipped";
  try{
   const target=await stmt(db,"SELECT c.stripe_customer FROM customers c JOIN entitlements e ON e.uid=c.uid JOIN admin_campaigns a ON a.id=? WHERE c.uid=? AND e.active=1 AND a.state='queued' AND a.service_kind IS NOT NULL",row.campaign_id,row.uid).first();
   if(target){
    const customer=await resolveCustomer(target.stripe_customer);if(customer?.deleted||!customer?.email)throw Error("Missing billing email");
    const key=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(row.campaign_id+":"+row.uid))),v=>v.toString(16).padStart(2,"0")).join("");
    const id=await sender(env,{to:customer.email,subject:row.subject,text:row.message+"\n\nThis is an essential service notice about your OrbiTrading subscription.",attachments:JSON.parse(row.attachments||"[]"),key:"orbi-service-notice-"+key});
    state=id?"sent":"review";if(state==="sent")sent++;
   }
  }catch{state="review";}
  await stmt(db,"UPDATE admin_campaign_delivery SET state=?,updated=? WHERE campaign_id=? AND uid=? AND state='sending'",state,Date.now(),row.campaign_id,row.uid).run();
 }
 await stmt(db,"UPDATE admin_campaigns SET state='complete' WHERE state='queued' AND service_kind IS NOT NULL AND NOT EXISTS(SELECT 1 FROM admin_campaign_delivery d WHERE d.campaign_id=admin_campaigns.id AND d.state IN ('pending','sending'))").run();return {sent};
}
export async function deleteMarketingRecords(db,uid){
 await db.batch([stmt(db,"DELETE FROM admin_campaign_delivery WHERE uid=?",uid),stmt(db,"DELETE FROM admin_marketing_consent WHERE uid=?",uid)]);
}
