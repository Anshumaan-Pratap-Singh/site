/* Sign-in screens and account menu (27 Nov), the same as the Maths Workbook's. Outside Claude (GitHub Pages, the
   Home Screen app, the Android app) an account is required; window.tipCloud (cloud.js) does the signing in and sync.
   Inside the Claude artifact this file does nothing. Backdrop: option C (order books, trade tape, candles, formulas
   in the KaTeX fonts the app already ships). */
(function () {
  if (window.claude || window.__tipNoGate) return;   /* __tipNoGate: the automated tests */
  const doc = document, H = (t, a, ...k) => { const e = doc.createElement(t); for (const n in a || {}) n === "class" ? e.className = a[n] : n.startsWith("on") ? e.addEventListener(n.slice(2), a[n]) : e.setAttribute(n, a[n]); k.flat().forEach(c => c != null && e.append(c.nodeType ? c : doc.createTextNode(c))); return e; };
  const html = s => { const t = doc.createElement("template"); t.innerHTML = s; return t.content; };
  doc.documentElement.classList.add("au-gate");   /* app hidden until signed in */

  const MSG = {
    "auth/invalid-credential": "Wrong email or password.", "auth/wrong-password": "Wrong email or password.", "auth/user-not-found": "No account with that email.",
    "auth/invalid-email": "That email doesn't look right.", "auth/email-already-in-use": "There's already an account with that email. Sign in instead.",
    "auth/weak-password": "Use at least 8 characters, including a number.", "auth/too-many-requests": "Too many tries. Wait a few minutes and try again.",
    "auth/network-request-failed": "You're offline. Connect to the internet to sign in.", "auth/popup-closed-by-user": "The Google window closed before sign-in finished. Open this page in Chrome or Safari and try again.", "auth/cancelled-popup-request": "Google sign-in was cancelled. Try again.",
    "auth/popup-blocked": "Your browser blocked the Google window. Open this page in Chrome or Safari and allow popups.", "auth/operation-not-supported-in-this-environment": "This browser cannot open Google sign-in. Use Chrome or Safari.", "auth/web-storage-unsupported": "This browser blocks the storage Google sign-in needs. Open in a normal browser tab.",
    "auth/unauthorized-domain": "Google sign-in isn't set up for this address yet.", "auth/user-disabled": "This account has been turned off."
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
      candles+='<g opacity="'+(up?.94:.70)+'"><path d="M'+f(x)+' '+f(y-4-rand()*11)+'V'+f(y+h+4+rand()*12)+'" stroke="'+(up?'#cab8ff':'#8d80bc')+'" stroke-width=".85"/><rect x="'+f(x-3.1)+'" y="'+f(y)+'" width="6.2" height="'+f(h)+'" rx=".65" fill="'+(up?'url(#au-candle)':'#4a426a')+'" stroke="'+(up?'#d8c5ff':'#a194cf')+'" stroke-width=".65"/></g>';
      const v=7+Math.abs(open-close)*1.8+rand()*12;
      volumes+='<rect x="'+f(x-3.1)+'" y="'+f(405-v)+'" width="6.2" height="'+f(v)+'" rx=".8" fill="#ad94f1" opacity="'+(up?.31:.13)+'"/>';
      const mean=prices.slice(Math.max(0,i-7),i+1).reduce((a,b)=>a+b,0)/Math.min(i+1,8);
      mid.push([x,mean+4]);upper.push([x,mean-25-6*Math.sin(i*.25)]);lower.push([x,mean+27+9*Math.sin(i*.22)]);
    }
    let grid='';
    for(let i=0;i<7;i++){let y=84+i*45;grid+='<path d="M32 '+y+'H585" stroke="#9889bd" stroke-opacity=".13" stroke-dasharray="2 5"/>';}
    for(let i=0;i<8;i++){let x=43+i*72;grid+='<path d="M'+x+' 62V410" stroke="#9889bd" stroke-opacity=".10"/>';}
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
        facets+='<path d="'+path([a.slice(0,2),b.slice(0,2),c.slice(0,2),d.slice(0,2)])+'Z" fill="#9275df" opacity="'+(.018+Math.max(0,z)*.0009).toFixed(3)+'"/>';
      }
      if(row%2===0)wires+='<path d="'+path(line.map(p=>p.slice(0,2)))+'" fill="none" stroke="#9b83df" stroke-width=".65" opacity="'+(.14+t*.10).toFixed(2)+'"/>';
      if(row===9||row===19)highlights+='<path d="'+path(line.map(p=>p.slice(0,2)))+'" fill="none" stroke="#d0baff" stroke-width="1.25" opacity=".55"/>';
      for(let col=0;col<C;col++){
        const v=line[col],op=(.17+.40*t+Math.max(0,v[2])*.003)*(.60+.4*Math.sin(col/(C-1)*Math.PI));
        mesh+='<circle cx="'+f(v[0])+'" cy="'+f(v[1])+'" r="'+(.56+t*.82+(col%8===0?.25:0)).toFixed(2)+'" fill="#d4c0ff" opacity="'+Math.min(.92,op).toFixed(2)+'"/>';
      }
    }
    for(let col=0;col<C;col+=4)wires+='<path d="'+path(vertices.map(r=>r[col].slice(0,2)))+'" fill="none" stroke="#a58ae7" stroke-width=".65" opacity=".17"/>';
    let orbits='';
    for(let i=0;i<7;i++)orbits+='<ellipse cx="316" cy="618" rx="'+(230+i*23)+'" ry="'+(95+i*12)+'" transform="rotate(-17 316 618)" fill="none" stroke="#b39bec" stroke-width=".65" opacity="'+(.10-i*.009).toFixed(3)+'"/>';
    return '<svg class="au-terminal-art" viewBox="0 0 720 900" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'+
      '<defs><clipPath id="au-terminal-clip"><path d="'+edge+'H0V-12Z"/></clipPath>'+
      '<linearGradient id="au-terminal-wash" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#222034"/><stop offset=".48" stop-color="#161720"/><stop offset="1" stop-color="#29233e"/></linearGradient>'+
      '<radialGradient id="au-mesh-wash" cx=".55" cy=".63" r=".65"><stop stop-color="#8f65df" stop-opacity=".25"/><stop offset="1" stop-color="#8f65df" stop-opacity="0"/></radialGradient>'+
      '<linearGradient id="au-candle"><stop stop-color="#7661b5"/><stop offset=".6" stop-color="#bca1f6"/><stop offset="1" stop-color="#e2d2ff"/></linearGradient>'+
      '<linearGradient id="au-rim" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#9a85dd" stop-opacity=".48"/><stop offset=".45" stop-color="#e5d5ff"/><stop offset=".75" stop-color="#bda5ff"/><stop offset="1" stop-color="#9275e1" stop-opacity=".65"/></linearGradient>'+
      '<linearGradient id="au-chart-area" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#b49af8" stop-opacity=".16"/><stop offset="1" stop-color="#b49af8" stop-opacity="0"/></linearGradient></defs>'+
      '<g clip-path="url(#au-terminal-clip)"><rect width="720" height="900" fill="url(#au-terminal-wash)"/>'+
      '<path d="M-60 170C80 30 150 -30 355 -20" fill="none" stroke="#b29aea" stroke-width="65" opacity=".035"/>'+
      '<g font-family="Inter, sans-serif" class="au-market-chart"><g transform="translate(0 37)">'+
      grid+'<path d="'+path(mid)+'L561 405H43Z" fill="url(#au-chart-area)"/>'+
      '<path d="'+band+'" fill="#ad95f0" opacity=".07"/><path d="'+path(upper)+'" fill="none" stroke="#9f88da" stroke-width=".8" stroke-dasharray="4 5" opacity=".38"/><path d="'+path(lower)+'" fill="none" stroke="#9f88da" stroke-width=".8" stroke-dasharray="4 5" opacity=".38"/>'+
      volumes+candles+'<path d="'+path(mid)+'" fill="none" stroke="#cbb6ff" stroke-width="1.5" opacity=".82"/>'+
      '<path d="M35 405H581" stroke="#8d80aa" opacity=".34"/><circle cx="'+f(mid.at(-1)[0])+'" cy="'+f(mid.at(-1)[1])+'" r="3.4" fill="#e4d4ff"/>'+
      '</g></g>'+
      '<rect y="460" width="720" height="440" fill="url(#au-mesh-wash)"/>'+orbits+
      '<g class="au-terminal-mesh">'+facets+wires+highlights+mesh+'</g>'+
      '</g><path class="au-terminal-rim-halo" d="'+edge+'" fill="none" stroke="#ae91ff" stroke-width="16" opacity=".20"/><path class="au-terminal-rim" d="'+edge+'" fill="none" stroke="url(#au-rim)" stroke-width="1.8" vector-effect="non-scaling-stroke"/>'+
      '</svg>';
  }
  function brand() {
    const mark=H("span",{class:"au-brand-mark","aria-hidden":"true"},H("i"),H("i"),H("i"));
    return H("div",{class:"au-top"},mark,H("div",{class:"au-brand-copy"},H("b",null,"OrbiTrading"),H("span",{class:"au-brand-sub"},"TRADING INTERVIEW PREPARATION")));
  }

  /* ---------- screens ---------- */
  let root = null, mode = "login", busy = false, err = "", info = "", form = { name: "", email: "", pw: "" }, show = false;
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
  const sandboxRedirect = ["orbitrading.amsmzk07.workers.dev","orbitrading-paywall-test.amsmzk07.workers.dev"].includes(location.hostname);
  async function googleLogin() {
    if (busy) return;
    err = ""; info = "Opening Google sign-in… If no window appears, use Chrome or Safari."; busy = true; draw();
    const timeout = setTimeout(() => { info = "Still waiting for Google. If the window did not open, return to a normal browser tab or use the alternative link below."; draw(); }, 6000);
    try { await C().google(); if (C().on) { if (doc.documentElement.hasAttribute("data-orbi-paywall")) { open(); window.dispatchEvent(new Event("orbi-auth-ready")); } else location.reload(); return; } } catch(e) { err = msg(e); info = ""; } finally { clearTimeout(timeout); busy = false; if (!C().on) draw(); }
  }
  function redirectLogin() {
    const url = new URL(location.href); url.searchParams.set("auth","redirect"); url.searchParams.set("start_google","1"); location.assign(url.href);
  }
  // Google Identity Services authenticates directly with Google; Firebase only receives the verified credential.
  const GOOGLE_CLIENT_ID="671680895091-olrct43e9ui7sc9o27qd0278t8v420tc.apps.googleusercontent.com";
  let gisPromise=null,gisInitialized=false,oneTapShown=false;
  function gisLoad(){
    if(window.google?.accounts?.id)return Promise.resolve(window.google.accounts.id);
    if(!gisPromise)gisPromise=new Promise((resolve,reject)=>{
      const script=doc.createElement("script");script.src="https://accounts.google.com/gsi/client";script.async=true;script.defer=true;
      script.onload=()=>window.google?.accounts?.id?resolve(window.google.accounts.id):reject(Error("Google sign-in could not load."));
      script.onerror=()=>reject(Error("Google sign-in could not load."));doc.head.append(script);
    }).catch(e=>{gisPromise=null;throw e;});
    return gisPromise;
  }
  async function acceptGoogle(response){
    if(busy||C().on||!response?.credential)return;
    busy=true;err="";info="Signing in with Google…";showLoading(info);
    try{
      await C().googleCredential(response.credential);
      if(C().on&&!doc.documentElement.hasAttribute("data-orbi-paywall"))location.reload();
    }catch(e){err=msg(e);info="";draw();}
    finally{busy=false;if(!C().on){hideLoading();draw();}}
  }
  async function renderGoogle(mount,verb){
    try{
      const id=await gisLoad();if(!mount.isConnected||C().on)return;
      if(!gisInitialized){id.initialize({client_id:GOOGLE_CLIENT_ID,callback:acceptGoogle,auto_select:false,use_fedcm_for_button:true,use_fedcm_for_prompt:true,itp_support:true,button_auto_select:false});gisInitialized=true;}
      mount.replaceChildren();id.renderButton(mount,{type:"standard",theme:"filled_black",size:"large",shape:"pill",text:verb==="Sign up"?"signup_with":"continue_with",logo_alignment:"left",width:Math.min(400,Math.max(200,Math.floor(mount.clientWidth)))});
      let optedOut=false;try{optedOut=sessionStorage.getItem("orbi-google-signed-out")==="1";}catch{}
      if(!oneTapShown&&!optedOut&&mode==="login"){oneTapShown=true;id.prompt();}
    }catch(e){if(mount.isConnected)mount.replaceChildren(H("p",{class:"au-note"},"Google sign-in is unavailable. Use the same-tab option or email."));}
  }
  function sso(verb) {
    const native=!!window.WBAndroid?.googleSignIn;
    let g;
    if(native||!sandboxRedirect){g=H("button",{type:"button",class:"au-sso",onclick:googleLogin});g.append(html(G),busy?"Waiting for Google…":verb+" with Google");g.disabled=busy;}
    else{g=H("div",{class:"au-google-mount"},H("span",{class:"au-note"},"Loading Google sign-in…"));requestAnimationFrame(()=>renderGoogle(g,verb));}
    const redirect = sandboxRedirect && !native ? H("p", { class:"au-center" }, H("button", { type:"button", onclick:redirectLogin }, "Sign in with Google in this tab")) : null;
    const m = H("button", { type: "button", class: "au-sso", onclick: () => { info = "Microsoft sign-in is coming soon. Use Google or email for now."; err = ""; draw(); } }); m.append(html(MS), verb + " with Microsoft", H("span", { class: "au-coming" }, "Coming soon"));
    return [g, redirect, m, H("div", { class: "au-or" }, "or with email")];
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
      H("p", { class: "au-center" }, H("button", { type: "button", onclick: () => go("login") }, "Back to sign in")));
    const em = (u && u.email) || form.email, cont = pri("I've verified, continue", "Checking…"), again = H("button", { class: "au-sec" }, "Resend email");
    cont.onclick = () => run(async () => { if (await C().checkVerified()) location.reload(); else err = "Not verified yet. Open the link in the email first."; });
    again.onclick = () => run(async () => { await C().resendVerification(); info = "Sent again. Check spam too."; }); if (busy) again.disabled = true;
    return H("div", null, H("h2", null, "Check your email"), H("p", { class: "au-sub" }, "We sent a verification link to ", H("b", null, em), ". Open it on any device, then come back here."),
      note(), cont, again, H("p", { class: "au-center" }, "Can't find it? Check spam, or ", H("button", { type: "button", onclick: () => C().signOut().then(() => go("create")) }, "use a different email"), "."));
  }
  function draw() {
    hideLoading();
    if (!root) { root = H("div", { class: "au" }); root.append(H("div", { class: "au-bg", "aria-hidden": "true" })); root.firstChild.innerHTML = backdrop(); root.append(H("main", { class: "au-main" })); doc.body.append(root); }
    const focus = doc.activeElement && root.contains(doc.activeElement) ? [...root.querySelectorAll("input")].indexOf(doc.activeElement) : -1;
    const card = H("div", { class: "au-card" + (mode === "create" ? " au-compact" : "") },
      brand(), body());
    card.append(html("<nav class=\"orbi-legal-links\" aria-label=\"Legal information\"><a href=\"legal/terms/\">Terms</a><a href=\"legal/privacy/\">Privacy</a><a href=\"legal/subscriptions/\">Subscriptions &amp; refunds</a></nav>"));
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
    window.google?.accounts?.id?.cancel();
    doc.documentElement.classList.remove("au-gate"); if (root) { root.remove(); root = null; }
    if(doc.documentElement.hasAttribute("data-orbi-paywall")&&C()?.on)showLoading("Checking your access…");else hideLoading();
    accountBtn();
  }

  /* ---------- account menu, the initial in the header ---------- */
  function accountBtn() {
    const put = () => {
      const top = doc.querySelector(".top .theme-dd:not(.au-acc)"); if (!top || doc.querySelector(".au-acc")) return;
      const u = C().user; if (!u) return;
      const ini = ((u.displayName || u.email || "?").trim()[0] || "?").toUpperCase(), pw = u.providerData.some(p => p.providerId === "password");
      const wrap = H("div", { class: "theme-dd au-acc" }), btn = H("button", { class: "au-av", "aria-label": "Account", "aria-haspopup": "menu", "aria-expanded": "false" }, ini);
      let menu = null;
      const close = () => { if (menu) { menu.remove(); menu = null; btn.setAttribute("aria-expanded", "false"); } };
      btn.onclick = () => {
        if (menu) return close();
        const inf = H("div", { class: "au-minfo", role:"status", hidden:"" });
        const report = text => { inf.textContent = text; inf.hidden = !text; };
        const action = (label, svg, handler) => {
          const b = H("button", { type:"button", class:"theme-opt au-menu-action", role:"menuitem" }, html(svg), H("span",null,label));
          b.onclick = async () => { b.disabled=true; b.setAttribute("aria-busy","true"); report(""); try{await handler();}catch(e){report(msg(e));}finally{b.disabled=false;b.removeAttribute("aria-busy");} };
          return b;
        };
        const billingIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/></svg>';
        const lockIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
        const exitIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/></svg>';
        menu = H("div", { class: "theme-menu au-menu", role: "menu", "aria-label":"Account options" },
          H("div", { class: "au-who" }, H("b", null, u.displayName || "Your account"), H("span", null, u.email || "")),
          typeof window.OrbiBilling?.manage === "function" ? action("Manage subscription",billingIcon,()=>{close();return window.OrbiBilling.manage();}) : null,
          action("Legal information",billingIcon,()=>{close();location.assign(new URL("legal/terms/",doc.baseURI).href);}),
          pw ? action("Change password",lockIcon,async()=>{await C().resetPassword(u.email);report("Password reset link sent to your email.");}) : null,
          action("Sign out",exitIcon,()=>{close();return C().signOut();}),inf);
        wrap.append(menu); btn.setAttribute("aria-expanded", "true");
      };
      doc.addEventListener("pointerdown", e => { if (!(e.target.closest && e.target.closest(".au-acc"))) close(); });
      doc.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
      wrap.append(btn); top.after(wrap);
    };
    put(); new MutationObserver(put).observe(doc.getElementById("root") || doc.body, { childList: true, subtree: true });
  }

  /* ---------- gate ---------- */
  function start() {
    if (!C()) { open(); return; }               /* cloud.js failed to load (offline first visit): keep the device-only app */
    splash();
    C().ready().then(() => {
      if (root) { root.remove(); root = null; }
      if (C().on) return open();
      hideLoading();
      if (C().needsVerify()) mode = "verify";
      const url = new URL(location.href);
      if (sandboxRedirect && url.searchParams.get("auth") === "redirect" && url.searchParams.get("start_google") === "1") {
        url.searchParams.delete("start_google"); history.replaceState(history.state,"",url);
        info = "Opening Google sign-in in this tab…"; draw();
        C().googleRedirect().catch(e => { err = msg(e); info = ""; draw(); });
      } else {
        if (window.__orbiRedirectError) err = msg({code:window.__orbiRedirectError,message:"Google sign-in did not finish. Try again or use email."});
        draw();
      }
      C().onChange(() => { if (C().on) { if (doc.documentElement.hasAttribute("data-orbi-paywall")) { open(); window.dispatchEvent(new Event("orbi-auth-ready")); } else location.reload(); } else if (C().needsVerify()) { if (mode !== "verify") go("verify"); } });
    });
  }
  doc.readyState === "loading" ? doc.addEventListener("DOMContentLoaded", start) : start();
})();
