/* Optimise the actual shipping bundle at build time. Exact markers fail the build if upstream components change. Shared with the public game-only extraction. */
module.exports=function optimiseGames(s){
 const change=(region,old,replacement)=>{const at=region.indexOf(old);if(at<0||region.indexOf(old,at+old.length)>=0)throw Error("Game optimisation marker missing/ambiguous: "+old.slice(0,90));return region.slice(0,at)+replacement+region.slice(at+old.length)};
 const section=(start,end,fn)=>{const a=s.indexOf(start),b=s.indexOf(end,a+start.length);if(a<0||b<0)throw Error("Game region missing: "+start);s=s.slice(0,a)+fn(s.slice(a,b))+s.slice(b)};
 section("var TIP_KIT =","var TIP_ART =",k=>{
  const a=k.indexOf("  function useCountdown("),b=k.indexOf("  function Ring(",a);if(a<0||b<0)throw Error("Countdown markers");
  k=k.slice(0,a)+`  function useCountdown(secs, on, key) {
    const [left,setLeft]=useState(secs);
    const state=useRef(null);
    if(!state.current)state.current={key,end:Date.now()+secs*1000,pausedAt:null};
    useEffect(()=>{
      const st=state.current,now=Date.now();
      if(st.key!==key){st.key=key;st.end=now+secs*1000;st.pausedAt=null;setLeft(secs)}
      if(!on){if(st.pausedAt===null)st.pausedAt=now;return}
      if(st.pausedAt!==null){st.end+=now-st.pausedAt;st.pausedAt=null}
      let timer;
      const update=()=>{const v=Math.max(0,(st.end-Date.now())/1000);setLeft(v);if(v===0&&timer!==undefined)clearInterval(timer);return v};
      if(update()>0)timer=setInterval(update,50);
      return ()=>clearInterval(timer);
    },[on,key]);
    return state.current.key!==key?secs:left;
  }
  // Stable listeners read the most recent committed render, not a stale closure.
  function useLatest(value){const ref=useRef(value);R.useLayoutEffect(()=>{ref.current=value});return ref}
  function useKeyHandler(handler,on=true){
    const latest=useLatest(handler);
    useEffect(()=>{if(!on)return;const listener=e=>latest.current(e);window.addEventListener("keydown",listener);return()=>window.removeEventListener("keydown",listener)},[on]);
  }
`+k.slice(b);
  k=change(k,'  function Choices({ items, onPick, disabled, picked, correct, cols, cls }) {\n    useEffect(() => {','  function Choices({ items, onPick, disabled, picked, correct, cols, cls }) {\n    const latest=useLatest({items,onPick});\n    useEffect(() => {');
  k=change(k,'        let k = parseInt(e.key, 10) - 1;','        const {items,onPick}=latest.current;\n        let k = parseInt(e.key, 10) - 1;');
  k=change(k,'    }, [items, disabled]);','    }, [disabled]);');
  k=change(k,'  function Banner({ ok, title, children, onNext, nextLabel }) {\n    useEffect(() => {','  function Banner({ ok, title, children, onNext, nextLabel }) {\n    const latest=useLatest(onNext);\n    useEffect(() => {');
  k=change(k,'          onNext();','          latest.current?.();');
  k=change(k,'    }, [onNext]);','    }, [!!onNext]);');
  k=change(k,'  return { cx, useTick, useCountdown, Ring, Stat, Rail, Stage, Choices, NumIn, Pad, padEdit, isTouch, Banner, Result, Die, Card, SUITS, rankName, Shape, Art, Meter, Spark, T, money, signed, pct, versioned, fmtClock, KEYS };',`  // Pure artwork and HUD elements keep their exact SVG/DOM; unchanged props do not rerender.
  const equalArray=(a,b)=>a===b||!!a&&!!b&&a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
  Stat=R.memo(Stat); Ring=R.memo(Ring); Rail=R.memo(Rail,(a,b)=>a.total===b.total&&a.at===b.at&&equalArray(a.results,b.results));
  Shape=R.memo(Shape); Meter=R.memo(Meter);
  return { cx, useTick, useCountdown, useLatest, useKeyHandler, Ring, Stat, Rail, Stage, Choices, NumIn, Pad, padEdit, isTouch, Banner, Result, Die, Card, SUITS, rankName, Shape, Art, Meter, Spark, T, money, signed, pct, versioned, fmtClock, KEYS };`);
  k=change(k,'  K.Die = Die;\n  K.Card = Card;\n  K.CardFaceArt = Face;\n  K.CardBackArt = Back;\n  K.DieFaceArt = DieFaceArt;\n  K.DieBackArt = DieBackArt;',`  K.Die = R.memo(Die);
  K.Card = R.memo(Card);
  K.CardFaceArt = R.memo(Face);
  K.CardBackArt = R.memo(Back);
  K.DieFaceArt = R.memo(DieFaceArt);
  K.DieBackArt = R.memo(DieBackArt);`);
  return k;
 });
 section("var TIP_DRILL =","var TIP_G2 =",k=>{
  k=change(k,'const now = K.useTick(!done, spec.tick || 100);','const now = K.useTick(!done && (sess != null || perQ != null), spec.tick || 100);');
  k=change(k,'    const score = hist.reduce((a, h) => a + (h.ok ? 1 : h.skipped || h.timedOut ? 0 : -pen), 0);\n    let streak = 0;\n    for (let i = hist.length - 1; i >= 0 && hist[i].ok; i--) streak++;',`    const {score,streak,results}=useMemo(()=>{
      const score=hist.reduce((a,h)=>a+(h.ok?1:h.skipped||h.timedOut?0:-pen),0);
      let streak=0;for(let i=hist.length-1;i>=0&&hist[i].ok;i--)streak++;
      return {score,streak,results:hist.map(h=>h.ok?true:h.skipped||h.timedOut?null:false)};
    },[hist,pen]);
    const delayed=useRef(new Set());
    const delay=(fn,ms)=>{const id=setTimeout(()=>{delayed.current.delete(id);fn()},ms);delayed.current.add(id)};
    useEffect(()=>()=>{delayed.current.forEach(clearTimeout);delayed.current.clear()},[]);`);
  k=change(k,'    const results = hist.map((h) => h.ok ? true : h.skipped || h.timedOut ? null : false);\n    const isChoice = q.input === "choice";\n    const okVal = isChoice ? (q.choices.find((c) => q.check(c.value)) || {}).value : void 0;','    const isChoice = q.input === "choice";\n    const okVal = useMemo(()=>isChoice?(q.choices.find(c=>q.check(c.value))||{}).value:void 0,[q]);');
  // Move the hook above the conditional result return.
  const memo='    const okVal = useMemo(()=>isChoice?(q.choices.find(c=>q.check(c.value))||{}).value:void 0,[q]);';
  k=change(k,'    if (done && res) {\n      return /* @__PURE__ */ TH(', '    const isChoice = q.input === "choice";\n'+memo+'\n    if (done && res) {\n      return /* @__PURE__ */ TH(');
  k=change(k,'    const isChoice = q.input === "choice";\n'+memo+'\n    return','    return');
  k=change(k,'setTimeout(() => advance(nh), ok ? spec.okMs || 260 : spec.badMs || 650);','delay(() => advance(nh), ok ? spec.okMs || 260 : spec.badMs || 650);');
  k=change(k,'setTimeout(() => advance(nh), 420);','delay(() => advance(nh), 420);');
  k=change(k,'setTimeout(() => advance(nh), 650);','delay(() => advance(nh), 650);');
  return k;
 });
 const dialStart=s.lastIndexOf("(function() {",s.indexOf('id: "dial"'));
 const dialEnd=s.indexOf("})();",s.indexOf('id: "dial"'))+5;
 let d=s.slice(dialStart,dialEnd);
 d=change(d,'const ang = useRef(rng() * 360), tt = useRef(0), [, tick] = useState(0), t0 = useRef(Date.now());','const ang = useRef(null), tt = useRef(0), needle=useRef(null), t0 = useRef(Date.now());\n    if(ang.current===null)ang.current=rng()*360;\n    const paintNeedle=()=>{const a=(ang.current-90)*Math.PI/180;needle.current?.setAttribute("d",`M110,110L${110+84*Math.cos(a)},${110+84*Math.sin(a)}`)};');
 d=change(d,'        tick((x) => x + 1);','        paintNeedle();');
 d=change(d,'className: "dl-needle"','ref: needle, className: "dl-needle"');
 d=change(d,`    useEffect(() => {
      const h = (e) => {
        if (e.key === " " && !typing(e)) {
          e.preventDefault();
          stop();
        }
      };
      window.addEventListener("keydown", h);
      return () => window.removeEventListener("keydown", h);
    });`,`    K.useKeyHandler(e=>{if(e.key===" "&&!typing(e)){e.preventDefault();stop()}},!done);`);
 d=change(d,'    function stop() {','    const feedbackTimer=useRef(null);\n    useEffect(()=>()=>clearTimeout(feedbackTimer.current),[]);\n    function stop() {');
 d=d.replaceAll('        setTimeout(() => {','        feedbackTimer.current=setTimeout(() => {');
 s=s.slice(0,dialStart)+d+s.slice(dialEnd);
 const interceptStart=s.lastIndexOf("(function() {",s.indexOf('id: "intercept"')),interceptEnd=s.indexOf("})();",s.indexOf('id: "intercept"'))+5;
 let q=s.slice(interceptStart,interceptEnd);
 q=change(q,'    const [, setF] = useState(0);','    const [, setF] = useState(0);\n    const keep=(a,fn)=>{let w=0;for(let i=0;i<a.length;i++)if(fn(a[i]))a[w++]=a[i];a.length=w};');
 q=change(q,'        g2.balls = g2.balls.filter((b) => !b.dead);\n        g2.shots = g2.shots.filter((p) => !p.dead && p.y > -10);\n        g2.booms = g2.booms.filter((x) => g2.t - x.t < 0.4);','        keep(g2.balls,b=>!b.dead);keep(g2.shots,p=>!p.dead&&p.y>-10);keep(g2.booms,x=>g2.t-x.t<0.4);');
 s=s.slice(0,interceptStart)+q+s.slice(interceptEnd);
 // Memoise deterministic ETF valuation; price changes, not the clock, invalidate it.
 section("var TIP_GAMES =","id: \"boxsearch\"",g=>change(g,'const nav = px.reduce((a, p, i) => a + W[i] * p, 0);','const nav = useMemo(()=>px.reduce((a,p,i)=>a+W[i]*p,0),[px,W]);'));
 return (function further(s){
 const change=(region,old,replacement)=>{const at=region.indexOf(old);if(at<0||region.indexOf(old,at+old.length)>=0)throw Error("Further optimisation marker missing/ambiguous: "+old.slice(0,100));return region.slice(0,at)+replacement+region.slice(at+old.length)};
 const section=(start,end,fn)=>{const a=s.indexOf(start),b=s.indexOf(end,a+start.length);if(a<0||b<0)throw Error(start);s=s.slice(0,a)+fn(s.slice(a,b))+s.slice(b)};
 section("var TIP_KIT =","var TIP_ART =",k=>{
  const start=k.indexOf("  function Shape("),end=k.indexOf("  function Art(",start);
  let shape=k.slice(start,end);
  shape=shape.replace(/(circle|square|triangle|diamond|hexagon|star|arrow|cross): \/\* @__PURE__ \*\//g,"$1: () => /* @__PURE__ */");
  if((shape.match(/: \(\) => \/\* @__PURE__ \*\//g)||[]).length!==8)throw Error("Shape count");
  shape=change(shape,"P[kind] || P.circle","(P[kind] || P.circle)()");
  return k.slice(0,start)+shape+k.slice(end);
 });
 // Use the same audited arithmetic engine in the generated runtime and source.
 const targetStart=s.indexOf("  function solve(nums, target)"),targetEnd=s.indexOf("  function gen(",targetStart);
 if(targetStart<0||targetEnd<0)throw Error("Target Number engine markers");
 const targetEngine="  function solve(nums, target) {\n    const failed = new Set();\n    const go = items => {\n      if (items.length === 1) return Math.abs(items[0].v - target) < 1e-9 ? items[0].e : null;\n      const key = items.map(x => x.v).sort((a,b) => a-b).join(\",\");\n      if (failed.has(key)) return null;\n      for (let i = 0; i < items.length; i++) for (let j = 0; j < items.length; j++) {\n        if (i === j) continue;\n        const a = items[i], b = items[j], rest = items.filter((_, k) => k !== i && k !== j);\n        const c = [\n          {v:a.v+b.v,e:\"(\"+a.e+\" + \"+b.e+\")\"},\n          {v:a.v-b.v,e:\"(\"+a.e+\" − \"+b.e+\")\"},\n          {v:a.v*b.v,e:\"(\"+a.e+\" × \"+b.e+\")\"}\n        ];\n        if (Math.abs(b.v)>1e-9) c.push({v:a.v/b.v,e:\"(\"+a.e+\" ÷ \"+b.e+\")\"});\n        for (const x of c) {const result=go([...rest,x]);if(result)return result;}\n      }\n      failed.add(key);return null;\n    };\n    return go(nums.map(n=>({v:n,e:String(n)})));\n  }\n  function check(expr, nums, target) {\n    const t=String(expr).replace(/[×x*]/g,\"*\").replace(/[÷/]/g,\"/\").replace(/[−–]/g,\"-\").trim();\n    if(!t||t.length>256||/[^0-9+\\-*/()\\s]/.test(t))return {ok:false,why:\"Use only the numbers, + − × ÷ and brackets.\"};\n    const tokens=t.match(/\\d+|[+\\-*/()]/g)||[],used=[],want=nums.slice().sort((a,b)=>a-b);\n    let i=0;\n    const factor=()=>{\n      const token=tokens[i++];\n      if(token===\"(\"){const value=sum();if(tokens[i++]!==\")\")throw Error(\"bracket\");return value;}\n      if(!token||!/^\\d+$/.test(token))throw Error(\"number\");\n      const value=Number(token);if(!Number.isSafeInteger(value))throw Error(\"number\");\n      used.push(value);return value;\n    };\n    const term=()=>{let v=factor();while(tokens[i]===\"*\"||tokens[i]===\"/\"){const op=tokens[i++],b=factor();if(op===\"/\"&&b===0)throw Error(\"division by zero\");v=op===\"*\"?v*b:v/b;}return v;};\n    const sum=()=>{let v=term();while(tokens[i]===\"+\"||tokens[i]===\"-\"){const op=tokens[i++],b=term();v=op===\"+\"?v+b:v-b;}return v;};\n    let v;try{v=sum();if(i!==tokens.length||!Number.isFinite(v))throw Error(\"syntax\");}catch{return {ok:false,why:\"That expression doesn't parse.\"};}\n    if(used.sort((a,b)=>a-b).join(\",\")!==want.join(\",\"))return {ok:false,why:\"Use each of the four numbers exactly once.\"};\n    return Math.abs(v-target)<1e-9?{ok:true}:{ok:false,why:\"That makes \"+Math.round(v*1000)/1000+\", not \"+target+\".\"};\n  }\n";
 s=s.slice(0,targetStart)+targetEngine+s.slice(targetEnd);
 const sweetStart=s.lastIndexOf("(function() {",s.indexOf('id: "sweet"')),sweetEnd=s.indexOf("})();",s.indexOf('id: "sweet"'))+5;
 let sweet=s.slice(sweetStart,sweetEnd);
 sweet=change(sweet,"  const K = TIP_KIT;\n  function Game", "  const K = TIP_KIT;\n  const keep=(a,fn)=>{let w=0;for(let i=0;i<a.length;i++)if(fn(a[i]))a[w++]=a[i];a.length=w};\n  const arcCache=new WeakMap();\n  function arcPath(d){let p=arcCache.get(d);if(!p){const a0=(d.arc-d.w/2-90)*Math.PI/180,a1=(d.arc+d.w/2-90)*Math.PI/180,C=30,Rr=23;p='M'+(C+Rr*Math.cos(a0))+','+(C+Rr*Math.sin(a0))+'A'+Rr+','+Rr+' 0 0,1 '+(C+Rr*Math.cos(a1))+','+(C+Rr*Math.sin(a1));arcCache.set(d,p)}return p}\n  const Face=TH('circle',{cx:30,cy:30,r:'27',className:'sw-face'}),Hub=TH('circle',{cx:30,cy:30,r:'3',className:'sw-hub'});\n  function Game");
 sweet=change(sweet,"G2.dials = G2.dials.filter((d) => {","keep(G2.dials,(d) => {");
 sweet=change(sweet,"G2.fx = G2.fx.filter((f) => G2.t - f.t < 0.5);","keep(G2.fx,f=>G2.t-f.t<0.5);");
 sweet=change(sweet,"G2.dials = G2.dials.filter((x) => x.id !== id);","keep(G2.dials,x=>x.id!==id);");
 sweet=change(sweet,"const life = 1 - d.age / d.life, a0 = (d.arc - d.w / 2 - 90) * Math.PI / 180, a1 = (d.arc + d.w / 2 - 90) * Math.PI / 180, na = (d.a - 90) * Math.PI / 180, C = 30, Rr = 23;","const life = 1 - d.age / d.life, na = (d.a - 90) * Math.PI / 180, C = 30;");
 const arcBegin=sweet.indexOf('TH("path", { d: `M${C + Rr * Math.cos(a0)}');
 const arcEnd=sweet.indexOf('className: "sw-arc"',arcBegin);
 if(arcBegin<0||arcEnd<0)throw Error("Sweet arc marker");
 sweet=sweet.slice(0,arcBegin)+'TH("path", { d: arcPath(d), '+sweet.slice(arcEnd);
 sweet=change(sweet,'TH("circle", { cx: C, cy: C, r: "27", className: "sw-face" })','Face');
 sweet=change(sweet,'TH("circle", { cx: C, cy: C, r: "3", className: "sw-hub" })','Hub');
 s=s.slice(0,sweetStart)+sweet+s.slice(sweetEnd);
 const istart=s.lastIndexOf("(function() {",s.indexOf('id: "intercept"')),iend=s.indexOf("})();",s.indexOf('id: "intercept"'))+5;
 let ic=s.slice(istart,iend);
 const lanesStart=ic.indexOf('Array.from({ length: LANES - 1 }'),lanesEnd=ic.indexOf(', g.balls.map',lanesStart);
 if(lanesStart<0||lanesEnd<0)throw Error("Intercept static field markers");
 const lanes=ic.slice(lanesStart,lanesEnd);
 ic=ic.slice(0,lanesStart)+"FieldLanes"+ic.slice(lanesEnd);
 // retain the boundary path key, since it is now in a list.
 ic=change(ic,"  const LANES = 4, H = 300, W = 280, LW = W / LANES;","  const LANES = 4, H = 300, W = 280, LW = W / LANES;\n  const FieldLanes=[..."+lanes.replace('TH("path", { d: `M0,','TH("path", { key: "boundary", d: `M0,')+"];");
 s=s.slice(0,istart)+ic+s.slice(iend);
 section("function Setup({ game, go, back, backLabel })","var TIP_KIT =",k=>{
  k=change(k,'const all = progress.games[game.id] && progress.games[game.id].plays || [];\n    const plays = all.filter((p) => (!game.playFilter || game.playFilter(p)) && (!game.splitBy || (p[game.splitBy] || game.presets.Easy[game.splitBy]) === part));','const all = progress.games[game.id] && progress.games[game.id].plays;\n    const plays = useMemo(()=>(all||[]).filter(p=>(!game.playFilter||game.playFilter(p))&&(!game.splitBy||(p[game.splitBy]||game.presets.Easy[game.splitBy])===part)),[all,game,part]);');
  k=change(k,'const vals = plays.map(valOf).filter((v) => typeof v === "number");','const vals = useMemo(()=>plays.map(valOf).filter(v=>typeof v==="number"),[plays,metric]);');
  k=change(k,'const top = plays.filter((p) => typeof valOf(p) === "number").slice().sort((a, b) => valOf(b) - valOf(a)).slice(0, 5);','const top = useMemo(()=>plays.filter(p=>typeof valOf(p)==="number").sort((a,b)=>valOf(b)-valOf(a)).slice(0,5),[plays,metric]);');
  return k;
 });

 // Reuse committed hotkey closures instead of rebinding on every render.
 const hotkeys=/useEffect\(\(\) => \{\n\s+const h = \(e\) => \{([\s\S]{0,2500}?)\n\s+\};\n\s+window\.addEventListener\("keydown", h\);\n\s+return \(\) => window\.removeEventListener\("keydown", h\);\n\s+\}\);/g;
 const begin=s.indexOf("var TIP_G2 ="),finish=s.indexOf("var TIP_READY =",begin);
 if(begin<0||finish<0)throw Error("Keyboard lifecycle region");
 let region=s.slice(begin,finish),listenerCount=0;
 region=region.replace(hotkeys,(_m,body)=>{listenerCount++;return "K.useKeyHandler((e) => {"+body+"\n    });"});
 if(listenerCount!==7)throw Error("Review game listener count: "+listenerCount);
 s=s.slice(0,begin)+region+s.slice(finish);

 // Cancel pending feedback callbacks only on session exit/unmount.
 section("var TIP_KIT =","var TIP_ART =",k=>{
  k=change(k,"  function useLatest(value)","  function useDelay(){const pending=useRef(null);if(!pending.current)pending.current=new Set();useEffect(()=>()=>{pending.current.forEach(clearTimeout);pending.current.clear()},[]);return (fn,ms)=>{const id=setTimeout(()=>{pending.current.delete(id);fn()},ms);pending.current.add(id);return id}}\n  function useLatest(value)");
  return change(k,"useCountdown, useLatest, useKeyHandler,","useCountdown, useLatest, useKeyHandler, useDelay,");
 });
 const feedback=[
 ["pump",["setTimeout(next, 1e3)","setTimeout(next, 800)"]],
 ["gridrecall",["setTimeout(() => {\n          if (trial + 1"]],
 ["boxsearch",["setTimeout(() => setShow","setTimeout(() => {\n        const nf"]],
 ["trust",["setTimeout(() => {\n        setFb(null)"]],
 ["holdfire",["setTimeout(() => setFlash(null), 250)"]],
 ["easyhard",["setTimeout(() => {\n        setMsg(null)"]]
 ];
 for(const [id,markers] of feedback){
  const at=s.indexOf('id: "'+id+'"'),a=s.lastIndexOf("(function() {",at),b=s.indexOf("})();",at)+5;
  let k=s.slice(a,b);
  const last=k.indexOf(markers[0]);
  const component=[...k.slice(0,last).matchAll(/  function \w+\(\{ settings: s, onFinish, onRestart \}\) \{/g)].at(-1);
  if(!component||last<0)throw Error("Feedback component: "+id);
  const lineEnd=component.index+component[0].length;
  k=k.slice(0,lineEnd)+"\n    const delay=K.useDelay();"+k.slice(lineEnd);
  for(const m of markers)k=change(k,m,m.replace("setTimeout","delay"));
  s=s.slice(0,a)+k+s.slice(b);
 }

 // Formula layout only needs remeasurement when equations, width, fonts, or
 // text-size preferences change. Ignore unrelated live game mutations.
 section("var TIP =","var TIP_KIT =",k=>{
   const a=k.indexOf("  (function fitMath() {"),b=k.indexOf("  const Tex =",a);
   if(a<0||b<0)throw Error("Formula fitter markers");
   k=k.slice(0,a)+
   "  (function fitMath() {\n"+
   "    let q=0;const selector='.katex-display',pending=new Set(),known=new Set();\n"+
   "    const widths=new WeakMap();\n"+
   "    const ro=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{for(const {target} of entries){const w=target.clientWidth;if(widths.get(target)!==w){widths.set(target,w);enqueue(target)}}}):null;\n"+
   "    const run=()=>{q=0;const batch=[...pending].filter(d=>d.isConnected&&d.clientWidth);pending.clear();for(const d of batch)d.style.fontSize='';const sizes=batch.map(d=>d.scrollWidth>d.clientWidth+1?Math.max(.62,(d.clientWidth-2)/d.scrollWidth).toFixed(3)+'em':'');batch.forEach((d,i)=>{if(sizes[i])d.style.fontSize=sizes[i]})};\n"+
   "    function enqueue(d){if(!d)return;pending.add(d);if(!q)q=requestAnimationFrame(run)}\n"+
   "    function add(d){if(!known.has(d)){known.add(d);widths.set(d,d.clientWidth);ro?.observe(d)}enqueue(d)}\n"+
   "    function visit(node,fn){if(node.nodeType!==1)return;if(node.matches(selector))fn(node);node.querySelectorAll(selector).forEach(fn)}\n"+
   "    function remove(d){if(d.isConnected)return;known.delete(d);pending.delete(d);ro?.unobserve(d)}\n"+
   "    const all=()=>known.forEach(enqueue);\n"+
   "    try{document.querySelectorAll(selector).forEach(add);new MutationObserver(records=>{for(const m of records){if(m.type==='attributes'){all();continue}const d=m.target.nodeType===1?m.target.closest(selector):m.target.parentElement?.closest(selector);if(d)enqueue(d);m.addedNodes.forEach(n=>visit(n,add));m.removedNodes.forEach(n=>visit(n,remove))}}).observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-size']});window.addEventListener('resize',all);document.fonts?.ready.then(all);document.fonts?.addEventListener('loadingdone',all)}catch(e){}\n"+
   "  })();\n"+k.slice(b);
   const old='const Tex = ({ t, d, cls }) => /* @__PURE__ */ TH("span", { className: "tip-tex" + (d ? " d" : "") + (cls ? " " + cls : ""), dangerouslySetInnerHTML: { __html: bg(String(t), !!d) } });';
   return change(k,old,old.replace('= (','= R.memo((').replace(' });',' }));'));
 });
 // Both numeric consoles must respond to hardware-key detection while mounted.
 const touchMarker='const [touch] = useState(isTouch);';
 const touchCount=s.split(touchMarker).length-1;
 if(touchCount<2)throw Error("Numeric keypad hook markers missing: "+touchCount);
 s=s.replaceAll(touchMarker,'const [touch,setTouch] = useState(()=>window.OrbiInputMode?.needsPad() ?? isTouch()); useEffect(()=>window.OrbiInputMode?.subscribe(setTouch),[]);');
 // Keep the shared settings leaderboard limited to five, including older generated bundles.
 s=s.replaceAll("Your top 10 sessions will show here.","Your top 5 sessions will show here.");
 s=s.replace(/(const top = plays\.filter\([^\n]+?\.slice\(0,\s*)10(\);)/g,(_,a,b)=>a+"5"+b);
 // On phones, secondary trading history stays available without displacing the ticket.
 s=change(s,"TH(\"div\", { className: \"g2-panel g2-col\" }, /* @__PURE__ */ TH(\"div\", { className: \"oa-lbl\" }, \"Tape\"), /* @__PURE__ */ TH(Tape, { tape: p.tape, max: 150, empty: \"Trades and cards appear here.\" }))","(window.matchMedia(\"(max-width:699px)\").matches ? TH(\"details\",{className:\"g2-panel tc-mobile-tape\"},TH(\"summary\",null,\"Trade and card history\"),TH(Tape,{tape:p.tape,max:150,empty:\"Trades and cards appear here.\"})) : TH(\"div\", { className: \"g2-panel g2-col\" }, /* @__PURE__ */ TH(\"div\", { className: \"oa-lbl\" }, \"Tape\"), /* @__PURE__ */ TH(Tape, { tape: p.tape, max: 150, empty: \"Trades and cards appear here.\" })))");
 // Court SVGs must resolve identically at /landing/, /demo/ and signed-in routes.
 s=change(s,"const COURT_URL = (v, s) => \"cards/court/\" + \"JQK\"[v - 11] + \"SHDC\"[s] + \".svg\";","const COURT_URL = (v, s) => (location.pathname.startsWith(\"/assets/\") ? \"/assets/\" : \"/\") + \"cards/court/\" + \"JQK\"[v - 11] + \"SHDC\"[s] + \".svg\";");
 // Odds Betting uses the same rendered die faces and reveal animation as Market Making Dice.
 s=change(s,"TH(Die, { x: 44, y: 22, s: 30, n: 5 }), /* @__PURE__ */ TH(Die, { x: 80, y: 22, s: 30, n: 4 })","TH(Flip, { x: 44, y: 22, w: 30, h: 30, at: 0.12, back: TH(DeckDieBack, { x: 44, y: 22, s: 30 }) }, TH(DeckDie, { x: 44, y: 22, s: 30, n: 5 })), TH(Flip, { x: 80, y: 22, w: 30, h: 30, at: 0.25, back: TH(DeckDieBack, { x: 80, y: 22, s: 30 }) }, TH(DeckDie, { x: 80, y: 22, s: 30, n: 4 }))");
 // Prevent duplicate/late answers and start the answer clock after memory previews.
 section("var TIP_DRILL =","var TIP_G2 =",k=>{
  for(const [old,next] of [["const [qt0, setQt0] = useState(() => Date.now());","const [qt0, setQt0] = useState(() => Date.now());\n    const answered = useRef(null), advanced = useRef(null);"],["function advance(nh) {\n      const n = nh.length;","function advance(nh) {\n      if (advanced.current===q) return;\n      advanced.current=q;\n      const n = nh.length;"],["function submit(raw) {\n      if (!running) return;","function submit(raw) {\n      if (!running || answered.current===q) return;\n      if (sess && Date.now()-t0>=sess*1000) {setDone(true);return;}\n      if (perQ && Date.now()-qt0>=perQ*1000) {expire();return;}\n      accept(raw);\n    }\n    function accept(raw) {\n      if (!running || answered.current===q) return;\n      answered.current=q;"],["const qLeft = perQ ? Math.max(0, perQ - Math.max(0, now - qt0) / 1e3) : null;","const qLeft = perQ ? memo ? perQ : Math.max(0, perQ - Math.max(0, now - qt0) / 1e3) : null;"],["ms: Date.now() - qt0","ms: Math.max(0, Date.now() - qt0)"],["setQt0(Date.now() + (nq.memo ? nq.memoMs || 0 : 0));","setQt0(Date.now());"],["function skip() {\n      if (!running) return;","function skip() {\n      if (!running || answered.current===q) return;\n      if(sess&&Date.now()-t0>=sess*1000){setDone(true);return;}\n      if(perQ&&Date.now()-qt0>=perQ*1000){expire();return;}\n      answered.current=q;"],["    useEffect(() => {\n      if (!(perQ && running && qLeft <= 0)) return;\n      if (q.timeoutAnswer !== void 0) {\n        submit(q.timeoutAnswer);\n        return;\n      }\n      const h = record(false, \"\", { timedOut: true });","    function expire() {\n      if (!running || answered.current===q) return;\n      if (sess && Date.now()-t0>=sess*1000) {setDone(true);return;}\n      if (q.timeoutAnswer !== void 0) {accept(q.timeoutAnswer);return;}\n      answered.current=q;\n      const h = record(false, \"\", { timedOut: true });"],["    }, [qLeft != null && qLeft <= 0, running]);","    }\n    useEffect(() => { if(perQ&&running&&qLeft<=0)expire(); }, [qLeft != null && qLeft <= 0, running]);"],["setTimeout(() => setMemo(false), q.memoMs || 1500)","setTimeout(() => {setQt0(Date.now());setMemo(false);}, q.memoMs || 1500)"]])k=change(k,old,next);
  return k;
 });
 // Verified trainer correctness fixes; scope exact substitutions to each component.
 const auditChanges=[["target","for (let t = 0; t < 200; t++) {\n      const nums = [0, 1, 2, 3].map(() => r.int(1, s.max));\n      const target = s.target === \"24\" ? 24 : r.int(10, s.target === \"big\" ? 200 : 60);","for (let t = 0; t <= 200; t++) {\n      const nums = t===200 ? [1,2,3,4] : [0, 1, 2, 3].map(() => r.int(1, s.max));\n      const target = t===200 || s.target === \"24\" ? 24 : r.int(10, s.target === \"big\" ? 200 : 60);"],["dial","flip: s.reverse ? 1.2 + rng() * 2 : 99","flip: s.reverse ? 1.2 + rng() * 2 : Infinity"],["dial","dir = 1, nextFlip = arc.flip","dir = 1, nextFlip = tt.current + arc.flip"],["dial","correct: s.locks * s.digits, total: stops","correct: stops - misses, total: stops"],["holdfire","      let x;\n      const want = rng() < s.goP;\n      for (let t = 0; t < 40; t++) {\n        x = { k: rng.pick(SH), c: rng.pick(COL)[0] };\n        if (order[ri].go(x) === want) break;\n      }\n      x.go = order[ri].go(x);","      const want = rng() < s.goP;\n      const candidates = SH.flatMap(k=>COL.map(([c])=>({k,c}))).filter(x=>order[ri].go(x)===want);\n      const x = {...rng.pick(candidates), go: want};"],["holdfire","const W0 = s.window * 1e3, W1 = s.minWin * 1e3;","const W0 = s.window * 1e3, W1 = Math.min(s.window,s.minWin) * 1e3;"],["codematch","const set = /* @__PURE__ */ new Set([code]);\n    while (set.size < s.options) set.add(decoy(r, code));","const set = new Set([code]);\n    for(let tries=0;set.size<s.options&&tries<100;tries++)set.add(decoy(r,code));\n    for(let i=0;set.size<s.options&&i<code.length;i++){\n      if(code[i]===\"-\")continue;\n      for(const ch of CH){set.add(code.slice(0,i)+ch+code.slice(i+1));if(set.size>=s.options)break;}\n    }"],["pincode","    while (d.length < L) {\n      const x = r.int(0, 9);\n      if (!d.length || d[d.length - 1] !== x) d.push(x);\n    }","    while (d.length < L) { const last=d.at(-1);let x=r.int(0,d.length?8:9);if(d.length&&x>=last)x++;d.push(x); }"]];
 for(const [id,old,next] of auditChanges){
  const at=s.indexOf('id: "'+id+'"'),a=s.lastIndexOf("(function() {",at),b=s.indexOf("})();",at)+5;
  if(at<0||a<0||b<5)throw Error("Trainer audit markers: "+id);
  s=s.slice(0,a)+change(s.slice(a,b),old,next)+s.slice(b);
 }
 const hold=s.indexOf('id: "holdfire"'),ha=s.lastIndexOf("(function() {",hold),za=s.indexOf("  const z =",ha),zb=s.indexOf("  function Game(",za);
 if(ha<0||za<ha||zb<za||zb>hold)throw Error("Hold Fire statistics marker");
 s=s.slice(0,za)+"  const z = p => {\n    // Acklam inverse-normal approximation; log-linear hit/false-alarm rates\n    // are already strictly between 0 and 1, including perfect performance.\n    p=Math.min(1-1e-12,Math.max(1e-12,p));\n    const a=[-39.69683028665376,220.9460984245205,-275.9285104469687,138.357751867269,-30.66479806614716,2.506628277459239];\n    const b=[-54.47609879822406,161.5858368580409,-155.6989798598866,66.80131188771972,-13.28068155288572];\n    const c=[-.007784894002430293,-.3223964580411365,-2.400758277161838,-2.549732539343734,4.374664141464968,2.938163982698783];\n    const d=[.007784695709041462,.3224671290700398,2.445134137142996,3.754408661907416];\n    const poly=(v,x)=>v.reduce((r,k)=>r*x+k,0);\n    if(p<.02425||p>1-.02425){const q=Math.sqrt(-2*Math.log(p<.5?p:1-p)),v=poly(c,q)/poly([...d,1],q);return p<.5?v:-v;}\n    const q=p-.5,r=q*q;return q*poly(a,r)/poly([...b,1],r);\n  };\n"+s.slice(zb);
 // Leverage answers display a trailing multiplication sign, e.g. 12.5×.
 const futureAt=s.indexOf('id: "futures"',s.indexOf("var TIP_DRILL =")),futureStart=s.lastIndexOf("(function() {",futureAt),futureEnd=s.indexOf("})();",futureAt)+5;
 if(futureAt<0||futureStart<0||futureEnd<5)throw Error("Futures drill markers");
 s=s.slice(0,futureStart)+change(s.slice(futureStart,futureEnd),"const x = num(String(raw).replace(/[$%,]/g, \"\"));","const text=String(raw).replace(/[$%,]/g,\"\");const x=num(k===\"leverage\"?text.replace(/[×x]\\s*$/i,\"\"):text);")+s.slice(futureEnd);
 // Keep the promised five unique probability options.
 const probAt=s.search(/TIP_TRAINERS\.register\(trainer\(\{\s*id:\s*"prob"/),probStart=s.lastIndexOf("(function() {",probAt),probEnd=s.indexOf("})();",probAt)+5;
 if(probAt<0||probStart<0||probEnd<5)throw Error("Probability trainer markers");
 let prob=s.slice(probStart,probEnd);
 prob=change(prob,"    const lab = (v) =>","    // Small denominators can exhaust the plausible error set. Fill to five\n    // with unique, valid numeric alternatives instead of showing fewer choices.\n    const unique=[ans];\n    const add=v=>{if(Number.isFinite(v)&&!unique.some(x=>Math.abs(x-v)<1e-12))unique.push(v);};\n    opts.forEach(add);\n    if(ans>=0&&ans<=1){\n      for(const v of [1/2,1/3,2/3,1/4,3/4,1/5,4/5,0,1]){if(unique.length>=5)break;add(v);}\n    }else{\n      const step=Math.max(.001,Math.abs(ans)*.15);\n      for(let i=1;unique.length<5&&i<=8;i++)add(Math.round((ans+(i%2?1:-1)*Math.ceil(i/2)*step)*1000)/1000);\n    }\n    const five=r.shuffle(unique.slice(0,5));\n"+"    const lab = (v) =>");
 prob=change(prob,"choices: opts.map((v) =>","choices: five.map((v) =>");
 s=s.slice(0,probStart)+prob+s.slice(probEnd);
 // Guard same-render input races in stateful cognitive trainers.
 const inputFixes={
  "pump": [
    [
      "const { useState, useEffect, useMemo } = R;",
      "const { useState, useEffect, useMemo, useRef } = R;"
    ],
    [
      "    const b = seq[i], pot = Math.round(p * s.value * 100) / 100;",
      "    const b = seq[i], pot = Math.round(p * s.value * 100) / 100;\n    const turn=useRef({i:0,pumps:0,settled:false});"
    ],
    [
      "      setI(i + 1);\n      setP(0);",
      "      turn.current={i:i+1,pumps:0,settled:false};\n      setI(i + 1);\n      setP(0);"
    ],
    [
      "      if (state !== \"live\" || done) return;\n      const n = p + 1;",
      "      const a=turn.current;\n      if (state !== \"live\" || done || a.i!==i || a.settled) return;\n      const n = ++a.pumps;"
    ],
    [
      "      if (n >= b.pop) {\n        setState(\"pop\");",
      "      if (n >= b.pop) {\n        a.settled=true;\n        setState(\"pop\");"
    ],
    [
      "      if (state !== \"live\" || done || !p) return;\n      setBank((x) => Math.round((x + pot) * 100) / 100);",
      "      const a=turn.current;\n      if (state !== \"live\" || done || a.i!==i || a.settled || !a.pumps) return;\n      a.settled=true;\n      const amount=Math.round(a.pumps*s.value*100)/100;\n      setBank((x) => Math.round((x + amount) * 100) / 100);"
    ],
    [
      "pumps: p, popped: false, won: pot",
      "pumps: a.pumps, popped: false, won: amount"
    ]
  ],
  "trust": [
    [
      "const { useState, useEffect, useMemo } = R;",
      "const { useState, useEffect, useMemo, useRef } = R;"
    ],
    [
      "    const strat = STRATS[seq[ri]];",
      "    const strat = STRATS[seq[ri]];\n    const played=useRef(null);"
    ],
    [
      "      if (fb || done) return;",
      "      if (fb || done || played.current===h || !['H','L'].includes(you2)) return;\n      played.current=h;"
    ]
  ],
  "boxsearch": [
    [
      "const { useState, useEffect, useMemo } = R;",
      "const { useState, useEffect, useMemo, useRef } = R;"
    ],
    [
      "    return pts;",
      "    if(pts.length===n)return pts;\n    // Guaranteed non-overlapping fallback for all supported sizes (3–10).\n    return rng.shuffle(Array.from({length:12},(_,i)=>[12+(i%4)*25,12+Math.floor(i/4)*36])).slice(0,n);"
    ],
    [
      "    function open(i) {\n      if (busy || done) return;\n      const w = opened.includes(i), b = found.includes(i);",
      "    const live=useRef({round:0,search:0,opened:new Set(),err:{within:0,between:0},locked:false,stamp:0});\n    function open(i) {\n      const a=live.current;\n      if(busy||done||a.locked||a.round!==ri||a.search!==found.length||!Number.isInteger(i)||i<0||i>=n)return;\n      const w=a.opened.has(i),b=found.includes(i);"
    ],
    [
      "      if (w || b) setErr((e) => ({ within: e.within + (w && !b ? 1 : 0), between: e.between + (b ? 1 : 0) }));",
      "      if(w||b){a.err={within:a.err.within+(w&&!b?1:0),between:a.err.between+(b?1:0)};setErr(a.err);}\n      a.opened.add(i);"
    ],
    [
      "      setShow({ i, tok, bad: w || b });",
      "      const stamp=++a.stamp;\n      setShow({ i, tok, bad: w || b, stamp });"
    ],
    [
      "setShow((x) => x && x.i === i ? null : x)",
      "setShow((x) => x && x.stamp === stamp ? null : x)"
    ],
    [
      "      setBusy(true);",
      "      a.locked=true;\n      setBusy(true);"
    ],
    [
      "setRoundErr((r) => [...r, { n, ...err }]);",
      "setRoundErr((r) => [...r, { n, ...a.err }]);"
    ],
    [
      "          setRi(ri + 1);",
      "          live.current={round:ri+1,search:0,opened:new Set(),err:{within:0,between:0},locked:false,stamp:a.stamp};\n          setRi(ri + 1);"
    ],
    [
      "        setFound(nf);\n        const left",
      "        live.current={...a,search:nf.length,opened:new Set(),locked:false};\n        setFound(nf);\n        const left"
    ]
  ],
  "gridrecall": [
    [
      "    useEffect(() => {\n      if (phase !== \"show\") return;",
      "    const input=useRef({trial:-1,taps:[],locked:true});\n    useEffect(() => {\n      if (phase !== \"show\") return;"
    ],
    [
      "timers.push(setTimeout(() => setPhase(\"input\"), t + 150));",
      "timers.push(setTimeout(() => {input.current={trial,taps:[],locked:false};setPhase(\"input\");}, t + 150));"
    ],
    [
      "      if (phase !== \"input\") return;\n      const nt = [...taps, c];",
      "      const a=input.current;\n      if (phase !== \"input\" || a.trial!==trial || a.locked) return;\n      const nt = [...a.taps,c];a.taps=nt;"
    ],
    [
      "        const good = ok && nt.length === seq.length;",
      "        a.locked=true;\n        const good = ok && nt.length === seq.length;"
    ]
  ]
};
 for(const [id,items] of Object.entries(inputFixes)){
  const at=s.indexOf('id: "'+id+'"'),a=s.lastIndexOf("(function() {",at),b=s.indexOf("})();",at)+5;
  if(at<0||a<0||b<5)throw Error("Trainer input markers: "+id);
  let k=s.slice(a,b);for(const [old,next] of items)k=change(k,old,next);
  s=s.slice(0,a)+k+s.slice(b);
 }
 // Keyboard/pointer entry must work even when a previous answer button retains focus.
 section("var TIP =","var TIP_KIT =",k=>{for(const [old,next] of [["  const typing = (e) => {\n    const t = e.target && e.target.tagName;\n    return t === \"INPUT\" || t === \"TEXTAREA\" || t === \"SELECT\" || t === \"BUTTON\";\n  };","  const typing = (e) => {\n    if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return true;\n    const el=e.target,t=el?.tagName;\n    return t===\"INPUT\"||t===\"TEXTAREA\"||t===\"SELECT\"||el?.isContentEditable||\n      !!el?.closest?.('[contenteditable=\"true\"]')||\n      (t===\"BUTTON\"&&(e.key===\"Enter\"||e.key===\" \"));\n  };"]])k=change(k,old,next);return k;});
 section("var TIP_KIT =","var TIP_ART =",k=>{for(const [old,next] of [["const listener=e=>latest.current(e);","const listener=e=>{if(!e.defaultPrevented&&!e.isComposing)latest.current(e)};"],["if (TIP.typing(e) || e.metaKey || e.ctrlKey) return;","if (TIP.typing(e) || e.repeat) return;"],["        onPointerDown: (e) => {\n          e.preventDefault();\n          if (!disabled) onKey(k);\n        },\n        onKeyDown: (e) => {\n          if (e.key === \"Enter\" || e.key === \" \") {\n            e.preventDefault();\n            if (!disabled) onKey(k);\n          }\n        }","        onPointerDown: e=>e.preventDefault(),\n        onClick: ()=>{if(!disabled)onKey(k)}"],["    const [v, setV] = useState(\"\");\n    const [touch,setTouch]","    const [v, setV] = useState(\"\");\n    const current=useRef(\"\");\n    const update=value=>{current.current=value;setV(value)};\n    const [touch,setTouch]"],["      if (String(v).trim() === \"\") return;\n      onSubmit(v);\n      setV(\"\");","      if(disabled||String(current.current).trim()===\"\")return;\n      const answer=current.current;update(\"\");onSubmit(answer);"],["    const key = (k) => k === \"enter\" ? go() : setV((x) => padEdit(x, k));","    const key=k=>{if(disabled)return;if(k===\"enter\")go();else update(padEdit(current.current,k));};"],["        onChange: (e) => setV(e.target.value),","        onChange: e=>update(e.target.value),"],["          if (e.key === \"Enter\") {\n            e.preventDefault();\n            go();\n          }","          if(e.key===\"Enter\"&&!e.isComposing){\n            e.preventDefault();e.stopPropagation();\n            if(!e.repeat)go();\n          }"]])k=change(k,old,next);return k;});
 const mathAt=s.indexOf('id: "mmt"',s.indexOf("var TIP_DRILL =")),mathStart=s.lastIndexOf("(function() {",mathAt),mathEnd=s.indexOf("})();",mathAt)+5;
 if(mathAt<0||mathStart<0||mathEnd<5)throw Error("Mental maths input markers");
 let math=s.slice(mathStart,mathEnd);
 for(const [old,next] of [["    st.current.q = q;","    if(!st.current.q)st.current.q=q;\n    const answerRef=useRef(null);\n    useEffect(()=>{if(!done)answerRef.current?.focus({preventScroll:true})},[!!done]);"],["      setQ(gen());","      const nq=gen();p.q=nq;setQ(nq);"],["      if (p.done || v.length > 14) return;","      if(p.done||v.length>14||!/^[0-9.\\-/]*$/.test(v))return;"],["        if (e.metaKey || e.ctrlKey || e.altKey) return;\n        if (e.key === \"Enter\") {","        if(e.defaultPrevented||e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return;\n        if(e.target?.closest?.(\".mt-pad\")&&(e.key===\"Enter\"||e.key===\" \"))return;\n        if((e.key===\"Enter\"||e.key===\"Tab\")&&e.repeat){e.preventDefault();return;}\n        if (e.key === \"Enter\") {"],["        } else if (e.key === \"Tab\") {\n          e.preventDefault();\n          if (hard) press(\"skip\");","        } else if (e.key === \"Tab\" && hard) {\n          e.preventDefault();\n          press(\"skip\");"],["TH(\"span\", { className: \"mt-typed\" }, inp, /* @__PURE__ */ TH(\"i\", { className: \"mt-caret\" }))","TH(\"input\",{ref:answerRef,className:\"mt-typed\",type:\"text\",inputMode:touch?\"none\":\"decimal\",autoComplete:\"off\",autoCorrect:\"off\",spellCheck:false,\"aria-label\":\"Mental maths answer\",\"data-nofrac\":true,value:inp,maxLength:14,style:{width:Math.max(3,inp.length+1)+\"ch\"},onChange:e=>type(e.target.value)})"],["onPointerDown: (e) => {\n        e.preventDefault();\n        press(k);\n      }","onPointerDown:e=>e.preventDefault(),onClick:()=>{press(k);answerRef.current?.focus({preventScroll:true})}"]])math=change(math,old,next);
 s=s.slice(0,mathStart)+math+s.slice(mathEnd);
 // Recover live input after countdown, focus changes and keyed answer remounts.
 for(const [old,next] of [["      const k = (e) => {\n        if (e.key === \"Escape\") {\n          e.preventDefault();\n          e.stopPropagation();\n          cancel();","      const k = (e) => {\n        // A delayed effect cleanup must never swallow a live session key.\n        if(![...document.querySelectorAll(\".playing-view .tip-cd-stage\")].some(el=>el.getClientRects().length&&!el.closest(\"[hidden],[inert],[aria-hidden=true]:not(.tip-cd-stage)\")))return;\n        if (e.key === \"Escape\") {\n          e.preventDefault();\n          e.stopPropagation();\n          cancel();"],["const latest=useLatest({items,onPick});","const latest=useLatest({items,onPick,disabled});"],["        const {items,onPick}=latest.current;\n        let k = parseInt(e.key, 10) - 1;","        const {items,onPick,disabled}=latest.current;\n        if(disabled)return;\n        let k = parseInt(e.key, 10) - 1;"],["    const key=k=>{if(disabled)return;if(k===\"enter\")go();else update(padEdit(current.current,k));};","    const key=k=>{if(disabled)return;if(k===\"enter\")go();else update(padEdit(current.current,k));};\n    // Recover input when a HUD or previous answer button has retained focus.\n    useKeyHandler(e=>{\n      const input=ref.current;\n      if(disabled||!input?.isConnected||!input.getClientRects().length||input.closest(\"[hidden],[inert],[aria-hidden=true]\")||e.target===input||TIP.typing(e))return;\n      if(/^[0-9./-]$/.test(e.key)||e.key===\"Backspace\"||e.key===\"Delete\"||e.key===\"Enter\"){\n        e.preventDefault();input.focus({preventScroll:true});\n        if(e.key!==\"Enter\"||!e.repeat)key(e.key===\"Backspace\"?\"back\":e.key===\"Delete\"?\"clear\":e.key===\"Enter\"?\"enter\":e.key);\n      }\n    },!disabled);"],["    useEffect(()=>{if(!done)answerRef.current?.focus({preventScroll:true})},[!!done]);","    R.useLayoutEffect(()=>{if(!done)answerRef.current?.focus({preventScroll:true})},[qi,!!done]);"]])s=change(s,old,next);
 s=require("./audit-market-games.cjs")(s);
 // The public demo extracts Tex but does not include the fitter.
 // Reuse unchanged formula output there as well via the same memo component.
 return s;
})(s);
};
