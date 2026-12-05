import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import test from "node:test";
import assert from "node:assert/strict";
import {deleteAccountRecords} from "../worker/billing.mjs";

// Minimal D1 shim over node:sqlite: prepare().bind().run()/first() and batch().
function d1(){
  const db=new DatabaseSync(":memory:");
  for(const f of ["0001_billing","0002_contract_confirmations","0003_rankings","0004_trial_cards","0005_trial_reminders","0006_subscription_notices"])db.exec(readFileSync(new URL("../migrations/"+f+".sql",import.meta.url),"utf8"));
  const prep=q=>({bind:(...a)=>({run:async()=>db.prepare(q).run(...a),first:async()=>db.prepare(q).get(...a)??null,all:async()=>({results:db.prepare(q).all(...a)})})});
  return {db,BILLING_DB:{prepare:prep,batch:async list=>{for(const s of list)await s.run();}}};
}

test("account deletion removes the account's server records and keeps legally required ones",async()=>{
  const env=d1(),{db}=env;
  db.exec(`INSERT INTO customers VALUES('u1','cus_1',1),('u2','cus_2',1);
    INSERT INTO entitlements VALUES('u1',1,'active',1),('u2',1,'active',1);
    INSERT INTO sessions VALUES('h1','u1',9),('h2','u2',9);
    INSERT INTO checkout_locks VALUES('u1',9),('u2',9);
    INSERT INTO ranked_attempts(uid,day,alias,started_at,questions) VALUES('u1',1,'a',1,'[]'),('u2',1,'b',1,'[]');
    INSERT INTO contract_confirmations(session_id,uid,email,policy_version,consent_at,body,created_at) VALUES('cs_1','u1','a@b.c','v',1,'x',1);
    INSERT INTO trial_cards VALUES('k1','sub_1','u1',1);
    INSERT INTO trial_reminders VALUES('sub_1','u1',9,NULL,1),('sub_2','u2',9,NULL,1);`);
  await deleteAccountRecords(env,"u1");
  const count=(t,uid)=>db.prepare(`SELECT COUNT(*) n FROM ${t} WHERE uid=?`).get(uid).n;
  for(const t of ["customers","entitlements","sessions","checkout_locks","ranked_attempts","trial_reminders"]){assert.equal(count(t,"u1"),0,t);assert.equal(count(t,"u2"),1,t);}
  assert.equal(count("contract_confirmations","u1"),1);
  assert.equal(count("trial_cards","u1"),1);
});
