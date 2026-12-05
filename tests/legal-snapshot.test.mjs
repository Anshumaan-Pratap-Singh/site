import {readFileSync} from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {contractSnapshot} from "../scripts/contract-snapshot.mjs";

test("contract confirmations store exactly the published terms and subscription policy",()=>{
  const src=readFileSync(new URL("../worker/billing.mjs",import.meta.url),"utf8");
  const stored=JSON.parse(src.match(/const CONTRACT_SNAPSHOT=("(?:[^"\\]|\\.)*");/)[1]);
  assert.equal(stored,contractSnapshot(),"Run node scripts/contract-snapshot.mjs, update CONTRACT_SNAPSHOT and bump POLICY_VERSION");
});

test("legal pages are final: no pre-launch banners or placeholders",()=>{
  for(const page of ["terms","privacy","subscriptions"]){
    const html=readFileSync(new URL("../legal/"+page+"/index.html",import.meta.url),"utf8");
    assert.doesNotMatch(html,/legal-draft|Pre-launch|before launch|final (contact|support)|must be (audited|verified|checked)/i,page);
    assert.match(html,/Last updated: /,page);
  }
});

test("paywall fallback policy version matches the worker",()=>{
  const worker=readFileSync(new URL("../worker/billing.mjs",import.meta.url),"utf8").match(/POLICY_VERSION="([^"]+)"/)[1];
  assert.match(readFileSync(new URL("../paywall.js",import.meta.url),"utf8"),new RegExp('policyVersion\\|\\|"'+worker+'"'));
});
