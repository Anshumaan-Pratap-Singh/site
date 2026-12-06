import {auditStmt} from "./admin-store.mjs";
const DAY=86400000;
const stmt=(db,sql,...args)=>db.prepare(sql).bind(...args);
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const validUid=uid=>typeof uid==="string"&&uid.length>0&&uid.length<=128&&!/[\x00-\x20\x7f]/.test(uid);
export async function accessPolicy(db,uid,at=Date.now()){
 if(!db)return null;
 try{return await stmt(db,"SELECT kind,expires_at,reason FROM admin_access_policy WHERE uid=? AND expires_at>?",uid,at).first()||null;}
 catch(e){if(/no such table/i.test(String(e?.message)))return null;throw e;}
}
export async function subscriberSession(db,tokenHash,at,maxAge,tracker=false){
 let row;
 try{row=await stmt(db,"SELECT s.uid,s.expires_at,e.checked_at,p.kind,p.expires_at AS policyExpiry"+(tracker?",(SELECT value FROM admin_settings WHERE key='trackerPaused') AS trackerPaused":"")+" FROM sessions s LEFT JOIN entitlements e ON s.uid=e.uid LEFT JOIN admin_access_policy p ON p.uid=s.uid AND p.expires_at>? WHERE s.token_hash=? AND s.expires_at>? AND (p.kind IS NULL OR p.kind!='suspended') AND ((e.active=1 AND e.checked_at>?) OR p.kind='complimentary')",at,tokenHash,at,at-maxAge).first();}
 catch(e){if(tracker&&/no such table.*admin_settings/i.test(String(e?.message)))return subscriberSession(db,tokenHash,at,maxAge);throw e;}
 if(!row)return null;
 let paused=false;
 if(tracker){try{paused=JSON.parse(row.trackerPaused)===true;}catch{}}
 return {uid:row.uid,expiresAt:Math.min(row.expires_at,row.kind==="complimentary"?row.policyExpiry:row.checked_at+maxAge),...(tracker?{trackerPaused:paused}:{})};
}
// Exact billing email lookup, independent of the active subscriber directory.
 // A grant is always stored against the local Firebase UID, never an email.
