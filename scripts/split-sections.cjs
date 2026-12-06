
module.exports=function split(s,write){
 const prefix='window.OrbiSections=window.OrbiSections||Object.create(null);';
 const bootstrap="\nconst orbiSections=Object.create(null),orbiLoads=new Map(),orbiFactories=window.OrbiSections=window.OrbiSections||Object.create(null);\nfunction orbiLoad(name,file,make){\n if(orbiSections[name])return Promise.resolve(orbiSections[name]);\n if(orbiLoads.has(name))return orbiLoads.get(name);\n const p=new Promise((resolve,reject)=>{const el=document.createElement(\"script\");el.src=new URL(file,document.baseURI).href;\n el.onload=()=>{try{const value=make(orbiFactories[name]);orbiSections[name]=value;resolve(value)}catch(e){reject(e)}};\n el.onerror=()=>reject(new Error(\"Could not load \"+name));document.head.append(el);\n }).catch(e=>{orbiLoads.delete(name);throw e});orbiLoads.set(name,p);return p;\n}\nfunction OrbiDeferred({name,load,render,placeholder}){\n const R=TIP.R,[value,setValue]=R.useState(()=>orbiSections[name]||null),[error,setError]=R.useState(false),[retry,setRetry]=R.useState(0);\n R.useEffect(()=>{let live=true;if(!value)load().then(v=>{if(live)setValue(v)},()=>{if(live)setError(true)});return()=>{live=false}},[name,retry,value]);\n if(value)return render(value);\n if(error)return TIP.TH(\"button\",{className:\"ghost sm\",onClick:()=>{setError(false);setRetry(n=>n+1)}},\"Retry loading \"+name);\n return placeholder||TIP.TH(\"div\",{className:\"empty\",role:\"status\"},\"Loading \"+name+\"…\");\n}\nfunction orbiDice(props){\n const R=TIP.R,[ready,setReady]=R.useState(()=>!!window.TIP_DICE3D);\n R.useEffect(()=>{let live=true;if(!ready)orbiLoad(\"dice\",\"dice3d.js\",()=>window.TIP_DICE3D).then(v=>{if(live&&v)setReady(true)},()=>{});return()=>{live=false}},[ready]);\n return ready&&window.TIP_DICE3D?TIP.TH(window.TIP_DICE3D.Row,props):props.fallback;\n}\n";
 const take=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);if(i<0||j<0)throw Error("Section boundary "+a);return [i,j,s.slice(i,j)]};
 let [i,j,body]=take("var TIP_TRACKER =","var TIP_FIRMINFO =");
 // The report confirmation must reflect a successful, explicit server acknowledgement.
 const reportMarker='if (response.ok) {\n          setDetails("");\n          setMessage("Report received.");\n        } else {\n          setMessage(response.status === 429 ? "You’ve reached today’s report limit." : "Couldn’t send the report. Try again shortly.");\n        }';
 if(body.split(reportMarker).length!==2)throw Error("Tracker report handler changed");
 body=body.replace(reportMarker,`const result = await response.json().catch(() => ({}));
        if (response.ok && result.ok === true) {
          setDetails("");
          setMessage("Report received.");
        } else {
          setMessage(response.status === 429 ? "You’ve reached today’s report limit." : response.status === 401 || response.status === 403 ? "Refresh your subscription access and try again." : response.status === 400 || response.status === 413 ? "Enter 10 to 1,000 characters." : "Couldn’t send the report. Try again shortly.");
        }`);
 write("sections/tracker.js",prefix+"window.OrbiSections.tracker=function(TIP,Lt,tipAppRecord,tipApplicationEdit){"+body+"return TIP_TRACKER;};");
 s=s.slice(0,i)+'var TIP_TRACKER={Tracker:function(){return TIP.TH(OrbiDeferred,{name:"tracker",load:()=>orbiLoad("tracker","sections/tracker.js",f=>f(TIP,Lt,tipAppRecord,tipApplicationEdit)),render:v=>TIP.TH(v.Tracker,null)})}};\n'+s.slice(j);
 [i,j,body]=take("var TIP_FIRMINFO =","var TIP_READY =");
 write("sections/firms.js",prefix+"window.OrbiSections.firms=function(){"+body+"return TIP_FIRMINFO;};");
 s=s.slice(0,i)+'var TIP_FIRMINFO={};\n'+s.slice(j);
 // Retain the shared readiness logic in the main bundle; only the firm view needs firm data.
 const firmMarker='a.tab==="firms"&&TIP.TH(TIP_READY.View,{sub:a.sub,go:f})';
 if(!s.includes(firmMarker))throw Error("Firm route marker");
 s=s.replace(firmMarker,'a.tab==="firms"&&TIP.TH(OrbiDeferred,{name:"firms",load:()=>orbiLoad("firms","sections/firms.js",factory=>Object.assign(TIP_FIRMINFO,factory())),render:()=>TIP.TH(TIP_READY.View,{sub:a.sub,go:f})})');
 [i,j,body]=take("var TIP_ART =","var TIP_TRAINERS =");
 write("sections/art.js",prefix+"window.OrbiSections.art=function(TIP,TIP_KIT){"+body+"return TIP_ART;};");
 const art="var TIP_ART={Art:function({id}){const R=TIP.R,ref=R.useRef(null),[near,setNear]=R.useState(false);R.useEffect(()=>{const el=ref.current;if(!el)return;if(!orbiArtObserver||el.closest('.orb-lesson-row')?.matches(':first-child')){setNear(true);return}orbiArtCallbacks.set(el,setNear);orbiArtObserver.observe(el);return()=>{orbiArtObserver.unobserve(el);orbiArtCallbacks.delete(el)}},[]);return TIP.TH(\"div\",{ref,className:\"orbi-lazy-art\"},near?TIP.TH(OrbiDeferred,{name:\"art\",load:()=>orbiLoad(\"art\",\"sections/art.js\",f=>f(TIP,TIP_KIT)),render:v=>TIP.TH(v.Art,{id}),placeholder:TIP.TH(\"span\",{\"aria-hidden\":\"true\"})}):null)}};\nconst orbiArtCallbacks=new WeakMap();\nconst orbiArtObserver=typeof IntersectionObserver===\"function\"?new IntersectionObserver(es=>{for(const e of es){if(!e.isIntersecting)continue;orbiArtObserver.unobserve(e.target);orbiArtCallbacks.get(e.target)?.(true);orbiArtCallbacks.delete(e.target)}},{rootMargin:\"240px\"}):null;\n";
 s=s.slice(0,i)+bootstrap+art+s.slice(j);
 s=s.replaceAll('window.TIP_DICE3D ? TH(window.TIP_DICE3D.Row,','TH(orbiDice,').replaceAll('height: 150 }) : flat','height: 150 })').replaceAll('height: 128 }) : flat','height: 128 })');
 if(s.includes('window.TIP_DICE3D ? TH(window.TIP_DICE3D.Row,'))throw Error("Dice marker");
 // Memoized question fetches: memory-only, never persist premium data.
 const fetchMarker='let G=async H=>{let W=await fetch(H);if(!W.ok)throw new Error(H+" "+W.status);return W.json()};';
 if(!s.includes(fetchMarker))throw Error("Question bank marker");
 s=s.replace(fetchMarker,'let G=orbiQuestionBank;let progressPromise=n5(H=>!U&&n(H));progressPromise.catch(()=>{});').replace('let Z=await n5(H=>!U&&n(H));','let Z=await progressPromise;');
 s=s.replace('function y5({children:e})','const orbiBankCache=new Map();function orbiQuestionBank(path){if(orbiBankCache.has(path))return orbiBankCache.get(path);const p=fetch(path).then(r=>{if(!r.ok)throw Error(path+" "+r.status);return r.json()}).catch(e=>{orbiBankCache.delete(path);throw e});orbiBankCache.set(path,p);return p}function y5({children:e})');
 // A navigation click updates React immediately; the subsequent hashchange
 // must not schedule a second equivalent state update during the page entrance.
 const routeListener='let d=()=>l(c6());return window.addEventListener("hashchange",d)';
 if(!s.includes(routeListener))throw Error("Route listener marker");
 s=s.replace(routeListener,'let d=()=>{const next=c6();l(prev=>prev.tab===next.tab&&prev.sub===next.sub?prev:next)};return window.addEventListener("hashchange",d)');
 return s;
};
