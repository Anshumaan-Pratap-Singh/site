// Transactional email through Resend (https://resend.com/docs/api-reference/emails/send-email).
// The API key lives only in the Worker secret RESEND_API_KEY; it is never logged or returned.
export const EMAIL_FROM="OrbiTrading <noreply@orbitrading.org>";
export const EMAIL_REPLY_TO="support@orbitrading.org";
const RESEND_URL="https://api.resend.com/emails";

export class EmailError extends Error{constructor(message,retryable){super(message);this.retryable=retryable;}}

export function emailConfigured(env){return typeof env.RESEND_API_KEY==="string"&&env.RESEND_API_KEY.startsWith("re_");}

export function base64(bytes){
  let s="";
  for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
  return btoa(s);
}

const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);

// Plain paragraphs separated by blank lines become escaped <p> blocks; single newlines become <br>.
export function textToHtml(text){
  const body=String(text).split(/\n{2,}/).map(p=>"<p>"+escapeHtml(p).replace(/\n/g,"<br>")+"</p>").join("\n");
  return "<!doctype html><html><body style=\"font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1d1e26;max-width:640px\">"+body+"</body></html>";
}

// Sends one email. `key` is a stable idempotency key, so a retried send never produces a second email.
export async function sendEmail(env,{to,subject,text,attachments,key,headers},fetcher=fetch){
  if(!emailConfigured(env))throw new EmailError("Email sending is not configured",false);
  if(typeof to!=="string"||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(to))throw new EmailError("Invalid recipient",false);
  if(typeof key!=="string"||!key||key.length>256)throw new EmailError("Missing idempotency key",false);
  const payload={from:EMAIL_FROM,to:[to],reply_to:EMAIL_REPLY_TO,subject,text,html:textToHtml(text)};
  if(attachments?.length)payload.attachments=attachments;
  if(headers)payload.headers=headers;
  let r;
  try{
    r=await fetcher(RESEND_URL,{method:"POST",headers:{authorization:"Bearer "+env.RESEND_API_KEY,"content-type":"application/json","idempotency-key":key},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
  }catch(e){throw new EmailError("Email provider unreachable",true);}
  if(!r.ok)throw new EmailError("Email provider error "+r.status,r.status===429||r.status>=500||r.status===409);
  const data=await r.json().catch(()=>({}));
  return typeof data.id==="string"?data.id:"";
}
