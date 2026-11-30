/* Derive public navigator styles and animation from the existing dashboard. */
const fs=require("node:fs"),path=require("node:path");
module.exports=function(root,out){
 const read=p=>fs.readFileSync(path.join(root,p),"utf8");
 const write=(p,s)=>fs.writeFileSync(path.join(out,p),s);
 function rules(src){let out=[],start=0,quote="",depth=0,open=0;for(let i=0;i<src.length;i++){const c=src[i];if(quote){if(c==="\\")i++;else if(c===quote)quote="";continue}if(c==='"'||c==="'"){quote=c;continue}if(c==="/"&&src[i+1]==="*"){const end=src.indexOf("*/",i+2);if(end<0)throw Error("Unclosed CSS comment");if(depth===0&&src.slice(start,i).trim()==="")start=end+2;i=end+1;continue}if(c==="{"){if(depth++===0)open=i;}else if(c==="}"&&--depth===0){out.push([src.slice(start,open).trim(),src.slice(open+1,i)]);start=i+1;}else if(c===";"&&depth===0){start=i+1;}}return out;}
 function selectors(s){let result=[],start=0,d=0,q="";for(let i=0;i<s.length;i++){let c=s[i];if(q){if(c==="\\")i++;else if(c===q)q="";continue}if(c==='"'||c==="'"){q=c;continue}if(c==="("||c==="[")d++;if(c===")"||c==="]")d--;if(c===","&&!d){result.push(s.slice(start,i).trim());start=i+1;}}result.push(s.slice(start).trim());return result;}
 function extract(src){return rules(src).map(([head,body])=>{if(/^@media\b/.test(head)){let inner=extract(body);return inner?head+"{"+inner+"}":"";}if(head.startsWith("@"))return "";let match=selectors(head).filter(s=>/(?:#root\s+)?\.app\s*>\s*\.top\s+\.tabs\b/.test(s)||/^\.top\s+\.tabs\b/.test(s));if(!match.length)return "";match=match.map(s=>s.replace(/(?:#root\s+)?\.app\s*>\s*\.top\s+\.tabs\b|\.top\s+\.tabs\b/g,".orbi-public .landing-orbit"));if(body.includes("--orb-glyph-dark:"))match=match.map(s=>s.replace(/:nth-of-type\((\d+)\)/g,'[data-orb-index="$1"]'));return match.join(",")+"{"+body+"}";}).filter(Boolean).join("\n");}
 // The landing markup is the single source for both public navigators.
 const nav=read("landing/index.html").match(/<nav class="landing-orbit"[^>]*>[\s\S]*?<\/nav>/)?.[0];
 if(!nav)throw Error("Public orbital navigator markup missing");
 const demoPath=path.join(out,"demo/index.html"),demo=fs.readFileSync(demoPath,"utf8");
 if(!demo.includes("<!-- PUBLIC_ORBIT_NAV -->"))throw Error("Demo navigator placeholder missing");
 const demoNav=nav.replace(/href="#([^"]+)"/g,'href="/landing/#$1"').replace('class="tab on"','class="tab"').replace(' aria-current="location"','').replace('href="/demo/" class="tab"','href="/demo/" class="tab on" aria-current="page"');
 const finalDemo=demo.replace("<!-- PUBLIC_ORBIT_NAV -->",demoNav);
 if(!/<main\s+id="demo-root"\s+aria-label="Market games">/.test(finalDemo))throw Error("Demo game mount element missing or malformed");
 // Embed the alternate public document as inert JSON in both entry points.
 // No route fetch is needed; only the public game runtime is loaded on demand.
 const landingPath=path.join(out,"landing/index.html"),landing=fs.readFileSync(landingPath,"utf8");
 // Inline the theme canvas before any external stylesheet can paint.
 const bootstrap='<style>html{background:#171820;color-scheme:dark}html[data-theme="light"]{background:#f5f6fa;color-scheme:light}body.orbi-public{background:#171820}html[data-theme="light"] body.orbi-public{background:#f5f6fa}</style><script>(function(){var t;try{t=localStorage.getItem("tradermath-theme")}catch(e){}document.documentElement.dataset.theme=t==="dark"||t==="light"?t:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";})();</script>';
 const early=page=>page.replace("<head>","<head>"+bootstrap);
 const embed=(page,other)=>page.replace("</body>",'<script type="application/json" id="orbi-public-peer">'+JSON.stringify(other).replace(/</g,"\\u003c")+'</script></body>');
 fs.writeFileSync(demoPath,embed(early(finalDemo),landing));
 fs.writeFileSync(landingPath,embed(early(landing),finalDemo));
 const shared=extract(read("orbital-v21.css"));
 if(!shared.includes("--orb-glyph-selected")||!shared.includes("--nav-x")||!shared.includes("--orb-arc-height"))throw Error("Dashboard navigator CSS changed; review public adapter");
 write("landing-orbit.css",shared+"\n"+read("landing-orbit-adapter.css"));
 const js=read("orbital-v21.js"),a=js.indexOf("const navArt="),b=js.indexOf(" function iconCurrent",a),c=js.indexOf("const navMotionStates="),d=js.indexOf("function hookOrbitalMotion()",c);
 if([a,b,c,d].some(i=>i<0)||b<=a||d<=c)throw Error("Dashboard navigator JS changed; review public adapter");
 write("landing-orbit.js",'(()=>{"use strict";const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;\n'+js.slice(a,b)+"\n"+js.slice(c,d)+"\n"+read("landing-orbit-adapter.js")+"\n})();\n");
};