// Admin-only reads. Provider errors are never represented as zero revenue.
const DAY=86400000;
const hasPrice=(price,id)=>Array.isArray(price)?price.includes(id):price===id;
const base="SELECT c.uid,c.stripe_customer,e.active,e.status,e.checked_at AS checkedAt FROM customers c JOIN entitlements e ON e.uid=c.uid WHERE e.active=1 AND ";
const countryCode=v=>typeof v==="string"&&/^[A-Z]{2}$/.test(v)?v:null;
const clean=({stripe_customer,...r},c,country)=>({...r,name:String(c?.name||"").slice(0,256),email:String(c?.email||"").slice(0,256),country:countryCode(c?.address?.country)||country||null});
export async function subscriberAccounts(db,list,{after="",uid="",q="",price=""}={}){
 let rows,partial=false,next=null,identities=new Map();
 if(uid||q){
  const local=await db.prepare(base+"c.uid=?").bind(uid||q).first();
  if(local)rows=[local];
  else if(uid)return {rows:[],after:null};
  else{
   const term=JSON.stringify(q),op=q.length>=3?"~":":";
   const r=await list("customers/search?"+new URLSearchParams({query:"name"+op+term+" OR email"+op+term,limit:"50"}));
   if(!Array.isArray(r.data))throw Error("Invalid search");
   const cs=r.data.filter(c=>/^cus_[A-Za-z0-9]+$/.test(c.id||"")).slice(0,50);
   partial=!!r.has_more;if(!cs.length)return {rows:[],after:null,partial};
   identities=new Map(cs.map(c=>[c.id,c]));
   rows=(await db.prepare(base+"c.stripe_customer IN ("+cs.map(()=>"?").join(",")+") ORDER BY c.uid").bind(...identities.keys()).all()).results;
  }
 }else{
  const r=await db.prepare(base+"c.uid>? ORDER BY c.uid LIMIT 11").bind(after).all();
  rows=r.results.slice(0,10);next=r.results.length>10?rows.at(-1).uid:null;
 }
 let identityUnavailable=false;
 const result=await Promise.all(rows.map(async row=>{
  let c=identities.get(row.stripe_customer);
  if(!c)try{c=await list("customers/"+encodeURIComponent(row.stripe_customer));}catch{identityUnavailable=true;}
  let checkoutCountry=null;
  if(price&&!countryCode(c?.address?.country)){try{const sessions=await pages(list,"checkout/sessions",{customer:row.stripe_customer,status:"complete"},1);checkoutCountry=sessions.rows.filter(s=>s.mode==="subscription"&&s.status==="complete"&&s.customer===row.stripe_customer&&hasPrice(price,s.metadata?.orbi_price)&&countryCode(s.customer_details?.address?.country)).sort((a,b)=>(b.created||0)-(a.created||0))[0]?.customer_details?.address?.country||null;}catch{}}
  return clean(row,c,checkoutCountry);
 }));
 return {rows:result,after:next,partial,identityUnavailable};
}
async function pages(list,path,params,max=4){
 const out=[];let after="";
 for(let i=0;i<max;i++){
  const q=new URLSearchParams({...params,limit:"100"});if(after)q.set("starting_after",after);
  const r=await list(path+"?"+q);if(!Array.isArray(r.data))throw Error("Invalid provider response");
  out.push(...r.data);if(!r.has_more)return {rows:out,partial:false};
  const next=r.data.at(-1)?.id;if(!next||next===after)break;after=next;
 }return {rows:out,partial:true};
}
async function subscriptionsForPrices(list,price){
 const ids=Array.isArray(price)?[...new Set(price)]:[price];
 const results=await Promise.all(ids.map(id=>pages(list,"subscriptions",{price:id,status:"all"})));
 return {rows:[...new Map(results.flatMap(x=>x.rows).map(s=>[s.id,s])).values()],partial:results.some(x=>x.partial)};
}
export async function financeSnapshot(list,price,days=30,at=Date.now()){
 const start=Math.floor(at/DAY)-days+1;
 const [subs,txs]=await Promise.all([subscriptionsForPrices(list,price),pages(list,"balance_transactions",{"created[gte]":String(start*86400),"created[lte]":String(Math.floor(at/1000))})]);
 const currencies=new Map(),plans=new Map(),periodStart=start*86400;
 const get=c=>{if(!currencies.has(c))currencies.set(c,{currency:c,gross:0,refunds:0,fees:0,net:0,mrr:0,days:Array.from({length:days},(_,i)=>({label:new Date((start+i)*DAY).toISOString().slice(0,10),value:0}))});return currencies.get(c);};
 let paid=0,trials=0,scheduled=0,ended=0,opening=0,newSubs=0,openingClosed=0;
 for(const s of subs.rows){
  const items=s.items?.data?.filter(i=>hasPrice(price,i.price?.id))||[];if(!items.length)continue;
  if(s.start_date<periodStart&&(!s.ended_at||s.ended_at>=periodStart)&&!["incomplete","incomplete_expired"].includes(s.status)){opening++;if(s.status==="canceled"&&s.ended_at>=periodStart)openingClosed++;}
  if(s.start_date>=periodStart)newSubs++;
  if(s.ended_at>=periodStart&&s.status==="canceled")ended++;
  if(s.pause_collection||!["active","trialing"].includes(s.status))continue;
  const trial=s.status==="trialing";if(trial)trials++;else{paid++;if(s.cancel_at_period_end)scheduled++;}
  const seen=new Set();
  for(const i of items){
   const p=i.price,f={day:365.25/12,week:52/12,month:1,year:1/12}[p.recurring?.interval],count=p.recurring?.interval_count||1;
   if(!f||!Number.isFinite(p.unit_amount)||!(/^[a-z]{3}$/.test(p.currency)))continue;
   const key=p.id+":"+p.currency,amount=p.unit_amount*(i.quantity||1)*f/count;
   if(!plans.has(key))plans.set(key,{priceId:p.id,currency:p.currency,amount:p.unit_amount,interval:p.recurring.interval,intervalCount:count,paid:0,trials:0,mrr:0});
   const row=plans.get(key);if(!seen.has(key)){row[trial?"trials":"paid"]++;seen.add(key);}
   if(!trial){row.mrr+=amount;get(p.currency).mrr+=amount;}
  }
 }
 for(const tx of txs.rows){
  if(!["charge","payment","refund","payment_refund"].includes(tx.type)||!/^[a-z]{3}$/.test(tx.currency||"")||![tx.amount,tx.fee,tx.net,tx.created].every(Number.isFinite))continue;
  const r=get(tx.currency);if(tx.amount>0)r.gross+=tx.amount;else r.refunds-=tx.amount;r.fees+=tx.fee;r.net+=tx.net;
  const i=Math.floor(tx.created/86400)-start;if(i>=0&&i<days)r.days[i].value+=tx.net;
 }
 return {at,days,partial:subs.partial||txs.partial,paid,trials,scheduled,ended,opening,newSubs,openingClosed,closureRatio:!subs.partial&&opening?openingClosed/opening:null,currencies:[...currencies.values()],plans:[...plans.values()].sort((a,b)=>a.currency.localeCompare(b.currency)||a.intervalCount-b.intervalCount||a.amount-b.amount)};
}
export async function rankedAnalytics(db,days,at=Date.now()){
 const end=Math.floor(at/DAY),start=end-days+1,w=" WHERE deleted=0 AND submitted_at IS NOT NULL AND day>=? AND day<=?";
 const [a,b,c]=await Promise.all([db.prepare("SELECT COUNT(DISTINCT uid) participants,COUNT(*) completed,COALESCE(SUM(correct),0) correct,COALESCE(SUM(wrong),0) wrong,AVG(elapsed_ms) averageMs FROM ranked_attempts"+w).bind(start,end).first(),db.prepare("SELECT day,COUNT(*) total FROM ranked_attempts"+w+" GROUP BY day").bind(start,end).all(),db.prepare("SELECT COUNT(*) AS repeat_count FROM (SELECT uid FROM ranked_attempts"+w+" GROUP BY uid HAVING COUNT(*)>1)").bind(start,end).first()]);
 const map=new Map(b.results.map(r=>[r.day,r.total]));
 return {...a,returning:c.repeat_count,accuracy:a.correct+a.wrong?a.correct/(a.correct+a.wrong):null,days:Array.from({length:days},(_,i)=>({label:new Date((start+i)*DAY).toISOString().slice(0,10),value:map.get(start+i)||0}))};
}
export const banks={trading:"tradingQuestions",coding:"codingQuestions",lessons:"lessons"};
export async function readBank(assets,bank){
 if(!Object.hasOwn(banks,bank))throw Error("Invalid bank");
 const r=await assets.fetch(new Request("https://assets.internal/data/"+bank+".json"));if(!r.ok)throw Error("Asset unavailable");
 const x=await r.json();if(!Array.isArray(x[banks[bank]]))throw Error("Invalid content");return x;
}
// GitHub build status. Unauthenticated requests share a 60/hour limit across
// Cloudflare egress addresses, so an optional read-only GITHUB_TOKEN is
// used when present and successful results are cached for five minutes.
let buildCache=null;
export async function githubBuilds(fetcher=fetch,token,at=Date.now()){
 if(buildCache&&at-buildCache.at<300000&&buildCache.token===!!token&&buildCache.fetcher===fetcher)return buildCache.value;
 const base="https://api.github.com/repos/Anshumaan-Pratap-Singh/site",headers={"User-Agent":"OrbiTrading-admin","Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"};
 if(typeof token==="string"&&token)headers.Authorization="Bearer "+token;
 const get=async p=>{const r=await fetcher(base+p,{headers,signal:AbortSignal.timeout(6000)});if(!r.ok){const limited=(r.status===403||r.status===429)&&r.headers?.get?.("x-ratelimit-remaining")==="0";throw Object.assign(Error("GitHub HTTP "+r.status),{status:r.status,limited});}return r.json();};
 const [x,y]=await Promise.allSettled([get("/actions/runs?branch=main&per_page=8"),get("/releases/latest")]);
 const reason=e=>e?.limited?"GitHub API rate limit reached.":e?.status===401?"GitHub rejected GITHUB_TOKEN.":e?.status===404?"Repository or workflow runs not visible to this token.":e?.status?"GitHub answered HTTP "+e.status+".":"GitHub did not respond.";
 const value={runs:x.status==="fulfilled"?(x.value.workflow_runs||[]).filter(v=>Number.isSafeInteger(v.id)).slice(0,8).map(({id,name,run_number,event,status,conclusion,created_at,updated_at,head_sha})=>({id,name,number:run_number,event,status,conclusion,created_at,updated_at,sha:typeof head_sha==="string"?head_sha.slice(0,7):null})):null,
  release:y.status==="fulfilled"?{tag:y.value.tag_name,at:y.value.published_at}:null,
  error:x.status==="rejected"?reason(x.reason):null,authenticated:!!headers.Authorization};
 if(!value.error)buildCache={at,token:!!token,fetcher,value};
 return value;
}

