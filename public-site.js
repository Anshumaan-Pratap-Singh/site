(()=>{"use strict";document.getElementById("theme")?.append(window.OrbiTheme.button());})();
// Referral links (/?ref=CODE): kept for 30 days and claimed after sign-in (auth.js, paywall.js).
(()=>{try{const u=new URL(location.href),ref=(u.searchParams.get("ref")||"").toUpperCase();if(/^[A-HJ-NP-Z2-9]{8}$/.test(ref)){localStorage.setItem("orbi_ref",JSON.stringify({code:ref,at:Date.now()}));u.searchParams.delete("ref");history.replaceState(history.state,"",u);}}catch{}})();
