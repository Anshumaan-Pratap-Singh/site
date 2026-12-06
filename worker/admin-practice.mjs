import {auditStmt} from "./admin-store.mjs";
export const catalogue=[{"id":"mmt","name":"Mental Math Trainer","fields":{"duration":{"label":"Duration (seconds)","choices":[60,120,180,360,600]}}},{"id":"seq","name":"Sequence Trainer","fields":{"count":{"label":"Questions","min":5,"max":50},"time":{"label":"Seconds per question","min":5,"max":90}}},{"id":"frac","name":"80-in-8 practice","fields":{"count":{"label":"Questions","min":10,"max":100},"mins":{"label":"Time limit (minutes)","min":1,"max":15}}},{"id":"prob","name":"Probability Trainer","fields":{"count":{"label":"Questions","min":5,"max":40},"time":{"label":"Seconds per question","min":10,"max":180}}},{"id":"bto","name":"Beat the Odds","fields":{"count":{"label":"Questions","min":5,"max":40},"time":{"label":"Seconds per question","min":20,"max":180}}},{"id":"likelihood","name":"Likelihood List","fields":{"count":{"label":"Rankings","min":3,"max":20},"time":{"label":"Seconds per ranking","min":30,"max":180}}},{"id":"intervals","name":"Intervals","fields":{"count":{"label":"Questions","min":5,"max":40},"time":{"label":"Seconds per question","min":20,"max":120}}},{"id":"orderbook","name":"Orderbooks","fields":{"count":{"label":"Questions","min":5,"max":40}}},{"id":"trading","name":"Trading Game","fields":{"n":{"label":"Cards in hand","min":3,"max":6},"rounds":{"label":"Rounds","min":1,"max":8},"time":{"label":"Seconds per card","min":8,"max":90},"bots":{"label":"Traders","min":2,"max":6},"size":{"label":"Lot size","min":1,"max":10},"limit":{"label":"Position limit","min":2,"max":40}}},{"id":"dice","name":"Market Making Dice","fields":{"n":{"label":"Dice","min":2,"max":6},"rounds":{"label":"Rounds","min":1,"max":8},"time":{"label":"Seconds per quote","min":6,"max":60}}},{"id":"events","name":"Event Contracts","fields":{"news":{"label":"Headlines per round","min":2,"max":8},"rounds":{"label":"Rounds","min":1,"max":8},"time":{"label":"Seconds per quote","min":6,"max":60}}},{"id":"etf","name":"ETF Arbitrage","fields":{"duration":{"label":"Duration (seconds)","min":30,"max":300},"units":{"label":"Units per trade","min":1,"max":100}}},{"id":"cards","name":"Card Game","fields":{"n":{"label":"Cards in contract","min":3,"max":8},"time":{"label":"Seconds per card","min":4,"max":30}}},{"id":"board","name":"Betting Board","fields":{"markets":{"label":"Markets","min":4,"max":20},"time":{"label":"Seconds per market","min":5,"max":40},"budget":{"label":"Budget per market ($)","min":100,"max":10000}}},{"id":"fermi","name":"Fermi Estimation","fields":{"rounds":{"label":"Questions","min":3,"max":20},"time":{"label":"Seconds per question","min":20,"max":180}}},{"id":"hilo","name":"Higher or Lower","fields":{"bankroll":{"label":"Starting bankroll ($)","min":100,"max":100000},"cards":{"label":"Cards","min":10,"max":50}}},{"id":"cardmarket","name":"Market of Cards","fields":{"center":{"label":"Centre cards","min":2,"max":5},"time":{"label":"Seconds per phase","min":8,"max":60},"limit":{"label":"Position limit","min":2,"max":10}}},{"id":"oddsbet","name":"Odds Betting","fields":{"bets":{"label":"Bets","min":5,"max":40},"bankroll":{"label":"Starting bankroll ($)","min":100,"max":100000}}}];

const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const stmt=(db,sql,...args)=>db.prepare(sql).bind(...args),key=id=>"practice:"+id;
export function validatePracticePreset(id,values){
 const def=catalogue.find(x=>x.id===id);
 if(!def||!values||typeof values!=="object"||Array.isArray(values)||!Object.keys(values).length)fail("Choose a supported practice activity and at least one field");
 for(const [k,v] of Object.entries(values)){
  if(!Object.hasOwn(def.fields,k)||!Number.isSafeInteger(v))fail("Unsupported practice setting");
  const f=def.fields[k];
  if(f.choices?!f.choices.includes(v):v<f.min||v>f.max)fail("Value outside supported practice range");
 }
 return values;
}
export async function practicePresets(db){
 const rows=(await stmt(db,"SELECT key,value FROM admin_settings WHERE key LIKE 'practice:%' LIMIT 100").all()).results,out=Object.create(null);
 for(const r of rows){
  const id=r.key.slice("practice:".length);
  try{out[id]=validatePracticePreset(id,JSON.parse(r.value));}catch{}
 }
 return out;
}
export async function practiceMutation(db,actor,body){
 if(!catalogue.some(x=>x.id===body.id))fail("Unknown practice activity");
 const cmd=body.action==="practice-reset"?stmt(db,"DELETE FROM admin_settings WHERE key=?",key(body.id)):
 stmt(db,"INSERT INTO admin_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",key(body.id),JSON.stringify(validatePracticePreset(body.id,body.values)));
 await db.batch([cmd,auditStmt(db,actor,body.action,body.id)]);return {ok:true};
}
