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
  k=change(k,'    if (done && res) {\n      const outOf', '    const isChoice = q.input === "choice";\n'+memo+'\n    if (done && res) {\n      const outOf');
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
 return s;
};
