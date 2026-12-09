// Text of subscription notices (UK subscription contract rules: reminder, cooling-off and end-of-contract
// notices). Pure functions so the wording can be unit-tested; sending happens in billing.mjs.
export const DAY=86400000;
export const FOOTER="Questions? Reply to this email or write to support@orbitrading.org.\n\nOrbiTrading is operated by Anshumaan Pratap Singh, Room 217D, Trinity View, 31 Friars' Road, Coventry, CV1 2JE, United Kingdom.";
export const CANCEL_STEPS="sign in at https://orbitrading.org/workspace/, open your profile menu, choose Manage subscription, select Cancel subscription and confirm";
const POLICY="https://orbitrading.org/legal/subscriptions/";

export function formatLondon(ms,time=true){
  return new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",weekday:"long",day:"numeric",month:"long",year:"numeric",...(time?{hour:"2-digit",minute:"2-digit",timeZoneName:"short"}:{})}).format(new Date(ms));
}
export function money(amount,currency){
  if(!Number.isInteger(amount)||typeof currency!=="string")return null;
  const fmt=new Intl.NumberFormat("en-GB",{style:"currency",currency:currency.toUpperCase()});return fmt.format(amount/10**fmt.resolvedOptions().maximumFractionDigits);
}
const test=t=>t?["TEST MODE - no real payment is involved."]:[];
const join=parts=>[...parts,FOOTER].join("\n\n");

export function cancellationText({trial,endsAt,isTest=false}){
  return join([...test(isTest),
    trial?"We have received your request to cancel your OrbiTrading Premium free trial.":"We have received your request to cancel your OrbiTrading Premium subscription.",
    trial?"Your trial will end on "+formatLondon(endsAt)+". You will not be charged.":"Your subscription will end on "+formatLondon(endsAt)+", at the end of the period you have already paid for. No further payments will be taken.",
    "You keep full access until then. When it ends we will email you to confirm.",
    "Changed your mind? You can resume from Manage subscription before that date.",
    "Your refund and cooling-off rights are explained in the Subscription and refund policy: "+POLICY]);
}

export function endedText({endedAt,reason,isTest=false}){
  const why=reason==="payment_failed"?"because a payment could not be taken after several attempts":reason==="payment_disputed"?"because a payment was disputed":reason==="cancellation_requested"?"as you requested":"";
  return join([...test(isTest),
    "Your OrbiTrading Premium subscription ended on "+formatLondon(endedAt)+(why?", "+why:"")+".",
    "Your access to Premium has ended and no further payments will be taken. Your account, saved progress and settings are kept, so you can subscribe again at any time. To delete your account, use Delete account in the account menu.",
    "We keep invoices, payment records and your contract confirmations for 6 years after the end of the UK tax year they relate to, because tax and consumer law require them.",
    "Your refund rights are explained in the Subscription and refund policy: "+POLICY]);
}

export function coolingOffText({amount,chargedAt,until,renewal=false,managed=false,isTest=false}){
  return join([...test(isTest),
    renewal?"Your annual OrbiTrading Premium subscription has renewed for another year. We took your renewal payment"+(amount?" of "+amount:"")+" on "+formatLondon(chargedAt)+".":"Your free trial has ended and your OrbiTrading Premium subscription has started. We took your first payment"+(amount?" of "+amount:"")+" on "+formatLondon(chargedAt)+".",
    "Your right to cancel: you have 14 days, until "+formatLondon(until)+", to cancel and get a refund for the days of "+(renewal?"this new year":"your first paid billing period")+" you have not used.",
    managed?"To use it, reply to this email or write to support@orbitrading.org.":"To use it, sign in at https://orbitrading.org/workspace/, open your profile menu, choose Manage subscription and select Cancel and refund. You can also reply to this email.",
    "If you do nothing, your subscription continues and renews at your selected billing interval until you cancel. To stop future payments without a refund, "+CANCEL_STEPS+".",
    "Full details: "+POLICY]);
}

export function refundText({refund,paid,usedDays,totalDays,endedAt,isTest=false}){
  return join([...test(isTest),
    "You cancelled your OrbiTrading Premium subscription within your 14-day cooling-off period. It ended on "+formatLondon(endedAt)+" and no further payments will be taken.",
    "Refund: "+refund+" of the "+paid+" you paid, for the "+(totalDays-usedDays)+" unused days of the "+totalDays+"-day period ("+usedDays+" day"+(usedDays===1?"":"s")+" used). It goes back to the card you paid with. Banks usually show it within 5 to 10 working days.",
    "Your access to Premium has ended. Your account, saved progress and settings are kept, so you can subscribe again at any time.",
    "We keep invoices, payment and refund records for 6 years after the end of the UK tax year they relate to, because tax and consumer law require them."]);
}

export function renewalReminderText({amount,dueAt,annual=false,isTest=false}){
  if(annual)return join([...test(isTest),
    "This is your advance reminder that your annual OrbiTrading Premium subscription renews for another year on "+formatLondon(dueAt,false)+".",
    "On that date we will take your annual payment"+(amount?" of "+amount:"")+". Your subscription renews automatically every year until you cancel. We will remind you again about 3 days before.",
    "To stop the renewal, "+CANCEL_STEPS+" before that date. You keep access until the end of the year you have paid for.",
    "If the renewal goes ahead, you have 14 days from the renewal payment to cancel and get a refund for the unused part of the new year. Your rights are explained in the Subscription and refund policy: "+POLICY]);
  return join([...test(isTest),
    "This is your regular reminder about your OrbiTrading Premium subscription.",
    "Your next payment"+(amount?" of "+amount:"")+" will be taken on "+formatLondon(dueAt,false)+". Your subscription renews automatically at your selected billing interval until you cancel. You keep access for the period you have paid for.",
    "To cancel, "+CANCEL_STEPS+" before that date. You keep access until the end of the period you have paid for.",
    "We send this reminder at least every 6 months. Your rights are explained in the Subscription and refund policy: "+POLICY]);
}

// Pro-rata cooling-off refund: a started day counts as used. Rounds down to the smallest currency unit.
export function proRataRefund(amountPaid,periodStart,periodEnd,at){
  const totalDays=Math.max(1,Math.round((periodEnd-periodStart)/DAY));
  const usedDays=Math.min(totalDays,Math.max(1,Math.ceil((at-periodStart)/DAY)));
  return {totalDays,usedDays,refund:Math.floor(amountPaid*(totalDays-usedDays)/totalDays)};
}
