// Sample one in ten listing requests, with no user ID, URL, search or payload.
const sources=new Set(["r2","memory","d1","turso","guarded","error"]);
export function trackDelivery(env,source,status,elapsed,random=Math.random){
  if(!env.TRACKER_PERFORMANCE||!sources.has(source)||!Number.isFinite(elapsed)||random()>=0.1)return;
  try{env.TRACKER_PERFORMANCE.writeDataPoint({indexes:["listing"],blobs:[source,String(status)],doubles:[Math.max(0,elapsed),10]});}
  catch{/* Telemetry must never delay or break delivery. */}
}
