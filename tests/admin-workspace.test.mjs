import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {subscriberAccounts,financeSnapshot,rankedAnalytics,paidCohorts,checkoutCohort} from "../worker/admin-data.mjs";
import {preference,consent,recordActivity,usageReport,healthHistory,subscriberPractice,removeAnalytics} from "../worker/admin-analytics.mjs";
import {accessPolicy,subscriberSession,setPolicy,resolvePolicyAccount,resolveFirebasePolicyAccount,delegated,changeDelegate} from "../worker/admin-access.mjs";
import {marketingPreference,marketingConsent,unsubscribe,campaignReport,campaignMutation,dispatchCampaigns} from "../worker/admin-campaigns.mjs";
import {createPromotion,disablePromotion,promotionInput,promotionReport,addRegionalPrice} from "../worker/admin-promotions.mjs";
import {validatePracticePreset,practicePresets,practiceMutation} from "../worker/admin-practice.mjs";
import {mutate,settings,validatePatch,contentAsset,submitTicket,operations,contentList,publishScheduled,publishedLessonOverrides} from "../worker/admin-store.mjs";
import {adminNav} from "../worker/admin-dashboard.mjs";
function database(){
 const db=new DatabaseSync(":memory:");
 for(const path of ["0001_billing.sql","0003_rankings.sql","0007_admin_workspace.sql","0008_admin_analytics.sql","0009_admin_content_lifecycle.sql","0010_admin_access.sql","0011_admin_campaigns.sql","0012_admin_service_notices.sql"])db.exec(readFileSync(new URL("../migrations/"+path,import.meta.url),"utf8"));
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

test("product analytics requires opt-in, deduplicates buckets and erases data on withdrawal",async()=>{
 const {db,adapter}=database(),at=Date.UTC(2026,11,6,8);
 const sample={feature:"trading",device:"tablet"};
 assert.equal((await preference(adapter,"u")).enabled,false);
 await recordActivity(adapter,"u",sample,at);
 assert.equal((await usageReport(adapter,30,at)).dau,0);
 await consent(adapter,"u",true,at);await recordActivity(adapter,"u",sample,at);await recordActivity(adapter,"u",sample,at+1000);await recordActivity(adapter,"u",sample,at+120000);
 await recordActivity(adapter,"u",{...sample,error:"runtime"},at);await recordActivity(adapter,"u",{...sample,error:"runtime"},at+1000);
 const x=await usageReport(adapter,30,at+120000);
 assert.equal(x.dau,1);assert.equal(x.features[0].samples,2);assert.equal(x.errors[0].total,1);assert.equal(x.devices[0].device,"tablet");
 await assert.rejects(recordActivity(adapter,"u",{feature:"https://private.example",device:"tablet"},at));
 await consent(adapter,"u",false);assert.equal((await usageReport(adapter,30,at)).dau,0);assert.equal((await usageReport(adapter,30,at)).errors.length,0);
 await removeAnalytics(adapter,"u");assert.equal(db.prepare("SELECT COUNT(*) n FROM admin_analytics_consent").get().n,0);
});
test("health history does not fill missing days with invented uptime",async()=>{
 const {db,adapter}=database(),at=Date.UTC(2026,11,6,8),hour=Math.floor(at/3600000);
 db.prepare("INSERT INTO admin_health_history VALUES (?,?,?,?,?,?)").run(hour,at,1,0,4,null);
 const x=await healthHistory(adapter,7,at);assert.equal(x.samples,1);assert.equal(x.trackerAvailability,0);assert.equal(x.failed.length,1);assert.equal(x.subscribers.length,1);assert.ok(x.expectedHours>1);
});
test("billing overrides are independent of Stripe entitlement truth and expire",async()=>{
 const {db,adapter}=database(),at=Date.now();
 db.exec("INSERT INTO customers VALUES ('u','cus_Fixture',1); INSERT INTO entitlements VALUES ('u',1,'active',1)");
 const add=()=>db.prepare("INSERT INTO sessions VALUES (?,?,?)").run("token","u",at+300000);
 db.prepare("UPDATE entitlements SET checked_at=? WHERE uid='u'").run(at);add();
 assert.equal((await subscriberSession(adapter,"token",at,300000)).uid,"u");
 await setPolicy(adapter,"owner",{uid:"u",kind:"suspended",days:2,reason:"Fixture"},at);
 assert.equal(await subscriberSession(adapter,"token",at,300000),null);add();assert.equal(await subscriberSession(adapter,"token",at,300000),null);
 await setPolicy(adapter,"owner",{uid:"u",kind:"complimentary",days:1,reason:"Fixture"},at);
 db.prepare("UPDATE entitlements SET active=0 WHERE uid='u'").run();add();
 assert.equal((await subscriberSession(adapter,"token",at,300000)).uid,"u");
 assert.equal(await accessPolicy(adapter,"u",at+86400001),null);
 assert.equal(await subscriberSession(adapter,"token",at+86400001,300000),null);
 await setPolicy(adapter,"owner",{uid:"u",kind:"clear"},at);
 assert.equal(await accessPolicy(adapter,"u",at),null);
 assert.equal(db.prepare("SELECT active FROM entitlements WHERE uid='u'").get().active,0);
 await assert.rejects(setPolicy(adapter,"owner",{uid:"unlinked",kind:"complimentary",days:1,reason:"Fixture"}));
});
test("delegate role changes never modify protected owners",async()=>{
 assert.equal(await delegated(undefined,"non-admin"),false);
 const {adapter}=database();await changeDelegate(adapter,"actor",["owner"],{action:"grant-admin",uid:"delegate"});
 assert.equal(await delegated(adapter,"delegate"),true);
 await assert.rejects(changeDelegate(adapter,"actor",["owner"],{action:"revoke-admin",uid:"owner"}));
 await changeDelegate(adapter,"actor",["owner"],{action:"revoke-admin",uid:"delegate"});assert.equal(await delegated(adapter,"delegate"),false);
});
test("custom questions are drafted, published, archived, restored and scheduled safely",async()=>{
 const {adapter}=database(),source={tradingQuestions:[{id:"q",title:"Original",topic:"Probability",difficulty:"Medium",prompt:"Question",answer:{value:1,display:"1",tolerance:.01},hints:[],solution:["One."]}]};
 const env={BILLING_DB:adapter,ASSETS:{fetch:async()=>Response.json(source)}};
 const question={title:"New",topic:"Probability",difficulty:"Easy",prompt:"Expected value?",answer:{value:1,display:"1",tolerance:.01},hints:[],solution:["One."]};
 const {id}=await mutate(env,"actor",{action:"create-question",question});
 assert.equal((await contentAsset(env,"trading")).tradingQuestions.length,1);
 assert.equal((await contentList(env,"trading","New")).rows[0].state,"draft");
 await mutate(env,"actor",{action:"publish-question",bank:"trading",id});assert.equal((await contentAsset(env,"trading")).tradingQuestions.length,2);
 await mutate(env,"actor",{action:"archive-question",bank:"trading",id});assert.equal((await contentAsset(env,"trading")).tradingQuestions.length,1);
 await mutate(env,"actor",{action:"restore-question",bank:"trading",id});assert.equal((await contentAsset(env,"trading")).tradingQuestions.length,2);
 await mutate(env,"actor",{action:"draft",bank:"trading",id:"q",patch:{title:"Scheduled"}});
 const due=Date.now()+120000;await mutate(env,"actor",{action:"schedule-publication",id:1,due});
 assert.equal((await publishScheduled(env,due-1)).processed,0);
 assert.equal((await contentAsset(env,"trading")).tradingQuestions[0].title,"Original");
 assert.equal((await publishScheduled(env,due+1)).processed,1);
 assert.equal((await contentAsset(env,"trading")).tradingQuestions[0].title,"Scheduled");
});
test("promotion creation is product-scoped; every active Stripe code is listed and can be disabled",async()=>{
 const product="orbitrading_premium",price={id:"price_Fixture",product,active:true,livemode:false,currency:"gbp",unit_amount:999,recurring:{interval:"month",interval_count:1}};
 const promo={id:"promo_Fixture",code:"HALF",active:true,livemode:false,coupon:{percent_off:50,duration:"once",metadata:{orbi_product:product}},metadata:{orbi_product:product}};
 const external={id:"promo_External",code:"RV50",active:true,livemode:false,max_redemptions:1,times_redeemed:0,restrictions:{first_time_transaction:true},coupon:{id:"yErb5csH",percent_off:50,duration:"once",metadata:{}},metadata:{}};
 const live={...external,id:"promo_Live",livemode:true};
 const calls=[],listed=[],list=async path=>{if(path.startsWith("prices/"))return price;if(path==="promotion_codes/promo_Fixture")return promo;if(path==="promotion_codes/promo_External")return external;if(path==="promotion_codes/promo_Live")return live;if(path.startsWith("promotion_codes?")){listed.push(path);return {data:[promo,external],has_more:false};}throw Object.assign(Error("missing"),{billingReason:"resource_missing"});};
 const write=async(path,fields,key)=>{calls.push({path,fields,key});return path==="coupons"?{id:"coupon_fixture"}:{...(path.endsWith("promo_External")?external:promo),active:fields.active!=="false"};};
 const body={code:"half",percent:50,duration:"once",maxRedemptions:20,expiresDays:30};
 assert.throws(()=>promotionInput({...body,percent:101}));
 assert.equal((await createPromotion({list,write,price:price.id,mode:"test",body,key:"fixture",at:Date.UTC(2026,11,6)})).code,"HALF");
 assert.equal(calls[0].fields["applies_to[products][0]"],product);
 assert.equal(calls[1].fields.code,"HALF");
 const report=await promotionReport(list,price.id,"test");
 assert.deepEqual(report.codes.map(c=>[c.code,c.managed]),[["HALF",true],["RV50",false]]);
 assert.equal(report.codes[1].coupon.percent,50);assert.equal(report.codes[1].firstTime,true);
 assert.match(listed[0],/active=true/);
 assert.equal((await disablePromotion({list,write,price:price.id,mode:"test",id:"promo_External"})).active,false);
 assert.equal((await disablePromotion({list,write,price:price.id,mode:"test",id:"promo_Fixture"})).active,false);
 await assert.rejects(disablePromotion({list,write,price:price.id,mode:"test",id:"promo_Live"}),e=>e.status===404);
 await assert.rejects(disablePromotion({list,write,price:price.id,mode:"test",id:"not-a-promo"}),e=>e.status===400);
 const partial=await promotionReport(async path=>{if(path.startsWith("prices/"))return price;throw Object.assign(Error("Denied"),{billingReason:"permission_denied"});},price.id,"test");assert.equal(partial.price.amount,999);assert.match(partial.codesError,/Promotion codes: Read permission/);
 let regionalFields;const regional=await addRegionalPrice({list,write:async(_path,fields)=>{regionalFields=fields;return price;},price:price.id,mode:"test",body:{currency:"usd",amount:1299}});assert.equal(regional.amount,1299);assert.equal(regionalFields["currency_options[usd][unit_amount]"],"1299");
 await assert.rejects(addRegionalPrice({list,write,price:price.id,mode:"test",body:{currency:"gbp",amount:100}}),e=>e.status===409);
});
test("paid cohort reports use invoice evidence and separate payout totals",async()=>{
 const at=Date.UTC(2026,11,6),start=Math.floor(at/1000)-45*86400,price="price_Fixture";
 const sub={id:"sub_Fixture",customer:"cus_Fixture",status:"canceled",start_date:start,ended_at:at/1000-86400,items:{data:[{price:{id:price}}]}};
 const invoice={id:"in_Fixture",customer:sub.customer,parent:{subscription_details:{subscription:sub.id}},currency:"gbp",status_transitions:{paid_at:start},amount_paid:1000,total_taxes:[],customer_address:{country:"GB"}};
 const x=await paidCohorts(async path=>({data:path.startsWith("subscriptions?")?[sub]:path.startsWith("invoices?")?[invoice]:[{id:"po_Fixture",currency:"gbp",amount:500,status:"paid"}]}),price,30,at);
 assert.equal(x.opening,1);assert.equal(x.lost,1);assert.equal(x.churn,1);assert.equal(x.currencies[0].observedGrossPerCustomer,1000);assert.equal(x.currencies[0].paidPayouts,500);
});
test("essential emails include all active billing-linked subscribers without marketing consent",async()=>{
 const {db,adapter}=database(),env={BILLING_DB:adapter,STRIPE_MODE:"live",RESEND_API_KEY:"re_fixture"};
 db.exec("INSERT INTO customers VALUES ('one','cus_One',1),('two','cus_Two',1),('three','cus_Three',1); INSERT INTO entitlements VALUES ('one',1,'active',1),('two',1,'active',1),('three',0,'canceled',1)");
 await assert.rejects(campaignMutation(env,"owner",{action:"campaign-draft",subject:"Fixture",message:"Fixture only"}));
 await campaignMutation(env,"owner",{action:"campaign-draft",kind:"security",essential:true,subject:"Fixture service update",message:"Fixture only",attachments:[{filename:"notice.txt",content:"aGk="}]});
 assert.equal((await campaignReport(adapter)).eligible,2);
 await campaignMutation(env,"owner",{action:"campaign-queue",id:1});
 const sent=[];await dispatchCampaigns(env,Date.now(),async(_env,message)=>{sent.push(message);return "email_fixture";},async id=>({email:id+"@example.invalid"}));
 assert.equal(sent.length,2);assert.equal(sent[0].attachments[0].filename,"notice.txt");assert.equal(sent[0].headers,undefined);
 const result=await campaignReport(adapter);assert.equal(result.campaigns[0].sent,2);assert.equal(result.campaigns[0].state,"complete");
});

test("ranked analytics reports distinct returning participants",async()=>{
 const {adapter}=database(),x=await rankedAnalytics(adapter,30,Date.UTC(2026,11,6));assert.equal(x.participants,0);assert.equal(x.returning,0);assert.equal(x.days.length,30);
});

test("checkout cohort filters plans, deduplicates customers and distinguishes free checkout",async()=>{
 const at=Date.UTC(2026,11,6),price="price_Fixture",s={mode:"subscription",metadata:{orbi_price:price},created:at/1000};
 const data=[{...s,id:"cs_1",customer:"cus_A",status:"expired"},{...s,id:"cs_2",customer:"cus_A",status:"complete",payment_status:"no_payment_required",amount_total:0},{...s,id:"cs_3",customer:"cus_B",status:"complete",payment_status:"paid",amount_total:999},{...s,id:"cs_4",customer:"cus_C",status:"open"},{...s,id:"cs_5",customer:"cus_D",status:"expired"},{...s,id:"cs_other",metadata:{orbi_price:"price_Other"},status:"complete"}];
 const x=await checkoutCohort(async()=>({data,has_more:false}),price,30,at);
 assert.equal(x.created,5);assert.equal(x.completed,2);assert.equal(x.expired,2);assert.equal(x.open,1);assert.equal(x.resolvedConversion,.5);assert.equal(x.customers,4);assert.equal(x.customerConversion,.5);assert.equal(x.paidAtCheckout,1);assert.equal(x.noPaymentRequired,1);assert.equal(x.daily.at(-1).created,5);
 const anonymous=await checkoutCohort(async()=>({data:[{...s,id:"cs_anon",status:"complete"}]}),price,30,at);assert.equal(anonymous.customerConversion,null);
 const partial=await checkoutCohort(async()=>({data:[data[0]],has_more:true}),price,30,at);assert.equal(partial.partial,true);assert.equal(partial.resolvedConversion,null);
});

test("lesson theory revisions publish and roll back without replacing checks or IDs",async()=>{
 const {adapter}=database(),lesson={id:"counting",group:"prob",topic:"prob",difficulty:"Lesson",title:"Counting",desc:"Original",intro:"Count outcomes.",sections:[{h:"Rule",p:["Original theory"]}],examples:[],traps:[],tips:[]};
 const env={BILLING_DB:adapter,ASSETS:{fetch:async()=>Response.json({lessons:[lesson]})}};
 assert.throws(()=>validatePatch("lessons",{checks:[]}));
 assert.deepEqual(validatePatch("lessons",{sections:[{h:"Inequality",p:["$i<j$ and $j<k$."]}]}),{sections:[{h:"Inequality",p:["$i<j$ and $j<k$."]}]});
 assert.throws(()=>validatePatch("lessons",{sections:[{h:"Rule",p:["<script>bad</script>"]}]}));
 const patch={sections:[{h:"Rule",p:["Revised theory"]}],intro:"Revised introduction."};
 await mutate(env,"actor",{action:"draft",bank:"lessons",id:"counting",patch});
 assert.deepEqual(await publishedLessonOverrides(env),{});
 await mutate(env,"actor",{action:"publish",id:1});
 const published=await publishedLessonOverrides(env);
 assert.deepEqual(published.counting.patch,patch);
 assert.deepEqual(published.counting.original.sections,lesson.sections);
 assert.equal(Object.hasOwn(published.counting.patch,"checks"),false);
 await assert.rejects(mutate(env,"actor",{action:"archive-question",bank:"lessons",id:"counting"}));
 await mutate(env,"actor",{action:"rollback",id:1});
 assert.deepEqual(await publishedLessonOverrides(env),{});
});

test("practice presets validate activity-specific ranges and preserve default modes",async()=>{
 const {adapter}=database();
 assert.throws(()=>validatePracticePreset("seq",{count:1000}));
 assert.throws(()=>validatePracticePreset("mmt",{duration:61}));
 assert.throws(()=>validatePracticePreset("seq",{pen:0}));
 assert.throws(()=>validatePracticePreset("superday",{time:1}));
 await practiceMutation(adapter,"actor",{action:"practice-save",id:"seq",values:{count:15,time:30}});
 assert.deepEqual((await practicePresets(adapter)).seq,{count:15,time:30});
 await practiceMutation(adapter,"actor",{action:"practice-reset",id:"seq"});
 assert.equal(Object.hasOwn(await practicePresets(adapter),"seq"),false);
});

test("paid invoice country uses only a matching earlier completed checkout when address missing",async()=>{
 const at=Date.UTC(2026,11,6),paid=at/1000-3600,price="price_Fixture",sub={id:"sub_Country",customer:"cus_Country",status:"active",start_date:paid-100,items:{data:[{price:{id:price}}]}};
 const invoice={id:"in_Country",customer:sub.customer,parent:{subscription_details:{subscription:sub.id}},currency:"gbp",status_transitions:{paid_at:paid},amount_paid:999};
 const session={mode:"subscription",status:"complete",subscription:sub.id,customer:sub.customer,created:paid-100,customer_details:{address:{country:"GB"}}};
 const list=async path=>({data:path.startsWith("subscriptions?")?[sub]:path.startsWith("invoices?")?[invoice]:path.startsWith("checkout/sessions?")?[{...session,customer:"cus_Other",customer_details:{address:{country:"US"}}},session]:[]});
 const result=await paidCohorts(list,price,30,at);assert.deepEqual(result.countries,[{country:"GB",currency:"gbp",source:"Completed checkout",amount:999}]);
 const unknown=await paidCohorts(async path=>path.startsWith("checkout/sessions?")?{data:[{...session,created:paid+1}]}:list(path),price,30,at);assert.equal(unknown.countries[0].country,"Unknown");
 invoice.customer_address={country:"FR"};const preferred=await paidCohorts(list,price,30,at);assert.equal(preferred.countries[0].country,"FR");assert.equal(preferred.countries[0].source,"Invoice address");
});
test("infrastructure budgets default to editable non-enforcing thresholds",async()=>{const {adapter}=database();const s=await settings(adapter);assert.equal(s.d1ReadBudget,50000000);assert.equal(s.d1WriteBudget,250000);assert.equal(s.monthlyCostBudgetPence,2500);});

test("access override resolves exact billing email or UID and rejects ambiguous or incomplete lookup",async()=>{
 const {db,adapter}=database();db.exec("INSERT INTO customers VALUES ('first','cus_First',1),('second','cus_Second',1)");
 const never=async()=>{throw Error("UID lookup must not call Stripe");};
 assert.equal(await resolvePolicyAccount(adapter,never,"first"),"first");
 const email="fixture@example.invalid",match={id:"cus_First",email};
 const lookup=async path=>{const u=new URL("https://fixture.invalid/"+path);assert.equal(u.searchParams.get("email"),email);return {data:[match,{id:"cus_Second",email:"different@example.invalid"},{id:"cus_Unlinked",email}],has_more:false};};
 assert.equal(await resolvePolicyAccount(adapter,lookup,email),"first");
 await assert.rejects(resolvePolicyAccount(adapter,async()=>({data:[match,{id:"cus_Second",email}],has_more:false}),email),e=>e.status===409);
 await assert.rejects(resolvePolicyAccount(adapter,async()=>({data:[{id:"cus_Unlinked",email}],has_more:false}),email),e=>e.status===404);
 await assert.rejects(resolvePolicyAccount(adapter,async()=>({data:[match],has_more:true}),email),e=>e.status===409);
 await assert.rejects(resolvePolicyAccount(adapter,never,"not-linked"),e=>e.status===404);
 const uid=await resolvePolicyAccount(adapter,lookup,email);await setPolicy(adapter,"owner",{uid,kind:"complimentary",days:7,reason:"Fixture"});
 assert.equal((await accessPolicy(adapter,"first")).kind,"complimentary");
 assert.equal(await accessPolicy(adapter,"second"),null);
});

test("Firebase-only users can receive, use, suspend and clear complimentary access without a Stripe customer",async()=>{
 const {db,adapter}=database(),at=Date.now();
 const users=[{localId:"firebase-only",email:"new@example.invalid"},{localId:"other",email:"other@example.invalid"}];
 const lookup=async criteria=>users.filter(u=>criteria.localId?.includes(u.localId)||criteria.email?.some(e=>e.toLowerCase()===u.email));
 const uid=await resolveFirebasePolicyAccount(lookup,"new@example.invalid");
 assert.equal(uid,"firebase-only");
 assert.equal(await resolveFirebasePolicyAccount(lookup,uid),uid);
 await assert.rejects(resolveFirebasePolicyAccount(lookup,"missing"),e=>e.status===404);
 await assert.rejects(resolveFirebasePolicyAccount(lookup,"missing@example.invalid"),e=>e.status===404);
 await assert.rejects(resolveFirebasePolicyAccount(async criteria=>criteria.localId?[]:[users[0],{...users[0],localId:"duplicate"}],"new@example.invalid"),e=>e.status===409);
 await assert.rejects(resolveFirebasePolicyAccount(lookup,"new@example.invalid",true),e=>e.status===404);
 await assert.rejects(setPolicy(adapter,"owner",{uid,kind:"complimentary",days:7,reason:"Fixture"},at,"other"),e=>e.status===404);
 await setPolicy(adapter,"owner",{uid,kind:"complimentary",days:7,reason:"Fixture"},at,uid);
 assert.equal(db.prepare("SELECT COUNT(*) n FROM customers").get().n,0);
 db.prepare("INSERT INTO sessions VALUES (?,?,?)").run("newtoken",uid,at+300000);
 assert.equal((await subscriberSession(adapter,"newtoken",at,300000)).uid,uid);
 assert.equal(await subscriberSession(adapter,"newtoken",at+7*86400000,300000),null);
 await setPolicy(adapter,"owner",{uid,kind:"suspended",days:2,reason:"Fixture"},at,uid);
 assert.equal((await accessPolicy(adapter,uid,at)).kind,"suspended");
 assert.equal(await subscriberSession(adapter,"newtoken",at,300000),null);
 await setPolicy(adapter,"owner",{uid,kind:"clear"},at);
 assert.equal(await accessPolicy(adapter,uid,at),null);
 assert.equal(db.prepare("SELECT COUNT(*) n FROM customers").get().n,0);
});

 test("finance and funnel include both regional price IDs without double counting",async()=>{
 const at=Date.UTC(2026,11,6),ids=["price_GBP","price_INR"],subs=ids.map((id,i)=>({id:"sub_"+i,status:"active",start_date:at/1000-86400,items:{data:[{price:{id,currency:i?"inr":"gbp",unit_amount:i?20000:999,recurring:{interval:"month",interval_count:1}},quantity:1}]}}));
 const finance=await financeSnapshot(async path=>({data:path.startsWith("subscriptions?")?subs:[],has_more:false}),ids,30,at);
 assert.equal(finance.paid,2);assert.equal(finance.currencies.find(c=>c.currency==="inr").mrr,20000);
 const funnel=await checkoutCohort(async()=>({data:ids.map((id,i)=>({id:"cs_"+i,customer:"cus_"+i,status:"complete",payment_status:"paid",mode:"subscription",metadata:{orbi_price:id},created:at/1000})),has_more:false}),ids,30,at);
 assert.equal(funnel.completed,2);
 });

 test("country overrides are durable and preserve old price IDs for subscribers",async()=>{
 const {readMarkets,saveMarket,createMarketPrice,marketReport}=await import("../worker/admin-markets.mjs");
 const {checkoutRegion,checkoutPriceId,configuredPrices,subscriptionState}=await import("../worker/billing.mjs");
 const {adapter}=database(),env={BILLING_DB:adapter,STRIPE_MODE:"live",STRIPE_PRICE_ID:"price_GBP",STRIPE_INDIA_PRICE_ID:"price_INR"},defaults=new Set(["IN","US"]);
 const base={id:"price_GBP",product:"orbitrading_premium",active:true,livemode:true,type:"recurring",recurring:{interval:"month",interval_count:1,usage_type:"licensed"},billing_scheme:"per_unit",unit_amount:999,currency:"gbp",tax_behavior:"unspecified"};
 const next={...base,id:"price_INR2",currency:"inr",unit_amount:25000,tax_behavior:"inclusive"};
 const list=async path=>path==="prices/price_GBP"?base:path==="prices/price_INR2"?next:path.startsWith("products/")?{active:true,tax_code:"txcd_10103000"}:null;
 const initial=await readMarkets(env,defaults);assert.equal(initial.countries.IN.priceId,"price_INR");assert.equal(initial.countries.GB.mode,"direct");
 const body={country:"IN",mode:"managed",enabled:true,priceId:"price_INR2",complianceConfirmed:true};
 await assert.rejects(saveMarket(env,defaults,list,"owner",{...body,complianceConfirmed:false}));
 await assert.rejects(saveMarket(env,defaults,list,"owner",{...body,country:"RU"}));
 await assert.rejects(saveMarket(env,defaults,list,"owner",{...body,mode:"direct"}));
 await saveMarket(env,defaults,list,"owner",body);
 await saveMarket(env,defaults,list,"owner",{...body,country:"DE"});
 const state=await readMarkets(env,defaults),e={...env,BILLING_MARKETS:state};assert.equal(checkoutPriceId(e,{cf:{country:"IN"}}),"price_INR2");assert.equal(checkoutRegion(e,{cf:{country:"DE"}},{}),"managed");
 assert.equal(subscriptionState([{status:"active",items:{data:[{price:{id:"price_INR"}}]}}],configuredPrices(e)).active,true);
 await saveMarket(env,defaults,list,"owner",{country:"IN",mode:"managed",enabled:false});const disabled=await readMarkets(env,defaults);assert.equal(checkoutRegion({...env,BILLING_MARKETS:disabled},{cf:{country:"IN"}},{}),null);assert.ok(disabled.history.includes("price_INR2"));
 let fields;await createMarketPrice(env,list,async(_,f)=>{fields=f;return next;},{currency:"inr",amount:25000},"fixture");assert.equal(fields.tax_behavior,"inclusive");assert.equal(fields.product,"orbitrading_premium");
 const delegate=await marketReport({...env,BILLING_MARKETS:disabled},defaults,list,false);assert.equal(delegate.owner,false);assert.equal(delegate.prices,undefined);
 });

 test("a disabled market can save a replacement price without enabling checkout",async()=>{
 const {readMarkets,saveMarket}=await import("../worker/admin-markets.mjs");
 const {adapter}=database(),env={BILLING_DB:adapter,STRIPE_MODE:"live",STRIPE_PRICE_ID:"price_GBP",STRIPE_INDIA_PRICE_ID:"price_INR"},defaults=new Set(["IN"]);
 const base={id:"price_GBP",product:"orbitrading_premium",active:true,livemode:true,type:"recurring",recurring:{interval:"month",interval_count:1,usage_type:"licensed"},billing_scheme:"per_unit",unit_amount:999,currency:"gbp",tax_behavior:"unspecified"};
 const next={...base,id:"price_INRnew",currency:"inr",unit_amount:25000,tax_behavior:"inclusive"};
 const list=async path=>path==="prices/price_GBP"?base:path==="prices/price_INRnew"?next:path.startsWith("products/")?{active:true,tax_code:"txcd_10103000"}:null;
 const rule=await saveMarket(env,defaults,list,"owner",{country:"IN",mode:"managed",enabled:false,priceId:next.id,complianceConfirmed:true});assert.equal(rule.enabled,false);assert.equal(rule.priceId,next.id);
 const state=await readMarkets(env,defaults);assert.equal(state.countries.IN.enabled,false);assert.ok(state.history.includes("price_INR"));assert.ok(state.history.includes(next.id));
 });

test("regional periods select only enabled country prices and preserve historical entitlements",async()=>{
 const {readMarkets,saveMarket,createMarketPrice,priceMonths}=await import("../worker/admin-markets.mjs");
 const {checkoutPlanIds,checkoutSelection,configuredPrices,subscriptionState}=await import("../worker/billing.mjs");
 const {adapter}=database(),env={BILLING_DB:adapter,STRIPE_MODE:"live",STRIPE_PRICE_ID:"price_GBP",STRIPE_INDIA_PRICE_ID:"price_INR"},defaults=new Set(["IN"]);
 const base={id:"price_GBP",product:"orbitrading_premium",active:true,livemode:true,type:"recurring",recurring:{interval:"month",interval_count:1,usage_type:"licensed"},billing_scheme:"per_unit",unit_amount:999,currency:"gbp",tax_behavior:"inclusive"};
 const q={...base,id:"price_Quarter",unit_amount:2599,recurring:{...base.recurring,interval_count:3}},y={...base,id:"price_Year",unit_amount:7999,recurring:{...base.recurring,interval:"year"}};
 const list=async path=>[base,q,y].find(p=>path==="prices/"+p.id);
 const body={country:"GB",mode:"direct",countryEnabled:true,enabled:true,complianceConfirmed:true};
 assert.equal(priceMonths(q),3);assert.equal(priceMonths(y),12);
 await assert.rejects(saveMarket(env,defaults,list,"owner",{...body,months:12,priceId:q.id}));
 await saveMarket(env,defaults,list,"owner",{...body,months:3,priceId:q.id});
 await saveMarket(env,defaults,list,"owner",{...body,months:12,priceId:y.id});
 let e={...env,BILLING_MARKETS:await readMarkets(env,defaults)},req={cf:{country:"GB"}};
 assert.deepEqual(checkoutPlanIds(e,req).map(p=>p.months),[1,3,12]);
 assert.equal(checkoutSelection(e,req,{priceId:q.id}).months,3);
 assert.equal(checkoutSelection(e,{cf:{country:"IN"}},{priceId:q.id}),null);
 assert.equal(checkoutSelection(e,req,{priceId:"price_Unknown"}),null);
 await saveMarket(env,defaults,list,"owner",{...body,months:3,enabled:false,priceId:q.id});
 e={...env,BILLING_MARKETS:await readMarkets(env,defaults)};
 assert.equal(checkoutSelection(e,req,{priceId:q.id}),null);
 assert.ok(configuredPrices(e).includes(q.id));
 assert.equal(subscriptionState([{status:"active",items:{data:[{price:{id:q.id}}]}}],configuredPrices(e)).active,true);
 let fields;await createMarketPrice(env,list,async(_,v)=>{fields=v;return y;},{currency:"gbp",amount:7999,months:12},"fixture");
 assert.equal(fields["recurring[interval]"],"year");assert.equal(fields["recurring[interval_count]"],"1");
});

test("quarterly and annual recurring revenue is normalised by plan and excludes trials",async()=>{
 const at=Date.UTC(2026,11,8),prices=[
  {id:"price_M",currency:"gbp",unit_amount:999,recurring:{interval:"month",interval_count:1}},
  {id:"price_Q",currency:"gbp",unit_amount:2599,recurring:{interval:"month",interval_count:3}},
  {id:"price_Y",currency:"gbp",unit_amount:7999,recurring:{interval:"year",interval_count:1}}];
 const subs=prices.map((p,i)=>({id:"sub_"+i,status:"active",start_date:at/1000-86400,items:{data:[{price:p,quantity:1}]}}));
 subs.push({...subs[1],id:"sub_trial",status:"trialing"});
 const f=await financeSnapshot(async path=>({data:path.startsWith("subscriptions?")?subs:[],has_more:false}),prices.map(p=>p.id),30,at);
 assert.equal(f.paid,3);assert.equal(f.trials,1);
 assert.equal(f.plans.find(p=>p.priceId==="price_Q").mrr,2599/3);
 assert.equal(f.plans.find(p=>p.priceId==="price_Q").trials,1);
 assert.ok(Math.abs(f.plans.find(p=>p.priceId==="price_Y").mrr-7999/12)<1e-8);
 assert.ok(Math.abs(f.currencies[0].mrr-(999+2599/3+7999/12))<1e-8);
});
