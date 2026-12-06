// Country routing and price history. Uses the existing indexed D1 admin_settings table.
// Source: Stripe Managed Payments cross-border tax coverage, checked 2026-12-06.
// Direct payments remain UK-only; do not silently expand tax liability.
// Belarus is conservatively excluded pending sanctions/compliance review.
import {auditStmt} from "./admin-store.mjs";
import {listAll} from "./admin-stripe.mjs";
export const TAX_COVERED=new Set("CM EG GH KE NG UG ZA ZM ZW AM AU AZ BN GE HK ID IL IN JP KG KR KW KZ LA MO MY NP NZ PH QA SA SG TH TJ TR TW VN AL CH GI IS LI MD NO RS UA AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK BB BM KY MX VG CA US".split(" "));
const PREFIX="billing-market:",PRICE=PREFIX+"price:",COUNTRY=PREFIX+"country:";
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
 const r=await stmt(env.BILLING_DB,"SELECT key,value FROM admin_settings WHERE key>=? AND key<?",PREFIX,"billing-market;").all();
 if(!Array.isArray(r.results))throw Error("Market configuration unavailable");
 for(const row of r.results){
  const value=JSON.parse(row.value);
  if(row.key.startsWith(PRICE)){const id=row.key.slice(PRICE.length);if(value!==true||!priceId(id))throw Error("Invalid price history");history.add(id);}
  else if(row.key.startsWith(COUNTRY)){
   const country=row.key.slice(COUNTRY.length);
   if(country!==value.country||!(country==="GB"||TAX_COVERED.has(country))||typeof value.enabled!=="boolean"||value.mode!==(country==="GB"?"direct":"managed")||!priceId(value.priceId))throw Error("Invalid market rule");
   countries[country]=value;history.add(value.priceId);
  }
 }
 return {countries,history:[...history]};
}
function validatePrice(p,base,mode,marketMode){
 if(!p||!priceId(p.id)||!p.active||p.livemode!==(mode==="live")||p.product!==base.product||p.type!=="recurring"||p.recurring?.interval!=="month"||p.recurring?.interval_count!==1||p.recurring?.usage_type!=="licensed"||p.billing_scheme!=="per_unit"||!Number.isSafeInteger(p.unit_amount)||p.unit_amount<1||!(/^[a-z]{3}$/.test(p.currency||""))||p.custom_unit_amount)fail("Use an active, fixed, monthly OrbiTrading Premium price in the correct Stripe mode.");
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
  const prices=result.rows.filter(p=>{try{validatePrice(p,base,env.STRIPE_MODE,"managed");return true;}catch{return false;}}).map(p=>({id:p.id,currency:p.currency,amount:p.unit_amount,taxBehavior:p.tax_behavior}));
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
 const rule={country,enabled:body.enabled,mode,priceId:p.id,updatedAt:Date.now()};
 // Preserve every previously sold price for entitlement checks, webhooks and reporting.
 await env.BILLING_DB.batch([put(env.BILLING_DB,COUNTRY+country,rule),put(env.BILLING_DB,PRICE+p.id,true),...(old?[put(env.BILLING_DB,PRICE+old.priceId,true)]:[]),auditStmt(env.BILLING_DB,actor,"market-save",country+":"+p.id)]);
 return rule;
}
export async function createMarketPrice(env,list,write,body,key){
 const currency=body.currency,amount=body.amount;
 if(typeof currency!=="string"||!/^[a-z]{3}$/.test(currency)||!Number.isSafeInteger(amount)||amount<1||amount>99999999)fail("Enter a supported three-letter currency and positive amount in minor units.");
 const base=await baseProduct(env,list);
 // A new price is independent of routing; it never changes existing subscribers.
 const result=await write("prices",{product:base.product,currency,unit_amount:String(amount),"recurring[interval]":"month",tax_behavior:"inclusive"},key);
 return validatePrice(result,base,env.STRIPE_MODE,"managed");
}
