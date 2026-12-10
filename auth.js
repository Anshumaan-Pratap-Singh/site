/* Sign-in screens and account menu (27 Nov), the same as the Maths Workbook's. Outside Claude (GitHub Pages, the
   Home Screen app, the Android app) an account is required; window.tipCloud (cloud.js) does the signing in and sync.
   Inside the Claude artifact this file does nothing. Backdrop: option C (order books, trade tape, candles, formulas
   in the KaTeX fonts the app already ships). */
(function () {
  if (window.claude || window.__tipNoGate) return;   /* __tipNoGate: the automated tests */
  const doc = document, H = (t, a, ...k) => { const e = doc.createElement(t); for (const n in a || {}) n === "class" ? e.className = a[n] : n.startsWith("on") ? e.addEventListener(n.slice(2), a[n]) : e.setAttribute(n, a[n]); k.flat().forEach(c => c != null && e.append(c.nodeType ? c : doc.createTextNode(c))); return e; };
  const html = s => { const t = doc.createElement("template"); t.innerHTML = s; return t.content; };
  const publicShell=!!doc.querySelector(".orbi-public .site-header"),adminShell=!!doc.body?.classList.contains("orbi-admin"),externalShell=publicShell||adminShell;
  if(!externalShell)doc.documentElement.classList.add("au-gate");   /* app hidden until signed in */

  const MSG = {
    "auth/requires-recent-login": "For your security, sign out, sign in again, then delete your account within 4 minutes.", "auth/invalid-credential": "Wrong email or password.", "auth/wrong-password": "Wrong email or password.", "auth/user-not-found": "No account with that email.",
    "auth/invalid-email": "That email doesn't look right.", "auth/email-already-in-use": "There's already an account with that email. Sign in instead.",
    "auth/weak-password": "Use at least 8 characters, including a number.", "auth/too-many-requests": "Too many tries. Wait a few minutes and try again.",
    "auth/network-request-failed": "You're offline. Connect to the internet to sign in.", "auth/popup-closed-by-user": "The sign-in window closed before sign-in finished. Open this page in Chrome or Safari and try again.", "auth/cancelled-popup-request": "Sign-in was cancelled. Try again.",
    "auth/popup-blocked": "Your browser blocked the sign-in window. Open this page in Chrome or Safari and allow popups.", "auth/operation-not-supported-in-this-environment": "This browser cannot open this sign-in method. Use Chrome or Safari.", "auth/web-storage-unsupported": "This browser blocks the storage sign-in needs. Open in a normal browser tab.",
    "auth/admin-restricted-operation": "New accounts can't be created right now. Please try again later.", "auth/account-exists-with-different-credential": "There's already an account with this email. Sign in the way you did before, then try again.", "auth/web-storage-unsupported": "Your browser is blocking the storage sign-in needs. Turn off private browsing and try again.", "auth/unauthorized-domain": "Sign-in isn't set up for this address yet.", "auth/user-disabled": "This account has been turned off.", "auth/operation-not-allowed": "This sign-in provider is not enabled in Firebase yet.", "auth/account-exists-with-different-credential": "An account already exists for this email. Sign in using your original method."
  };
  const msg = e => (e && e.code in MSG) ? MSG[e.code] : (e && e.message) || "Something went wrong. Try again.";
  const G = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.8-6.8C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>';
  const MS = '<span class="au-ms" aria-hidden="true"><i style="background:#f25022"></i><i style="background:#7fba00"></i><i style="background:#00a4ef"></i><i style="background:#ffb900"></i></span>';


  /* ---------- Quant Terminal: decorative, deterministic market illustration ---------- */
  function backdrop() {
    // All market figures are illustrative, deterministic and independent of the account.
    let seed=712;const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
    const f=n=>Number(n).toFixed(1), path=(points)=>'M'+points.map(p=>p.map(f).join(' ')).join('L');
    const edge='M707 -12C688 246 624 572 470 912';
    const prices=[];let p=315;
    for(let i=0;i<49;i++){p+=-3.45+(rand()-.46)*23+Math.sin(i*.39)*2.8;prices.push(p);}
    let candles='',volumes='',mid=[],upper=[],lower=[];
    for(let i=0;i<prices.length;i++){
      const close=prices[i],open=i?prices[i-1]:close+9,x=43+i*10.8,y=Math.min(open,close),h=Math.max(2.6,Math.abs(open-close)),up=close<open;
      candles+='<g opacity="'+(up?.94:.70)+'"><path d="M'+f(x)+' '+f(y-4-rand()*11)+'V'+f(y+h+4+rand()*12)+'" stroke="'+(up?'var(--au-art-highlight)':'var(--au-art-mid)')+'" stroke-width=".85"/><rect x="'+f(x-3.1)+'" y="'+f(y)+'" width="6.2" height="'+f(h)+'" rx=".65" fill="'+(up?'url(#au-candle)':'var(--au-art-shade)')+'" stroke="'+(up?'var(--au-art-highlight)':'var(--au-art-mid)')+'" stroke-width=".65"/></g>';
      const v=7+Math.abs(open-close)*1.8+rand()*12;
      volumes+='<rect x="'+f(x-3.1)+'" y="'+f(405-v)+'" width="6.2" height="'+f(v)+'" rx=".8" fill="var(--au-art-highlight)" opacity="'+(up?.31:.13)+'"/>';
      const mean=prices.slice(Math.max(0,i-7),i+1).reduce((a,b)=>a+b,0)/Math.min(i+1,8);
      mid.push([x,mean+4]);upper.push([x,mean-25-6*Math.sin(i*.25)]);lower.push([x,mean+27+9*Math.sin(i*.22)]);
    }
    let grid='';
    for(let i=0;i<7;i++){let y=84+i*45;grid+='<path d="M32 '+y+'H585" stroke="var(--au-art-mid)" stroke-opacity=".13" stroke-dasharray="2 5"/>';}
    for(let i=0;i<8;i++){let x=43+i*72;grid+='<path d="M'+x+' 62V410" stroke="var(--au-art-mid)" stroke-opacity=".10"/>';}
    const band=path(upper)+'L'+lower.slice().reverse().map(p=>p.map(f).join(' ')).join('L')+'Z';
    // Isometric volatility surface: perspective lattice, shaded facets, dense point lights.
    const R=34,C=65,vertices=[];
    for(let row=0;row<R;row++){
      const t=row/(R-1),line=[];
      for(let col=0;col<C;col++){
        const u=col/(C-1),k=u*2-1;
        const z=71*Math.exp(-Math.pow((u-.66)*4.8,2)-Math.pow((t-.38)*3.4,2))
          +37*Math.exp(-Math.pow((u-.23)*5.2,2)-Math.pow((t-.70)*4.5,2))
          +16*Math.sin(u*12+t*5)+9*Math.cos(u*22-t*8);
        line.push([296+k*(222+t*258)+t*40,531+t*343-z*(.65+t*.55),z]);
      }
      vertices.push(line);
    }
    let mesh='',facets='',wires='',highlights='';
    for(let row=0;row<R;row++){
      const t=row/(R-1),line=vertices[row];
      if(row<R-1)for(let col=0;col<C-1;col+=2){
        const a=line[col],b=line[col+2],c=vertices[row+1][col+2],d=vertices[row+1][col];
        if(!b||!c)continue;
        const z=(a[2]+b[2]+c[2]+d[2])/4;
        facets+='<path d="'+path([a.slice(0,2),b.slice(0,2),c.slice(0,2),d.slice(0,2)])+'Z" fill="var(--au-art-mid)" opacity="'+(.018+Math.max(0,z)*.0009).toFixed(3)+'"/>';
      }
      if(row%2===0)wires+='<path d="'+path(line.map(p=>p.slice(0,2)))+'" fill="none" stroke="var(--au-art-mid)" stroke-width=".65" opacity="'+(.14+t*.10).toFixed(2)+'"/>';
      if(row===9||row===19)highlights+='<path d="'+path(line.map(p=>p.slice(0,2)))+'" fill="none" stroke="var(--au-art-highlight)" stroke-width="1.25" opacity=".55"/>';
      for(let col=0;col<C;col++){
        const v=line[col],op=(.17+.40*t+Math.max(0,v[2])*.003)*(.60+.4*Math.sin(col/(C-1)*Math.PI));
        mesh+='<circle cx="'+f(v[0])+'" cy="'+f(v[1])+'" r="'+(.56+t*.82+(col%8===0?.25:0)).toFixed(2)+'" fill="var(--au-art-highlight)" opacity="'+Math.min(.92,op).toFixed(2)+'"/>';
      }
    }
    for(let col=0;col<C;col+=4)wires+='<path d="'+path(vertices.map(r=>r[col].slice(0,2)))+'" fill="none" stroke="var(--au-art-highlight)" stroke-width=".65" opacity=".17"/>';
    let orbits='';
    for(let i=0;i<7;i++)orbits+='<ellipse cx="316" cy="618" rx="'+(230+i*23)+'" ry="'+(95+i*12)+'" transform="rotate(-17 316 618)" fill="none" stroke="var(--au-art-highlight)" stroke-width=".65" opacity="'+(.10-i*.009).toFixed(3)+'"/>';
    return '<svg class="au-terminal-art" viewBox="0 0 720 900" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'+
      '<defs><clipPath id="au-terminal-clip"><path d="'+edge+'H0V-12Z"/></clipPath>'+
      '<linearGradient id="au-terminal-wash" x1="0" y1="0" x2="1" y2="1"><stop stop-color="var(--au-art-bg-start)"/><stop offset=".48" stop-color="var(--au-art-bg-mid)"/><stop offset="1" stop-color="var(--au-art-bg-end)"/></linearGradient>'+
      '<radialGradient id="au-mesh-wash" cx=".55" cy=".63" r=".65"><stop stop-color="var(--au-art-mid)" stop-opacity=".25"/><stop offset="1" stop-color="var(--au-art-mid)" stop-opacity="0"/></radialGradient>'+
      '<linearGradient id="au-candle"><stop stop-color="var(--au-art-mid)"/><stop offset=".6" stop-color="var(--au-art-highlight)"/><stop offset="1" stop-color="var(--au-art-highlight)"/></linearGradient>'+
      '<linearGradient id="au-rim" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--au-art-mid)" stop-opacity=".48"/><stop offset=".45" stop-color="var(--au-art-highlight)"/><stop offset=".75" stop-color="var(--au-art-highlight)"/><stop offset="1" stop-color="var(--au-art-mid)" stop-opacity=".65"/></linearGradient>'+
      '<linearGradient id="au-chart-area" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--au-art-highlight)" stop-opacity=".16"/><stop offset="1" stop-color="var(--au-art-highlight)" stop-opacity="0"/></linearGradient></defs>'+
      '<g clip-path="url(#au-terminal-clip)"><rect width="720" height="900" fill="url(#au-terminal-wash)"/>'+
      '<path d="M-60 170C80 30 150 -30 355 -20" fill="none" stroke="var(--au-art-highlight)" stroke-width="65" opacity=".035"/>'+
      '<g font-family="Inter, sans-serif" class="au-market-chart"><g transform="translate(0 37)">'+
      grid+'<path d="'+path(mid)+'L561 405H43Z" fill="url(#au-chart-area)"/>'+
      '<path d="'+band+'" fill="var(--au-art-highlight)" opacity=".07"/><path d="'+path(upper)+'" fill="none" stroke="var(--au-art-mid)" stroke-width=".8" stroke-dasharray="4 5" opacity=".38"/><path d="'+path(lower)+'" fill="none" stroke="var(--au-art-mid)" stroke-width=".8" stroke-dasharray="4 5" opacity=".38"/>'+
      volumes+candles+'<path d="'+path(mid)+'" fill="none" stroke="var(--au-art-highlight)" stroke-width="1.5" opacity=".82"/>'+
      '<path d="M35 405H581" stroke="var(--au-art-mid)" opacity=".34"/><circle cx="'+f(mid.at(-1)[0])+'" cy="'+f(mid.at(-1)[1])+'" r="3.4" fill="var(--au-art-highlight)"/>'+
      '</g></g>'+
      '<rect y="460" width="720" height="440" fill="url(#au-mesh-wash)"/>'+orbits+
      '<g class="au-terminal-mesh">'+facets+wires+highlights+mesh+'</g>'+
      '</g><path class="au-terminal-rim-halo" d="'+edge+'" fill="none" stroke="var(--au-art-highlight)" stroke-width="16" opacity=".20"/><path class="au-terminal-rim" d="'+edge+'" fill="none" stroke="url(#au-rim)" stroke-width="1.8" vector-effect="non-scaling-stroke"/>'+
      '</svg>';
  }
  function brand() {
    const mark=H("span",{class:"au-brand-mark","aria-hidden":"true"},H("i"),H("i"),H("i"));
    return H("div",{class:"au-top"},mark,H("div",{class:"au-brand-copy"},H("b",null,"OrbiTrading"),H("span",{class:"au-brand-sub"},"TRADING INTERVIEW PREPARATION")),window.OrbiTheme?.button());
  }

  /* ---------- screens ---------- */
  let root = null, mode = "login", busy = false, ssoBusy = "", err = "", info = "", form = { name: "", email: "", pw: "" }, show = false;
  const C = () => window.tipCloud;
  function field(label, type, key, auto) {
    const inp = H("input", { type: type === "password" && show ? "text" : type, autocomplete: auto, autocapitalize: "none", spellcheck: "false", oninput: e => { form[key] = e.target.value; if (mode === "create" && key === "pw") rules(); } });
    inp.value = form[key];
    return H("label", { class: "au-f" }, H("span", null, label), H("span", { class: "au-inp" }, html(key === "email" ? '<svg class="au-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg>' : key === "pw" ? '<svg class="au-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></svg>' : '<svg class="au-field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg>'), inp,
      type === "password" ? H("button", { type: "button", class: "au-eye", onclick: () => { show = !show; draw(); } }, show ? "Hide" : "Show") : null));
  }
  function rules() {
    const r = root.querySelectorAll(".au-rule"); if (!r.length) return;
    const ok = form.pw.length >= 8, num = /\d/.test(form.pw);
    r[0].className = "au-rule" + (ok ? " ok" : ""); r[0].textContent = (ok ? "✓" : "○") + " At least 8 characters";
    r[1].className = "au-rule" + (num ? " ok" : ""); r[1].textContent = (num ? "✓" : "○") + " Includes a number";
  }
  const go = m => { mode = m; err = ""; info = ""; draw(); };
  async function run(f) { err = ""; info = ""; busy = true; draw(); try { await f(); } catch (e) { err = msg(e); } busy = false; draw(); }
  async function googleLogin() {
    if (busy) return;
    const native=!!window.WBAndroid?.googleSignIn;
    err="";info=native?"Choose your Google account…":"";busy=true;ssoBusy="google";draw();
    try{
      if(!native){await C().googleRedirect();return;}
      await C().google();
      if(C().on){if(doc.documentElement.hasAttribute("data-orbi-paywall")){open();window.dispatchEvent(new Event("orbi-auth-ready"));}else location.reload();}
    }catch(e){err=msg(e);info="";}
    finally{busy=false;ssoBusy="";if(!C().on)draw();}
  }
  async function microsoftLogin() {
    if(busy)return;
    err="";info="";
    if(window.WBAndroid?.googleSignIn){
      info="Microsoft sign-in opens in your browser. Your browser and app sessions are separate; use Google or email to sign into the app.";
      draw();
      try{if(window.WBAndroid.openMicrosoftBrowser)window.WBAndroid.openMicrosoftBrowser();else if(window.WBAndroid.openBillingBrowser)window.WBAndroid.openBillingBrowser();}
      catch(e){err=msg(e);draw();}
      return;
    }
    busy=true;ssoBusy="microsoft";info="";draw();
    try{await C().microsoftRedirect();}
    catch(e){err=msg(e);info="";}
    finally{busy=false;ssoBusy="";if(!C().on)draw();}
  }
  function sso(verb) {
    const g=H("button",{type:"button",class:"au-sso",onclick:googleLogin});g.append(html(G),ssoBusy==="google"?"Signing in…":verb+" with Google");g.disabled=busy;
    const m=H("button",{type:"button",class:"au-sso",onclick:microsoftLogin});m.append(html(MS),ssoBusy==="microsoft"?"Signing in…":verb+" with Microsoft");m.disabled=busy;
    return [g, m, H("div", { class: "au-or" }, "or with email")];
  }
  const note = () => [err ? H("div", { class: "au-err", role: "alert" }, err) : null, info ? H("div", { class: "au-note" }, info) : null];
  const pri = (t, bt) => { const b = H("button", { class: "au-pri" }, busy ? bt : t); if (busy) b.disabled = true; return b; };
  function body() {
    const u = C().user;
    if (mode === "login") return H("form", { onsubmit: e => { e.preventDefault(); if (!form.email || !form.pw) { err = "Enter your email and password."; return draw(); } run(() => C().signIn(form.email, form.pw)); } },
      H("h2", null, "Sign in"), sso("Continue"),
      field("Email", "email", "email", "email"), field("Password", "password", "pw", "current-password"), note(), pri("Sign in", "Signing in…"),
      H("div", { class: "au-links" }, H("button", { type: "button", onclick: () => go("forgot") }, "Forgot password?"), H("button", { type: "button", onclick: () => go("create") }, "Create account")));
    if (mode === "create") {
      const f = H("form", { onsubmit: e => { e.preventDefault();
          if (!form.name.trim() || !form.email.trim()) { err = "Enter your name and email."; return draw(); }
          if (form.pw.length < 8 || !/\d/.test(form.pw)) { err = "Use at least 8 characters, including a number."; return draw(); }
          run(() => C().signUp(form.name, form.email, form.pw)); } },
        H("h2", null, "Create your account"), H("p", { class: "au-sub" }, "Save your progress and use it on any device."), sso("Sign up"),
        field("Name", "text", "name", "name"), field("Email", "email", "email", "email"), field("Password", "password", "pw", "new-password"),
        H("div", { class: "au-rule" }), H("div", { class: "au-rule", style: "margin-bottom:14px" }), note(), pri("Create account", "Creating…"),
        H("p", { class: "au-center" }, "Already have an account? ", H("button", { type: "button", onclick: () => go("login") }, "Sign in")));
      return f;
    }
    if (mode === "forgot") return H("form", { onsubmit: e => { e.preventDefault(); if (!form.email.trim()) { err = "Enter your account email."; return draw(); } run(async () => { await C().resetPassword(form.email); info = "If there's an account for that email, a reset link is on its way. Check spam too."; }); } },
      H("h2", null, "Reset your password"), H("p", { class: "au-sub" }, "Enter your account email and we'll send you a link to choose a new password."),
      field("Email", "email", "email", "email"), note(), pri("Send reset link", "Sending…"),
      H("div", { class: "au-note" }, "Signed up with Google or Microsoft? You don't have a password here. Use those buttons on the sign-in screen instead."),
      H("p", { class: "au-center" }, H("button", { class: "orbi-back-control", type: "button", onclick: () => go("login") }, html('<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>'), H("span",null,"Back to sign in"))));
    const em = (u && u.email) || form.email, cont = pri("I've verified, continue", "Checking…"), again = H("button", { class: "au-sec" }, "Resend email");
    cont.onclick = () => run(async () => { if (await C().checkVerified()) location.reload(); else err = "Not verified yet. Open the link in the email first."; });
    again.onclick = () => run(async () => { await C().resendVerification(); info = "Sent again. Check spam too."; }); if (busy) again.disabled = true;
    return H("div", null, H("h2", null, "Check your email"), H("p", { class: "au-sub" }, "We sent a verification link to ", H("b", null, em), ". Open it on any device, then come back here."),
      note(), cont, again, H("p", { class: "au-center" }, "Can't find it? Check spam, or ", H("button", { type: "button", onclick: () => C().signOut().then(() => go("create")) }, "use a different email"), "."));
  }
  function publicBackURL() {
    const base=new URL(doc.baseURI),u=new URL(location.href);
    let fromDemo=u.searchParams.get("from")==="demo";
    try { const ref=new URL(doc.referrer); if(ref.origin===u.origin&&/\/demo(?:\/index\.html|\/)?$/.test(ref.pathname))fromDemo=true; } catch {}
    return new URL(fromDemo?"demo/":"landing/",base).href;
  }
  function draw() {
    hideLoading();
    if (!root) { root = H("div", { class: "au" }); root.append(H("div", { class: "au-bg", "aria-hidden": "true" })); root.firstChild.innerHTML = backdrop(); root.append(H("a",{class:"au-back orbi-back",href:publicBackURL(),"aria-label":"Back"},html('<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>'),H("span",null,"Back"))); root.append(H("main", { class: "au-main" })); doc.body.append(root); }
    const focus = doc.activeElement && root.contains(doc.activeElement) ? [...root.querySelectorAll("input")].indexOf(doc.activeElement) : -1;
    const card = H("div", { class: "au-card" + (mode === "create" ? " au-compact" : "") },
      brand(), body());
    card.append(html("<nav class=\"orbi-legal-links\" aria-label=\"Legal information and support\"><a href=\"mailto:support@orbitrading.org\">Support</a><a href=\"legal/terms/\">Terms</a><a href=\"legal/privacy/\">Privacy</a><a href=\"legal/subscriptions/\">Subscriptions &amp; refunds</a></nav>"));
    root.lastChild.replaceChildren(card); rules();
    if (focus >= 0) { const i = root.querySelectorAll("input")[focus]; if (i) { i.focus(); i.setSelectionRange && i.type !== "email" && i.setSelectionRange(i.value.length, i.value.length); } }
  }
  // One shared, non-blocking-of-layout loader for auth and billing handoffs.
  let loading=null;
  const showLoading=(message="Signing in…")=>{
    if(!loading){
      const ring=H("div",{class:"orbi-loading-orbit","aria-hidden":"true"},
        H("span",{class:"orbi-loading-ring"}),H("span",{class:"orbi-loading-ring inner"}),
        H("span",{class:"orbi-loading-mark"},H("i"),H("i"),H("i")));
      const copy=H("div",{class:"orbi-loading-copy"},H("strong",null,"OrbiTrading"),H("p",{class:"orbi-loading-label"},message));
      loading=H("div",{class:"au-splash orbi-loading",role:"status","aria-live":"polite"},H("div",{class:"orbi-loading-content"},ring,copy));
      doc.body.append(loading);
    }
    const label=loading.querySelector(".orbi-loading-label");if(label.textContent!==message)label.textContent=message;
  };
  const hideLoading=()=>{if(loading){loading.remove();loading=null;}};
  window.OrbiLoading=Object.freeze({show:showLoading,hide:hideLoading});
  function splash() { showLoading("Signing in…"); }
  function open() {
    doc.documentElement.classList.remove("au-gate"); if (root) { root.remove(); root = null; }
    if(doc.documentElement.hasAttribute("data-orbi-paywall")&&C()?.on)showLoading("Checking your access…");else hideLoading();
    accountBtn();
  }

  /* ---------- account menu, the initial in the header ---------- */
  let publicAccount=null,publicAccountCleanup=null;
  function accountBtn() {
    const put = () => {
      const signIn=publicShell?doc.querySelector(".site-header .button.compact"):null;
      const top=publicShell?signIn:doc.querySelector(".top .theme-dd:not(.au-acc)");
      if(!top||doc.querySelector(".au-acc"))return;
      const u=C()?.user;if(!u||!C()?.on)return;
      const ini = ((u.displayName || u.email || "?").trim()[0] || "?").toUpperCase(), pw = (u.providerData||[]).some(p => p.providerId === "password");
      const wrap = H("div", { class: "theme-dd au-acc" }), btn = H("button", { class: "au-av", "aria-label": "Account", "aria-haspopup": "menu", "aria-expanded": "false" }, ini);
      let menu = null;
      // The UID allowlist lives exclusively in the Worker. A role is never inferred
      // from an email, subscription, local storage or a client-side claim.
      let roleCheck = null;
      function checkAdmin() {
        if (window.OrbiTextAccess) return window.OrbiTextAccess.refresh();
        if (roleCheck) return roleCheck;
        roleCheck = (async () => {
          if (C()?.user?.uid !== u.uid || !u.uid || typeof u.getIdToken !== "function") return false;
          const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 8000);
          try {
            const token = await u.getIdToken();
            if (C()?.user?.uid !== u.uid || !token) return false;
            const res = await fetch("/api/admin/access", {headers:{authorization:"Bearer "+token},cache:"no-store",signal:controller.signal});
            /* 428: an administrator still to pass two-step verification; the panel itself asks for the code. */
            return (res.status === 428 || res.ok && (await res.json()).admin === true) && C()?.user?.uid === u.uid;
          } catch { return false; } finally { clearTimeout(timeout); }
        })().finally(() => { roleCheck = null; });
        return roleCheck;
      }
      const close = () => { if (menu) { menu.remove(); menu = null; btn.setAttribute("aria-expanded", "false"); } };
      btn.onclick = () => {
        if (menu) return close();
        const inf = H("div", { class: "au-minfo", role:"status", hidden:"" });
        const report = text => { inf.textContent = text; inf.hidden = !text; };
        // Grouped account menu (10 Dec 2026): Account and Help sections, one tinted
        // icon per item, Sign out and Delete account side by side at the bottom.
        const svgI=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
        const ICON={
          card:svgI('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/>'),
          home:svgI('<path d="M3 11l9-7 9 7"/><path d="M5 10v9a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-9"/>'),
          cap:svgI('<path d="M2 9l10-5 10 5-10 5Z"/><path d="M6 11v5c3 2 9 2 12 0v-5M22 9v6"/>'),
          gift:svgI('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7M12 8C10.5 4.5 7 4 7 6.5S10 8 12 8zM12 8c1.5-3.5 5-4 5-1.5S14 8 12 8z"/>'),
          lock:svgI('<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'),
          mega:svgI('<path d="M4 10v4a1 1 0 0 0 1 1h3l6 4V5L8 9H5a1 1 0 0 0-1 1Z"/><path d="M18 9a4 4 0 0 1 0 6"/>'),
          doc:svgI('<path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>'),
          exit:svgI('<path d="M10 17l5-5-5-5M15 12H3M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>'),
          trash:svgI('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>'),
          admin:svgI('<circle cx="12" cy="12" r="4"/><path d="M12 2a10 10 0 1 0 10 10M12 2v3m10 7h-3M5 19l2-2"/><circle cx="19" cy="5" r="2"/>')};
        const action = (label, svg, handler, tone="") => {
          const b = H("button", { type:"button", class:"theme-opt au-menu-action"+(tone?" au-tone-"+tone:""), role:"menuitem" }, H("i",{class:"au-mi","aria-hidden":"true"},html(svg)), H("span",null,label));
          b.onclick = async () => { b.disabled=true; b.setAttribute("aria-busy","true"); report(""); try{await handler();}catch(e){report(msg(e));}finally{b.disabled=false;b.removeAttribute("aria-busy");} };
          return b;
        };
        const group = (title, ...items) => { items=items.filter(Boolean); return items.length?H("div",{class:"au-mgroup",role:"group","aria-label":title||"Admin"},title?H("div",{class:"au-mhead","aria-hidden":"true"},title):null,...items):null; };
        const plan=typeof window.OrbiBilling?.plan==="function"?window.OrbiBilling.plan():"";
        const name=u.displayName||"Your account",initials=ini;
        const out=action("Sign out",ICON.exit,async()=>{close();if(externalShell)try{await fetch("/api/billing/logout",{method:"POST",credentials:"same-origin",keepalive:true,signal:AbortSignal.timeout(4000)});}catch{}return C().signOut();},"out");
        const del=typeof C().deleteAccount === "function" ? action("Delete account",ICON.trash,()=>{close();if(externalShell){location.assign("/workspace/?account=delete");return;}deleteAccountDialog();},"danger") : null;
        menu = H("div", { class: "theme-menu au-menu au-menu-grouped", role: "menu", "aria-label":"Account options" },
          H("div", { class: "au-who" }, H("i",{class:"au-avatar","aria-hidden":"true"},initials), H("div",{class:"au-who-text"}, H("b", null, name), H("span", null, u.email || ""), plan?H("em",{class:"au-plan au-plan-"+plan.toLowerCase()},plan):null)),
          group("Account",
            externalShell?action("Open workspace",ICON.home,()=>{close();location.assign("/workspace/");},"blue"):null,
            typeof window.OrbiBilling?.manage === "function" ? action("Manage subscription",ICON.card,()=>{close();return window.OrbiBilling.manage();},"blue") : externalShell?action("Manage subscription",ICON.card,()=>{close();location.assign("/workspace/?account=subscription");},"blue"):null,
            action("University",ICON.cap,()=>{close();if(externalShell){location.assign("/workspace/?account=university");return;}universityDialog();},"violet"),
            !publicShell?action("Refer a friend",ICON.gift,()=>{close();if(externalShell){location.assign("/workspace/?account=referral");return;}referralDialog();},"pink"):null,
            pw ? action("Change password",ICON.lock,async()=>{await C().resetPassword(u.email);report("Password reset link sent to your email.");},"grey") : null),
          group("Help",
            !publicShell?action("Support and announcements",ICON.mega,()=>{close();if(adminShell){location.assign("/workspace/?account=support");return;}subscriberSupportDialog();},"teal"):null,
            action("Legal information",ICON.doc,()=>{close();location.assign(new URL("/legal/terms/",location.origin).href);},"grey")),
          inf,
          H("div",{class:"au-mfoot"},out,del));
        wrap.append(menu); btn.setAttribute("aria-expanded", "true");
        const opened = menu;
        if(!adminShell)checkAdmin().then(allowed => {
          if (!allowed || menu !== opened || !opened.isConnected || C()?.user?.uid !== u.uid) return;
          opened.insertBefore(group("", action("Admin Panel", ICON.admin, () => { close(); location.assign("/admin/"); }, "amber")), inf);
        });
      };
      const listeners=new AbortController();
      doc.addEventListener("pointerdown",e=>{if(!wrap.contains(e.target))close();},{signal:listeners.signal});
      doc.addEventListener("keydown",e=>{if(e.key==="Escape"&&menu){close();btn.focus();}},{signal:listeners.signal});
      wrap.append(btn);top.after(wrap);
      if(externalShell){if(signIn)signIn.hidden=true;publicAccount=wrap;publicAccountCleanup=()=>{listeners.abort();wrap.remove();if(signIn)signIn.hidden=false;};}
      else if(new URL(location.href).searchParams.get("account")==="support"){
        const url=new URL(location.href);url.searchParams.delete("account");history.replaceState(history.state,"",url);subscriberSupportDialog();
      }else if(new URL(location.href).searchParams.get("account")==="university"){
        const url=new URL(location.href);url.searchParams.delete("account");history.replaceState(history.state,"",url);universityDialog();
      }else if(new URL(location.href).searchParams.get("account")==="referral"){
        const url=new URL(location.href);url.searchParams.delete("account");history.replaceState(history.state,"",url);referralDialog();
      }else if(new URL(location.href).searchParams.get("account")==="delete"){
        const url=new URL(location.href);url.searchParams.delete("account");history.replaceState(history.state,"",url);deleteAccountDialog();
      }
    };
    if(externalShell){publicAccountCleanup?.();publicAccount=null;publicAccountCleanup=null;put();return;}
    put();new MutationObserver(put).observe(doc.getElementById("root")||doc.body,{childList:true,subtree:true});
  }

  /* ---------- delete account (4 Dec 2026) ---------- */
  function subscriberSupportDialog() {
    const dialog=H("dialog",{class:"pw-billing-dialog","aria-label":"Support and announcements"});
    const close=H("button",{type:"button",class:"pw-billing-close","aria-label":"Close"},"×");
    // Same head, body and section layout as the billing and delete-account dialogs, so the
    // content is padded, the close button sits beside the title and fields use field styles.
    const status=H("p",{class:"pw-billing-note pw-support-announcement",role:"status"},"Loading announcements…");
    const subject=H("input",{type:"text",maxlength:"120",placeholder:"Subject","aria-label":"Subject",class:"pw-support-field"});
    const message=H("textarea",{maxlength:"2000",rows:"5",placeholder:"Describe your issue. Do not include passwords or payment details.","aria-label":"Message",class:"pw-support-field"});
    const feedback=H("p",{class:"pw-billing-feedback",role:"status",hidden:""});
    const send=H("button",{type:"submit",class:"pw-billing-button primary"},"Send support ticket");
    const form=H("form",{class:"pw-billing-section pw-support-form"},H("h3",null,"Contact support"),subject,message,feedback,send);
    const consent=H("input",{type:"checkbox",disabled:""});
    const prefStatus=H("p",{class:"pw-billing-note",role:"status"});
    const preference=H("section",{class:"pw-billing-section"},H("h3",null,"Product analytics"),H("label",{class:"pw-support-toggle"},consent,H("span",null,"Share optional product analytics")),H("p",{class:"pw-billing-note"},"Off by default. If enabled, we measure visited workspace sections, broad screen-size categories and error categories. No answers, raw URLs or error messages are collected. You can turn this off and erase your usage records."),prefStatus);
    dialog.append(H("div",{class:"pw-billing-content"},
      H("header",{class:"pw-billing-head"},H("h2",null,"Support and announcements"),close),
      H("div",{class:"pw-billing-body"},H("section",{class:"pw-billing-section"},H("h3",null,"Announcements"),status),form,preference)));
    const analytics=async body=>{const u=C()?.user;if(!u)throw Error("Sign in first.");const r=await fetch("/api/platform/analytics",{method:"POST",headers:{authorization:"Bearer "+await u.getIdToken(),"content-type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(6000),cache:"no-store"});const x=await r.json();if(!r.ok)throw Error(x.error||"Preference unavailable");return x;};
    analytics({action:"preference"}).then(x=>{consent.checked=x.enabled===true;consent.disabled=false;}).catch(()=>{prefStatus.textContent="Analytics preferences unavailable.";});
    consent.onchange=async()=>{const desired=consent.checked;consent.disabled=true;try{const x=await analytics({action:"consent",enabled:desired});consent.checked=x.enabled;window.dispatchEvent(new CustomEvent("orbi-analytics-consent",{detail:{enabled:x.enabled}}));prefStatus.textContent=x.enabled?"Optional analytics enabled.":"Optional analytics disabled and your usage records erased.";}catch(e){consent.checked=!desired;prefStatus.textContent=e.message;}finally{consent.disabled=false;}};
    close.onclick=()=>dialog.close();dialog.addEventListener("close",()=>dialog.remove(),{once:true});
    doc.body.append(dialog);dialog.showModal();
    fetch("/api/platform/announcement",{cache:"no-store",signal:AbortSignal.timeout(6000)}).then(r=>r.json()).then(x=>{if(dialog.isConnected)status.textContent=x.message||"No current announcements.";}).catch(()=>{if(dialog.isConnected)status.textContent="Announcements unavailable.";});
    form.onsubmit=async e=>{e.preventDefault();send.disabled=true;try{
      const user=C()?.user;if(!user)throw Error("Sign in first.");
      if(!subject.value.trim()||!message.value.trim())throw Error("Enter a subject and message.");
      const r=await fetch("/api/platform/support",{method:"POST",headers:{authorization:"Bearer "+await user.getIdToken(),"content-type":"application/json"},body:JSON.stringify({subject:subject.value,message:message.value}),signal:AbortSignal.timeout(10000)});
      const x=await r.json();if(!r.ok)throw Error(x.error||"Could not send ticket.");
      form.reset();feedback.hidden=false;feedback.classList.remove("is-error");feedback.textContent="Support ticket submitted.";
    }catch(error){feedback.hidden=false;feedback.classList.add("is-error");feedback.textContent=error.message||"Could not send ticket.";}finally{send.disabled=false;}};
  }
  /* ---------- referral link capture ---------- */
  // ?ref=CODE is kept for 30 days and claimed after sign-in (paywall.js), before the first checkout.
  try{const u=new URL(location.href),ref=(u.searchParams.get("ref")||"").toUpperCase();
    if(/^[A-HJ-NP-Z2-9]{8}$/.test(ref)){localStorage.setItem("orbi_ref",JSON.stringify({code:ref,at:Date.now()}));u.searchParams.delete("ref");history.replaceState(history.state,"",u);}}catch{}
  /* ---------- university badge (9 Dec 2026) ---------- */
  // Optional: shown as a small text badge beside the user's alias on the global leaderboards.
  let universityOpen=null;
  function universityDialog() {
    if(universityOpen?.isConnected)return;
    const dialog=H("dialog",{class:"pw-billing-dialog au-uni","aria-labelledby":"au-uni-title"});
    universityOpen=dialog;
    const closeBtn=H("button",{type:"button",class:"pw-billing-close","aria-label":"Close"},"×");
    const note=H("p",{class:"pw-billing-feedback",role:"status",hidden:""});
    const current=H("p",{class:"pw-billing-note au-uni-current"},"Loading…");
    const search=H("input",{type:"search",class:"pw-support-field au-uni-search",placeholder:"Search universities","aria-label":"Search universities",autocomplete:"off",disabled:""});
    const list=H("div",{class:"au-uni-list",role:"listbox","aria-label":"Universities"});
    const save=H("button",{type:"button",class:"pw-billing-button primary",disabled:""},"Save");
    const clear=H("button",{type:"button",class:"pw-billing-button secondary",disabled:""},"Remove");
    let options=[],crests={},saved=null,chosen=null,busy=false;
    const fold=t=>String(t).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
    const label=id=>{const o=options.find(x=>x[0]===id);return o?o[2]:"";};
    const sync=()=>{
      current.textContent=saved?"Your university: "+label(saved):"No university chosen. Your alias shows on its own.";
      save.disabled=busy||!chosen||chosen===saved;clear.disabled=busy||!saved;search.disabled=busy||!options.length;
    };
    const render=()=>{
      const q=fold(search.value.trim());
      const rows=options.filter(o=>!q||fold(o[1]+" "+o[2]+" "+o[3]).includes(q)).slice(0,60);
      list.replaceChildren(...rows.map(o=>{
        const c=crests[o[0]];
        const b=H("button",{type:"button",class:"au-uni-option",role:"option","aria-selected":String(o[0]===chosen)},H("span",{class:"au-uni-crest"},c?H("img",{src:"/logos/universities/"+o[0]+"."+(c[3]||"webp"),alt:"",width:String(c[0]),height:String(c[1]),"data-tone":String(c[2]||0),loading:"lazy",decoding:"async"}):null),H("span",{class:"au-uni-name"},o[2]),H("span",{class:"au-uni-meta"},o[3]||""));
        b.onclick=()=>{chosen=o[0];render();sync();};
        return b;
      }));
      if(!rows.length)list.append(H("p",{class:"pw-billing-note"},"No match. Choose “Another university” to show “Other”."));
    };
    const call=async(action,body)=>{
      const u=C()?.user;if(!u)throw Error("Sign in first.");
      const r=await fetch("/api/profile/"+action,{method:"POST",credentials:"same-origin",headers:{authorization:"Bearer "+await u.getIdToken(),"content-type":"application/json"},body:JSON.stringify(body||{}),signal:AbortSignal.timeout(8000),cache:"no-store"});
      const x=await r.json().catch(()=>({}));if(!r.ok)throw Error(x.error||"University settings are unavailable right now.");return x;
    };
    const store=async id=>{
      busy=true;sync();note.hidden=true;
      try{const x=await call("set",{university:id});saved=x.university;chosen=saved;render();window.dispatchEvent(new CustomEvent("orbi-university",{detail:{university:saved}}));note.hidden=false;note.classList.remove("is-error");note.textContent=saved?"Saved. Your university shows beside your alias on the global leaderboards.":"University removed.";}
      catch(e){note.hidden=false;note.classList.add("is-error");note.textContent=msg(e);}
      finally{busy=false;sync();}
    };
    save.onclick=()=>store(chosen);clear.onclick=()=>store(null);
    search.addEventListener("input",render);
    closeBtn.onclick=()=>dialog.close();
    dialog.addEventListener("close",()=>{dialog.remove();if(universityOpen===dialog)universityOpen=null;},{once:true});
    dialog.append(H("div",{class:"pw-billing-content"},
      H("header",{class:"pw-billing-head"},H("h2",{id:"au-uni-title"},"University"),closeBtn),
      H("div",{class:"pw-billing-body"},H("section",{class:"pw-billing-section au-uni-section"},
        H("p",{class:"pw-billing-note"},"Optional. Your university's crest appears beside your anonymous alias on the global leaderboards. You can remove it at any time."),
        current,search,list,note,H("div",{class:"pw-billing-actions"},save,clear)))));
    doc.body.append(dialog);dialog.showModal();
    call("get").then(x=>{if(!dialog.isConnected)return;options=Array.isArray(x.options)?x.options:[];crests=x.crests&&typeof x.crests==="object"?x.crests:{};saved=x.university||null;chosen=saved;render();sync();search.focus();})
      .catch(e=>{if(!dialog.isConnected)return;current.textContent=msg(e);});
  }
  window.OrbiUniversity={open:()=>universityDialog()};
  /* ---------- refer a friend (9 Dec 2026) ---------- */
  // Give a month, get a month: the friend's trial is 30 days; the referrer earns a month once the friend has paid.
  let referralOpen=null;
  function referralDialog() {
    if(referralOpen?.isConnected)return;
    const dialog=H("dialog",{class:"pw-billing-dialog au-ref","aria-labelledby":"au-ref-title"});
    referralOpen=dialog;
    const closeBtn=H("button",{type:"button",class:"pw-billing-close","aria-label":"Close"},"×");
    const note=H("p",{class:"pw-billing-feedback",role:"status",hidden:""});
    const status=H("p",{class:"pw-billing-note au-ref-status"},"Loading your link…");
    const link=H("input",{type:"text",class:"pw-support-field au-ref-link",readonly:"","aria-label":"Your referral link",value:""});
    const copyIcon='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/></svg>',tickIcon='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    const copy=H("button",{type:"button",class:"au-ref-copy","aria-label":"Copy link",title:"Copy link",disabled:""});copy.innerHTML=copyIcon;let copyTimer=0;
    const field=H("div",{class:"au-ref-field"},link,copy);
    const share=navigator.share?H("button",{type:"button",class:"pw-billing-button secondary",disabled:""},"Share"):null;
    const stats=H("dl",{class:"au-ref-stats",hidden:""});
    const stat=(label,value)=>H("div",null,H("dt",null,label),H("dd",null,String(value)));
    copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(link.value);note.hidden=true;clearTimeout(copyTimer);copy.innerHTML=tickIcon;copy.classList.add("is-done");copy.setAttribute("aria-label","Copied");copyTimer=setTimeout(()=>{copy.innerHTML=copyIcon;copy.classList.remove("is-done");copy.setAttribute("aria-label","Copy link");},2500);}
      catch{link.select();note.hidden=false;note.textContent="Select the link and copy it.";}
    };
    if(share)share.onclick=()=>navigator.share({title:"OrbiTrading",text:"Practise for quant trading interviews on OrbiTrading. Your first month is free with my link.",url:link.value}).catch(()=>{});
    closeBtn.onclick=()=>dialog.close();
    dialog.addEventListener("close",()=>{dialog.remove();if(referralOpen===dialog)referralOpen=null;},{once:true});
    dialog.append(H("div",{class:"pw-billing-content"},
      H("header",{class:"pw-billing-head"},H("h2",{id:"au-ref-title"},"Refer a friend"),closeBtn),
      H("div",{class:"pw-billing-body"},H("section",{class:"pw-billing-section au-ref-section"},
        H("p",{class:"pw-billing-note"},"Give a month, get a month. A friend who joins through your link gets their first month free (a 30-day trial; a card is needed, one trial per card). Once they have paid for their first month and 14 days have passed without a refund, you get one month free on your next payment."),
        status,field,share?H("div",{class:"pw-billing-actions"},share):null,stats,note,
        H("p",{class:"pw-billing-note au-ref-terms"},"Up to 12 free months a year. A friend paying with one of your cards doesn't count. ",H("a",{href:"/legal/terms/#referrals"},"Referral terms"))))));
    doc.body.append(dialog);dialog.showModal();
    (async()=>{
      const u=C()?.user;if(!u)throw Error("Sign in first.");
      const r=await fetch("/api/referral/get",{method:"POST",credentials:"same-origin",headers:{authorization:"Bearer "+await u.getIdToken()},signal:AbortSignal.timeout(8000),cache:"no-store"});
      const x=await r.json().catch(()=>({}));if(!r.ok)throw Error(x.error||"Referrals are unavailable right now.");return x;
    })().then(x=>{
      if(!dialog.isConnected)return;
      link.value=x.link;copy.disabled=false;if(share)share.disabled=false;
      status.textContent=x.capLeft>0?"Your link":"You've reached 12 free months this year. Your link still gives friends a free month.";
      stats.replaceChildren(stat("Friends joined",x.joined),stat("Waiting to clear",x.waiting),stat("Months earned",x.earned),stat("Still to use",x.banked));
      stats.hidden=false;
    }).catch(e=>{if(!dialog.isConnected)return;status.textContent=msg(e);field.hidden=true;if(share)share.hidden=true;});
  }
  window.OrbiReferral={open:()=>referralDialog()};
  function deleteAccountDialog() {
    const dialog = H("dialog", { class: "pw-billing-dialog au-delete", "aria-labelledby": "au-delete-title" });
    const closeBtn = H("button", { type: "button", class: "pw-billing-close", "aria-label": "Close" }, "×");
    const note = H("p", { class: "pw-billing-feedback", role: "status", hidden: "" });
    const input = H("input", { type: "text", class: "au-delete-input", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", "aria-label": "Type DELETE to confirm" });
    const go = H("button", { type: "button", class: "pw-billing-button danger", disabled: "" }, "Delete account");
    let busy = false;
    const sync = () => { go.disabled = busy || input.value.trim().toUpperCase() !== "DELETE"; closeBtn.disabled = busy; };
    input.addEventListener("input", sync);
    closeBtn.onclick = () => { if (!busy) dialog.close(); };
    dialog.addEventListener("cancel", e => { if (busy) e.preventDefault(); });
    dialog.addEventListener("close", () => dialog.remove());
    go.onclick = async () => {
      busy = true; sync(); go.setAttribute("aria-busy", "true"); go.textContent = "Deleting…";
      note.hidden = false; note.classList.remove("is-error"); note.textContent = "Deleting your account…";
      try { await C().deleteAccount(); }
      catch (e) {
        busy = false; go.removeAttribute("aria-busy"); go.textContent = "Delete account"; sync();
        note.classList.add("is-error"); note.textContent = msg(e);
      }
    };
    dialog.append(H("div", { class: "pw-billing-content" },
      H("header", { class: "pw-billing-head" }, H("h2", { id: "au-delete-title" }, "Delete account"), closeBtn),
      note,
      H("div", { class: "pw-billing-body" },
        H("section", { class: "pw-billing-section" },
          H("p", { class: "pw-billing-note" }, "This permanently deletes your OrbiTrading account: your sign-in, saved progress, settings and leaderboard entries. It can't be undone."),
          H("p", { class: "pw-billing-note" }, "Any subscription or free trial ends immediately and won't renew. Ending it this way doesn't refund the current month, except where the law gives you a refund."),
          H("p", { class: "pw-billing-note" }, "Billing records and contract confirmations are kept for 6 years after the end of the tax year, as the law requires. See the privacy notice for details."),
          H("label", { class: "au-delete-label" }, H("span", null, "Type DELETE to confirm"), input),
          H("div", { class: "pw-billing-actions" }, go)))));
    doc.body.append(dialog); dialog.showModal(); input.focus();
  }

  /* ---------- gate ---------- */
  function start() {
    if(externalShell){
      if(!C())return;
      C().onChange(accountBtn);
      C().ready().then(accountBtn).catch(()=>{});
      return;
    }
    if (!C()) { open(); return; }               /* cloud.js failed to load (offline first visit): keep the device-only app */
    splash();
    C().ready().then(() => {
      if (root) { root.remove(); root = null; }
      if (C().on) return open();
      hideLoading();
      if (C().needsVerify()) mode = "verify";
      const url=new URL(location.href);
      if(url.searchParams.has("start_google")||url.searchParams.get("auth")==="redirect"){url.searchParams.delete("start_google");url.searchParams.delete("auth");history.replaceState(history.state,"",url);}
      if(window.__orbiRedirectError){const code=window.__orbiRedirectError;err=code in MSG?MSG[code]:"Sign-in did not finish. Try again or use email. ("+code+")";}
      const startMicrosoft=url.searchParams.get("start_microsoft")==="1";
      if(startMicrosoft){url.searchParams.delete("start_microsoft");history.replaceState(history.state,"",url);}
      draw();
      if(startMicrosoft&&!window.WBAndroid&&mode==="login")microsoftLogin();
      C().onChange(() => { if (C().on) { if (doc.documentElement.hasAttribute("data-orbi-paywall")) { open(); window.dispatchEvent(new Event("orbi-auth-ready")); } else location.reload(); } else if (C().needsVerify()) { if (mode !== "verify") go("verify"); } });
    });
  }
  doc.readyState === "loading" ? doc.addEventListener("DOMContentLoaded", start) : start();
})();
