// Admin Panel second factor: time-based one-time passwords (RFC 6238, the
// Google Authenticator format) plus single-use recovery codes.
//
// Firebase proves who the administrator is; this proves they also hold the
// phone. A successful check issues a session token bound to the administrator's
// UID, held only in the open page's memory. Only hashes of that token and of
// the recovery codes are stored. Tables are created on first use, so no manual
// D1 migration is required (migrations/0018_admin_mfa.sql records the schema).
import qrcode from "./vendor/qrcode-generator.mjs";

export const MFA_COOKIE="__Host-orbi_admin_2fa";
export const MFA_SESSION_MS=12*3600000;
const STEP=30,DIGITS=6,ENROL_MS=15*60000,MAX_FAILURES=5,LOCK_MS=15*60000,RECOVERY_CODES=10;
const B32="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
// Recovery codes avoid look-alike characters (0/O, 1/I/L).
const RECOVERY_ALPHABET="23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const enc=new TextEncoder();
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,"0")).join("");
const sha=async s=>hex(await crypto.subtle.digest("SHA-256",enc.encode(s)));
const stmt=(db,sql,...args)=>db.prepare(sql).bind(...args);

export function base32Encode(bytes){
  let bits=0,value=0,out="";
  for(const b of bytes){value=(value<<8)|b;bits+=8;while(bits>=5){out+=B32[(value>>>(bits-5))&31];bits-=5;}}
  if(bits>0)out+=B32[(value<<(5-bits))&31];
  return out;
}
export function base32Decode(text){
  const clean=String(text).toUpperCase().replace(/[\s=-]/g,"");
  let bits=0,value=0;const out=[];
  for(const c of clean){const i=B32.indexOf(c);if(i<0)fail("Invalid secret");value=(value<<5)|i;bits+=5;if(bits>=8){out.push((value>>>(bits-8))&255);bits-=8;}}
  return new Uint8Array(out);
}
export async function totp(secret,step){
  const key=await crypto.subtle.importKey("raw",base32Decode(secret),{name:"HMAC",hash:"SHA-1"},false,["sign"]);
  const counter=new Uint8Array(8);let n=step;
  for(let i=7;i>=0;i--){counter[i]=n&255;n=Math.floor(n/256);}
  const mac=new Uint8Array(await crypto.subtle.sign("HMAC",key,counter)),o=mac[19]&15;
  const code=((mac[o]&127)<<24|mac[o+1]<<16|mac[o+2]<<8|mac[o+3])%10**DIGITS;
  return String(code).padStart(DIGITS,"0");
}
const same=(a,b)=>{if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;};
// Accepts the previous, current and next 30-second code, but never a step at or
// before the last one used, so a code cannot be replayed.
export async function matchStep(secret,code,at,lastStep=0){
  if(!/^\d{6}$/.test(code))return null;
  const now=Math.floor(at/1000/STEP);
  for(const step of [now-1,now,now+1])if(step>lastStep&&same(await totp(secret,step),code))return step;
  return null;
}
export function normaliseRecovery(code){return String(code||"").toUpperCase().replace(/[^0-9A-Z]/g,"");}
const recoveryHash=(uid,code)=>sha("admin-recovery:"+uid+":"+normaliseRecovery(code));
function randomCode(){
  const bytes=crypto.getRandomValues(new Uint8Array(10));
  const raw=Array.from(bytes,b=>RECOVERY_ALPHABET[b%RECOVERY_ALPHABET.length]).join("");
  return raw.slice(0,5)+"-"+raw.slice(5);
}
async function recoverySet(uid){
  const codes=[];while(codes.length<RECOVERY_CODES){const c=randomCode();if(!codes.includes(c))codes.push(c);}
  return {codes,hashes:await Promise.all(codes.map(c=>recoveryHash(uid,c)))};
}

export function qrSvg(text){
  const qr=qrcode(0,"M");qr.addData(text,"Byte");qr.make();
  const n=qr.getModuleCount(),q=4,size=n+2*q;let d="";
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))d+="M"+(x+q)+" "+(y+q)+"h1v1h-1z";
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+size+' '+size+'" shape-rendering="crispEdges"><rect width="'+size+'" height="'+size+'" fill="#fff"/><path fill="#000" d="'+d+'"/></svg>';
}
export function otpauthUri(secret,account){
  const issuer="OrbiTrading Admin",label=encodeURIComponent(issuer)+":"+encodeURIComponent(account||"administrator");
  return "otpauth://totp/"+label+"?secret="+secret+"&issuer="+encodeURIComponent(issuer)+"&algorithm=SHA1&digits="+DIGITS+"&period="+STEP;
}