export async function resolvePolicyAccount(db,list,identifier){
 if(typeof identifier!=="string")fail("Enter a billing email address or Firebase UID");
 const value=identifier.trim();
 if(!value||value.length>254||/[\x00-\x20\x7f]/.test(value))fail("Invalid account identifier");
 // Prefer an exact local UID, including custom Firebase UIDs containing @.
 if(validUid(value)){
  const direct=await stmt(db,"SELECT uid FROM customers WHERE uid=?",value).first();
  if(direct)return direct.uid;
 }
 if(!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value))fail("Billing-linked UID not found",404);
 const matches=new Set();
 let after="";
 for(let page=0;page<4;page++){
  const query=new URLSearchParams({email:value,limit:"100"});if(after)query.set("starting_after",after);
  const result=await list("customers?"+query);
  if(!Array.isArray(result?.data))fail("Stripe email lookup unavailable",503);
  const ids=[...new Set(result.data.filter(c=>!c.deleted&&typeof c.email==="string"&&c.email.toLowerCase()===value.toLowerCase()&&/^cus_[A-Za-z0-9]+$/.test(c.id||"")).map(c=>c.id))];
  // Only locally linked customer records can receive access; do not trust metadata.
  for(let i=0;i<ids.length;i+=50){
   const part=ids.slice(i,i+50),rows=await stmt(db,"SELECT uid FROM customers WHERE stripe_customer IN ("+part.map(()=>"?").join(",")+")",...part).all();
   for(const row of rows.results)matches.add(row.uid);
  }
  if(matches.size>1)fail("More than one billing-linked account uses this email. Enter the exact Firebase UID instead.",409);
  if(!result.has_more){if(!matches.size)fail("No billing-linked account found for this exact email. Enter its Firebase UID instead.",404);return [...matches][0];}
  const next=result.data.at(-1)?.id;if(!next||next===after)break;after=next;
 }
 fail("Email lookup is incomplete. Enter the exact Firebase UID instead.",409);
}
// Look up the Firebase identity itself; never trust a Stripe email or supplied UID.
export async function resolveFirebasePolicyAccount(lookup,identifier,uidOnly=false){
 if(typeof identifier!=="string")fail("Enter an email address or Firebase UID");
 const value=identifier.trim();
 if(!value||value.length>254||/[\x00-\x20\x7f]/.test(value))fail("Invalid account identifier");
 if(validUid(value)){
  const direct=await lookup({localId:[value]});
  if(direct.some(row=>row.localId===value))return value;
 }
 if(uidOnly||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value))fail("Firebase UID not found",404);
 const rows=await lookup({email:[value]});
 const matches=[...new Set(rows.filter(row=>validUid(row.localId)&&typeof row.email==="string"&&row.email.toLowerCase()===value.toLowerCase()).map(row=>row.localId))];
 if(matches.length>1)fail("More than one Firebase account uses this email. Enter the exact UID instead.",409);
 if(!matches.length)fail("Firebase account not found for this email",404);
 return matches[0];
}
export async function setPolicy(db,actor,b,at=Date.now(),verifiedUid=null){
 if(!validUid(b.uid)||!["complimentary","suspended","clear"].includes(b.kind))fail("Invalid access policy");
 // An explicit Firebase lookup is performed by the owner-only route. Older
 // billing-linked callers can still operate without directory credentials.
 if(b.kind!=="clear"&&verifiedUid!==b.uid){
  const customer=await stmt(db,"SELECT uid FROM customers WHERE uid=?",b.uid).first();
  if(!customer)fail("Use the UID of a verified Firebase account",404);
 }
 const target=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode("access:"+b.uid))),n=>n.toString(16).padStart(2,"0")).join("");
 let command;
 if(b.kind==="clear")command=stmt(db,"DELETE FROM admin_access_policy WHERE uid=?",b.uid);
 else{
  const max=b.kind==="complimentary"?365:30;
  if(!Number.isSafeInteger(b.days)||b.days<1||b.days>max||typeof b.reason!=="string"||!b.reason.trim()||b.reason.length>250)fail("Enter a reason and a duration within the permitted range");
  if(b.kind==="suspended"){
   const e=await stmt(db,"SELECT active FROM entitlements WHERE uid=? AND active=1",b.uid).first();
   if(!e&&!await accessPolicy(db,b.uid,at))fail("Only current subscription or complimentary access can be suspended",409);
  }
  command=stmt(db,"INSERT INTO admin_access_policy(uid,kind,expires_at,reason,at) VALUES(?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET kind=excluded.kind,expires_at=excluded.expires_at,reason=excluded.reason,at=excluded.at",b.uid,b.kind,at+b.days*DAY,b.reason.trim(),at);
 }
 await db.batch([command,stmt(db,"DELETE FROM sessions WHERE uid=?",b.uid),auditStmt(db,actor,"access-"+b.kind,target)]);
 return {ok:true};
}
export async function listPolicies(db,at=Date.now()){
 const r=await stmt(db,"SELECT uid,kind,expires_at,reason FROM admin_access_policy WHERE expires_at>? ORDER BY at DESC LIMIT 50",at).all();return {rows:r.results};
}
export async function delegated(db,uid){
 if(!db||!validUid(uid))return false;
 try{return !!await stmt(db,"SELECT uid FROM admin_delegates WHERE uid=?",uid).first();}
 catch(e){if(/no such table/i.test(String(e?.message)))return false;throw e;}
}
export async function listDelegates(db){
 return (await stmt(db,"SELECT uid,at FROM admin_delegates ORDER BY at DESC LIMIT 30").all()).results;
}
export async function changeDelegate(db,actor,owners,b){
 if(!validUid(b.uid)||owners.includes(b.uid)||!["grant-admin","revoke-admin"].includes(b.action))fail("Owner identities are protected");
 const command=b.action==="grant-admin"?stmt(db,"INSERT OR IGNORE INTO admin_delegates(uid,at) SELECT ?,? WHERE (SELECT COUNT(*) FROM admin_delegates)<30",b.uid,Date.now()):stmt(db,"DELETE FROM admin_delegates WHERE uid=?",b.uid);
 const result=await db.batch([command,auditStmt(db,actor,b.action,b.uid)]);
 if(b.action==="grant-admin"&&!result[0]?.meta?.changes&&!await delegated(db,b.uid))fail("Administrator limit reached",409);
 return {ok:true};
}
export async function removeAccessRecords(db,uid){
 await db.batch([stmt(db,"DELETE FROM admin_access_policy WHERE uid=?",uid),stmt(db,"DELETE FROM admin_delegates WHERE uid=?",uid)]);
}
