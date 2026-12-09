// Server-scored daily benchmark. Never accepts a client-provided score.
import {ensureProfiles,badge} from "./profile.mjs";
const DAY=86400000, LIMIT=60000, N=20;
const respond=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json","cache-control":"private, no-store","x-content-type-options":"nosniff"}});
const random=(min,max)=>min+crypto.getRandomValues(new Uint32Array(1))[0]%(max-min+1);
export function questions(){const result=[];for(let i=0;i<N;i++){const kind=i%4;let a,b;if(kind===0){a=random(11,99);b=random(11,99);result.push({text:a+" + "+b,answer:a+b});}else if(kind===1){a=random(30,120);b=random(11,a-1);result.push({text:a+" − "+b,answer:a-b});}else if(kind===2){a=random(6,19);b=random(6,19);result.push({text:a+" × "+b,answer:a*b});}else{a=random(6,19);b=random(6,19);result.push({text:(a*b)+" ÷ "+b,answer:a});}}return result;}
export function grade(q,a){if(!Array.isArray(a)||a.length!==q.length||a.some(x=>x!==null&&(!Number.isSafeInteger(x)||Math.abs(x)>1000000)))return null;let correct=0,wrong=0;for(let i=0;i<q.length;i++){if(a[i]===null)continue;if(a[i]===q[i].answer)correct++;else wrong++;}return {correct,wrong,skipped:q.length-correct-wrong,score:correct-wrong};}
function remaining(attempt,at){
 return attempt&&!attempt.deleted&&attempt.submitted_at==null
  ? Math.max(0,Math.min(LIMIT,attempt.started_at+LIMIT-at)) : 0;
}
function challenge(day,alias,remainingMs,qs){
 return respond({day,alias,remainingMs,questions:qs.map(x=>x.text)});
}
export async function leaderboard(req,env,user,action){
 if(env.RANKINGS_ENABLED!=="true")return respond({error:"Ranked challenges are not yet enabled."},503);
 const db=env.BILLING_DB,now=Date.now(),day=Math.floor(now/DAY),q=(sql,...values)=>db.prepare(sql).bind(...values);
 if(action==="delete"){await q("DELETE FROM ranked_attempts WHERE uid=? AND day<?",user.uid,day).run();await q("UPDATE ranked_attempts SET alias='',score=NULL,correct=NULL,wrong=NULL,elapsed_ms=NULL,submitted_at=NULL,questions='[]',deleted=1 WHERE uid=? AND day=?",user.uid,day).run();return respond({ok:true});}
 if(action==="list"){
  await ensureProfiles(db);
  const {results:list}=await q("SELECT r.alias,r.score,r.correct,r.wrong,r.elapsed_ms,p.university FROM ranked_attempts r LEFT JOIN user_profiles p ON p.uid=r.uid WHERE r.day=? AND r.submitted_at IS NOT NULL AND r.deleted=0 ORDER BY r.score DESC,r.elapsed_ms ASC,r.alias ASC LIMIT 100",day).all();
  // Only the badge text and full name leave the Worker, never the uid.
  const results=list.map(({university,...row})=>({...row,university:badge(university)}));
  const mine=await q("SELECT alias,score,correct,wrong,elapsed_ms,submitted_at,started_at,deleted FROM ranked_attempts WHERE uid=? AND day=?",user.uid,day).first();
  let canResume=remaining(mine,now)>0;
  if(!canResume&&now%DAY<LIMIT){
   const prior=await q("SELECT started_at,submitted_at,deleted FROM ranked_attempts WHERE uid=? AND day=?",user.uid,day-1).first();
   canResume=remaining(prior,now)>0;
  }
  return respond({day,rows:results,mine:mine||null,canResume});
 }
 if(action==="resume"){
  const attempt=await q("SELECT day,alias,started_at,questions FROM ranked_attempts WHERE uid=? AND day IN (?,?) AND started_at>? AND submitted_at IS NULL AND deleted=0 ORDER BY day DESC LIMIT 1",user.uid,day,day-1,now-LIMIT).first();
  const left=remaining(attempt,Date.now());
  if(!left)return respond({error:"No ranked attempt is still open."},409);
  return challenge(attempt.day,attempt.alias,left,JSON.parse(attempt.questions));
 }
 if(action==="start"){
  let consent;try{consent=await req.json()}catch{return respond({error:"Consent required"},400)}
  if(consent?.consent!==true)return respond({error:"Consent required"},400);
  await q("DELETE FROM ranked_attempts WHERE day<?",day-90).run();
  const existing=await q("SELECT started_at FROM ranked_attempts WHERE uid=? AND day=?",user.uid,day).first();if(existing)return respond({error:"Today's ranked attempt has already started. The next challenge opens at midnight UTC."},409);
  const qs=questions(),alias="Trader-"+crypto.randomUUID().slice(0,8);
  const r=await q("INSERT OR IGNORE INTO ranked_attempts(uid,day,alias,started_at,questions) VALUES(?,?,?,?,?)",user.uid,day,alias,now,JSON.stringify(qs)).run();
  if(!r.meta.changes)return respond({error:"Today's attempt already exists."},409);
  return challenge(day,alias,Math.max(0,now+LIMIT-Date.now()),qs);
 }
 if(action==="submit"){
  if(Number(req.headers.get("content-length")||0)>4096)return respond({error:"Submission too large"},413);
  const reader=req.body?.getReader();if(!reader)return respond({error:"Invalid submission"},400);const buffer=new Uint8Array(4096);let size=0;while(true){const {done,value}=await reader.read();if(done)break;if(size+value.byteLength>4096){await reader.cancel();return respond({error:"Submission too large"},413)}buffer.set(value,size);size+=value.byteLength;}const body=new TextDecoder().decode(buffer.subarray(0,size));if(body.length>4096)return respond({error:"Submission too large"},413);
  let input;try{input=JSON.parse(body)}catch{return respond({error:"Invalid submission"},400)}
  if(!input||typeof input!=="object"||Array.isArray(input)||(input.day!==day&&input.day!==day-1))return respond({error:"Invalid challenge date"},400);
  const row=await q("SELECT questions,started_at,submitted_at,deleted FROM ranked_attempts WHERE uid=? AND day=?",user.uid,input.day).first();
  if(!row||row.deleted||row.submitted_at!=null)return respond({error:"No open attempt"},409);
  const elapsed=now-row.started_at;if(elapsed<0||elapsed>LIMIT+5000)return respond({error:"Time expired"},409);
  const result=grade(JSON.parse(row.questions),input.answers);if(!result)return respond({error:"Invalid answers"},400);
  const r=await q("UPDATE ranked_attempts SET score=?,correct=?,wrong=?,elapsed_ms=?,submitted_at=?,questions='[]' WHERE uid=? AND day=? AND submitted_at IS NULL AND deleted=0",result.score,result.correct,result.wrong,elapsed,now,user.uid,input.day).run();
  if(!r.meta.changes)return respond({error:"Already submitted"},409);return respond({...result,elapsedMs:elapsed});
 }
 return respond({error:"Unknown action"},404);
}