let schemaReady=null;
export async function ensureMfaSchema(db){
  if(!db)fail("Two-step verification storage unavailable",503);
  if(!schemaReady||schemaReady.db!==db){
    const promise=db.batch([
      db.prepare("CREATE TABLE IF NOT EXISTS admin_mfa(uid TEXT PRIMARY KEY,secret TEXT,pending_secret TEXT,pending_expires INTEGER NOT NULL DEFAULT 0,enabled_at INTEGER,last_step INTEGER NOT NULL DEFAULT 0,recovery TEXT NOT NULL DEFAULT '[]',failures INTEGER NOT NULL DEFAULT 0,locked_until INTEGER NOT NULL DEFAULT 0)"),
      db.prepare("CREATE TABLE IF NOT EXISTS admin_mfa_sessions(token_hash TEXT PRIMARY KEY,uid TEXT NOT NULL,expires_at INTEGER NOT NULL)"),
      db.prepare("CREATE INDEX IF NOT EXISTS admin_mfa_sessions_uid ON admin_mfa_sessions(uid)")
    ]);
    schemaReady={db,promise};
    promise.catch(()=>{if(schemaReady?.promise===promise)schemaReady=null;});
  }
  await schemaReady.promise;
}
const row=(db,uid)=>stmt(db,"SELECT * FROM admin_mfa WHERE uid=?",uid).first();
// The verified-session token lives only in the Admin Panel page's memory and is
// sent as a header, so every new page load (open, reload, new tab) asks for a
// fresh authenticator code. No cookie keeps it across visits.
export const MFA_HEADER="x-orbi-admin-2fa";
export function mfaToken(req){return (req.headers.get(MFA_HEADER)||"").trim();}
export const mfaCookieHeader=(token,maxAge)=>MFA_COOKIE+"="+token+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age="+maxAge;

// The verified-session check used by every Admin Panel API.
export async function mfaSession(db,req,uid,at=Date.now()){
  const token=mfaToken(req);
  if(!/^[a-f0-9]{64}$/.test(token))return null;
  await ensureMfaSchema(db);
  const found=await stmt(db,"SELECT s.expires_at FROM admin_mfa_sessions s JOIN admin_mfa m ON m.uid=s.uid WHERE s.token_hash=? AND s.uid=? AND s.expires_at>? AND m.enabled_at IS NOT NULL",await sha(token),uid,at).first();
  return found?{expiresAt:found.expires_at}:null;
}
async function issue(db,uid,at,extra=[]){
  const token=hex(crypto.getRandomValues(new Uint8Array(32))),expiresAt=at+MFA_SESSION_MS;
  await db.batch([
    stmt(db,"DELETE FROM admin_mfa_sessions WHERE expires_at<=?",at),
    stmt(db,"INSERT INTO admin_mfa_sessions(token_hash,uid,expires_at) VALUES(?,?,?)",await sha(token),uid,expiresAt),
    ...extra
  ]);
  return {token,expiresAt};
}
async function guard(db,uid,current,at){
  if(current&&current.locked_until>at)fail("Too many incorrect codes. Try again in "+Math.ceil((current.locked_until-at)/60000)+" minutes.",429);
}
async function failed(db,uid,current,at){
  const failures=(current?.failures||0)+1,lock=failures>=MAX_FAILURES;
  await stmt(db,"UPDATE admin_mfa SET failures=?,locked_until=? WHERE uid=?",lock?0:failures,lock?at+LOCK_MS:0,uid).run();
  fail(lock?"Too many incorrect codes. Try again in 15 minutes.":"That code is not correct. Check the time on your phone and try again.",lock?429:400);
}

