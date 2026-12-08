// Country routing and price history. Uses the existing indexed D1 admin_settings table.
// Source: Stripe Managed Payments cross-border tax coverage, checked 2026-12-06.
// Direct payments remain UK-only; do not silently expand tax liability.
// Belarus is conservatively excluded pending sanctions/compliance review.
import {auditStmt} from "./admin-store.mjs";
import {listAll} from "./admin-stripe.mjs";
export const TAX_COVERED=new Set("CM EG GH KE NG UG ZA ZM ZW AM AU AZ BN GE HK ID IL IN JP KG KR KW KZ LA MO MY NP NZ PH QA SA SG TH TJ TR TW VN AL CH GI IS LI MD NO RS UA AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK BB BM KY MX VG CA US".split(" "));
const PREFIX="billing-market:",PRICE=PREFIX+"price:",COUNTRY=PREFIX+"country:";
// Initial price IDs were verified against the live Stripe catalogue. Only explicit existing regional rules are seeded.
const INITIAL_PERIODS={
  "price_1UkDAF3q0YxabAGfV7xcrVwa": {
    "3": "price_1UkEgk3q0YxabAGfymyGIqjX",
    "12": "price_1UkEgl3q0YxabAGf6TaWvuUP"
  },
  "price_1UkD9V3q0YxabAGfO1Rp3zC9": {
    "3": "price_1UkEgd3q0YxabAGfiXz1xmga",
    "12": "price_1UkEgf3q0YxabAGfKKnEEKSe"
  },
  "price_1UkD9C3q0YxabAGfS0ynYBSE": {
    "3": "price_1UkEga3q0YxabAGfZKHEah2T",
    "12": "price_1UkEgc3q0YxabAGfUwj4LnD5"
  },
  "price_1UkD8s3q0YxabAGfKpV3iKpg": {
    "3": "price_1UkEgJ3q0YxabAGf5ENW7Gvk",
    "12": "price_1UkEgY3q0YxabAGfb8jjJt6G"
  },
  "price_1UkD8e3q0YxabAGfYmfpagaf": {
    "3": "price_1UkEgE3q0YxabAGfo9J8s0iL",
    "12": "price_1UkEgH3q0YxabAGfDwD3hl4G"
  },
  "price_1UkD8K3q0YxabAGfK8ECGpCv": {
    "3": "price_1UkEgB3q0YxabAGf5URvh18I",
    "12": "price_1UkEgD3q0YxabAGff73MG3Se"
  },
  "price_1UkD7L3q0YxabAGfVrN8jkQc": {
    "3": "price_1UkEg73q0YxabAGfrF3CAiz6",
    "12": "price_1UkEg93q0YxabAGfN5qooeIk"
  },
  "price_1UkD763q0YxabAGfRhFpTmO8": {
    "3": "price_1UkEfz3q0YxabAGfLWyMxAzW",
    "12": "price_1UkEg13q0YxabAGfLOIthldo"
  },
  "price_1UkD6l3q0YxabAGfGYZp4cUd": {
    "3": "price_1UkEfv3q0YxabAGfdoXtnTla",
    "12": "price_1UkEfx3q0YxabAGfb9AwVOFB"
  },
  "price_1UkD6I3q0YxabAGfWLmlwuJS": {
    "3": "price_1UkEfs3q0YxabAGfL8bDyEqw",
    "12": "price_1UkEfu3q0YxabAGfHOB7qZGh"
  },
  "price_1UkD613q0YxabAGf9VGz6rsq": {
    "3": "price_1UkEfo3q0YxabAGfjrGNwvR3",
    "12": "price_1UkEfq3q0YxabAGfHYQFv4jV"
  },
  "price_1UkD5j3q0YxabAGfEjfmuUyk": {
    "3": "price_1UkEfl3q0YxabAGffWyfU3LR",
    "12": "price_1UkEfn3q0YxabAGfVPx6N7LC"
  },
  "price_1UkD5I3q0YxabAGfZdWb4Mu5": {
    "3": "price_1UkEfg3q0YxabAGfPLfoCGoo",
    "12": "price_1UkEfi3q0YxabAGfxWebW6JA"
  },
  "price_1UkFLv3q0YxabAGfyLc7aPbs": {
    "3": "price_1UkFLw3q0YxabAGfReUgYl9w",
    "12": "price_1UkFLy3q0YxabAGfzDMvYsqX"
  }
};
export const BILLING_PERIODS=[1,3,12];
export function priceMonths(p){const r=p?.recurring;return r?.interval==="month"&&[1,3,12].includes(r.interval_count)?r.interval_count:r?.interval==="year"&&r.interval_count===1?12:0;}
function marketPlans(rule,seed=false){
 const plans={1:{priceId:rule.priceId,enabled:true}};
 if(seed)for(const [months,id] of Object.entries(INITIAL_PERIODS[rule.priceId]||{}))plans[months]={priceId:id,enabled:true};
 if(rule.plans!==undefined){
  if(!rule.plans||typeof rule.plans!=="object"||Array.isArray(rule.plans))throw Error("Invalid market plans");
  for(const [months,p] of Object.entries(rule.plans)){
   if(!BILLING_PERIODS.includes(Number(months))||!p||typeof p.enabled!=="boolean"||!priceId(p.priceId)||(months==="1"&&p.priceId!==rule.priceId))throw Error("Invalid market plan");
   plans[months]=p;
  }
 }
 return plans;
}
const priceId=id=>typeof id==="string"&&/^price_[A-Za-z0-9]{1,100}$/.test(id);
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const stmt=(db,q,...args)=>db.prepare(q).bind(...args);
const put=(db,key,value)=>stmt(db,"INSERT INTO admin_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",key,JSON.stringify(value));
export function marketDefaults(env,defaults){
 const countries={GB:{country:"GB",enabled:true,mode:"direct",priceId:env.STRIPE_PRICE_ID}};
 for(const country of defaults){const id=country==="IN"?env.STRIPE_INDIA_PRICE_ID:env.STRIPE_PRICE_ID;if(id)countries[country]={country,enabled:true,mode:"managed",priceId:id};}
 return countries;
}
export async function readMarkets(env,defaults){
 const countries=marketDefaults(env,defaults),history=new Set([env.STRIPE_PRICE_ID,env.STRIPE_INDIA_PRICE_ID].filter(priceId));
 // Built-in rules get the same 1-, 3- and 12-month plans as saved live rules, so a country without a saved
 // rule (including the UK direct flow) still offers the advertised quarterly and annual plans.
 for(const rule of Object.values(countries)){rule.plans=marketPlans(rule,env.STRIPE_MODE==="live");for(const p of Object.values(rule.plans))history.add(p.priceId);}
 const r=await stmt(env.BILLING_DB,"SELECT key,value FROM admin_settings WHERE key>=? AND key<?",PREFIX,"billing-market;").all();
 if(!Array.isArray(r.results))throw Error("Market configuration unavailable");
 // One malformed row must not stop webhooks, checkout and access checks for everyone. Skip it, keep any
 // valid price IDs it names (so their subscribers keep access) and close checkout for an invalid country.
 for(const row of r.results){
  let value;
  try{value=JSON.parse(row.value);}catch{value=undefined;}
  if(row.key.startsWith(PRICE)){
   const id=row.key.slice(PRICE.length);
   if(priceId(id))history.add(id);
   if(value!==true||!priceId(id))console.warn("Skipped invalid market price history row");
  }
  else if(row.key.startsWith(COUNTRY)){
   const country=row.key.slice(COUNTRY.length);
   if(value&&typeof value==="object"){
    if(priceId(value.priceId))history.add(value.priceId);
    if(value.plans&&typeof value.plans==="object")for(const p of Object.values(value.plans))if(priceId(p?.priceId))history.add(p.priceId);
   }
   try{
    if(!value||typeof value!=="object"||country!==value.country||!(country==="GB"||TAX_COVERED.has(country))||typeof value.enabled!=="boolean"||value.mode!==(country==="GB"?"direct":"managed")||!priceId(value.priceId))throw Error("Invalid market rule");
    value.plans=marketPlans(value,env.STRIPE_MODE==="live"&&value.plans===undefined);
    countries[country]=value;history.add(value.priceId);for(const p of Object.values(value.plans))history.add(p.priceId);
   }catch{
    console.warn("Skipped invalid market rule; checkout closed for that country");
    delete countries[country];
   }
  }
 }
 return {countries,history:[...history]};
}
function validatePrice(p,base,mode,marketMode){
 if(!p||!priceId(p.id)||!p.active||p.livemode!==(mode==="live")||p.product!==base.product||p.type!=="recurring"||!priceMonths(p)||p.recurring?.usage_type!=="licensed"||p.billing_scheme!=="per_unit"||!Number.isSafeInteger(p.unit_amount)||p.unit_amount<1||!(/^[a-z]{3}$/.test(p.currency||""))||p.custom_unit_amount)fail("Use an active, fixed, 1-, 3- or 12-month OrbiTrading Premium price in the correct Stripe mode.");
 if(marketMode==="direct"&&(p.currency!=="gbp"||p.tax_behavior==="exclusive"))fail("UK direct checkout requires a GBP price that is not tax-exclusive.");
 return p;
}
async function baseProduct(env,list){
 const base=await list("prices/"+encodeURIComponent(env.STRIPE_PRICE_ID));
 if(!base?.product||typeof base.product!=="string")fail("Configured product unavailable",503);
 return base;
}
export async function marketReport(env,defaults,list,owner){
 const state=env.BILLING_MARKETS||await readMarkets(env,defaults);
 const countries=Object.values(state.countries).sort((a,b)=>a.country.localeCompare(b.country));
 if(!owner)return {countries,owner:false};
 const eligible=["GB",...TAX_COVERED].sort();
 try{
  const base=await baseProduct(env,list),result=await listAll(list,"prices",{active:"true",product:base.product});
  const prices=result.rows.filter(p=>{try{validatePrice(p,base,env.STRIPE_MODE,"managed");return true;}catch{return false;}}).map(p=>({id:p.id,currency:p.currency,amount:p.unit_amount,taxBehavior:p.tax_behavior,months:priceMonths(p)}));
  return {countries,eligible,prices,partial:result.partial,owner:true};
 }catch{return {countries,eligible,prices:[],owner:true,priceError:"Stripe prices could not be loaded. Check Prices read permissions."};}
}
export async function saveMarket(env,defaults,list,actor,body){
 const country=body.country;
 if(typeof country!=="string"||!(country==="GB"||TAX_COVERED.has(country)))fail("Country is not in the approved tax-coverage list.");
 if(typeof body.enabled!=="boolean")fail("Choose enabled or disabled.");
 const mode=country==="GB"?"direct":"managed";
 if(body.mode!==mode)fail("UK uses direct payments; approved international markets use Managed Payments.");
 const state=await readMarkets(env,defaults),old=state.countries[country];
 const months=body.months??1;
 if(!BILLING_PERIODS.includes(months))fail("Choose 1, 3 or 12 months.");
 if(body.months!==undefined){
  if(typeof body.countryEnabled!=="boolean")fail("Choose country status.");
  if(!old&&months!==1)fail("Configure the monthly price first.");
  if(body.complianceConfirmed!==true&&body.enabled)fail("Confirm local compliance and Stripe eligibility.");
  const previous=old?.plans?.[months];
  const id=body.priceId||previous?.priceId;
  if(!priceId(id))fail("Select a valid Stripe price.");
  if(body.enabled||id!==previous?.priceId){
   const base=await baseProduct(env,list),p=validatePrice(await list("prices/"+encodeURIComponent(id)),base,env.STRIPE_MODE,mode);
   if(p.id!==id||priceMonths(p)!==months)fail("Price does not match the selected billing period.");
   if(old&&months!==1){const monthly=await list("prices/"+encodeURIComponent(old.priceId));if(monthly.currency!==p.currency)fail("All periods must use the monthly currency.");}
   if(old&&months===1){for(const other of Object.values(old.plans||{})){if(other.priceId===old.priceId||!other.enabled)continue;const op=await list("prices/"+encodeURIComponent(other.priceId));if(op.currency!==p.currency)fail("Disable other durations before changing currency.");}}
   if(mode==="managed"){const product=await list("products/"+encodeURIComponent(base.product));if(!product?.active||product.tax_code!=="txcd_10103000")fail("Verify the eligible SaaS product and tax code in Stripe.");}
  }
  if(body.countryEnabled&&!old?.enabled&&body.complianceConfirmed!==true)fail("Confirm compliance before enabling a country.");
  const plans={...(old?.plans||{}),[months]:{priceId:id,enabled:body.enabled}};
  const rule={country,enabled:body.countryEnabled,mode,priceId:months===1?id:old.priceId,plans,updatedAt:Date.now()};
  const ids=new Set([id,...Object.values(old?.plans||{}).map(p=>p.priceId),...(old?[old.priceId]:[])]);
  await env.BILLING_DB.batch([put(env.BILLING_DB,COUNTRY+country,rule),...[...ids].map(p=>put(env.BILLING_DB,PRICE+p,true)),auditStmt(env.BILLING_DB,actor,"market-save",country+":"+months+":"+id)]);
  return rule;
 }
 if(!body.enabled&&(!body.priceId||body.priceId===old?.priceId)){
  if(!old)fail("Country is not configured.");
  const rule={...old,enabled:false};
  await env.BILLING_DB.batch([put(env.BILLING_DB,COUNTRY+country,rule),put(env.BILLING_DB,PRICE+old.priceId,true),auditStmt(env.BILLING_DB,actor,"market-disable",country+":"+old.priceId)]);
  return rule;
 }
 if(body.complianceConfirmed!==true)fail("Confirm the local legal, tax and Stripe eligibility checks before enabling or changing a market.");
 if(!priceId(body.priceId))fail("Select a valid Stripe price.");
 if(state.history.length>=100&&!state.history.includes(body.priceId))fail("Price history limit reached; contact support before adding more prices.",409);
 const base=await baseProduct(env,list),p=validatePrice(await list("prices/"+encodeURIComponent(body.priceId)),base,env.STRIPE_MODE,mode);
 if(p.id!==body.priceId)fail("Stripe returned an unexpected price.",503);
 if(mode==="managed"){
  const product=await list("products/"+encodeURIComponent(base.product));
  if(!product?.active||product.tax_code!=="txcd_10103000")fail("Verify the configured OrbiTrading SaaS product and eligible tax code in Stripe.");
 }
 if(priceMonths(p)!==1)fail("Legacy monthly configuration requires a monthly price.");
 // Longer plans must share the monthly currency, or checkout silently hides them.
 for(const [months,other] of Object.entries(old?.plans||{})){if(months==="1"||!other.enabled)continue;const op=await list("prices/"+encodeURIComponent(other.priceId));if(op.currency!==p.currency)fail("Disable other durations before changing currency.");}
 const rule={country,enabled:body.enabled,mode,priceId:p.id,plans:{...(old?.plans||{}),1:{priceId:p.id,enabled:true}},updatedAt:Date.now()};
 // Preserve every previously sold price for entitlement checks, webhooks and reporting.
 await env.BILLING_DB.batch([put(env.BILLING_DB,COUNTRY+country,rule),put(env.BILLING_DB,PRICE+p.id,true),...(old?[put(env.BILLING_DB,PRICE+old.priceId,true)]:[]),auditStmt(env.BILLING_DB,actor,"market-save",country+":"+p.id)]);
 return rule;
}
export async function createMarketPrice(env,list,write,body,key){
 const currency=body.currency,amount=body.amount,months=body.months??1;
 if(!BILLING_PERIODS.includes(months))fail("Choose 1, 3 or 12 months.");
 if(typeof currency!=="string"||!/^[a-z]{3}$/.test(currency)||!Number.isSafeInteger(amount)||amount<1||amount>99999999)fail("Enter a supported three-letter currency and positive amount in minor units.");
 const base=await baseProduct(env,list);
 // A new price is independent of routing; it never changes existing subscribers.
 const result=await write("prices",{product:base.product,currency,unit_amount:String(amount),"recurring[interval]":months===12?"year":"month","recurring[interval_count]":months===3?"3":"1",tax_behavior:"inclusive"},key);
 const p=validatePrice(result,base,env.STRIPE_MODE,"managed");if(priceMonths(p)!==months)fail("Stripe returned an unexpected interval",503);return p;
}
