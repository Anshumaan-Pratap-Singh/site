import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {subscriberAccounts,financeSnapshot,rankedAnalytics} from "../worker/admin-data.mjs";
import {mutate,settings,validatePatch,contentAsset,submitTicket,operations} from "../worker/admin-store.mjs";
import {adminNav} from "../worker/admin-dashboard.mjs";
function database(){
 const db=new DatabaseSync(":memory:");
 for(const path of ["0001_billing.sql","0003_rankings.sql","0007_admin_workspace.sql"])db.exec(readFileSync(new URL("../migrations/"+path,import.meta.url),"utf8"));
 function prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args)||null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(db.prepare(sql).run(...args).changes)}})};}};}
 return {db,adapter:{prepare,batch:async commands=>{db.exec("BEGIN");try{const result=await Promise.all(commands.map(c=>c.run()));db.exec("COMMIT");return result;}catch(e){db.exec("ROLLBACK");throw e;}}}};
}
test("eight orbital sections",()=>assert.equal((adminNav().match(/data-admin-view=/g)||[]).length,8));
test("subscriber search excludes non-active linked users and never returns provider IDs",async()=>{
 const {db,adapter}=database();db.exec("INSERT INTO customers VALUES ('active','cus_Active',1),('former','cus_Former',1); INSERT INTO entitlements VALUES ('active',1,'active',1),('former',0,'canceled',1)");
 const list=async path=>{if(path.startsWith("customers/search?")){assert.equal(new URL("https://fixture.invalid/"+path).searchParams.get("query"),'name~"Example" OR email~"Example"');return {data:[{id:"cus_Active",name:"Example",email:"a@example.invalid"},{id:"cus_Former",name:"Example former"}]};}return {name:"Example"};};
 const search=await subscriberAccounts(adapter,list,{q:"Example"});assert.equal(search.rows.length,1);assert.equal(search.rows[0].uid,"active");assert.equal(search.rows[0].email,"a@example.invalid");assert.equal("stripe_customer" in search.rows[0],false);
 assert.equal((await subscriberAccounts(adapter,list,{uid:"former"})).rows.length,0);assert.equal((await subscriberAccounts(adapter,list,{})).rows.length,1);
});
test("reporting normalises recurring amounts, excludes trials and keeps currencies separate",async()=>{
 const at=Date.UTC(2026,11,6),p={id:"price_fixture",currency:"gbp",unit_amount:1000,recurring:{interval:"month",interval_count:1}},sub={id:"sub_1",status:"active",items:{data:[{price:p,quantity:1}]},start_date:at/1000-86400};
 const result=await financeSnapshot(async path=>({data:path.startsWith("subscriptions?")?[sub,{...sub,id:"sub_2",status:"trialing"}]:[{id:"tx_1",type:"charge",currency:"gbp",amount:1000,fee:40,net:960,created:at/1000},{id:"tx_2",type:"refund",currency:"usd",amount:-100,fee:0,net:-100,created:at/1000}]}),"price_fixture",30,at);
 assert.equal(result.paid,1);assert.equal(result.trials,1);assert.equal(result.currencies[0].mrr,1000);assert.equal(result.currencies[0].net,960);assert.equal(result.currencies[1].refunds,100);
});
test("settings, expense and support writes are persistent and audited",async()=>{
 const {adapter}=database(),env={BILLING_DB:adapter};await mutate(env,"admin",{action:"settings",value:{checkoutPaused:true,announcement:"Fixture"}});assert.equal((await settings(adapter)).checkoutPaused,true);
 await mutate(env,"admin",{action:"expense-add",day:"2026-12-06",category:"Hosting",description:"Fixture",currency:"gbp",amount:500});
 for(let i=0;i<3;i++)await submitTicket(adapter,{uid:"u",email:"a@example.invalid"},{subject:"Fixture",message:"Test"});
 await assert.rejects(submitTicket(adapter,{uid:"u",email:"a@example.invalid"},{subject:"Fixture",message:"Test"}),e=>e.status===429);
 const result=await operations(adapter);assert.equal(result.events.length,2);assert.equal(result.tickets.length,3);
 await mutate(env,"admin",{action:"ticket-state",id:result.tickets[0].id,state:"resolved"});
 assert.equal((await operations(adapter)).tickets.filter(x=>x.state==="resolved").length,1);
});
test("content draft is not delivered until published, rollback restores repository question",async()=>{
 const {adapter}=database(),source={tradingQuestions:[{id:"q",title:"Original",topic:"Probability",difficulty:"Medium",prompt:"A question",answer:{value:1,display:"1",tolerance:.01}}]};
 const env={BILLING_DB:adapter,ASSETS:{fetch:async()=>Response.json(source)}};
 assert.throws(()=>validatePatch("coding",{python:{starter:"evil"}}));
 assert.throws(()=>validatePatch("trading",{title:"<script>bad</script>"}));
 await mutate(env,"admin",{action:"draft",bank:"trading",id:"q",patch:{title:"Revised"}});
 assert.equal((await contentAsset(env,"trading")).tradingQuestions[0].title,"Original");
 await mutate(env,"admin",{action:"publish",id:1});assert.equal((await contentAsset(env,"trading")).tradingQuestions[0].title,"Revised");
 await mutate(env,"admin",{action:"rollback",id:1});assert.equal((await contentAsset(env,"trading")).tradingQuestions[0].title,"Original");
});
