// Live Stripe records for the Admin Panel. Read-only, bounded and admin-only.
// Every provider failure is reported with the permission it needs instead of
// being shown as an empty list or zero.
const MAX_PAGES=5;
const text=(v,n=256)=>typeof v==="string"?v.slice(0,n):null;
const num=v=>Number.isFinite(v)?v:null;

const PERMISSIONS={
  promotion_codes:"Promotion codes",coupons:"Coupons",subscriptions:"Subscriptions",products:"Products",prices:"Prices",
  charges:"Charges",invoices:"Invoices",refunds:"Refunds",customers:"Customers",
};
export function stripeProblem(e,resource){
  const permission=PERMISSIONS[resource]||resource;
  switch(e?.billingReason){
    case "permission_denied":return "Stripe key needs "+permission+": Read permission.";
    case "invalid_key":return "Stripe rejected the configured secret key (STRIPE_SECRET_KEY).";
    case "rate_limited":return "Stripe rate limit reached. Try again in a minute.";
    case "resource_missing":return "Stripe could not find this "+permission.toLowerCase()+" record.";
    case "invalid_request":return "Stripe rejected the "+permission.toLowerCase()+" request.";
    default:return "Stripe "+permission.toLowerCase()+" could not be retrieved ("+(e?.billingReason||"provider unavailable")+").";
  }
}

// Follows starting_after cursors; never more than MAX_PAGES requests.
export async function listAll(list,resource,params={},pagesLimit=MAX_PAGES){
  const rows=[];let after=null,more=false;
  for(let i=0;i<pagesLimit;i++){
    const query=new URLSearchParams({limit:"100",...params});if(after)query.set("starting_after",after);
    const r=await list(resource+"?"+query);
    if(!Array.isArray(r?.data))throw Object.assign(Error("Invalid Stripe list"),{billingReason:"stripe_unavailable"});
    rows.push(...r.data);more=!!r.has_more;after=r.data.at(-1)?.id;
    if(!more||!after)break;
  }
  return {rows,partial:more};
}

const discount=c=>c?{id:text(c.id,64),name:text(c.name),percent:num(c.percent_off),amount:num(c.amount_off),currency:text(c.currency,3),
  duration:text(c.duration,16),months:num(c.duration_in_months),valid:c.valid!==false,redeemed:num(c.times_redeemed)??0,
  limit:num(c.max_redemptions),redeemBy:num(c.redeem_by),products:Array.isArray(c.applies_to?.products)?c.applies_to.products.slice(0,20):null}:null;

// Every currently active promotion code on the account, whether it was made in
// this panel or directly in Stripe. `managed` marks the panel-created ones.
export async function activePromotionCodes(list,product){
  const {rows,partial}=await listAll(list,"promotion_codes",{active:"true","expand[]":"data.coupon.applies_to"});
  return {partial,codes:rows.filter(p=>typeof p?.id==="string"&&/^promo_[A-Za-z0-9]+$/.test(p.id)).map(p=>{
    const coupon=typeof p.coupon==="object"?p.coupon:null;
    return {id:p.id,code:text(p.code,64),active:!!p.active,created:num(p.created),expires:num(p.expires_at),redeemed:num(p.times_redeemed)??0,limit:num(p.max_redemptions),
      customer:typeof p.customer==="string"?p.customer:null,firstTime:!!p.restrictions?.first_time_transaction,
      minimum:num(p.restrictions?.minimum_amount),minimumCurrency:text(p.restrictions?.minimum_amount_currency,3),
      coupon:discount(coupon),managed:!!product&&p.metadata?.orbi_product===product&&coupon?.metadata?.orbi_product===product,
      appliesToProduct:!coupon?.applies_to?.products?.length||(!!product&&coupon.applies_to.products.includes(product))};
  })};
}

