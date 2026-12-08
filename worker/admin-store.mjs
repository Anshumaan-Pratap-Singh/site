import {codingManifest,codingObject,codingBaseQuestion} from "./coding-bank.mjs";
import {banks,readBank} from "./admin-data.mjs";
const now=()=>Date.now(),plain=(v,n)=>typeof v==="string"&&v.trim().length>0&&v.length<=n&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
export const defaults={checkoutPaused:false,trackerPaused:false,rankedPaused:false,usagePaused:false,d1ReadBudget:50000000,d1WriteBudget:250000,monthlyCostBudgetPence:2500,announcement:""};
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const stmt=(db,sql,...args)=>db.prepare(sql).bind(...args);
export async function settings(db){
 try{const r=await stmt(db,"SELECT key,value FROM admin_settings").all(),out={...defaults};for(const x of r.results){if(Object.hasOwn(defaults,x.key)){const v=JSON.parse(x.value);if(typeof v===typeof defaults[x.key])out[x.key]=v;}}return {configured:true,...out};}catch{return {configured:false,...defaults};}
}
export function auditStmt(db,actor,action,target,outcome="ok"){return stmt(db,"INSERT INTO admin_audit(at,actor,action,target,outcome) VALUES(?,?,?,?,?)",now(),actor,action,target,outcome);}
export async function audit(db,actor,action,target,outcome){await auditStmt(db,actor,action,target,outcome).run();}
export async function operations(db){
 const [config,events,tickets]=await Promise.all([settings(db),stmt(db,"SELECT id,at,actor,action,target,outcome FROM admin_audit ORDER BY id DESC LIMIT 50").all(),stmt(db,"SELECT id,email,subject,message,state,at,updated FROM admin_support ORDER BY CASE WHEN state='open' THEN 0 ELSE 1 END,id DESC LIMIT 50").all()]);
 return {config,events:events.results,tickets:tickets.results};
}
export async function expenses(db,days=30){const since=new Date(now()-(days-1)*86400000).toISOString().slice(0,10);return (await stmt(db,"SELECT id,day,category,description,currency,amount FROM admin_expenses WHERE void=0 AND day>=? ORDER BY day DESC,id DESC LIMIT 200",since).all()).results;}
async function lifecycleRows(env,bank){
 const db=env.BILLING_DB,x=await readBank(env.ASSETS,bank),data=x[banks[bank]],extra=[],archives=new Set();
 try{
  const a=await stmt(db,"SELECT question_id FROM admin_question_archive WHERE bank=?",bank).all();for(const r of a.results)archives.add(r.question_id);
  if(bank==="trading"){const r=await stmt(db,"SELECT id,content,state FROM admin_questions ORDER BY id LIMIT 500").all();for(const q of r.results){try{const row=JSON.parse(q.content);if(row.id===q.id&&!data.some(x=>x.id===q.id))extra.push({...row,adminState:q.state});}catch{}}}
 }catch(e){if(!/no such table/i.test(String(e?.message)))throw e;}
 return {x,data:[...data,...extra],archives};
}
export async function contentList(env,bank,q="",after=""){
 const {data,archives}=await lifecycleRows(env,bank),search=q.toLowerCase(),matches=data.filter(r=>r.id>after&&(!search||[r.id,r.title,r.topic].some(v=>String(v).toLowerCase().includes(search)))).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const rows=matches.slice(0,40),history=await stmt(env.BILLING_DB,"SELECT id,question_id,state,at FROM admin_revisions WHERE bank=? ORDER BY id DESC LIMIT 100",bank).all();
 let queue=[];try{queue=(await stmt(env.BILLING_DB,"SELECT revision_id,due,state FROM admin_publish_queue WHERE revision_id IN (SELECT id FROM admin_revisions WHERE bank=?) ORDER BY due DESC LIMIT 100",bank).all()).results;}catch(e){if(!/no such table/i.test(String(e?.message)))throw e;}
 return {total:data.length,rows:rows.map(({id,title,topic,difficulty,adminState})=>({id,title,topic,difficulty,state:archives.has(id)?"archived":adminState||"published",custom:!!adminState})),after:matches.length>40?rows.at(-1).id:null,history:history.results.map(r=>({...r,scheduled:queue.find(q=>q.revision_id===r.id&&q.state==="scheduled")?.due||null,scheduleState:queue.find(q=>q.revision_id===r.id)?.state||null}))};
}
const fields={trading:["title","topic","difficulty","prompt","hints","solution","answer"],coding:["title","topic","difficulty","prompt","constraints","hints","editorial"],lessons:["title","desc","intro","sections","examples","traps","tips"]};
function editable(bank,row){return Object.fromEntries(fields[bank].filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]]));}
export function validatePatch(bank,p){
 if(!Object.hasOwn(fields,bank)||!p||typeof p!=="object"||Array.isArray(p)||!Object.keys(p).length||Object.keys(p).some(k=>!fields[bank].includes(k)))fail("Invalid editable fields");
 if(bank==="lessons"){
  // Reject actual HTML markup while retaining ordinary LaTeX inequalities (i<j).
  const safe=(v,n=6000)=>plain(v,n)&&!/<!--|<!doctype|<\?|<\/?[a-z][a-z0-9:-]*(?:\s[^<>]*)?\/?>/i.test(v);
  const list=(v,max=30)=>Array.isArray(v)&&v.length<=max&&v.every(x=>safe(x));
  const exact=(v,keys)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
  for(const [k,v] of Object.entries(p)){
   const valid=k==="sections"?Array.isArray(v)&&v.length>0&&v.length<=20&&v.every(x=>exact(x,["h","p"])&&safe(x.h,200)&&list(x.p,20)&&x.p.length>0):
    k==="examples"?Array.isArray(v)&&v.length<=20&&v.every(x=>exact(x,["t","q","a"])&&safe(x.t,200)&&safe(x.q)&&list(x.a,30)&&x.a.length>0):
    k==="tips"||k==="traps"?list(v):safe(v,k==="title"?200:k==="desc"?1000:12000);
   if(!valid)fail("Invalid lesson field: "+k);
  }
  if(JSON.stringify(p).length>20000)fail("Revision too large");
  return p;
 }
 for(const [k,v] of Object.entries(p)){
  if(k==="hints"||k==="solution"){if(!Array.isArray(v)||v.length>30||v.some(s=>!plain(s,5000)||/<\/?[a-z!]/i.test(s)))fail("Invalid text list");}
  else if(k==="answer"){if(bank!=="trading"||!v||typeof v!=="object"||Object.keys(v).some(k=>!["value","display","tolerance"].includes(k))||!Number.isFinite(v.value)||!Number.isFinite(v.tolerance)||v.tolerance<0||!plain(v.display,500)||/<\/?[a-z!]/i.test(v.display))fail("Invalid numerical answer");}
  else if(!plain(v,k==="prompt"||k==="editorial"?12000:1000)||/<\/?[a-z!]/i.test(v))fail("Invalid text field");
 }
 if(JSON.stringify(p).length>20000)fail("Revision too large");return p;
}
async function editableSource(env,bank,row){
 return bank==="coding"&&row.protected===true?codingBaseQuestion(env,row):row;
}
function mergePart(bank,content,revision){
 if(!revision)return content;
 try{
  const patch=validatePatch(bank,JSON.parse(revision.patch)),base=JSON.parse(revision.original);
  const fields=Object.keys(patch).filter(k=>Object.hasOwn(content,k));
  if(fields.some(k=>JSON.stringify(content[k])!==JSON.stringify(base[k])))return content;
  return {...content,...Object.fromEntries(fields.map(k=>[k,patch[k]]))};
 }catch{return content;}
}
export async function codingPart(env,version,id,part){
 const manifest=await codingManifest(env);
 if(manifest.bankVersion!==version)return {status:409};
 if(!Object.hasOwn(manifest.records,id))return {status:404};
 const rows=await stmt(env.BILLING_DB,`SELECT
    EXISTS(SELECT 1 FROM admin_question_archive WHERE bank='coding' AND question_id=?) AS archived,
    (SELECT json_object('patch',patch,'original',original) FROM admin_revisions
      WHERE bank='coding' AND question_id=? AND state='published' ORDER BY id DESC LIMIT 1) AS revision`,id,id)
   .first().catch(e=>{if(/no such table/i.test(String(e?.message)))return null;throw e;});
 if(rows?.archived)return {status:404};
 const content=await codingObject(env,manifest,id,part);
 if(!content)return {status:404};
 return {status:200,content:mergePart("coding",content,rows?.revision?JSON.parse(rows.revision):null)};
}
export async function contentQuestion(env,bank,id){
 const {data}=await lifecycleRows(env,bank),row=data.find(x=>x.id===id);if(!row)fail("Question not found",404);
 const r=await stmt(env.BILLING_DB,"SELECT id,patch,state,at FROM admin_revisions WHERE bank=? AND question_id=? ORDER BY id DESC LIMIT 20",bank,id).all(),live=r.results.find(x=>x.state==="published");
 return {id,fields:{...editable(bank,await editableSource(env,bank,row)),...(live?JSON.parse(live.patch):{})},history:r.results.map(({id,state,at})=>({id,state,at}))};
}
export async function contentAsset(env,bank){
 const {x:original,data,archives}=await lifecycleRows(env,bank);
 original[banks[bank]]=data.filter(q=>q.adminState!=="draft"&&!archives.has(q.id)).map(({adminState,...q})=>q);
 try{const r=await stmt(env.BILLING_DB,"SELECT r.question_id,r.patch,r.original FROM admin_revisions r JOIN (SELECT question_id,MAX(id) id FROM admin_revisions WHERE bank=? AND state='published' GROUP BY question_id) latest ON r.id=latest.id",bank).all(),map=new Map(r.results.map(x=>[x.question_id,x]));
  original[banks[bank]]=original[banks[bank]].map(row=>{const rev=map.get(row.id);if(!rev)return row;try{const p=validatePatch(bank,JSON.parse(rev.patch)),base=JSON.parse(rev.original);if(bank==="coding"&&row.protected===true)return mergePart(bank,row,rev);if(Object.keys(p).some(k=>JSON.stringify(row[k])!==JSON.stringify(base[k])))return row;return {...row,...p};}catch{return row;}});
 }catch{/* Fall back to repository content. */}return original;
}
export async function mutate(env,actor,b){
 const db=env.BILLING_DB,action=b?.action;
 if(action==="settings"){
  const value=b.value;if(!value||typeof value!=="object"||Array.isArray(value)||!Object.keys(value).length||Object.keys(value).some(k=>!Object.hasOwn(defaults,k)||typeof value[k]!==typeof defaults[k])||Object.entries(value).some(([k,v])=>typeof defaults[k]==="number"&&(!Number.isSafeInteger(v)||v<0||v>1000000000000))||String(value.announcement||"").length>500)fail("Invalid settings");
  await db.batch([...Object.entries(value).map(([k,v])=>stmt(db,"INSERT INTO admin_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",k,JSON.stringify(v))),auditStmt(db,actor,action,Object.keys(value).join(","))]);return {ok:true};
 }
 if(action==="expense-add"){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(b.day||"")||!Number.isFinite(Date.parse(b.day))||!plain(b.category,60)||!plain(b.description,200)||!["gbp","usd","eur","inr"].includes(b.currency)||!Number.isSafeInteger(b.amount)||b.amount<=0||b.amount>100000000)fail("Invalid expense");
  await db.batch([stmt(db,"INSERT INTO admin_expenses(day,category,description,currency,amount) VALUES(?,?,?,?,?)",b.day,b.category.trim(),b.description.trim(),b.currency,b.amount),auditStmt(db,actor,action,b.category.trim())]);return {ok:true};
 }
 if(action==="expense-void"||action==="ticket-state"){
  if(!Number.isSafeInteger(b.id)||b.id<1)fail("Invalid record");if(action==="ticket-state"&&!["open","resolved"].includes(b.state))fail("Invalid state");
  const command=action==="expense-void"?stmt(db,"UPDATE admin_expenses SET void=1 WHERE id=? AND void=0",b.id):stmt(db,"UPDATE admin_support SET state=?,updated=? WHERE id=?",b.state,now(),b.id);
  await db.batch([command,auditStmt(db,actor,action,String(b.id))]);return {ok:true};
 }
 if(action==="create-question"){
  const p=validatePatch("trading",b.question);
  if(!["title","topic","difficulty","prompt","answer","hints","solution"].every(k=>Object.hasOwn(p,k))||!["Easy","Medium","Hard"].includes(p.difficulty)||!["Probability","Brainteasers","Market Making / EV","Statistics","Math"].includes(p.topic)||!p.solution.length)fail("Complete the question, answer, topic, difficulty and solution");
  const id="admin-"+crypto.randomUUID(),row={id,source:"OrbiTrading",tags:[],...p};
  const result=await db.batch([stmt(db,"INSERT INTO admin_questions(id,content,state,at) SELECT ?,?,'draft',? WHERE (SELECT COUNT(*) FROM admin_questions)<500",id,JSON.stringify(row),now()),auditStmt(db,actor,action,id)]);
  if(!result[0]?.meta?.changes)fail("Custom question limit reached",409);return {ok:true,id};
 }
 if(["publish-question","archive-question","restore-question"].includes(action)){
  if(!["trading","coding"].includes(b.bank)||!plain(b.id,160))fail("Invalid question");
  const {data,archives}=await lifecycleRows(env,b.bank),row=data.find(q=>q.id===b.id);if(!row)fail("Question not found",404);
  if(action==="publish-question"){
   if(b.bank!=="trading"||row.adminState!=="draft")fail("Only a custom draft can be published",409);
   await db.batch([stmt(db,"UPDATE admin_questions SET state='published' WHERE id=? AND state='draft'",b.id),auditStmt(db,actor,action,b.id)]);return {ok:true};
  }
  if(row.adminState==="draft")fail("Publish or keep this question as a draft",409);
  if(action==="archive-question"&&data.filter(q=>q.adminState!=="draft"&&!archives.has(q.id)).length<=1)fail("At least one question must remain in this bank",409);
  const cmd=action==="archive-question"?stmt(db,"INSERT OR IGNORE INTO admin_question_archive(bank,question_id,at) VALUES(?,?,?)",b.bank,b.id,now()):stmt(db,"DELETE FROM admin_question_archive WHERE bank=? AND question_id=?",b.bank,b.id);
  await db.batch([cmd,auditStmt(db,actor,action,b.bank+":"+b.id)]);return {ok:true};
 }
 if(action==="schedule-publication"||action==="cancel-publication"){
  if(!Number.isSafeInteger(b.id)||b.id<1)fail("Invalid revision");
  const r=await stmt(db,"SELECT state FROM admin_revisions WHERE id=?",b.id).first();if(!r||r.state!=="draft")fail("Only a draft can be scheduled",409);
  if(action==="schedule-publication"){
   if(!Number.isSafeInteger(b.due)||b.due<now()+60000||b.due>now()+90*86400000)fail("Choose a future time within 90 days");
   await db.batch([stmt(db,"INSERT INTO admin_publish_queue(revision_id,due,actor,state,at) VALUES(?,?,?,'scheduled',?) ON CONFLICT(revision_id) DO UPDATE SET due=excluded.due,actor=excluded.actor,state='scheduled',at=excluded.at",b.id,b.due,actor,now()),auditStmt(db,actor,action,String(b.id))]);
  }else await db.batch([stmt(db,"UPDATE admin_publish_queue SET state='cancelled',at=? WHERE revision_id=? AND state='scheduled'",now(),b.id),auditStmt(db,actor,action,String(b.id))]);
  return {ok:true};
 }
 if(action==="draft"){
  if(!Object.hasOwn(banks,b.bank)||!plain(b.id,160))fail("Invalid question");
  const edit=validatePatch(b.bank,b.patch),{data}=await lifecycleRows(env,b.bank),candidate=data.find(x=>x.id===b.id);if(!candidate)fail("Question not found",404);
  const row=await editableSource(env,b.bank,candidate);
  // Retain previously published edits when creating the next revision.
  const previous=await stmt(db,"SELECT patch,original FROM admin_revisions WHERE bank=? AND question_id=? AND state='published' ORDER BY id DESC LIMIT 1",b.bank,b.id).first();
  let patch=edit;
  if(previous){const old=JSON.parse(previous.patch),base=JSON.parse(previous.original);if(Object.keys(old).some(k=>JSON.stringify(row[k])!==JSON.stringify(base[k])))fail("Repository content changed; roll back the conflicting revision before editing.",409);patch=validatePatch(b.bank,{...old,...edit});}
  await db.batch([stmt(db,"INSERT INTO admin_revisions(bank,question_id,patch,original,state,at) VALUES(?,?,?,?,?,?)",b.bank,b.id,JSON.stringify(patch),JSON.stringify(editable(b.bank,row)),"draft",now()),auditStmt(db,actor,action,b.bank+":"+b.id)]);return {ok:true};
 }
 if(action==="publish"||action==="rollback"){
  if(!Number.isSafeInteger(b.id)||b.id<1)fail("Invalid revision");
  const row=await stmt(db,"SELECT * FROM admin_revisions WHERE id=?",b.id).first(),before=action==="publish"?"draft":"published";if(!row||row.state!==before)fail("Revision changed",409);
  if(action==="publish"){const {data}=await lifecycleRows(env,row.bank),candidate=data.find(q=>q.id===row.question_id),source=candidate&&await editableSource(env,row.bank,candidate),p=validatePatch(row.bank,JSON.parse(row.patch)),base=JSON.parse(row.original);if(!source||Object.keys(p).some(k=>JSON.stringify(source[k])!==JSON.stringify(base[k])))fail("Repository content changed; create a new draft.",409);}
  const guard=b.scheduledDue==null?"":" AND EXISTS(SELECT 1 FROM admin_publish_queue WHERE revision_id=? AND state='scheduled' AND due=?)",args=b.scheduledDue==null?[]:[b.id,b.scheduledDue];
  const result=await db.batch([stmt(db,"UPDATE admin_revisions SET state=? WHERE id=? AND state=?"+guard,action==="publish"?"published":"retired",b.id,before,...args),auditStmt(db,actor,action,row.bank+":"+row.question_id)]);
  if(!result[0]?.meta?.changes)fail("Revision or schedule changed",409);return {ok:true};
 }
 fail("Unknown action",404);
}
export async function submitTicket(db,user,b){
 if(!plain(b?.subject,120)||!plain(b?.message,2000))fail("Enter a subject and message.");
 const at=now(),r=await stmt(db,"INSERT INTO admin_support(uid,email,subject,message,at,updated) SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM admin_support WHERE uid=? AND at>?)<3",user.uid,user.email||"",b.subject.trim(),b.message.trim(),at,at,user.uid,at-86400000).run();if(!r.meta?.changes)fail("Ticket limit reached; try again tomorrow.",429);return {ok:true};
}

