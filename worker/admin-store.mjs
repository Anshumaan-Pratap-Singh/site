import {banks,readBank} from "./admin-data.mjs";
const now=()=>Date.now(),plain=(v,n)=>typeof v==="string"&&v.trim().length>0&&v.length<=n&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
export const defaults={checkoutPaused:false,trackerPaused:false,announcement:""};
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
export async function contentList(env,bank,q="",after=""){
 const x=await readBank(env.ASSETS,bank),data=x[banks[bank]],search=q.toLowerCase(),matches=data.filter(r=>r.id>after&&(!search||[r.id,r.title,r.topic].some(v=>String(v).toLowerCase().includes(search)))).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const rows=matches.slice(0,40),history=await stmt(env.BILLING_DB,"SELECT id,question_id,state,at FROM admin_revisions WHERE bank=? ORDER BY id DESC LIMIT 100",bank).all();
 return {total:data.length,rows:rows.map(({id,title,topic,difficulty})=>({id,title,topic,difficulty})),after:matches.length>40?rows.at(-1).id:null,history:history.results};
}
const fields={trading:["title","topic","difficulty","prompt","hints","solution","answer"],coding:["title","topic","difficulty","prompt","constraints","hints","editorial"]};
function editable(bank,row){return Object.fromEntries(fields[bank].filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]]));}
export function validatePatch(bank,p){
 if(!Object.hasOwn(fields,bank)||!p||typeof p!=="object"||Array.isArray(p)||!Object.keys(p).length||Object.keys(p).some(k=>!fields[bank].includes(k)))fail("Invalid editable fields");
 for(const [k,v] of Object.entries(p)){
  if(k==="hints"||k==="solution"){if(!Array.isArray(v)||v.length>30||v.some(s=>!plain(s,5000)||/<\/?[a-z!]/i.test(s)))fail("Invalid text list");}
  else if(k==="answer"){if(bank!=="trading"||!v||typeof v!=="object"||Object.keys(v).some(k=>!["value","display","tolerance"].includes(k))||!Number.isFinite(v.value)||!Number.isFinite(v.tolerance)||v.tolerance<0||!plain(v.display,500)||/<\/?[a-z!]/i.test(v.display))fail("Invalid numerical answer");}
  else if(!plain(v,k==="prompt"||k==="editorial"?12000:1000)||/<\/?[a-z!]/i.test(v))fail("Invalid text field");
 }
 if(JSON.stringify(p).length>20000)fail("Revision too large");return p;
}
export async function contentQuestion(env,bank,id){
 const x=await readBank(env.ASSETS,bank),row=x[banks[bank]].find(x=>x.id===id);if(!row)fail("Question not found",404);
 const r=await stmt(env.BILLING_DB,"SELECT id,patch,state,at FROM admin_revisions WHERE bank=? AND question_id=? ORDER BY id DESC LIMIT 20",bank,id).all(),live=r.results.find(x=>x.state==="published");
 return {id,fields:{...editable(bank,row),...(live?JSON.parse(live.patch):{})},history:r.results.map(({id,state,at})=>({id,state,at}))};
}
export async function contentAsset(env,bank){
 const original=await readBank(env.ASSETS,bank);
 try{const r=await stmt(env.BILLING_DB,"SELECT r.question_id,r.patch,r.original FROM admin_revisions r JOIN (SELECT question_id,MAX(id) id FROM admin_revisions WHERE bank=? AND state='published' GROUP BY question_id) latest ON r.id=latest.id",bank).all(),map=new Map(r.results.map(x=>[x.question_id,x]));
  original[banks[bank]]=original[banks[bank]].map(row=>{const rev=map.get(row.id);if(!rev)return row;try{const p=validatePatch(bank,JSON.parse(rev.patch)),base=JSON.parse(rev.original);if(Object.keys(p).some(k=>JSON.stringify(row[k])!==JSON.stringify(base[k])))return row;return {...row,...p};}catch{return row;}});
 }catch{/* Fall back to repository content. */}return original;
}
export async function mutate(env,actor,b){
 const db=env.BILLING_DB,action=b?.action;
 if(action==="settings"){
  const value=b.value;if(!value||typeof value!=="object"||Array.isArray(value)||!Object.keys(value).length||Object.keys(value).some(k=>!Object.hasOwn(defaults,k)||typeof value[k]!==typeof defaults[k])||String(value.announcement||"").length>500)fail("Invalid settings");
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
 if(action==="draft"){
  if(!Object.hasOwn(banks,b.bank)||!plain(b.id,160))fail("Invalid question");
  const edit=validatePatch(b.bank,b.patch),x=await readBank(env.ASSETS,b.bank),row=x[banks[b.bank]].find(x=>x.id===b.id);if(!row)fail("Question not found",404);
  // Retain previously published edits when creating the next revision.
  const previous=await stmt(db,"SELECT patch,original FROM admin_revisions WHERE bank=? AND question_id=? AND state='published' ORDER BY id DESC LIMIT 1",b.bank,b.id).first();
  let patch=edit;
  if(previous){const old=JSON.parse(previous.patch),base=JSON.parse(previous.original);if(Object.keys(old).some(k=>JSON.stringify(row[k])!==JSON.stringify(base[k])))fail("Repository content changed; roll back the conflicting revision before editing.",409);patch=validatePatch(b.bank,{...old,...edit});}
  await db.batch([stmt(db,"INSERT INTO admin_revisions(bank,question_id,patch,original,state,at) VALUES(?,?,?,?,?,?)",b.bank,b.id,JSON.stringify(patch),JSON.stringify(editable(b.bank,row)),"draft",now()),auditStmt(db,actor,action,b.bank+":"+b.id)]);return {ok:true};
 }
 if(action==="publish"||action==="rollback"){
  if(!Number.isSafeInteger(b.id)||b.id<1)fail("Invalid revision");
  const row=await stmt(db,"SELECT * FROM admin_revisions WHERE id=?",b.id).first(),before=action==="publish"?"draft":"published";if(!row||row.state!==before)fail("Revision changed",409);
  if(action==="publish"){const x=await readBank(env.ASSETS,row.bank),source=x[banks[row.bank]].find(q=>q.id===row.question_id),p=validatePatch(row.bank,JSON.parse(row.patch)),base=JSON.parse(row.original);if(!source||Object.keys(p).some(k=>JSON.stringify(source[k])!==JSON.stringify(base[k])))fail("Repository content changed; create a new draft.",409);}
  await db.batch([stmt(db,"UPDATE admin_revisions SET state=? WHERE id=? AND state=?",action==="publish"?"published":"retired",b.id,before),auditStmt(db,actor,action,row.bank+":"+row.question_id)]);return {ok:true};
 }
 fail("Unknown action",404);
}
export async function submitTicket(db,user,b){
 if(!plain(b?.subject,120)||!plain(b?.message,2000))fail("Enter a subject and message.");
 const at=now(),r=await stmt(db,"INSERT INTO admin_support(uid,email,subject,message,at,updated) SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM admin_support WHERE uid=? AND at>?)<3",user.uid,user.email||"",b.subject.trim(),b.message.trim(),at,at,user.uid,at-86400000).run();if(!r.meta?.changes)fail("Ticket limit reached; try again tomorrow.",429);return {ok:true};
}
