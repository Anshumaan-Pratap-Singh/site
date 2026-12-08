import assert from "node:assert/strict";
import test from "node:test";
import worker,{hardenResponse} from "../worker/billing.mjs";

const html='<html><body><script src="app-orbital-v21.js"></script></body></html>';
const env={PAYWALL_MODE:"enforced",STRIPE_MODE:"test",STRIPE_PRICE_ID:"price_Test",STRIPE_SECRET_KEY:"sk_test_fake",STRIPE_WEBHOOK_SECRET:"whsec_fake",
 BILLING_DB:{prepare(){throw Error("Unexpected database query");}},
 ASSETS:{fetch:async req=>{const p=new URL(req.url).pathname;
  if(p.startsWith("/icons/"))return new Response("<svg/>",{headers:{"content-type":"image/svg+xml","cache-control":"public, max-age=0, must-revalidate"}});
  return new Response(html,{headers:{"content-type":"text/html"}});}}};

test("every HTML document refuses third-party framing (clickjacking)",async()=>{
 for(const path of ["/landing/","/workspace/","/legal/terms/"]){
  const res=await worker.fetch(new Request("https://sandbox.example"+path),env);
  assert.equal(res.headers.get("x-frame-options"),"SAMEORIGIN",path);
  assert.match(res.headers.get("content-security-policy"),/frame-ancestors 'self'/,path);
  assert.equal(res.headers.get("x-content-type-options"),"nosniff",path);
 }
});

test("hardening keeps a stricter existing policy and leaves non-HTML untouched off production",()=>{
 const req=new Request("https://sandbox.example/admin/");
 const strict=hardenResponse(new Response("x",{headers:{"content-type":"text/html","content-security-policy":"default-src 'none'; frame-ancestors 'none'"}}),req);
 assert.equal(strict.headers.get("content-security-policy"),"default-src 'none'; frame-ancestors 'none'");
 const extended=hardenResponse(new Response("x",{headers:{"content-type":"text/html","content-security-policy":"default-src 'self'"}}),req);
 assert.equal(extended.headers.get("content-security-policy"),"default-src 'self'; frame-ancestors 'self'");
 const data=new Response("{}",{headers:{"content-type":"application/json"}});
 assert.equal(hardenResponse(data,req),data);
 assert.equal(hardenResponse(null,req),null);
});

test("HSTS is sent only on the production hosts",()=>{
 const live=hardenResponse(new Response("{}",{headers:{"content-type":"application/json"}}),new Request("https://orbitrading.org/api/billing/health"));
 assert.equal(live.headers.get("strict-transport-security"),"max-age=31536000");
 const sandbox=hardenResponse(new Response("x",{headers:{"content-type":"text/html"}}),new Request("https://orbitrading-paywall-test.example.workers.dev/"));
 assert.equal(sandbox.headers.get("strict-transport-security"),null);
});
