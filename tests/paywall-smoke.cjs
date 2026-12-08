const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const context=await browser.newContext({serviceWorkers:"block",colorScheme:"dark"});
 const origin="http://127.0.0.1:8765";
 const html=fs.readFileSync("_site/index.html","utf8").replace(/<script src="(?!theme-control\.js")[^"]+"><\/script>/g,"").replace("</body>",'<script>window.tipCloud={on:true,user:{uid:"fixture",email:"fixture@example.com",getIdToken:async()=>"fixture"},ready:async()=>{},onChange:()=>{},signOut:async()=>{window.signedOut=true}};</script><script src="paywall.js"></script></body>');
 let fail=false,checkoutSuccess=false,multiplePlans=false,selectedPrice=null,managed=false;
 const accept=async page=>{for(const name of ["adultUk","acceptTerms","immediateAccess"])await page.locator("input[name="+name+"]").check();};
 await context.route(origin+"/",r=>r.fulfill({contentType:"text/html",body:html}));
 await context.route(origin+"/api/billing/session",r=>r.fulfill({status:fail?503:200,json:fail?{error:"Billing temporarily unavailable"}:{active:false,existing:false,hasCustomer:true,mode:"test",price:{amount:999,currency:"gbp",interval:"month",intervalCount:1},...(multiplePlans?{priceId:"price_Month",plans:[{months:1,priceId:"price_Month",amount:999,currency:"gbp",interval:"month",intervalCount:1},{months:3,priceId:"price_Quarter",amount:2599,currency:"gbp",interval:"month",intervalCount:3},{months:12,priceId:"price_Year",amount:7999,currency:"gbp",interval:"year",intervalCount:1}]}:{})}}));
 await context.route(origin+"/api/billing/checkout",r=>{const data=r.request().postDataJSON();selectedPrice=data.priceId;assert.equal(data.adultUk,true);assert.equal(data.acceptTerms,true);assert.equal(data.immediateAccess,true);return r.fulfill({status:checkoutSuccess?200:503,json:checkoutSuccess?{clientSecret:"cs_test_fixture_secret_fixture",publishableKey:"pk_test_fixture",...(managed?{managed:true,uiMode:"embedded"}:{})}:{error:"Test checkout message"}});});
 await context.route("https://js.stripe.com/clover/stripe.js",r=>r.fulfill({contentType:"application/javascript",body:'window.Stripe=(key,opts)=>(window.fixtureStripeOptions=opts,{initEmbeddedCheckout:async()=>({mount(node){node.textContent="Managed Stripe fields";},destroy(){}}),initCheckout:options=>(window.fixtureAppearance=options.elementsOptions.appearance,{changeAppearance(a){window.fixtureAppearance=a},loadActions:async()=>({type:"success",actions:{getSession:()=>window.fixturePromoSession||{total:{total:{amount:"£9.99"}}},applyPromotionCode:async(code)=>{if(code!=="HALF50")return {type:"error",error:{message:"Invalid promo code"}};const session=window.fixturePromoSession={total:{total:{amount:"£5.00"}},discountAmounts:[{promotionCode:"HALF50",percentOff:50,recurring:null}],recurring:{dueNext:{total:{amount:"£9.99"}}}};return {type:"success",session}},removePromotionCode:async()=>({type:"success",session:window.fixturePromoSession={total:{total:{amount:"£9.99"}}}}),confirm:async(options)=>{window.fixtureConfirmCalled=true;window.fixtureWalletEvent=options?.expressCheckoutConfirmEvent?.expressPaymentType||null;window.fixtureConfirmEmailSupplied=!!options&&Object.prototype.hasOwnProperty.call(options,"email");return {type:"error",error:{message:window.fixtureConfirmEmailSupplied?"Duplicate customer email":"Fixture card declined"}}}}}),createExpressCheckoutElement:options=>(window.fixtureWalletOptions=options,{handlers:{},on(name,cb){if(!["ready","loaderror","confirm","cancel"].includes(name))throw Error("Unsupported Stripe event "+name);this.handlers[name]=cb},mount(node){const button=document.createElement("button");button.type="button";button.textContent="Fixture Apple Pay";button.onclick=()=>this.handlers.confirm({expressPaymentType:"apple_pay"});node.append(button);this.handlers.ready({availablePaymentMethods:{applePay:true,googlePay:true}});},destroy(){}}),createPaymentElement:()=>({on(name,cb){if(name==="ready")this.ready=cb},mount(node){node.textContent="Secure Stripe fields";this.ready()},destroy(){}})})});'}));
 await context.route(origin+"/api/billing/logout",r=>r.fulfill({json:{ok:true}}));
 const page=await context.newPage();
 for(const [width,height] of [[1440,900],[1180,820],[768,1024],[390,844],[320,568],[1024,600]]){
   await page.setViewportSize({width,height});await page.goto(origin+"/");
   await page.getByRole("button",{name:"Subscribe – pay £9.99/month",exact:true}).waitFor();
   await page.getByRole("region",{name:"Key information before you subscribe"}).waitFor();
   const managing=page.getByRole("region",{name:"Managing your subscription"});await managing.waitFor();assert.ok(await managing.evaluate(el=>!!el.closest(".pw-overview")&&["Reminders","Cancelling","Price changes"].every(k=>el.textContent.includes(k))),"Use the summary column for subscription management information");
   assert.ok(await page.getByRole("region",{name:"Key information before you subscribe"}).evaluate(el=>!!el.closest(".pw-details")&&["Price","Renewal","Cooling-off"].every(k=>el.textContent.includes(k))),"Keep essential payment information next to consent");
   await page.waitForFunction(()=>{const logo=document.querySelector(".pw-logo img");return logo?.complete&&logo.naturalWidth>0&&new URL(logo.src).pathname==="/icons/icon-wordmark.svg"});
   assert.equal(await page.locator(".pw-art-svg image").getAttribute("href"),"icons/icon-wordmark.svg");
   assert.equal(await page.locator(".pw-logo svg").count(),0,"Subscription brand must use the canonical logo");
   assert.equal(await page.getByRole("button",{name:/wallet|manage subscription|manage existing subscription/i}).count(),0);
   const bounds=await page.evaluate(()=>{const s=document.querySelector(".pw-screen"),c=document.querySelector(".pw-card"),a=document.querySelector(".pw-art"),r=c.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,scroll:s.scrollWidth,client:s.clientWidth,art:a.querySelector("svg")!==null,hidden:document.querySelector("[data-billing-message]").hidden};});
   assert.ok(bounds.left>=0&&bounds.right<=width+1,JSON.stringify(bounds));assert.ok(bounds.scroll<=bounds.client+1);assert.ok(bounds.art&&bounds.hidden);
   if(width>800){
     assert.ok(bounds.width>width*.80&&bounds.left<width*.10&&bounds.right>width*.90,"Checkout must span both halves "+JSON.stringify(bounds));
     const columns=await page.evaluate(()=>{const a=document.querySelector(".pw-overview").getBoundingClientRect(),b=document.querySelector(".pw-details").getBoundingClientRect();return {left:a.left,right:a.right,detailLeft:b.left,detailRight:b.right,detailWidth:b.width,summaryWidth:a.width};});
     assert.ok(columns.right<columns.detailLeft&&columns.left<width*.15&&columns.detailRight>width*.85&&Math.abs(columns.summaryWidth-columns.detailWidth)<3,JSON.stringify(columns));
   }else{
     assert.ok(await page.evaluate(()=>document.querySelector(".pw-overview").getBoundingClientRect().bottom<=document.querySelector(".pw-details").getBoundingClientRect().top+1),"Mobile checkout must stack its sections");
   }
   const layout=await page.evaluate(()=>{const a=document.querySelector(".pw-overview").getBoundingClientRect(),b=document.querySelector(".pw-details").getBoundingClientRect(),c=document.querySelector(".pw-card").getBoundingClientRect();return {a:a.toJSON(),b:b.toJSON(),c:c.toJSON(),viewport:innerWidth};});
   if(width>800){assert.ok(layout.c.width>=width*.8,"Checkout must occupy both halves");assert.ok(layout.a.right<layout.b.left&&Math.abs(layout.a.top-layout.b.top)<2,"Plan and controls must be side by side");}
   else assert.ok(layout.a.bottom<=layout.b.top+1,"Mobile checkout must remain stacked");
   await page.getByRole("button",{name:"Sign out",exact:true}).scrollIntoViewIfNeeded();
   await page.screenshot({path:"smoke-paywall-"+width+"x"+height+".png"});
 }
 assert.equal(await page.getByRole("button",{name:"Contract confirmations",exact:true}).count(),0,"Contract confirmations belong in the account menu only");
 assert.equal(await page.getByRole("button",{name:"Subscribe – pay £9.99/month",exact:true}).isDisabled(),true);await accept(page);
 await page.getByRole("button",{name:"Subscribe – pay £9.99/month",exact:true}).click();await page.getByRole("alert").filter({hasText:"Test checkout message"}).waitFor({state:"visible"});
 await page.getByRole("button",{name:"Refresh access",exact:true}).click();await page.locator("[data-billing-message]").waitFor({state:"hidden"});
 checkoutSuccess=true;await accept(page);await page.getByRole("button",{name:"Subscribe – pay £9.99/month",exact:true}).click();await page.getByText("Secure Stripe fields").waitFor();assert.equal(page.url(),origin+"/");
 assert.equal(await page.locator(".pw-features").count(),1,"Plan summary must stay visible beside the UK payment form");assert.ok(await page.evaluate(()=>{const form=document.querySelector(".pw-payment-form"),details=document.querySelector(".pw-details"),card=document.querySelector(".pw-card").getBoundingClientRect();return details.contains(form)&&card.width>innerWidth*.8&&card.left<innerWidth*.1&&card.right>innerWidth*.9;}),"Payment must remain inside the widened checkout");
 assert.equal(await page.locator(".pw-overview .pw-features").count(),1);
 assert.equal(await page.locator(".pw-details .pw-payment-form").count(),1);
 assert.ok(await page.evaluate(()=>{const a=document.querySelector(".pw-overview").getBoundingClientRect(),b=document.querySelector(".pw-payment-form").getBoundingClientRect();return a.right<b.left&&document.querySelector(".pw-card").getBoundingClientRect().width>=innerWidth*.8;}),"Payment must use the right column of the full-width checkout");assert.equal(await page.evaluate(()=>{const f=document.querySelector(".pw-payment-form"),l=document.querySelector(".orbi-legal-links");return !!(f.compareDocumentPosition(l)&Node.DOCUMENT_POSITION_FOLLOWING);}),true);
 if((await page.viewportSize()).width>800){const artTop=()=>page.evaluate(()=>Math.round(document.querySelector(".pw-art").getBoundingClientRect().top));const before=await artTop();await page.evaluate(()=>{const s=document.querySelector(".pw-screen");s.scrollTop=s.scrollHeight;});await page.waitForTimeout(50);assert.equal(await artTop(),before,"Side artwork must stay fixed while the checkout scrolls");await page.evaluate(()=>{document.querySelector(".pw-screen").scrollTop=0;});}
 const colors=await page.evaluate(()=>({border:window.fixtureAppearance.rules[".Input"].border,field:window.fixtureAppearance.variables.colorBackground,accent:window.fixtureAppearance.variables.colorPrimary,standard:getComputedStyle(document.documentElement).getPropertyValue("--orbi-dark-field-line").trim()}));assert.equal(colors.border,"1px solid "+colors.standard);assert.equal(colors.field,"#20212c");assert.equal(colors.accent,"#6aa5ff");
 const toggle=page.getByRole("button",{name:"Theme",exact:true});await toggle.click();await page.getByRole("menuitemradio",{name:"Light"}).click();await page.waitForFunction(()=>window.fixtureAppearance.theme==="stripe");assert.equal(await page.evaluate(()=>localStorage.getItem("tradermath-theme")),"light");assert.equal(await page.getByText("Secure Stripe fields").isVisible(),true);await toggle.click();await page.getByRole("menuitemradio",{name:"Dark"}).click();await page.waitForFunction(()=>window.fixtureAppearance.theme==="night");
 assert.deepEqual(await page.evaluate(()=>window.fixtureWalletOptions.paymentMethods),{applePay:"always",googlePay:"always",link:"never"});
 assert.equal(await page.evaluate(()=>window.fixtureWalletOptions.buttonType.googlePay),"subscribe");
 assert.equal(await page.getByRole("button",{name:/wallet checkout|use wallet in browser|manage subscription/i}).count(),0);
 assert.equal(await page.evaluate(()=>{const w=document.querySelector(".pw-wallet-mount").getBoundingClientRect(),s=document.querySelector(".pw-wallet-separator").getBoundingClientRect(),c=document.querySelector(".pw-payment-element").getBoundingClientRect();return w.bottom<=s.top+1&&s.bottom<=c.top+1;}),true);
 const promo=page.getByLabel("Promo code");await promo.fill("INVALID");await page.getByRole("button",{name:"Apply",exact:true}).click();await page.getByText("Invalid promo code",{exact:true}).waitFor();await promo.fill("HALF50");await page.getByRole("button",{name:"Apply",exact:true}).click();await page.getByRole("button",{name:"Subscribe – pay £5.00 now",exact:true}).waitFor();await page.getByText("Discount applies to the first payment.",{exact:false}).waitFor();await page.getByRole("button",{name:"Remove",exact:true}).click();await page.getByRole("button",{name:"Subscribe – pay £9.99/month",exact:true}).waitFor();
 await page.getByRole("button",{name:"Fixture Apple Pay"}).click();await page.getByRole("alert").filter({hasText:"Fixture card declined"}).waitFor();assert.equal(await page.evaluate(()=>window.fixtureWalletEvent),"apple_pay");
 await page.getByRole("button",{name:/Subscribe – pay/}).click();await page.getByRole("alert").filter({hasText:"Fixture card declined"}).waitFor();
 assert.equal(await page.evaluate(()=>window.fixtureConfirmCalled),true);assert.equal(await page.evaluate(()=>window.fixtureConfirmEmailSupplied),false);assert.equal(await page.evaluate(()=>window.fixtureStripeOptions.developerTools.assistant.enabled),false);
 await page.getByRole("button",{name:"Back to plan"}).click();await page.getByRole("button",{name:"Subscribe – pay £9.99/month",exact:true}).waitFor();
 managed=true;await accept(page);await page.getByRole("button",{name:"Subscribe – pay £9.99/month",exact:true}).click();await page.getByText("Managed Stripe fields").waitFor();assert.ok(await page.evaluate(()=>{const mount=document.querySelector(".pw-embedded-checkout");return document.querySelector(".pw-details").contains(mount)&&document.querySelector(".pw-card").getBoundingClientRect().width>innerWidth*.8;}),"Managed checkout must use the widened layout");await page.getByRole("button",{name:"Back to plan"}).click();managed=false;
 multiplePlans=true;checkoutSuccess=false;
 for(const [width,height] of [[1440,900],[390,844],[320,568]]){
  await page.setViewportSize({width,height});await page.goto(origin+"/");
  await page.locator(".pw-plan-card").first().waitFor();
  assert.equal(await page.locator(".pw-plan-card").count(),3);
  assert.equal(await page.locator('[data-plan-months="3"] .pw-plan-equivalent strong').textContent(),"£8.66");
  assert.equal(await page.locator('[data-plan-months="12"] .pw-plan-equivalent strong').textContent(),"£6.67");
  assert.equal(await page.locator('[data-plan-months="12"] .pw-plan-saving').textContent(),"Save 33%");
  assert.equal(await page.locator('[data-plan-months="12"] .pw-plan-billing').textContent(),"Billed annually");
  assert.equal(await page.locator('[data-plan-months="3"] .pw-plan-billing').textContent(),"Billed quarterly");
  await page.evaluate(()=>{window.planIdentity=[document.querySelector(".pw-screen"),document.querySelector(".pw-brand"),document.querySelector(".pw-logo img"),document.querySelector(".pw-art-svg")];});
  await page.locator('[data-plan-months="12"]').click();
  assert.equal(await page.evaluate(()=>window.planIdentity.every((n,i)=>n===[document.querySelector(".pw-screen"),document.querySelector(".pw-brand"),document.querySelector(".pw-logo img"),document.querySelector(".pw-art-svg")][i]&&n.isConnected)),true,"Selecting a plan must retain both logos and the screen");
  assert.equal(await page.locator('[data-plan-months="12"]').getAttribute("aria-pressed"),"true");
  await page.getByRole("button",{name:"Subscribe – pay £79.99 every year",exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>{const s=document.querySelector(".pw-screen");return s.scrollWidth<=s.clientWidth+1;}),true);
 }
 await accept(page);await page.getByRole("button",{name:"Subscribe – pay £79.99 every year",exact:true}).click();
 await page.getByRole("alert").filter({hasText:"Test checkout message"}).waitFor({state:"visible"});
 assert.equal(selectedPrice,"price_Year");
 multiplePlans=false;
 fail=true;await page.getByRole("button",{name:"Refresh access",exact:true}).click();await page.getByRole("alert").filter({hasText:"Billing temporarily unavailable"}).waitFor({state:"visible"});
 assert.equal(await page.getByRole("button",{name:"Subscribe – pay £9.99/month",exact:true}).count(),0);
 await page.getByRole("button",{name:"Sign out",exact:true}).click();await page.waitForFunction(()=>window.signedOut===true);
 console.log("Paywall responsive layouts and checkout/refresh/error/sign-out controls passed at six viewports");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
