// Admin Panel second factor: Google Authenticator (RFC 6238 TOTP) and recovery codes.
import {generateKeyPairSync, sign, createHash} from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/billing.mjs";
import {totp,base32Decode,base32Encode,matchStep,otpauthUri,qrSvg} from "../worker/admin-mfa.mjs";

test("TOTP matches the RFC 6238 SHA-1 reference values",async()=>{
  // RFC 6238 appendix B secret "12345678901234567890", 8-digit values truncated to the last 6.
  const secret=base32Encode(new TextEncoder().encode("12345678901234567890"));
  assert.equal(secret,"GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  assert.deepEqual(base32Decode(secret),new TextEncoder().encode("12345678901234567890"));
  for(const [time,code] of [[59,"287082"],[1111111109,"081804"],[1111111111,"050471"],[1234567890,"005924"],[2000000000,"279037"]])
    assert.equal(await totp(secret,Math.floor(time/30)),code,String(time));
  // One step of clock drift either way is accepted; replays and older codes are not.
  const at=1234567890*1000,step=Math.floor(1234567890/30);
  assert.equal(await matchStep(secret,await totp(secret,step-1),at),step-1);
  assert.equal(await matchStep(secret,await totp(secret,step+1),at),step+1);
  assert.equal(await matchStep(secret,await totp(secret,step-2),at),null);
  assert.equal(await matchStep(secret,"005924",at,step),null);
  assert.equal(await matchStep(secret,"12345",at),null);
});

test("enrolment QR code encodes a Google Authenticator otpauth URI",()=>{
  const uri=otpauthUri("ABCDEFGH","owner@example.com");
  assert.equal(uri,"otpauth://totp/OrbiTrading%20Admin:owner%40example.com?secret=ABCDEFGH&issuer=OrbiTrading%20Admin&algorithm=SHA1&digits=6&period=30");
  const svg=qrSvg(uri);assert.match(svg,/^<svg [^>]*viewBox="0 0 \d+ \d+"/);assert.match(svg,/<path fill="#000" d="M/);
});

function database(){
  const db=new DatabaseSync(":memory:");
  db.exec("CREATE TABLE admin_audit(id INTEGER PRIMARY KEY,at INTEGER,actor TEXT,action TEXT,target TEXT,outcome TEXT);CREATE TABLE admin_delegates(uid TEXT PRIMARY KEY,at INTEGER)");
  return {db,d1:{
    prepare(sql){return {sql,bind(...args){const q=()=>db.prepare(sql);return {first:async()=>q().get(...args)??null,all:async()=>({results:q().all(...args)}),run:async()=>q().run(...args)};}};},
    async batch(writes){db.exec("BEGIN");try{const out=[];for(const w of writes)out.push(await (w.run?w.run():w.bind().run()));db.exec("COMMIT");return out;}catch(e){db.exec("ROLLBACK");throw e;}}
  }};
}

test("Admin Panel APIs require a verified authenticator code after Firebase sign-in",async()=>{
  const {privateKey,publicKey}=generateKeyPairSync("rsa",{modulusLength:2048});
  const jwk={...publicKey.export({format:"jwk"}),kid:"kid-2fa",alg:"RS256",use:"sig"};
  const b64=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
  const token=sub=>{const now=Math.floor(Date.now()/1000),body=b64({alg:"RS256",kid:"kid-2fa",typ:"JWT"})+"."+b64({iss:"https://securetoken.google.com/trading-practice-aps",aud:"trading-practice-aps",sub,email:sub+"@example.com",email_verified:true,iat:now,auth_time:now,exp:now+3600});return body+"."+sign("RSA-SHA256",Buffer.from(body),privateKey).toString("base64url");};
  const original=globalThis.fetch;
  globalThis.fetch=async url=>{if(String(url).includes("securetoken@system.gserviceaccount.com"))return Response.json({keys:[jwk]},{headers:{"cache-control":"max-age=3600"}});throw Error("Unexpected request "+url);};
  const {db,d1}=database();
  const env={PAYWALL_MODE:"enforced",STRIPE_MODE:"test",STRIPE_PRICE_ID:"price_Test",STRIPE_SECRET_KEY:"sk_test_fake",STRIPE_WEBHOOK_SECRET:"whsec_fake",BILLING_DB:d1,ADMIN_UIDS:JSON.stringify(["owner"]),
    ASSETS:{fetch:async()=>new Response("asset")}};
  const call=(path,{sub="owner",body,cookie="",jar="",origin="https://example.com"}={})=>worker.fetch(new Request("https://example.com/api/admin/"+path,{method:body?"POST":"GET",
    headers:{authorization:"Bearer "+token(sub),origin,...(body?{"content-type":"application/json"}:{}),...(cookie?{"x-orbi-admin-2fa":cookie}:{}),...(jar?{cookie:jar}:{})},body:body?JSON.stringify(body):undefined}),env);
  // The verified session is a page-memory token sent as a header, never a cookie.
  const cookieOf=res=>res.clone().json().then(b=>b.sessionToken);
  try{
    // Signed in as the owner but no second factor yet: every panel API is refused.
    for(const view of ["access","summary","roles"])assert.equal((await call(view)).status,428,view);
    assert.equal((await worker.fetch(new Request("https://example.com/api/tracker-admin/overview",{headers:{authorization:"Bearer "+token("owner")}}),{...env,TRACKER_ADMIN:{fetch:async()=>Response.json({})}})).status,428);
    // Non-administrators cannot use the 2FA endpoints at all.
    assert.equal((await call("2fa/status",{sub:"someone"})).status,403);
    assert.equal((await call("2fa/enroll",{sub:"someone",body:{}})).status,403);
    assert.equal((await call("2fa/enroll",{body:{},origin:"https://evil.example"})).status,403);
    let st=await (await call("2fa/status")).json();assert.equal(st.enrolled,false);assert.equal(st.required,true);

    const setup=await (await call("2fa/enroll",{body:{}})).json();
    assert.match(setup.uri,/^otpauth:\/\/totp\/OrbiTrading%20Admin:owner%40example\.com\?secret=[A-Z2-7]{32}&/);assert.match(setup.qr,/^<svg/);
    const secret=setup.secret.replace(/ /g,"");
    assert.equal((await call("2fa/confirm",{body:{code:"000000"===await totp(secret,Math.floor(Date.now()/30000))?"111111":"000000"}})).status,400);
    const step=Math.floor(Date.now()/30000);
    const confirmed=await call("2fa/confirm",{body:{code:await totp(secret,step)}});
    assert.equal(confirmed.status,200);const cookie=await cookieOf(confirmed);
    assert.match(confirmed.headers.get("set-cookie"),/^__Host-orbi_admin_2fa=; .*Max-Age=0$/,"no lasting cookie, old one cleared");
    const {recoveryCodes}=await confirmed.json();assert.equal(recoveryCodes.length,10);assert.ok(recoveryCodes.every(c=>/^[2-9A-HJKMNP-Z]{5}-[2-9A-HJKMNP-Z]{5}$/.test(c)));
    // Only hashes are stored.
    const stored=db.prepare("SELECT recovery,secret FROM admin_mfa WHERE uid='owner'").get();assert.ok(!recoveryCodes.some(c=>stored.recovery.includes(c)));
    assert.match(cookie,/^[a-f0-9]{64}$/);
    assert.equal((await call("summary",{cookie})).status,200);
    assert.deepEqual(await (await call("access",{cookie})).json(),{admin:true});
    // Without the header (a reload or a new tab) the panel asks again, even with the old cookie.
    assert.equal((await call("access",{jar:"__Host-orbi_admin_2fa="+cookie})).status,428);
    // The token is bound to the administrator who verified; another admin gets nothing from it.
    db.prepare("INSERT INTO admin_delegates VALUES ('delegate',1)").run();
    assert.equal((await call("access",{sub:"delegate",cookie})).status,428);
    // A forged token is refused.
    assert.equal((await call("access",{cookie:"a".repeat(64)})).status,428);
    // The same code cannot be replayed for a new session.
    assert.equal((await call("2fa/verify",{body:{code:await totp(secret,step)}})).status,400);
    // A recovery code works exactly once, in any case and with or without its hyphen.
    const rec=await call("2fa/verify",{body:{code:recoveryCodes[0].toLowerCase().replace("-","")}});
    assert.equal(rec.status,200);const recToken=await cookieOf(rec);const recBody=await rec.json();assert.equal(recBody.method,"recovery");assert.equal(recBody.recoveryRemaining,9);
    assert.equal((await call("access",{cookie:recToken})).status,200);
    assert.equal((await call("2fa/verify",{body:{code:recoveryCodes[0]}})).status,400);
    // Five wrong codes lock verification for 15 minutes, even for a right code.
    db.prepare("UPDATE admin_mfa SET failures=0").run();
    for(let i=0;i<4;i++)assert.equal((await call("2fa/verify",{body:{code:"ABCDE-FGHJK"}})).status,400);
    assert.equal((await call("2fa/verify",{body:{code:"ABCDE-FGHJK"}})).status,429);
    assert.equal((await call("2fa/verify",{body:{code:recoveryCodes[1]}})).status,429);
    db.prepare("UPDATE admin_mfa SET locked_until=0,failures=0").run();
    // New recovery codes and phone moves need both a verified session and a fresh code.
    assert.equal((await call("2fa/recovery-codes",{body:{code:recoveryCodes[1]}})).status,428);
    const fresh=await call("2fa/recovery-codes",{cookie,body:{code:await totp(secret,step+1)}});
    assert.equal(fresh.status,200);const newCodes=(await fresh.json()).recoveryCodes;assert.equal(newCodes.length,10);
    assert.equal((await call("2fa/verify",{body:{code:recoveryCodes[1]}})).status,400,"old codes stop working");
    st=await (await call("2fa/status",{cookie})).json();assert.equal(st.enrolled,true);assert.equal(st.verified,true);assert.equal(st.recoveryRemaining,10);
    // The owner can reset a delegate who lost their phone.
    db.prepare("INSERT INTO admin_mfa(uid,secret,enabled_at) VALUES ('delegate','ABCDEFGHABCDEFGH',1)").run();
    const roles=await (await call("roles",{cookie})).json();assert.equal(roles.delegates[0].twoFactor,true);
    assert.equal((await call("manage",{cookie,body:{action:"2fa-reset",uid:"owner",confirm:"CONFIRM"}})).status,400);
    assert.equal((await call("manage",{cookie,body:{action:"2fa-reset",uid:"delegate",confirm:"CONFIRM"}})).status,200);
    assert.equal(db.prepare("SELECT uid FROM admin_mfa WHERE uid='delegate'").get(),undefined);
    // Moving to a new phone removes the factor and signs this browser out of 2FA.
    const moved=await call("2fa/reset",{cookie,body:{code:newCodes[0]}});
    assert.equal(moved.status,200);assert.match(moved.headers.get("set-cookie"),/Max-Age=0/);
    assert.equal((await call("access",{cookie})).status,428);
    assert.equal((await (await call("2fa/status")).json()).enrolled,false);
    // The emergency switch in the Worker settings disables the requirement.
    env.ADMIN_2FA="off";assert.equal((await call("access")).status,200);
    const audit=db.prepare("SELECT action FROM admin_audit ORDER BY id").all().map(r=>r.action);
    assert.deepEqual(audit,["2fa-enrolled","2fa-recovery-code-used","2fa-reset","2fa-reset-self"]);
    assert.ok(createHash);
  }finally{globalThis.fetch=original;}
});