export async function stripeLive(list,kind,{price}={}){
  const hasPrice=id=>Array.isArray(price)?price.includes(id):price===id;
  if(kind==="coupons"){
    const {rows,partial}=await listAll(list,"coupons",{"expand[]":"data.applies_to"});
    return {partial,coupons:rows.map(discount).sort((a,b)=>Number(b.valid)-Number(a.valid))};
  }
  if(kind==="subscriptions"){
    const {rows,partial}=await listAll(list,"subscriptions",{status:"all","expand[]":"data.customer"},3);
    const subs=rows.map(s=>{
      const item=s.items?.data?.find(i=>hasPrice(i.price?.id))||s.items?.data?.[0],c=typeof s.customer==="object"?s.customer:null;
      return {id:text(s.id,64),status:text(s.status,32),created:num(s.created),trialEnd:num(s.trial_end),
        periodEnd:num(item?.current_period_end??s.current_period_end),cancelAtPeriodEnd:!!s.cancel_at_period_end,cancelAt:num(s.cancel_at),endedAt:num(s.ended_at),
        customer:c?{id:text(c.id,64),name:text(c.name),email:text(c.email)}:{id:text(s.customer,64),name:null,email:null},
        amount:num(item?.price?.unit_amount),currency:text(item?.price?.currency,3),interval:text(item?.price?.recurring?.interval,8),intervalCount:num(item?.price?.recurring?.interval_count),
        configuredPrice:hasPrice(item?.price?.id),discounted:Array.isArray(s.discounts)&&s.discounts.length>0};
    });
    const counts={};for(const s of subs)counts[s.status]=(counts[s.status]||0)+1;
    return {partial,counts,subscriptions:subs};
  }
  if(kind==="catalogue"){
    const [products,prices]=await Promise.all([listAll(list,"products",{active:"true"}),listAll(list,"prices",{active:"true","expand[]":"data.currency_options"})]);
    const names=new Map(products.rows.map(p=>[p.id,text(p.name)]));
    return {partial:products.partial||prices.partial,
      products:products.rows.map(p=>({id:text(p.id,64),name:text(p.name),description:text(p.description,300),created:num(p.created),defaultPrice:typeof p.default_price==="string"?p.default_price:null,taxCode:typeof p.tax_code==="string"?p.tax_code:null})),
      prices:prices.rows.map(p=>({id:text(p.id,64),product:typeof p.product==="string"?p.product:null,productName:names.get(p.product)||null,amount:num(p.unit_amount),currency:text(p.currency,3),
        type:text(p.type,16),interval:text(p.recurring?.interval,8),intervalCount:num(p.recurring?.interval_count),taxBehavior:text(p.tax_behavior,16),
        currencies:Object.keys(p.currency_options||{}).filter(k=>/^[a-z]{3}$/.test(k)).length||1,configured:hasPrice(p.id),nickname:text(p.nickname)}))};
  }
  if(kind==="payments"){
    const settled=await Promise.allSettled([
      list("charges?limit=25"),list("invoices?limit=25"),list("refunds?limit=10"),
    ]);
    const pick=(i,resource)=>settled[i].status==="fulfilled"&&Array.isArray(settled[i].value?.data)?{rows:settled[i].value.data}:{rows:[],error:stripeProblem(settled[i].reason,resource)};
    const charges=pick(0,"charges"),invoices=pick(1,"invoices"),refunds=pick(2,"refunds");
    return {
      charges:charges.rows.map(c=>({id:text(c.id,64),created:num(c.created),amount:num(c.amount),refunded:num(c.amount_refunded)??0,currency:text(c.currency,3),
        status:c.refunded?"refunded":c.amount_refunded>0?"partially refunded":text(c.status,32),email:text(c.billing_details?.email||c.receipt_email),
        description:text(c.description,200),disputed:!!c.disputed})),chargesError:charges.error||null,
      invoices:invoices.rows.map(v=>({id:text(v.id,64),number:text(v.number,64),created:num(v.created),status:text(v.status,32),total:num(v.total),paid:num(v.amount_paid),
        currency:text(v.currency,3),email:text(v.customer_email),reason:text(v.billing_reason,40)})),invoicesError:invoices.error||null,
      refunds:refunds.rows.map(r=>({id:text(r.id,64),created:num(r.created),amount:num(r.amount),currency:text(r.currency,3),status:text(r.status,32),reason:text(r.reason,40)})),refundsError:refunds.error||null,
    };
  }
  throw Object.assign(Error("Unknown Stripe report"),{status:400});
}
