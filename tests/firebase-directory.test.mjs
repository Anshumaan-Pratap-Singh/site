import test from "node:test";
import assert from "node:assert/strict";
import {firebaseDirectoryLookup} from "../worker/firebase-directory.mjs";

test("Firebase directory requires a configured service account",async()=>{
 await assert.rejects(firebaseDirectoryLookup({}, {localId:["user"]}),e=>e.status===503&&e.message.includes("FIREBASE_AUTH_SERVICE_ACCOUNT"));
 await assert.rejects(firebaseDirectoryLookup({FIREBASE_AUTH_SERVICE_ACCOUNT:"{}"},{localId:["user"]}),e=>e.status===503);
});

test("Firebase directory uses a signed Google OAuth assertion and read-only lookup, reuses token, and fails closed",async()=>{
 const keys=await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["sign","verify"]);
 const privateKey=Buffer.from(await crypto.subtle.exportKey("pkcs8",keys.privateKey)).toString("base64");
 const env={FIREBASE_AUTH_SERVICE_ACCOUNT:JSON.stringify({type:"service_account",project_id:"trading-practice-aps",client_email:"fixture@example.invalid",private_key:"-----BEGIN PRIVATE KEY-----\n"+privateKey+"\n-----END PRIVATE KEY-----"})};
 let exchanges=0,lookups=0,denied=false;
 const fetcher=async(url,options)=>{
  if(url==="https://oauth2.googleapis.com/token"){
   exchanges++;
   const assertion=options.body.get("assertion"),[h,p,s]=assertion.split(".");
   assert.equal(JSON.parse(Buffer.from(p,"base64url")).scope,"https://www.googleapis.com/auth/identitytoolkit");
   assert.ok(await crypto.subtle.verify("RSASSA-PKCS1-v1_5",keys.publicKey,Buffer.from(s,"base64url"),new TextEncoder().encode(h+"."+p)));
   return Response.json({access_token:"fixture-token",expires_in:3600});
  }
  assert.equal(url,"https://identitytoolkit.googleapis.com/v1/projects/trading-practice-aps/accounts:lookup");
  assert.equal(options.headers.authorization,"Bearer fixture-token");
  assert.equal(options.method,"POST");
  lookups++;
  if(denied)return new Response("",{status:403});
  const input=JSON.parse(options.body);
  return Response.json(input.localId?.includes("user")?{users:[{localId:"user"}]}:{});
 };
 assert.deepEqual(await firebaseDirectoryLookup(env,{localId:["user"]},fetcher),[{localId:"user"}]);
 assert.deepEqual(await firebaseDirectoryLookup(env,{email:["missing@example.invalid"]},fetcher),[]);
 denied=true;
 await assert.rejects(firebaseDirectoryLookup(env,{localId:["user"]},fetcher),e=>e.status===503&&e.message.includes("Viewer"));
 assert.equal(exchanges,1);assert.equal(lookups,3);
});
