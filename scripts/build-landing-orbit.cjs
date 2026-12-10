/* Derive public navigator styles and animation from the existing dashboard. */
const fs=require("node:fs"),path=require("node:path");
const {rules,selectors}=require("./css-rules.cjs");
module.exports=function(root,out){
 const read=p=>fs.readFileSync(path.join(root,p),"utf8");
 const write=(p,s)=>fs.writeFileSync(path.join(out,p),s);
 function extract(src){return rules(src).map(([head,body])=>{if(/^@media\b/.test(head)){let inner=extract(body);return inner?head+"{"+inner+"}":"";}if(head.startsWith("@"))return "";let match=selectors(head).filter(s=>/(?:#root\s+)?\.app\s*>\s*\.top\s+\.tabs\b/.test(s)||/^\.top\s+\.tabs\b/.test(s));if(!match.length)return "";match=match.map(s=>s.replace(/(?:#root\s+)?\.app\s*>\s*\.top\s+\.tabs\b|\.top\s+\.tabs\b/g,".orbi-public .landing-orbit"));if(body.includes("--orb-glyph-dark:"))match=match.map(s=>s.replace(/:nth-of-type\((\d+)\)/g,'[data-orb-index="$1"]'));return match.join(",")+"{"+body+"}";}).filter(Boolean).join("\n");}
 // The landing markup is the single source for both public navigators.
 const nav=read("landing/index.html").match(/<nav class="landing-orbit"[^>]*>[\s\S]*?<\/nav>/)?.[0];
 if(!nav)throw Error("Public orbital navigator markup missing");
 const demoPath=path.join(out,"demo/index.html"),demo=fs.readFileSync(demoPath,"utf8");
 if(!demo.includes("<!-- PUBLIC_ORBIT_NAV -->"))throw Error("Demo navigator placeholder missing");
 const demoNav=nav.replace(/href="#([^"]+)"/g,'href="/landing/#$1"').replace('class="tab on"','class="tab"').replace(' aria-current="location"','').replace('href="/demo/" class="tab"','href="/demo/" class="tab on" aria-current="page"');
 const finalDemo=demo.replace("<!-- PUBLIC_ORBIT_NAV -->",demoNav);
 if(!/<main\s+id="demo-root"\s+aria-label="Market games">/.test(finalDemo))throw Error("Demo game mount element missing or malformed");
 // Both public URLs now build the same workspace, with only an initial view
 // selection. All CSS and the public-only demo runtime are loaded once.
 const landingPath=path.join(out,"landing/index.html"),landing=fs.readFileSync(landingPath,"utf8");
 const bootstrap='<style>html{background:#171820;color-scheme:dark}html[data-theme="light"]{background:#f5f6fa;color-scheme:light}body.orbi-public{background:#171820}html[data-theme="light"] body.orbi-public{background:#f5f6fa}</style><script>(function(){var t;try{t=localStorage.getItem("tradermath-theme")}catch(e){}document.documentElement.dataset.theme=t==="dark"||t==="light"?t:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";})();</script>';
 const element=(page,tag)=>{const m=page.match(new RegExp("<"+tag+"\\b[^>]*>[\\s\\S]*?<\\/"+tag+">"));if(!m)throw Error("Public "+tag+" missing");return m[0]};
 const pane=(view,active,markup)=>'<div class="orbi-public-pane" data-public-view-pane="'+view+'" aria-hidden="'+String(!active)+'"'+(active?"":" inert")+'>'+markup+'</div>';
 const landingHeader=element(landing,"header");
 const sharedFooter=element(landing,"footer");
 if(!finalDemo.includes("<!-- PUBLIC_SITE_FOOTER -->"))throw Error("Demo footer placeholder missing");
 const header=landingHeader.replace('<div class="header-actions">','<span class="demo-label" data-public-view-part="demo" hidden>Free demo · Easy</span><div class="header-actions">');
 const links=[...new Set([...finalDemo.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m=>m[1]).filter(p=>!["/landing-orbit.css","/demo-games.css","/public-site.css"].includes(p)))];
 links.push("/public-site.css","/demo-games.css","/landing-orbit.css","/demo-shared.css");
 const sheetMarkup=links.map(href=>'<link rel="stylesheet" href="'+href+'">').join("");
 const scripts='<script defer src="/public-site.js"></script><script defer src="/landing-orbit.js"></script><script defer src="/game-fit.js"></script><script defer src="/cloud.js"></script><script defer src="/auth.js"></script>';
 function workspace(page,active){
  const head=page.slice(0,page.indexOf("</head>")).replace("<head>","<head>"+bootstrap)
   .replace(/<link rel="stylesheet" href="[^"]+">/g,"")
   .replace(/<script defer src="\/(?:public-site|landing-orbit)\.js"><\/script>/g,"");
  const sharedHeader=active==="demo"?header.replace('data-public-view-part="demo" hidden','data-public-view-part="demo"').replace('href="/workspace/"','href="/workspace/?from=demo"'):header;
  return head+sheetMarkup+scripts+'</head><body class="landing orbi-game-demo orbi-public" data-orbi-shared-shell data-public-view="'+active+'">'+
   (active==="demo"?demoNav:nav)+'<div class="orbi-public-scroll">'+sharedHeader+
   '<div class="orbi-public-view-stack">'+pane("landing",active==="landing",element(landing,"main")+sharedFooter)+
   pane("demo",active==="demo",element(finalDemo,"main")+'<section class="demo-main-cta" aria-label="Premium"><div><h2>Want harder rounds and the full workspace?</h2><p>Premium unlocks Medium and Hard on every game, the Superday Simulation, the question banks, lessons and firm guides.</p></div><div class="demo-main-cta-actions"><a class="button primary" href="/landing/#pricing">Explore Premium <span aria-hidden="true">→</span></a></div></section>'+sharedFooter.replace('class="site-footer"','class="site-footer" data-public-demo-footer'))+
   '</div></div></body></html>';
 }
 fs.writeFileSync(demoPath,workspace(finalDemo,"demo"));
 fs.writeFileSync(landingPath,workspace(landing,"landing"));
 // Legal hub (10 Dec 2026): one orbital workspace for Terms, Privacy and
 // Subscriptions & refunds, routed by hash (/legal/#terms, #privacy/your-rights).
 // Each old URL serves the same hub with its document open. Policy text is untouched.
 const LEGAL=[["terms","Terms","Terms","Terms"],["privacy","Privacy","Privacy","Privacy"],["subscriptions","Subscriptions","Subscriptions","Refunds"]];
 const slugify=t=>t.replace(/<[^>]+>/g,"").replace(/&amp;/g,"and").replace(/&[a-z#0-9]+;/g,"").replace(/^\d+\.\s*/,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");

 const LEGAL_ART={Terms:[["M8.5 4.5h10.5l5.5 5.5v16.5a2.5 2.5 0 0 1-2.5 2.5H8.5A2.5 2.5 0 0 1 6 26.5V7a2.5 2.5 0 0 1 2.5-2.5Z","tint"],["M19 4.5V10h5.5","line"],["M10.5 15h11M10.5 19.5h11M10.5 24h7","fine"]],
  Privacy:[["M16 3.5 26 7.5v7.5c0 6.6-4.2 11.4-10 13.5-5.8-2.1-10-6.9-10-13.5V7.5Z","tint"],["M12.5 15v-2a3.5 3.5 0 0 1 7 0v2","line"],["M11.5 15h9v6.5h-9Z","line"],["M16 17.6v1.6","fine"]],
  Refunds:[["M5 8.5h22a2.5 2.5 0 0 1 2.5 2.5v10.5A2.5 2.5 0 0 1 27 24H5a2.5 2.5 0 0 1-2.5-2.5V11A2.5 2.5 0 0 1 5 8.5Z","tint"],["M2.5 13.5h27","fine"],["M7.5 19.5h6","fine"],["M25 17l-2.5 2.5 2.5 2.5","line"],["M22.5 19.5h3.5","line"]]};
 const glyph=(parts,c)=>'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none" stroke="'+c+'" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'+parts.map(([d,k])=>'<path d="'+d+'"'+(k==="tint"?' fill="'+c+'" fill-opacity=".10"':k==="fine"?' stroke-width="1.15" opacity=".83"':'')+'/>').join("")+'</svg>')+'")';
 const legalGlyphCSS=Object.entries(LEGAL_ART).map(([k,parts])=>'html body.legal-hub .legal-orbit .tab[data-orb-icon="'+k+'"]{--orb-glyph-dark:'+glyph(parts,"#e1dfed")+';--orb-glyph-light:'+glyph(parts,"#51476b")+';--orb-glyph-selected:'+glyph(parts,"#241b40")+'}').join("\n");
 const legalDocs={};let legalHead=null;
 for(const [slug] of LEGAL){
  const file=path.join(out,"legal",slug,"index.html");
  const page=fs.readFileSync(file,"utf8");
  if(!page.includes('<body class="legal-page">')||!page.includes('<footer>OrbiTrading · Legal information</footer>'))throw Error("Legal shell changed: "+slug);
  if(!legalHead)legalHead=page.slice(0,page.indexOf("</head>")).replace(/(href|src)="\.\.\/\.\.\//g,'$1="/').replace(/(href|src)="\.\.\/legal\.css"/g,'$1="/legal/legal.css"');
  let main=page.match(/<main class="legal-wrap">([\s\S]*?)<footer>OrbiTrading · Legal information<\/footer><\/main>/)?.[1];
  if(!main)throw Error("Legal main missing: "+slug);
  main=main.replace(/<div class="legal-brand">[\s\S]*?<\/div>/,'').replace(/<nav class="legal-nav"[\s\S]*?<\/nav>/g,'');
  let n=0;const toc=[],used=new Set();
  main=main.replace(/<article>([\s\S]*?)<\/article>/,(m,body)=>'<div class="legal-grid">@@TOC@@<article>'+body.replace(/<section(?: id="([^"]+)")?>\s*<h2>([\s\S]*?)<\/h2>/g,(x,id,h)=>{n++;let s=id||slugify(h)||"section-"+n;while(used.has(s))s+="-"+n;used.add(s);const num=h.match(/^(\d+)\.\s+/);toc.push('<a href="#'+slug+'/'+s+'">'+h+'</a>');return '<section id="'+slug+'-'+s+'" data-legal-anchor="'+s+'"><h2>'+(num?'<span class="legal-n" aria-hidden="true">'+num[1].padStart(2,"0")+'</span><span class="legal-num">'+num[1]+'. </span>'+h.slice(num[0].length):h)+'</h2>';})+'</article></div>');
  if(!n)throw Error("Legal sections missing: "+slug);
  main=main.replace('@@TOC@@','<aside class="legal-toc" aria-label="On this page"><b>On this page</b>'+toc.join("")+'<div class="legal-toc-help"><b>Questions?</b><p>Email <a href="mailto:support@orbitrading.org">support@orbitrading.org</a></p></div></aside>');
  main=main.replace(/href="\.\.\/(terms|privacy|subscriptions)\/#([^"]+)"/g,'href="#$1/$2"').replace(/href="\.\.\/(terms|privacy|subscriptions)\/"/g,'href="#$1"').replace(/(href|src)="\.\.\/\.\.\//g,'$1="/');
  legalDocs[slug]=main;
 }
 const legalNav='<nav class="landing-orbit legal-orbit" aria-label="Legal documents">'+LEGAL.map(([slug,label,short,icon],i)=>'<a href="/legal/#'+slug+'" class="tab" aria-label="'+label+'" data-mobile-label="'+short+'" data-orb-icon="'+icon+'" data-orb-index="'+[2,4,6][i]+'" data-legal-view="'+slug+'">'+label.replace("&","&amp;")+'</a>').join("")+'</nav>';
 const legalHeader=landingHeader;
 const legalFooter=sharedFooter.replace(/href="\/legal\/(terms|privacy|subscriptions)\/"/g,'href="/legal/#$1"');
 const legalShell=active=>legalHead.replace("<head>","<head>"+bootstrap)+'<link rel="stylesheet" href="/public-site.css"><link rel="stylesheet" href="/theme-control.css"><link rel="stylesheet" href="/landing-orbit.css"><link rel="stylesheet" href="/legal/legal.css"><style>'+legalGlyphCSS+'</style><script defer src="/theme-control.js"></script><script defer src="/legal/legal-orbit.js"></script><script defer src="/cloud.js"></script><script defer src="/auth.js"></script></head><body class="legal-page orbi-public legal-hub" data-legal-view="'+active+'">'+
  legalNav.replace('data-legal-view="'+active+'">','data-legal-view="'+active+'" aria-current="page">').replace('class="tab" aria-label="'+LEGAL.find(x=>x[0]===active)[1]+'"','class="tab on" aria-label="'+LEGAL.find(x=>x[0]===active)[1]+'"')+
  '<div class="orbi-public-scroll">'+legalHeader+'<div class="orbi-public-view-stack">'+
  LEGAL.map(([slug])=>'<div class="orbi-public-pane legal-pane" data-legal-pane="'+slug+'" aria-hidden="'+String(slug!==active)+'"'+(slug===active?"":" inert")+'><main class="legal-wrap">'+legalDocs[slug]+'</main>'+legalFooter+'</div>').join("")+
  '</div></div></body></html>';
 for(const [slug] of LEGAL)fs.writeFileSync(path.join(out,"legal",slug,"index.html"),legalShell(slug));
 fs.writeFileSync(path.join(out,"legal","index.html"),legalShell("terms"));
 // Scope landing-only component rules to its persistent view. Root theme
 // tokens stay common and demo game styles keep their original selectors.
 function scopeLanding(src){return rules(src).map(([head,body])=>{
  if(/^@(media|supports|container)\b/.test(head))return head+"{"+scopeLanding(body)+"}";
  if(head.startsWith("@"))return head+"{"+body+"}";
  const list=selectors(head).map(s=>{
   if(/^(?:html|body|:root)(?:\b|[.:\[])/.test(s)||s==="html"||s==="body"||s===":root")return s;
   if(/^\.(?:landing-main|site-header|site-footer|demo-main)\b/.test(s))return ".orbi-public "+s;
   return ".orbi-public :where(.landing-main,.site-header,.site-footer) "+s;
  });
  return list.join(",")+"{"+body+"}";
 }).join("\n")}
 write("public-site.css",scopeLanding(read("public-site.css")));
 // Mirror only catalogue and settings selectors that are tied to the premium
 // root. All declarations come from the same current CSS, in cascade order.
 function demoRules(src){return rules(src).map(([head,body])=>{
  if(/^@(media|supports|container)\b/.test(head)){const nested=demoRules(body);return nested?head+"{"+nested+"}":""}
  if(head.startsWith("@"))return "";
  const list=selectors(head).filter(s=>/(?:#root\s+)?\.app\b/.test(s)&&/\.orb-(?:lesson|practice|topic|ring)|\.tip-setup|\.tcard/.test(s)).map(s=>s.replace(/(?:#root\s+)?\.app\b/g,"#demo-root.orbi-demo-workspace"));
  return list.length?list.join(",")+"{"+body+"}":"";
 }).filter(Boolean).join("\n")}
 write("demo-shared.css",["app.css","ui.css","tip.css","orbital-v21.css","game-fit.css"].map(p=>demoRules(read(p))).join("\n")+`
 #demo-root.orbi-demo-workspace>.view:not(.playing-view){display:flex;flex-direction:column;align-items:stretch;box-sizing:border-box;gap:12px}
 #demo-root.orbi-demo-workspace>.orb-practice-home{min-height:clamp(420px,calc(100dvh - 215px),660px)}
 #demo-root.orbi-demo-workspace>.orb-practice-home .orb-lesson-orbit{flex:1}
 #demo-root.orbi-demo-workspace>.tip-setup{height:auto!important;min-height:0!important;overflow:visible!important}
 #demo-root.orbi-demo-workspace>.tip-setup .tip-seg button:disabled{opacity:.45;cursor:not-allowed}
 @media(max-width:999px){#demo-root.orbi-demo-workspace>.orb-practice-home{min-height:0}}
 `);

 const shared=extract(read("orbital-v21.css"));
 if(!shared.includes("--orb-glyph-selected")||!shared.includes("--nav-x")||!shared.includes("--orb-arc-height"))throw Error("Dashboard navigator CSS changed; review public adapter");
 write("landing-orbit.css",shared+"\n"+read("landing-orbit-adapter.css"));
 const js=read("orbital-v21.js"),a=js.indexOf("const navArt="),b=js.indexOf(" function iconCurrent",a),c=js.indexOf("const navMotionStates="),d=js.indexOf("function hookOrbitalMotion(",c);
 if([a,b,c,d].some(i=>i<0)||b<=a||d<=c)throw Error("Dashboard navigator JS changed; review public adapter");
 const libStart=js.indexOf("let orbitObserved=null"),libEnd=js.indexOf("/* Keep the seven tabs",libStart);
 if(libStart<0||libEnd<0)throw Error("Shared library connector markers changed");
 const library=js.slice(libStart,libEnd).replace(".app>.view .orb-lesson-orbit","#demo-root>.view .orb-lesson-orbit");
 write("landing-orbit.js",'(()=>{"use strict";const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;\n'+js.slice(a,b)+"\n"+"navArt.FAQ=[[\"M7 6.5h12.5c2.8 0 4.5 1.7 4.5 4.5v12c0 2.8-1.7 4.5-4.5 4.5H7c-2.8 0-4.5-1.7-4.5-4.5V11c0-2.8 1.7-4.5 4.5-4.5Z\",\"tint\"],[\"M8.5 10.5h9.5M8.5 15h7M8.5 19.5h5.5\",\"fine\"],[\"M21.5 20.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z\",\"line\"],[\"M24.6 27.6 27.8 30.8\",\"line\"],[\"M5.5 6.5V27\",\"fine\"]];"+"\n"+js.slice(c,d)+"\n"+library+"\n"+read("landing-orbit-adapter.js")+"\n})();\n");
 fs.mkdirSync(path.join(out,"legal"),{recursive:true});
 write("legal/legal-orbit.js",'(()=>{"use strict";const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;\n'+js.slice(a,b)+"\n"+Object.entries(LEGAL_ART).map(([k,v])=>"navArt["+JSON.stringify(k)+"]="+JSON.stringify(v)+";").join("\n")+"\n"+js.slice(c,d)+"\n"+read("legal/legal-orbit-adapter.js")+"\n})();\n");
};