// Provider-paid invoice evidence, not a model extrapolated from trial churn.
export async function paidCohorts(list,price,days=30,at=Date.now()){
 const since=(Math.floor(at/DAY)-days+1)*86400,until=Math.floor(at/1000);
 const [s,i,p]=await Promise.all([subscriptionsForPrices(list,price),pages(list,"invoices",{status:"paid"}),pages(list,"payouts",{status:"paid","arrival_date[gte]":String(since),"arrival_date[lte]":String(until)}).catch(()=>({rows:[],partial:true,unavailable:true}))]);
 const plans=new Map(s.rows.filter(x=>x.items?.data?.some(v=>hasPrice(price,v.price?.id))&&typeof x.customer==="string").map(x=>[x.id,x]));
 const paidBefore=new Set(),currencies=new Map(),countries=new Map(),allCustomers=new Set();
 // Invoice address is the primary historical evidence. A completed checkout for the
 // same subscription/customer supplies its original recorded country if absent.
 const missing=new Map();
 for(const inv of i.rows){const id=inv.parent?.subscription_details?.subscription||inv.subscription,sub=plans.get(id),paidAt=inv.status_transitions?.paid_at;if(sub&&inv.customer===sub.customer&&paidAt>=since&&paidAt<=until&&!countryCode(inv.customer_address?.country))missing.set(id,sub.customer);}
 const checkoutCountries=new Map(),lookups=[...missing].slice(0,50);let countryLookupPartial=missing.size>lookups.length;
 for(let offset=0;offset<lookups.length;offset+=5)await Promise.all(lookups.slice(offset,offset+5).map(async([id,customer])=>{try{const found=await pages(list,"checkout/sessions",{subscription:id,status:"complete"},1);if(found.partial)countryLookupPartial=true;checkoutCountries.set(id,found.rows.filter(x=>x.mode==="subscription"&&x.status==="complete"&&x.subscription===id&&x.customer===customer&&countryCode(x.customer_details?.address?.country)&&Number.isFinite(x.created)).sort((a,b)=>b.created-a.created));}catch{countryLookupPartial=true;}}));
 const currency=c=>{if(!currencies.has(c))currencies.set(c,{currency:c,lifetimeGross:0,customers:new Set(),periodGross:0,invoiceTax:0,paidPayouts:p.unavailable?null:0});return currencies.get(c);};
 for(const inv of i.rows){
  const id=inv.parent?.subscription_details?.subscription||inv.subscription,sub=plans.get(id),paidAt=inv.status_transitions?.paid_at;
  if(!sub||inv.customer!==sub.customer||!Number.isFinite(paidAt)||paidAt>until||!Number.isFinite(inv.amount_paid)||!/^[a-z]{3}$/.test(inv.currency||""))continue;
  const c=currency(inv.currency);
  if(inv.amount_paid>0){c.lifetimeGross+=inv.amount_paid;c.customers.add(sub.customer);allCustomers.add(sub.customer);if(paidAt<since)paidBefore.add(sub.customer);}
  if(paidAt>=since){
   c.periodGross+=inv.amount_paid;
   for(const tax of inv.total_taxes||[])if(Number.isFinite(tax.amount))c.invoiceTax+=tax.amount;
   const invoiceCountry=countryCode(inv.customer_address?.country),checkoutCountry=checkoutCountries.get(id)?.find(s=>s.created<=paidAt)?.customer_details?.address?.country;
   const country=invoiceCountry||checkoutCountry||"Unknown",source=invoiceCountry?"Invoice address":checkoutCountry?"Completed checkout":"Not recorded",key=country+":"+inv.currency+":"+source;
   let r=countries.get(key);if(!r){r={country,currency:inv.currency,source,amount:0};countries.set(key,r);}r.amount+=inv.amount_paid;
  }
 }
 for(const payout of p.rows)if(/^[a-z]{3}$/.test(payout.currency||"")&&Number.isFinite(payout.amount)&&payout.status==="paid")currency(payout.currency).paidPayouts+=payout.amount;
 const opening=new Set(),remaining=new Set();
 for(const sub of plans.values()){
  if(paidBefore.has(sub.customer)&&sub.start_date<since&&(!sub.ended_at||sub.ended_at>=since)&&!["incomplete","incomplete_expired"].includes(sub.status))opening.add(sub.customer);
  if(["active","trialing","past_due","unpaid","paused"].includes(sub.status)&&(!sub.ended_at||sub.ended_at>until))remaining.add(sub.customer);
 }
 const lost=[...opening].filter(uid=>!remaining.has(uid)).length,partial=s.partial||i.partial||p.partial;
 return {days,partial,countryLookupPartial,cohortComplete:!s.partial&&!i.partial,opening:opening.size,lost,paidCustomers:allCustomers.size,churn:!s.partial&&!i.partial&&opening.size?lost/opening.size:null,currencies:[...currencies.values()].map(({customers,...c})=>({...c,customers:customers.size,observedGrossPerCustomer:!s.partial&&!i.partial&&customers.size?Math.round(c.lifetimeGross/customers.size):null})),countries:[...countries.values()].sort((a,b)=>a.currency.localeCompare(b.currency)||b.amount-a.amount)};
}

