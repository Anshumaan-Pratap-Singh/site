// Promotion codes: every active code on the Stripe account is listed (not only
// codes created here). Any code can be disabled after explicit confirmation.
import {activePromotionCodes,stripeProblem} from "./admin-stripe.mjs";
const validCode=s=>typeof s==="string"&&/^[A-Za-z0-9]{3,24}$/.test(s);
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
export function promotionInput(body){
 const {code,percent,duration,maxRedemptions,expiresDays}=body;
 if(!validCode(code)||!Number.isFinite(percent)||percent<=0||percent>100||!["once","forever"].includes(duration)||!Number.isInteger(maxRedemptions)||maxRedemptions<1||maxRedemptions>10000||!Number.isInteger(expiresDays)||expiresDays<1||expiresDays>365)fail("Invalid promotion details");
 return {code:code.toUpperCase(),percent,duration,maxRedemptions,expiresDays};
}
export async function priceDetails(list,id,mode){
 const p=await list("prices/"+encodeURIComponent(id));
 if(!p.active||p.livemode!==(mode==="live")||!p.recurring||typeof p.product!=="string"||!p.product.trim()||p.product.length>500||/[\x00-\x1f\x7f]/.test(p.product))fail("Configured Stripe price is inactive, has the wrong mode, is not recurring, or has no valid product identifier.",503);
 return p;
}
const clean=p=>({id:p.id,code:p.code,active:!!p.active,percent:p.coupon?.percent_off??null,duration:p.coupon?.duration??null,redeemed:p.times_redeemed??0,limit:p.max_redemptions??null,expires:p.expires_at??null});
export async function promotionReport(list,price,mode,indiaPrice){
 const p=await priceDetails(list,price,mode);
 let r={codes:[],partial:false},codesError=null;try{r=await activePromotionCodes(list,p.product);}catch(e){codesError=stripeProblem(e,"promotion_codes");}
 const currencies=Object.entries(p.currency_options||{}).filter(([k,v])=>/^[a-z]{3}$/.test(k)&&Number.isFinite(v.unit_amount)).map(([currency,v])=>({currency,amount:v.unit_amount}));
 if(!currencies.some(x=>x.currency===p.currency))currencies.unshift({currency:p.currency,amount:p.unit_amount});
 if(indiaPrice){const india=await priceDetails(list,indiaPrice,mode);if(india.product!==p.product||india.currency!=="inr")fail("India price does not match the configured product.",503);const existing=currencies.findIndex(x=>x.currency==="inr");if(existing>=0)currencies.splice(existing,1);currencies.push({currency:india.currency,amount:india.unit_amount});}
 return {codes:r.codes,codesError,partial:r.partial,price:{currency:p.currency,amount:p.unit_amount,interval:p.recurring.interval,intervalCount:p.recurring.interval_count,currencies}};
}
export async function createPromotion({list,write,price,mode,body,key,at=Date.now()}){
 const x=promotionInput(body),p=await priceDetails(list,price,mode),expires=Math.floor(at/1000)+x.expiresDays*86400;
 const coupon=await write("coupons",{duration:x.duration,percent_off:String(x.percent),"applies_to[products][0]":p.product,"metadata[orbi_product]":p.product,name:"OrbiTrading "+x.code},key+"-coupon");
 if(typeof coupon?.id!=="string"||!coupon.id)fail("Coupon creation unavailable",503);
 const promo=await write("promotion_codes",{coupon:coupon.id,code:x.code,max_redemptions:String(x.maxRedemptions),expires_at:String(expires),"metadata[orbi_product]":p.product},key+"-code");
 return clean(promo);
}
export async function disablePromotion({list,write,price,mode,id}){
 if(typeof id!=="string"||!/^promo_[A-Za-z0-9]+$/.test(id))fail("Invalid promotion");
 await priceDetails(list,price,mode);
 const promo=await list("promotion_codes/"+id);
 if(promo?.id!==id||promo.livemode!==(mode==="live"))fail("Promotion code not found in the configured Stripe mode",404);
 if(!promo.active)return clean(promo);
 return clean(await write("promotion_codes/"+id,{active:"false"}));
}

export async function addRegionalPrice({list,write,price,mode,body}) {
 const currency=body.currency,amount=body.amount;
 if(typeof currency!=="string"||!/^[a-z]{3}$/.test(currency)||!Number.isSafeInteger(amount)||amount<1||amount>100000000)fail("Enter a valid currency and positive minor-unit amount");
 const p=await priceDetails(path=>list(path+"?expand[]=currency_options"),price,mode);
 if(currency===p.currency||Object.hasOwn(p.currency_options||{},currency))fail("This currency already has a price. Existing amounts cannot be changed here.",409);
 const updated=await write("prices/"+encodeURIComponent(price),{["currency_options["+currency+"][unit_amount]"]:String(amount)});
 if(updated?.id!==price)fail("Stripe did not confirm the price update",503);
 return {currency,amount};
}
