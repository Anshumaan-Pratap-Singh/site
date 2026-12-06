// Optional read-only Cloudflare telemetry. Never use the deployment token.
// Queries are independent: a dataset unavailable on Free does not break others.
const cache=new Map(), pending=new Map(), TTL=300000, DAY=86400000;
const number=n=>Number.isFinite(n)&&n>=0?n:0;
const total=(rows,key)=>rows.reduce((n,row)=>n+number(row.sum?.[key]),0);
export async function infrastructure(env,fetcher=fetch,at=Date.now()){
  const account=env.CF_ANALYTICS_ACCOUNT_ID,token=env.CF_ANALYTICS_TOKEN;
  const missingSecrets=[["CF_ANALYTICS_TOKEN",typeof token==="string"&&!!token],["CF_ANALYTICS_ACCOUNT_ID",/^[a-f0-9]{32}$/i.test(account||"")]].filter(([,v])=>!v).map(([k])=>k);
  const windowStart=Math.floor(at/DAY)*DAY;
  if(!/^[a-f0-9]{32}$/i.test(account||"")||typeof token!=="string"||!token)return {at,windowStart,configured:false,missingSecrets};
  const cacheKey=account+":"+windowStart;
  const hit=cache.get(cacheKey);if(hit&&at-hit.at<TTL&&at>=hit.at)return hit;
  if(pending.has(cacheKey))return pending.get(cacheKey);
  const request=async(path,body)=>{
    const response=await fetcher("https://api.cloudflare.com/client/v4"+path,{
      method:body?"POST":"GET",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
      ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(8000)
    });
    if(!response.ok)throw Error(response.status===401||response.status===403?"token lacks permission (HTTP "+response.status+")":"HTTP "+response.status);
    const payload=await response.json();
    if(payload.success===false||payload.errors?.length)throw Error(String(payload.errors?.[0]?.message||"request rejected").slice(0,160));
    return payload;
  };
  const since=new Date(windowStart).toISOString(),until=new Date(at).toISOString();
  const rest=async(path,params)=>{
    const result=await request("/accounts/"+account+"/d1/insights/"+path+"?"+new URLSearchParams({since,until,...params}));
    if(!Array.isArray(result.result))throw Error("invalid analytics");
    return result.result;
  };
  const graphql=async(node,fields)=>{
    const query=`query {viewer {accounts(filter:{accountTag:"${account}"}){${node}(limit:100,filter:{datetime_geq:"${since}",datetime_leq:"${until}"}){sum{${fields}}}}}}`;
    const result=await request("/graphql",{query});
    const rows=result.data?.viewer?.accounts?.[0]?.[node];
    if(!Array.isArray(rows))throw Error("invalid analytics");
    return rows;
  };
  const delivery=async()=>{
    const from=since.slice(0,19).replace("T"," "),to=until.slice(0,19).replace("T"," ");
    const sql=`SELECT blob1 AS source, SUM(_sample_interval * double2) AS requests,
      SUM(_sample_interval * double2 * double1) / SUM(_sample_interval * double2) AS average_ms
      FROM orbitrading_tracker_delivery_v1
      WHERE index1='listing' AND timestamp >= toDateTime('${from}') AND timestamp < toDateTime('${to}')
      GROUP BY source FORMAT JSON`;
    const response=await fetcher("https://api.cloudflare.com/client/v4/accounts/"+account+"/analytics_engine/sql",{
      method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"text/plain"},body:sql,signal:AbortSignal.timeout(8000)
    });
    if(!response.ok)throw Error(response.status===401||response.status===403?"token lacks Analytics Engine read permission":"HTTP "+response.status);
    const data=await response.json();
    if(!Array.isArray(data.data))throw Error("invalid delivery analytics");
    const rows=data.data.filter(x=>["r2","memory","d1","guarded","error"].includes(x.source)).map(x=>({source:x.source,requests:number(Number(x.requests)),averageMs:number(Number(x.average_ms))}));
    const requests=rows.reduce((n,x)=>n+x.requests,0);
    const cached=rows.filter(x=>x.source==="r2"||x.source==="memory").reduce((n,x)=>n+x.requests,0);
    return {requests,cacheHitRate:requests?cached/requests:null,rows,sampled:true};
  };
  const usageByCategory=async()=>{
    const from=since.slice(0,19).replace("T"," "),to=until.slice(0,19).replace("T"," ");
    const sql=`SELECT blob1 AS category,SUM(_sample_interval*double1) AS reads,SUM(_sample_interval*double2) AS writes,SUM(_sample_interval*double3) AS statements
      FROM orbitrading_tracker_delivery_v1 WHERE index1='d1-usage' AND timestamp>=toDateTime('${from}') AND timestamp<toDateTime('${to}') GROUP BY category FORMAT JSON`;
    const response=await fetcher("https://api.cloudflare.com/client/v4/accounts/"+account+"/analytics_engine/sql",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"text/plain"},body:sql,signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw Error("Analytics Engine HTTP "+response.status);
    const data=await response.json();if(!Array.isArray(data.data))throw Error("invalid usage analytics");
    return data.data.filter(x=>["listings","report","admin","health","scheduler","queue","other"].includes(x.category)).map(x=>({category:x.category,reads:number(Number(x.reads)),writes:number(Number(x.writes)),statements:number(Number(x.statements))})).sort((a,b)=>b.reads-a.reads);
  };
  const load=(async()=>{
    const out={at,windowStart,configured:true,unavailable:[],problems:{}};
    const jobs=[
      ["d1",async()=>{
        const rows=await rest("databases",{limit:"1000",order_by:"rows_read"});
        if(rows.length>=1000)throw Error("truncated");
        const databases=rows.map(x=>({id:x.database_id||null,name:x.database_name||"Unnamed database",reads:number(x.rows_read),writes:number(x.rows_written)}));
        const reads=databases.reduce((n,x)=>n+x.reads,0),writes=databases.reduce((n,x)=>n+x.writes,0);
        const elapsed=at-windowStart;
        return {reads,writes,databases,remainingReads:Math.max(0,5000000-reads),remainingWrites:Math.max(0,100000-writes),
          projectedReads:elapsed>=3600000?Math.round(reads*DAY/elapsed):null,projectedWrites:elapsed>=3600000?Math.round(writes*DAY/elapsed):null};
      }],
      ["queries",async()=>{
        const rows=await rest("queries",{limit:"8",order_by:"rows_read",database_id:"a97378e0-dde6-4a5a-ae40-4771e4e16f8b"});
        return rows.map(x=>({sql:String(x.query||"").slice(0,700),reads:number(x.rows_read),executions:number(x.executions)}));
      }],
      ["workers",async()=>{const rows=await graphql("workersInvocationsAdaptive","requests errors cpuTimeUs");return {requests:total(rows,"requests"),errors:total(rows,"errors"),cpuMs:total(rows,"cpuTimeUs")/1000};}],
      ["r2",async()=>{const rows=await graphql("r2OperationsAdaptiveGroups","requests");return {requests:total(rows,"requests")};}],
      ["queues",async()=>{const rows=await graphql("queueMessageOperationsAdaptiveGroups","billableOperations");return {operations:total(rows,"billableOperations")};}],
      ["delivery",delivery],["usageByCategory",usageByCategory]
    ];
    await Promise.all(jobs.map(async([key,run])=>{try{out[key]=await run();}catch(e){out[key]=null;out.unavailable.push(key);out.problems[key]=String(e?.message||"unavailable").slice(0,160);}}));
    if(cache.size>=4)cache.delete(cache.keys().next().value);
    cache.set(cacheKey,out);
    return out;
  })();
  pending.set(cacheKey,load);
  try{return await load;}finally{pending.delete(cacheKey);}
}
