import test from "node:test";
import assert from "node:assert/strict";
import {readMarkets} from "../worker/admin-markets.mjs";
import {configuredPrices,subscriptionState,ownedPlan,checkoutRegion,checkoutPlanIds,LEGACY_LIVE_PRICES} from "../worker/billing.mjs";

const rows=results=>({prepare(){return {bind(){return {all:async()=>({results})}}}}});
const live={STRIPE_MODE:"live",STRIPE_PRICE_ID:"price_1UkFLv3q0YxabAGfyLc7aPbs",STRIPE_INDIA_PRICE_ID:"price_INR"};
const defaults=new Set(["US","IN"]);
const sub=price=>({id:"sub_1",customer:"cus_1",status:"active",items:{data:[{price:{id:price}}]}});

test("subscribers on the retired £9.99 live price keep access and management without D1 history",()=>{
 const env={...live,BILLING_MARKETS:{countries:{},history:[]}};
 assert.ok(configuredPrices(env).includes("price_1UhPxF3q0YxabAGfNx6OWRFr"));
 assert.equal(subscriptionState([sub("price_1UhPxF3q0YxabAGfNx6OWRFr")],configuredPrices(env)).active,true);
 assert.equal(subscriptionState([sub("price_1UhPxF3q0YxabAGfNx6OWRFr")],configuredPrices(env)).existing,true);
 assert.equal(ownedPlan([sub("price_1UhPxF3q0YxabAGfNx6OWRFr")],"cus_1",configuredPrices(env)).subscription?.id,"sub_1");
 // Test mode never treats live price IDs as its own.
 assert.ok(!configuredPrices({...live,STRIPE_MODE:"test"}).some(id=>LEGACY_LIVE_PRICES.includes(id)));
});

test("one malformed market row is skipped instead of breaking billing for everyone",async()=>{
 const results=[
  {key:"billing-market:country:DE",value:"{not json"},
  {key:"billing-market:country:BY",value:JSON.stringify({country:"BY",enabled:true,mode:"managed",priceId:"price_BY"})},
  {key:"billing-market:price:price_Old",value:"true"},
  {key:"billing-market:country:IN",value:JSON.stringify({country:"IN",enabled:true,mode:"managed",priceId:"price_INR2"})}
 ];
 const state=await readMarkets({...live,BILLING_DB:rows(results)},defaults);
 assert.equal(state.countries.IN.priceId,"price_INR2");
 assert.equal(state.countries.DE,undefined);
 assert.equal(state.countries.BY,undefined);
 assert.equal(checkoutRegion({...live,BILLING_MARKETS:state},{cf:{country:"BY"}},{}),null);
 // Subscribers on prices named by a rejected rule keep access.
 assert.ok(state.history.includes("price_BY"));
 assert.ok(state.history.includes("price_Old"));
});

test("the UK direct flow offers monthly, quarterly and annual plans without a saved GB rule",async()=>{
 const state=await readMarkets({...live,BILLING_DB:rows([])},defaults);
 const plans=checkoutPlanIds({...live,BILLING_MARKETS:state},{cf:{country:"GB"}});
 assert.deepEqual(plans.map(p=>p.months),[1,3,12]);
 assert.ok(state.history.includes("price_1UkFLy3q0YxabAGfzDMvYsqX"));
});
