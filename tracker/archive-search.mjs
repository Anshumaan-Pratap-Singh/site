// Bounded, private R2 cache of exact substring-matching observation IDs.
// No raw query, account identifier, user data or saved-list membership is stored.
// A revision check in the final listing SQL prevents stale candidate lists from
// excluding new or modified observations. No FTS virtual tables: D1 exports
// and the existing Turso recovery transfer must stay compatible.
const limit=2000, maxBytes=80000, maxAge=86400000;
export async function archiveCandidates(db,bucket,words,mayBuild,now=Date.now()){
 if(!bucket?.get||!bucket?.put||!words.length)return null;
 try{
  const rev=(await db.prepare("SELECT value FROM scheduler WHERE key='archive-search-revision'").bind().first())?.value;
  if(!Number.isSafeInteger(rev))return null;
  const query=JSON.stringify([...new Set(words)].sort());
  const hash=[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(query)))].map(x=>x.toString(16).padStart(2,"0")).join("");
  const key="archive/search-v1/"+hash.slice(0,2)+".json";
  const valid=entry=>entry?.hash===hash&&entry.revision===rev&&Number.isFinite(entry.at)&&now>=entry.at&&now-entry.at<maxAge&&Array.isArray(entry.ids)&&entry.ids.length<=limit&&entry.ids.every(x=>typeof x==="string")&&JSON.stringify(entry.ids).length<=maxBytes;
  try{const object=await bucket.get(key),entry=object?await object.json():null;if(valid(entry))return entry;}catch{}
  // Common first pages often stop early using opportunity_created_cursor; only
  // build a candidate index on later pages, when its cost is amortised.
  if(!mayBuild)return null;
  const result=await db.prepare(`SELECT DISTINCT opportunity AS id FROM observation find WHERE NOT EXISTS(
   SELECT 1 FROM json_each(?) word WHERE instr(lower(find.payload),word.value)=0) LIMIT ${limit+1}`).bind(query).all();
  const entry={hash,revision:rev,at:now,ids:result.results.map(x=>x.id)};
  if(!valid(entry))return null;
  const current=(await db.prepare("SELECT value FROM scheduler WHERE key='archive-search-revision'").bind().first())?.value;
  if(current!==rev)return null;
  try{await bucket.put(key,JSON.stringify(entry),{httpMetadata:{contentType:"application/json",cacheControl:"private, no-store"}});}catch{}
  return entry;
 }catch{return null;}
}
