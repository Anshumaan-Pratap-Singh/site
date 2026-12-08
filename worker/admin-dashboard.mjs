/* Admin Panel: server-side UID checks are applied by billing.mjs.
 * Page markup uses the shared app shell; browser code and styles are generated
 * into ./admin-panel/assets.mjs from readable sources by scripts/build-admin-panel.cjs. */
import {adminShell,adminNav,titleCard} from "./admin-panel/shell.mjs";
import {trackerContent} from "./admin-panel/tracker-content.mjs";
import {panelCss,panelScript} from "./admin-panel/assets.mjs";
export {adminNav};

const html=adminShell({title:"Overview",active:"overview",
  styles:["/tracker-admin/style.css"],
  scripts:["/cloud.js","/orbital-v21.js","/admin-math.js","/tracker-admin/view.js","/admin/view.js"],
  content:titleCard("Overview","admin-status",'<button class="button" id="admin-retry" type="button" hidden>Retry</button><button class="button" id="admin-refresh" type="button">Refresh</button>')+
    '<div id="admin-workspace" hidden><div id="admin-content"></div><section id="admin-tracker" hidden><p id="status" role="status"></p>'+trackerContent+'</section></div>'});

export const ADMIN_CSP="default-src 'none'; script-src 'self' https://apis.google.com; style-src 'self' https://fonts.googleapis.com 'sha256-aY59ZYaje1MMNJKo8GOE9SZ9jWeq9IvOT/oLEV1JRvo='; img-src 'self' data:; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com; frame-src 'self' https://accounts.google.com https://trading-practice-aps.firebaseapp.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
export const adminHeaders=type=>({"content-type":type+"; charset=utf-8","cache-control":"private, no-store","x-content-type-options":"nosniff",
  "x-robots-tag":"noindex, nofollow","referrer-policy":"no-referrer","content-security-policy":ADMIN_CSP});

// Keep browser scripts as literal source, never Function.toString(). Wrangler's
// production bundler injects runtime helpers into functions that do not exist
// in the browser when only the function is serialized.
const themeScript=`(function themeBoot(){
  // Independent startup recovery if the main script fails to load.
  function startupFailure(){
    const status=document.getElementById("admin-status")||document.getElementById("status");
    if(!status||status.textContent!=="Checking administrator access…")return;
    status.textContent="Admin Panel could not start. Reload to try again.";
    const retry=document.getElementById("admin-retry");
    if(retry){retry.hidden=false;retry.onclick=()=>location.reload();}
    else {const button=document.createElement("button");button.textContent="Reload";button.onclick=()=>location.reload();status.after(button);}
  }
  window.addEventListener("error",e=>{
    const src=e.target?.src||"";
    if(/\\/(?:admin|tracker-admin)\\/view\\.js(?:\\?|$)|\\/cloud\\.js(?:\\?|$)/.test(src)||/\\/(?:admin|tracker-admin)\\/view\\.js(?:\\?|$)/.test(e.filename||""))startupFailure();
  },true);
  setTimeout(startupFailure,30000);
  document.addEventListener("DOMContentLoaded",()=>{
    const slot=document.getElementById("admin-theme");
    if(slot&&window.OrbiTheme){const control=window.OrbiTheme.button();control.classList.add("orb-settings-control");control.id="admin-theme";slot.replaceWith(control);}
  });
})();`;
const dashboardScript=panelScript;
export function adminDashboardPage(path,method){
  const files={"/admin/style.css":[panelCss,"text/css"],"/admin/view.js":[dashboardScript,"text/javascript"],"/admin/theme.js":[themeScript,"text/javascript"],"/admin/":[html,"text/html"]};
  const item=files[path];if(!item)return new Response("Not found",{status:404});
  return new Response(method==="HEAD"?null:item[0],{headers:adminHeaders(item[1])});
}
const safe=async fn=>{try{return await fn();}catch{return null;}};
const count=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0?v:null;
export async function readAdminSummary(env){
  const db=env.BILLING_DB,now=Date.now();
  const first=(sql,...args)=>db.prepare(sql).bind(...args).first();
  const all=(sql,...args)=>db.prepare(sql).bind(...args).all();
  const [billing,practice,tracker]=await Promise.all([
    safe(async()=>{
      if(!db)return null;
      const [customers,entitlements,sessions,webhooks,statuses]=await Promise.all([
        first("SELECT COUNT(*) AS total FROM customers"),
        first("SELECT COUNT(*) AS total, COALESCE(SUM(active),0) AS active FROM entitlements"),
        first("SELECT COUNT(DISTINCT uid) AS total FROM sessions WHERE expires_at > ?",now),
        first("SELECT MAX(processed_at) AS latest FROM webhook_events"),
        all("SELECT status, COUNT(*) AS total FROM entitlements GROUP BY status ORDER BY total DESC,status")
      ]);
      return {customers:count(customers?.total),entitlements:count(entitlements?.total),active:count(entitlements?.active),sessions:count(sessions?.total),lastWebhook:count(webhooks?.latest),statuses:statuses.results.map(r=>({status:String(r.status).slice(0,100),total:count(r.total)}))};
    }),
    safe(async()=>{
      if(!db)return null;
      const row=await first("SELECT COUNT(DISTINCT uid) AS participants,COUNT(*) AS completed,COALESCE(SUM(correct),0) AS correct FROM ranked_attempts WHERE deleted=0 AND submitted_at IS NOT NULL AND day >= ?",Math.floor(now/86400000)-29);
      return {participants:count(row?.participants),completed:count(row?.completed),correct:count(row?.correct)};
    }),
    safe(async()=>{
      if(!env.TRACKER_ADMIN)return null;
      const res=await env.TRACKER_ADMIN.fetch(new Request("https://tracker.internal/admin/overview",{signal:AbortSignal.timeout(8000)}));
      if(!res.ok)return null;
      const row=await res.json();return Object.fromEntries(["firms","sources","enabled","stored","failed","stale"].map(k=>[k,count(row[k])]));
    })
  ]);
  return {at:now,billing,practice,tracker};
}
export async function readAdminAccounts(db,{after="",uid=""}={}){
  const sql="SELECT c.uid,e.active,e.status,e.checked_at AS checkedAt FROM customers c LEFT JOIN entitlements e ON e.uid=c.uid WHERE "+(uid?"c.uid=?":"c.uid>?")+" ORDER BY c.uid LIMIT 51";
  const result=await db.prepare(sql).bind(uid||after).all(),rows=result.results;
  return {rows:rows.slice(0,50),after:!uid&&rows.length>50?rows[49].uid:null};
}