export async function publishScheduled(env,at=Date.now()){
 const db=env.BILLING_DB,r=await stmt(db,"SELECT revision_id,actor,due FROM admin_publish_queue WHERE state='scheduled' AND due<=? ORDER BY due LIMIT 20",at).all();
 for(const q of r.results){
  const current=await stmt(db,"SELECT state FROM admin_revisions WHERE id=?",q.revision_id).first();
  let state=current?.state==="published"?"published":"failed";
  if(current?.state==="draft"){
   const still=await stmt(db,"SELECT state,due FROM admin_publish_queue WHERE revision_id=?",q.revision_id).first();
   if(still?.state!=="scheduled"||still.due!==q.due)continue;
   try{await mutate(env,q.actor,{action:"publish",id:q.revision_id,scheduledDue:q.due});state="published";}catch{}
  }
  await db.batch([stmt(db,"UPDATE admin_publish_queue SET state=?,at=? WHERE revision_id=? AND state='scheduled' AND due=?",state,at,q.revision_id,q.due),auditStmt(db,q.actor,"scheduled-publication",String(q.revision_id),state)]);
 }
 return {processed:r.results.length};
}

export async function publishedLessonOverrides(env){
 // No catalogue load or large response when there are no published edits.
 const rows=(await stmt(env.BILLING_DB,"SELECT r.question_id,r.patch,r.original FROM admin_revisions r JOIN (SELECT question_id,MAX(id) id FROM admin_revisions WHERE bank='lessons' AND state='published' GROUP BY question_id) latest ON r.id=latest.id LIMIT 100").all()).results;
 if(!rows.length)return {};
 const source=await readBank(env.ASSETS,"lessons"),lookup=new Map(source.lessons.map(l=>[l.id,l])),out=Object.create(null);
 for(const r of rows){
  const base=lookup.get(r.question_id);if(!base)continue;
  try{
   const patch=validatePatch("lessons",JSON.parse(r.patch)),original=JSON.parse(r.original);
   if(Object.keys(patch).some(k=>JSON.stringify(base[k])!==JSON.stringify(original[k])))continue;
   out[r.question_id]={patch,original:Object.fromEntries(Object.keys(patch).map(k=>[k,original[k]]))};
  }catch{/* Invalid or stale revisions are not delivered. */}
 }
 return out;
}