export async function mfaStatus(db,req,uid,at=Date.now()){
  await ensureMfaSchema(db);
  const r=await row(db,uid),session=r?.enabled_at?await mfaSession(db,req,uid,at):null;
  let remaining=0;try{remaining=JSON.parse(r?.recovery||"[]").length;}catch{}
  return {enrolled:!!r?.enabled_at,verified:!!session,enabledAt:r?.enabled_at||null,recoveryRemaining:r?.enabled_at?remaining:0,sessionExpiresAt:session?.expiresAt||null};
}
export async function startEnrolment(db,uid,account,at=Date.now()){
  await ensureMfaSchema(db);
  const r=await row(db,uid);
  if(r?.enabled_at)fail("Google Authenticator is already set up for this account",409);
  await guard(db,uid,r,at);
  const secret=base32Encode(crypto.getRandomValues(new Uint8Array(20)));
  await stmt(db,"INSERT INTO admin_mfa(uid,pending_secret,pending_expires) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET pending_secret=excluded.pending_secret,pending_expires=excluded.pending_expires",uid,secret,at+ENROL_MS).run();
  const uri=otpauthUri(secret,account);
  return {secret:secret.match(/.{1,4}/g).join(" "),uri,qr:qrSvg(uri),expiresAt:at+ENROL_MS};
}
export async function confirmEnrolment(db,uid,code,at=Date.now()){
  await ensureMfaSchema(db);
  const r=await row(db,uid);
  if(r?.enabled_at)fail("Google Authenticator is already set up for this account",409);
  if(!r?.pending_secret||r.pending_expires<=at)fail("The setup code expired. Start again to get a new QR code.",410);
  await guard(db,uid,r,at);
  const step=await matchStep(r.pending_secret,String(code||"").replace(/\s/g,""),at);
  if(step===null)return failed(db,uid,r,at);
  const {codes,hashes}=await recoverySet(uid);
  const session=await issue(db,uid,at,[
    stmt(db,"UPDATE admin_mfa SET secret=pending_secret,pending_secret=NULL,pending_expires=0,enabled_at=?,last_step=?,recovery=?,failures=0,locked_until=0 WHERE uid=?",at,step,JSON.stringify(hashes),uid)
  ]);
  return {...session,recoveryCodes:codes};
}
// Checks an authenticator code, or failing that a single-use recovery code.
async function checkFactor(db,uid,r,code,at){
  const value=String(code||"").trim();
  const step=await matchStep(r.secret,value.replace(/\s/g,""),at,r.last_step);
  if(step!==null)return {method:"authenticator",writes:[stmt(db,"UPDATE admin_mfa SET last_step=?,failures=0,locked_until=0 WHERE uid=?",step,uid)]};
  const normal=normaliseRecovery(value);
  if(normal.length===10){
    let list=[];try{list=JSON.parse(r.recovery||"[]");}catch{}
    const h=await recoveryHash(uid,normal),i=list.indexOf(h);
    if(i>=0){list.splice(i,1);return {method:"recovery",remaining:list.length,writes:[stmt(db,"UPDATE admin_mfa SET recovery=?,failures=0,locked_until=0 WHERE uid=? AND recovery=?",JSON.stringify(list),uid,r.recovery)]};}
  }
  return null;
}
export async function verifyFactor(db,uid,code,at=Date.now()){
  await ensureMfaSchema(db);
  const r=await row(db,uid);
  if(!r?.enabled_at)fail("Set up Google Authenticator first",409);
  await guard(db,uid,r,at);
  const ok=await checkFactor(db,uid,r,code,at);
  if(!ok)return failed(db,uid,r,at);
  const session=await issue(db,uid,at,ok.writes);
  return {...session,method:ok.method,recoveryRemaining:ok.remaining};
}
export async function regenerateRecovery(db,uid,code,at=Date.now()){
  await ensureMfaSchema(db);
  const r=await row(db,uid);
  if(!r?.enabled_at)fail("Set up Google Authenticator first",409);
  await guard(db,uid,r,at);
  const step=await matchStep(r.secret,String(code||"").replace(/\s/g,""),at,r.last_step);
  if(step===null)return failed(db,uid,r,at);
  const {codes,hashes}=await recoverySet(uid);
  await stmt(db,"UPDATE admin_mfa SET recovery=?,last_step=?,failures=0,locked_until=0 WHERE uid=?",JSON.stringify(hashes),step,uid).run();
  return {recoveryCodes:codes};
}
// Moving to a new phone: proven with a current code, then set up again.
export async function resetOwnFactor(db,uid,code,at=Date.now()){
  await ensureMfaSchema(db);
  const r=await row(db,uid);
  if(!r?.enabled_at)fail("Google Authenticator is not set up",409);
  await guard(db,uid,r,at);
  const ok=await checkFactor(db,uid,r,code,at);
  if(!ok)return failed(db,uid,r,at);
  await clearFactor(db,uid);
  return {ok:true};
}
export async function clearFactor(db,uid){
  await ensureMfaSchema(db);
  await db.batch([stmt(db,"DELETE FROM admin_mfa WHERE uid=?",uid),stmt(db,"DELETE FROM admin_mfa_sessions WHERE uid=?",uid)]);
}
export async function factorStates(db,uids){
  await ensureMfaSchema(db);
  if(!uids.length)return {};
  const rows=(await stmt(db,"SELECT uid,enabled_at FROM admin_mfa WHERE uid IN ("+uids.map(()=>"?").join(",")+")",...uids).all()).results;
  return Object.fromEntries(rows.map(r=>[r.uid,!!r.enabled_at]));
}
