// Optional public profile details shown on the global leaderboards (9 Dec 2026).
// Only a university id from the fixed list is stored; users can clear it at any time.
import {UNIVERSITIES,university} from "./universities.mjs";
import {CRESTS} from "./university-crests.mjs";
const respond=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json","cache-control":"private, no-store","x-content-type-options":"nosniff"}});
const ready=new WeakMap();
// The Worker creates the table on first use (migration 0016 does the same for fresh databases).
export function ensureProfiles(db){
 if(!ready.has(db))ready.set(db,db.prepare("CREATE TABLE IF NOT EXISTS user_profiles (uid TEXT PRIMARY KEY, university TEXT, updated_at INTEGER NOT NULL)").bind().run().catch(e=>{ready.delete(db);throw e;}));
 return ready.get(db);
}
// crest: [width, height] of logos/universities/<id>.webp when one exists; otherwise the client shows the short name.
export const badge=id=>{const u=university(id);return u?{id:u.id,short:u.short,name:u.name,crest:CRESTS[u.id]||null}:null;};
export async function profile(req,env,user,action){
 const db=env.BILLING_DB;await ensureProfiles(db);
 if(action==="get"){
  const row=await db.prepare("SELECT university FROM user_profiles WHERE uid=?").bind(user.uid).first();
  return respond({university:badge(row?.university)?.id||null,options:UNIVERSITIES,crests:CRESTS});
 }
 if(action==="set"){
  if(Number(req.headers.get("content-length")||0)>512)return respond({error:"Request too large"},413);
  let body;try{body=JSON.parse((await req.text()).slice(0,513))}catch{return respond({error:"Invalid request"},400)}
  const id=body?.university??null;
  if(id!==null&&!university(id))return respond({error:"Choose a university from the list."},400);
  if(id===null)await db.prepare("DELETE FROM user_profiles WHERE uid=?").bind(user.uid).run();
  else await db.prepare("INSERT INTO user_profiles(uid,university,updated_at) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET university=excluded.university,updated_at=excluded.updated_at").bind(user.uid,id,Date.now()).run();
  return respond({ok:true,university:id});
 }
 return respond({error:"Unknown action"},404);
}
export async function forgetProfile(db,uid){
 try{await db.prepare("DELETE FROM user_profiles WHERE uid=?").bind(uid).run();}catch(e){if(!/no such table/i.test(String(e?.message)))throw e;}
}