export async function checkoutCohort(list,price,days=30,at=Date.now()){
 if(![7,30,90].includes(days)||!(Array.isArray(price)?price.length:typeof price==="string"&&price))throw Error("Invalid checkout report");
 const start=Math.floor(at/DAY)-days+1,until=Math.floor(at/1000),from=start*86400;
 const result=await pages(list,"checkout/sessions",{"created[gte]":String(from),"created[lte]":String(until)});
 const sessions=new Map();
 for(const s of result.rows){
  if(s.mode!=="subscription"||!hasPrice(price,s.metadata?.orbi_price)||typeof s.id!=="string"||!Number.isFinite(s.created)||s.created<from||s.created>until||!["open","complete","expired"].includes(s.status))continue;
  sessions.set(s.id,s);
 }
 const customers=new Map(),daily=Array.from({length:days},(_,i)=>({label:new Date((start+i)*DAY).toISOString().slice(0,10),created:0,completed:0,expired:0,open:0}));
 let completed=0,expired=0,open=0,paidAtCheckout=0,noPaymentRequired=0,paymentPending=0,unknownPayment=0,unidentified=0;
 for(const s of sessions.values()){
  const day=daily[Math.floor(s.created/86400)-start];if(!day)continue;
  day.created++;
  if(s.status==="complete"){completed++;day.completed++;
   if(s.payment_status==="paid"&&s.amount_total>0)paidAtCheckout++;
   else if(s.payment_status==="no_payment_required"||s.payment_status==="paid"&&s.amount_total===0)noPaymentRequired++;
   else if(s.payment_status==="unpaid")paymentPending++;
   else unknownPayment++;
  }else if(s.status==="expired"){expired++;day.expired++;}
  else{open++;day.open++;}
  if(typeof s.customer!=="string"||!/^cus_[A-Za-z0-9]+$/.test(s.customer)){unidentified++;continue;}
  customers.set(s.customer,customers.get(s.customer)===true||s.status==="complete");
 }
 const completedCustomers=[...customers.values()].filter(Boolean).length,resolved=completed+expired,complete=!result.partial;
 return {days,partial:result.partial,created:sessions.size,completed,expired,open,paidAtCheckout,noPaymentRequired,paymentPending,unknownPayment,customers:customers.size,completedCustomers,unidentifiedSessions:unidentified,resolvedConversion:complete&&resolved?completed/resolved:null,customerConversion:complete&&!unidentified&&customers.size?completedCustomers/customers.size:null,daily};
}
