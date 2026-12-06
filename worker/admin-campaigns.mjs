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
export async function campaignReport(db){
 const [count,rows]=await Promise.all([stmt(db,"SELECT COUNT(*) total FROM admin_marketing_consent c JOIN entitlements e ON e.uid=c.uid WHERE c.enabled=1 AND e.active=1").first(),stmt(db,"SELECT c.id,c.subject,c.message,c.state,c.at,(SELECT COUNT(*) FROM admin_campaign_delivery d WHERE d.campaign_id=c.id) total,(SELECT COUNT(*) FROM admin_campaign_delivery d WHERE d.campaign_id=c.id AND d.state='sent') sent,(SELECT COUNT(*) FROM admin_campaign_delivery d WHERE d.campaign_id=c.id AND d.state='review') review,(SELECT COUNT(*) FROM admin_campaign_delivery d WHERE d.campaign_id=c.id AND d.state='skipped') skipped FROM admin_campaigns c ORDER BY c.id DESC LIMIT 30").all()]);
 return {eligible:count.total,campaigns:rows.results};
}
export async function campaignMutation(env,actor,b,at=Date.now()){
 const db=env.BILLING_DB;
 if(b.action==="campaign-draft"){
  if(!plain(b.subject,120)||/[\r\n]/.test(b.subject)||!plain(b.message,5000))fail("Enter a subject and message");
  await db.batch([stmt(db,"INSERT INTO admin_campaigns(subject,message,state,at) VALUES(?,?,'draft',?)",b.subject.trim(),b.message.trim(),at),auditStmt(db,actor,b.action,b.subject.trim())]);return {ok:true};
 }
 if(!Number.isSafeInteger(b.id)||b.id<1)fail("Invalid campaign");
 const r=await stmt(db,"SELECT state FROM admin_campaigns WHERE id=?",b.id).first();
 if(!r)fail("Campaign not found",404);
 if(b.action==="campaign-queue"){
  if(env.STRIPE_MODE!=="live"||!emailConfigured(env))fail("Live email sending is not configured",409);
  if(r.state!=="draft")fail("Campaign is not a draft",409);
  const count=await stmt(db,"SELECT COUNT(*) total FROM admin_marketing_consent c JOIN entitlements e ON e.uid=c.uid WHERE c.enabled=1 AND e.active=1").first();
  if(!count.total||count.total>500)fail("Campaign requires 1–500 eligible recipients",409);
  // The first statement atomically claims the draft. The second snapshots the
  // opted-in audience only. Future opt-outs are checked again at dispatch.
  await db.batch([stmt(db,"UPDATE admin_campaigns SET state='queued' WHERE id=? AND state='draft'",b.id),stmt(db,"INSERT OR IGNORE INTO admin_campaign_delivery(campaign_id,uid,state,updated) SELECT ?,c.uid,'pending',? FROM admin_marketing_consent c JOIN entitlements e ON e.uid=c.uid WHERE c.enabled=1 AND e.active=1 AND EXISTS(SELECT 1 FROM admin_campaigns WHERE id=? AND state='queued') AND NOT EXISTS(SELECT 1 FROM admin_campaign_delivery WHERE campaign_id=?) LIMIT 500",b.id,at,b.id,b.id),auditStmt(db,actor,b.action,String(b.id))]);return {ok:true};
 }
 if(b.action==="campaign-cancel"){
  if(!["draft","queued"].includes(r.state))fail("Campaign cannot be cancelled",409);
  await db.batch([stmt(db,"UPDATE admin_campaigns SET state='cancelled' WHERE id=? AND state IN ('draft','queued')",b.id),stmt(db,"UPDATE admin_campaign_delivery SET state='skipped',updated=? WHERE campaign_id=? AND state='pending'",at,b.id),auditStmt(db,actor,b.action,String(b.id))]);return {ok:true};
 }
 fail("Unknown campaign action",404);
}
export async function dispatchCampaigns(env,at=Date.now(),sender=sendEmail){
 if(env.STRIPE_MODE!=="live"||!emailConfigured(env))return {sent:0};
 const db=env.BILLING_DB;
 // An ambiguous send is never automatically retried. This avoids duplicate
 // campaigns when a provider accepts an email but the response is lost.
 await stmt(db,"UPDATE admin_campaign_delivery SET state='review',updated=? WHERE state='sending' AND updated<?",at,at-3600000).run();
 const r=await stmt(db,"SELECT d.campaign_id,d.uid,c.subject,c.message FROM admin_campaign_delivery d JOIN admin_campaigns c ON c.id=d.campaign_id WHERE c.state='queued' AND d.state='pending' ORDER BY d.campaign_id,d.uid LIMIT 20").all();
 let sent=0;
 for(const row of r.results){
  const claim=await stmt(db,"UPDATE admin_campaign_delivery SET state='sending',updated=? WHERE campaign_id=? AND uid=? AND state='pending' AND EXISTS(SELECT 1 FROM admin_campaigns WHERE id=? AND state='queued')",at,row.campaign_id,row.uid,row.campaign_id).run();
  if(!claim.meta?.changes)continue;
  let state="skipped";
  try{
   const target=await stmt(db,"SELECT c.email,c.token FROM admin_marketing_consent c JOIN entitlements e ON e.uid=c.uid JOIN admin_campaigns a ON a.id=? WHERE c.uid=? AND c.enabled=1 AND e.active=1 AND a.state='queued'",row.campaign_id,row.uid).first();
   if(target){
    const url="https://orbitrading.org/api/platform/unsubscribe?token="+target.token;
    const key=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(row.campaign_id+":"+row.uid))),v=>v.toString(16).padStart(2,"0")).join("");
    const id=await sender(env,{to:target.email,subject:row.subject,text:row.message+"\n\nYou opted in to OrbiTrading updates. Unsubscribe: "+url,key:"orbi-campaign-"+key,headers:{"List-Unsubscribe":"<"+url+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}});
    state=id?"sent":"review";if(state==="sent")sent++;
   }
  }catch{state="review";}
  await stmt(db,"UPDATE admin_campaign_delivery SET state=?,updated=? WHERE campaign_id=? AND uid=? AND state='sending'",state,Date.now(),row.campaign_id,row.uid).run();
 }
 await stmt(db,"UPDATE admin_campaigns SET state='complete' WHERE state='queued' AND NOT EXISTS(SELECT 1 FROM admin_campaign_delivery d WHERE d.campaign_id=admin_campaigns.id AND d.state IN ('pending','sending'))").run();return {sent};
}
export async function deleteMarketingRecords(db,uid){
 await db.batch([stmt(db,"DELETE FROM admin_campaign_delivery WHERE uid=?",uid),stmt(db,"DELETE FROM admin_marketing_consent WHERE uid=?",uid)]);
}
