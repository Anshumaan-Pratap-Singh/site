/* Audited runtime fixes. Exact scoped markers intentionally fail on upstream drift.
 * Both the paid and public-demo builds consume this transformer. */
const edits=[
  {
    "region": "game",
    "a": "function Etf({ settings",
    "b": "function Desks({ settings",
    "old": "    const live = useRef(null);",
    "next": "    const live = useRef(null);\n    const closeQuote=()=>{\n      const old=live.current;\n      if(old?.mis&&!old.taken)setStats(x=>({...x,miss:x.miss+1}));\n      live.current=null;\n    };"
  },
  {
    "region": "game",
    "a": "function Etf({ settings",
    "b": "function Desks({ settings",
    "old": "        setPx((p) => p.map((v) => Math.max(5, Math.round((v + v * 4e-3 * rng.normal()) * 100) / 100)));\n        setQ((prev) => {\n          if (prev && prev.mis && !prev.taken) setStats((x) => ({ ...x, miss: x.miss + 1 }));\n          return null;\n        });\n        live.current = Date.now();",
    "next": "        if(Date.now()-t0>=s.duration*1000){closeQuote();setDone(true);return;}\n        closeQuote();\n        setPx((p) => p.map((v) => Math.max(5, Math.round((v + v * 4e-3 * rng.normal()) * 100) / 100)));\n        setQ(null);"
  },
  {
    "region": "game",
    "a": "function Etf({ settings",
    "b": "function Desks({ settings",
    "old": "      setQ({ bid: Math.round((mid - half) * 100) / 100, ask: Math.round((mid + half) * 100) / 100, mis, taken: false });\n      if (mis) setStats((x) => ({ ...x, ops: x.ops + 1 }));",
    "next": "      if(Date.now()-t0>=s.duration*1000)return;\n      const bid=Math.round((mid-half)*100)/100,ask=Math.round((mid+half)*100)/100;\n      const actual=Math.max(nav-ask,bid-nav)-s.fee>1e-9;\n      const quote={bid,ask,mis:actual,taken:false};\n      live.current=quote;setQ(quote);\n      if(actual)setStats(x=>({...x,ops:x.ops+1}));"
  },
  {
    "region": "game",
    "a": "function Etf({ settings",
    "b": "function Desks({ settings",
    "old": "      if (left <= 0 && !done) setDone(true);",
    "next": "      if (left <= 0 && !done) {closeQuote();setDone(true);}"
  },
  {
    "region": "game",
    "a": "function Etf({ settings",
    "b": "function Desks({ settings",
    "old": "      if (!q || q.taken || done) return;",
    "next": "      if (!q || live.current!==q || q.taken || done || Date.now()-t0>=s.duration*1000) return;"
  },
  {
    "region": "game",
    "a": "function Etf({ settings",
    "b": "function Desks({ settings",
    "old": "      setQ((x) => ({ ...x, taken: side }));\n      setStats((x) => ({ ...x, hit: x.hit + (edge - s.fee > 0 ? 1 : 0), bad: x.bad + (edge - s.fee > 0 ? 0 : 1) }));",
    "next": "      const taken={...q,taken:side};live.current=taken;setQ(taken);\n      const hit=edge-s.fee>1e-9;\n      setStats(x=>({...x,hit:x.hit+(hit?1:0),bad:x.bad+(hit?0:1),miss:x.miss+(q.mis&&!hit?1:0)}));"
  },
  {
    "region": "game",
    "a": "function Desks({ settings",
    "b": "function Board({ settings",
    "old": "    const left = K.useCountdown(s.time, !fb && !done, key);",
    "next": "    const left = K.useCountdown(s.time, !fb && !done, key);\n    const pickedQuote=useRef(null),delay=K.useDelay();"
  },
  {
    "region": "game",
    "a": "function Desks({ settings",
    "b": "function Board({ settings",
    "old": "        return { n, bid: mid - hw, ask: mid + hw };",
    "next": "        // A normal desk must straddle fair value, even after tick rounding.\n        const bid=mid-hw,ask=mid+hw;\n        return i===off?{n,bid,ask}:{n,bid:Math.min(bid,Math.floor(f*2)/2),ask:Math.max(ask,Math.ceil(f*2)/2)};"
  },
  {
    "region": "game",
    "a": "function Desks({ settings",
    "b": "function Board({ settings",
    "old": "      if (fb || done || !q) return;",
    "next": "      if (fb || done || !q || pickedQuote.current===q) return;\n      if(left<=0)v=\"timeout\";\n      pickedQuote.current=q;"
  },
  {
    "region": "game",
    "a": "function Desks({ settings",
    "b": "function Board({ settings",
    "old": "      setTimeout(() => {\n        if (k + 1 >= s.n) setDone(true);",
    "next": "      delay(() => {\n        if (k + 1 >= s.n) setDone(true);"
  },
  {
    "region": "game",
    "a": "function Board({ settings",
    "b": "function Fermi({ settings",
    "old": "    const left = K.useCountdown(s.time, !fb && !done, key);",
    "next": "    const left = K.useCountdown(s.time, !fb && !done, key);\n    const answeredMarket=useRef(null),advancedMarket=useRef(null);"
  },
  {
    "region": "game",
    "a": "function Board({ settings",
    "b": "function Fermi({ settings",
    "old": "      if (fb || done) return;\n      let gain = 0;",
    "next": "      if (fb || done || answeredMarket.current===m) return;\n      if(left<=0){isArb=false;stakes=null;timeout=true;}\n      if(isArb&&stakes&&(!Array.isArray(stakes)||stakes.length!==m.odds.length||stakes.some(v=>!Number.isFinite(v)||v<0)||!Number.isFinite(stakes.reduce((a,b)=>a+b,0))))return;\n      answeredMarket.current=m;\n      let gain = 0;"
  },
  {
    "region": "game",
    "a": "function Board({ settings",
    "b": "function Fermi({ settings",
    "old": "      const ok = isArb === m.arb;",
    "next": "      const ok = !timeout && isArb === m.arb;"
  },
  {
    "region": "game",
    "a": "function Board({ settings",
    "b": "function Fermi({ settings",
    "old": "shown: isArb ? \"arb, \" + K.signed(gain, 2) : \"pass\"",
    "next": "shown: timeout ? \"out of time\" : isArb ? \"arb, \" + K.signed(gain, 2) : \"pass\""
  },
  {
    "region": "game",
    "a": "function Board({ settings",
    "b": "function Fermi({ settings",
    "old": "    function next() {\n      if (i + 1 >= s.markets)",
    "next": "    function next() {\n      if(!fb||done||advancedMarket.current===m)return;\n      advancedMarket.current=m;\n      if (i + 1 >= s.markets)"
  },
  {
    "region": "game",
    "a": "function Board({ settings",
    "b": "function Fermi({ settings",
    "old": "const m = /^(-?[\\d.]+(?:e[-+]?\\d+)?)\\s*(k|m|bn|b|thousand|million|billion)?$/.exec(t);",
    "next": "const m = /^([+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:e[-+]?\\d+)?)\\s*(k|m|bn|b|thousand|million|billion)?$/.exec(t);"
  },
  {
    "region": "game",
    "a": "function Board({ settings",
    "b": "function Fermi({ settings",
    "old": "    return parseFloat(m[1]) * ({ k: 1e3, thousand: 1e3, m: 1e6, million: 1e6, b: 1e9, bn: 1e9, billion: 1e9 }[m[2]] || 1);",
    "next": "    const value=Number(m[1])*({k:1e3,thousand:1e3,m:1e6,million:1e6,b:1e9,bn:1e9,billion:1e9}[m[2]]||1);\n    return Number.isFinite(value)?value:NaN;"
  },
  {
    "region": "game",
    "a": "function Fermi({ settings",
    "b": "function HiLo({ settings",
    "old": "    const q = list[i];\n    function submit(timeout) {\n      if (fb) return;",
    "next": "    const q = list[i],answeredEstimate=useRef(null),advancedEstimate=useRef(null);\n    function submit(timeout) {\n      if (fb||done||answeredEstimate.current===q) return;\n      timeout=!!timeout||left<=0;"
  },
  {
    "region": "game",
    "a": "function Fermi({ settings",
    "b": "function HiLo({ settings",
    "old": "      if (!timeout && (!(a > 0) || !(b > 0) || b < a)) return;",
    "next": "      if (!timeout && (!(a > 0) || !(b > 0) || b < a)) return;\n      answeredEstimate.current=q;"
  },
  {
    "region": "game",
    "a": "function Fermi({ settings",
    "b": "function HiLo({ settings",
    "old": "const pts = Math.max(0, Math.round(100 - 22 * isc)) + (p > 0 && Math.abs(Math.log10(p / v)) < 0.15 ? 10 : 0);",
    "next": "const pts = timeout?0:Math.max(0, Math.round(100 - 22 * isc)) + (p > 0 && Math.abs(Math.log10(p / v)) < 0.15 ? 10 : 0);"
  },
  {
    "region": "game",
    "a": "function Fermi({ settings",
    "b": "function HiLo({ settings",
    "old": "    function next() {\n      if (i + 1 >= list.length)",
    "next": "    function next() {\n      if(!fb||done||advancedEstimate.current===q)return;\n      advancedEstimate.current=q;\n      if (i + 1 >= list.length)"
  },
  {
    "region": "game",
    "a": "function HiLo({ settings",
    "b": "const mmStats =",
    "old": "    const cur = deck[i], rest = deck.slice(i + 1);",
    "next": "    const cur = deck[i], rest = deck.slice(i + 1),placedCard=useRef(null),advancedCard=useRef(null);"
  },
  {
    "region": "game",
    "a": "function HiLo({ settings",
    "b": "const mmStats =",
    "old": "      if (fb || done) return;\n      const amt = Math.max(0, Math.min(bank, parseFloat(stake) || 0));",
    "next": "      if (fb || done || placedCard.current===cur || bank<=0) return;\n      const amount=String(stake).trim()===\"\"?0:Number(stake);\n      if(!Number.isFinite(amount)||amount<0)return;\n      placedCard.current=cur;\n      const amt = Math.min(bank,amount);"
  },
  {
    "region": "game",
    "a": "function HiLo({ settings",
    "b": "const mmStats =",
    "old": "    function next() {\n      if (i + 2 >= Math.min(deck.length, s.cards + 1) || bank <= 0)",
    "next": "    function next() {\n      if(!fb||done||advancedCard.current===cur)return;\n      advancedCard.current=cur;\n      if (i + 2 >= Math.min(deck.length, s.cards + 1) || bank <= 0)"
  },
  {
    "region": "g2",
    "a": "function Board(p)",
    "b": "function Fermi(p)",
    "old": "    const st = m.odds.map((_, j) => +stakes[j] || 0), spent = st.reduce((a, b) => a + b, 0), pays = m.odds.map((d, j) => st[j] * d), mn = Math.min(...pays);\n    const own = st.some((v) => v > 0);\n    const callArb = () => p.answer(true, own ? st : null);",
    "next": "    const amounts=m.odds.map((_,j)=>String(stakes[j]??\"\").trim()===\"\"?0:Number(stakes[j]));\n    const total=amounts.reduce((a,b)=>a+b,0),valid=amounts.every(v=>Number.isFinite(v)&&v>=0)&&Number.isFinite(total);\n    const scale=valid&&total>s.budget?s.budget/total:1;\n    const st=valid?amounts.map(v=>v*scale):m.odds.map(()=>0),spent=st.reduce((a,b)=>a+b,0),pays=m.odds.map((d,j)=>st[j]*d),mn=Math.min(...pays);\n    const own=stakes.some(v=>String(v??\"\").trim()!==\"\");\n    const callArb=()=>{if(valid)p.answer(true,own?amounts:null);};"
  },
  {
    "region": "g2",
    "a": "function Board(p)",
    "b": "function Fermi(p)",
    "old": "own ? \"Calling an arbitrage scores these stakes.\" : \"Leave the stakes empty and an arbitrage call uses the ideal split.\"",
    "next": "!valid?\"Enter non-negative, finite stakes.\":scale<1?\"Stakes exceed the budget; the preview and score use a proportional reduction.\":own?\"Calling an arbitrage scores these stakes.\":\"Leave the stakes empty and an arbitrage call uses the ideal split.\""
  },
  {
    "region": "g2",
    "a": "function Board(p)",
    "b": "function Fermi(p)",
    "old": "className: \"arb\", onClick: callArb",
    "next": "className: \"arb\", disabled: !valid, onClick: callArb"
  },
  {
    "region": "g2",
    "a": "function makeOdds(",
    "b": "function Track(",
    "old": "      const left = K.useCountdown(QF_SECS, !fb && !done, i);",
    "next": "      const left = K.useCountdown(QF_SECS, !fb && !done, i);\n      const placedBet=useRef(null),advancedBet=useRef(null);"
  },
  {
    "region": "g2",
    "a": "function makeOdds(",
    "b": "function Track(",
    "old": "        if (fb || done) return;\n        const win = rng() < bet.p",
    "next": "        if (fb || done || placedBet.current===bet) return;\n        if(left<=0){timeout=true;f=0;}\n        placedBet.current=bet;\n        const win = rng() < bet.p"
  },
  {
    "region": "g2",
    "a": "function makeOdds(",
    "b": "function Track(",
    "old": "      const next = () => {\n        if (i + 1 >= s.bets)",
    "next": "      const next = () => {\n        if(!fb||done||advancedBet.current===bet)return;\n        advancedBet.current=bet;\n        if (i + 1 >= s.bets)"
  },
  {
    "region": "g2",
    "a": "function makeOdds(",
    "b": "function Track(",
    "old": "log.filter((x) => x.k === 0 && x.f === 0).length",
    "next": "log.filter((x) => x.k === 0 && x.f === 0 && !x.timeout).length"
  },
  {
    "region": "mm",
    "a": "var TIP_MM =",
    "b": "var TIP_GAMES =",
    "old": "    const bidRef = useRef(null);",
    "next": "    const bidRef = useRef(null);\n    const active=useRef({key:0,closed:true,used:new Set(),pos:0,hedge:0,settled:false});\n    const delay=K.useDelay();\n    const isOpen=()=>phase===\"quote\"&&!active.current.closed&&active.current.key===qKey;"
  },
  {
    "region": "mm",
    "a": "var TIP_MM =",
    "b": "var TIP_GAMES =",
    "old": "      setPhase(\"quote\");\n      setErr(\"\");",
    "next": "      active.current.key++;active.current.closed=false;active.current.used.clear();active.current.settled=false;\n      setPhase(\"quote\");\n      setErr(\"\");"
  },
  {
    "region": "mm",
    "a": "var TIP_MM =",
    "b": "var TIP_GAMES =",
    "old": "      if (phase !== \"quote\") return;\n      const b = parseFloat(bid), a = parseFloat(ask);\n      if (timeout || !isFinite(b) || !isFinite(a)) {",
    "next": "      if (!isOpen()) return;\n      timeout=!!timeout||left<=0;\n      const b=String(bid).trim()===\"\"?NaN:Number(bid),a=String(ask).trim()===\"\"?NaN:Number(ask);\n      if (!timeout&&(!Number.isFinite(b)||!Number.isFinite(a))) {setErr(\"Enter a valid bid and ask.\");return;}\n      if (timeout) {"
  },
  {
    "region": "mm",
    "a": "var TIP_MM =",
    "b": "var TIP_GAMES =",
    "old": "        setPos((p) => p + sgn * q);",
    "next": "        active.current.pos+=sgn*q;\n        setPos(active.current.pos);"
  },
  {
    "region": "mm",
    "a": "var TIP_MM =",
    "b": "var TIP_GAMES =",
    "old": "      if (phase !== \"quote\" || !quotes || quotes[i].used) return;\n      const lim = s.limit || 10, q = sizeOf();\n      const np = pos + (side === \"buy\" ? q : -q);",
    "next": "      if (!isOpen() || left<=0 || !quotes?.[i] || quotes[i].used || active.current.used.has(i)) return;\n      const lim = s.limit || 10, q = sizeOf();\n      const np = active.current.pos + (side === \"buy\" ? q : -q);"
  },
  {
    "region": "mm",
    "a": "var TIP_MM =",
    "b": "var TIP_GAMES =",
    "old": "      setPos(np);\n      setCash",
    "next": "      active.current.used.add(i);active.current.pos=np;\n      setPos(np);\n      setCash"
  },
  {
    "region": "mm",
    "a": "var TIP_MM =",
    "b": "var TIP_GAMES =",
    "old": "      if (!hedgeable || phase !== \"quote\") return;\n      const want = -Math.round(pos * I.delta(st, k) * 100) / 100 - hedge;",
    "next": "      if (!hedgeable || !isOpen() || left<=0) return;\n      const want = -Math.round(active.current.pos * I.delta(st, k) * 100) / 100 - active.current.hedge;"
  },
  {
    "region": "mm",
    "a": "var TIP_MM =",
    "b": "var TIP_GAMES =",
    "old": "      setHedge((h) => h + want);",
    "next": "      active.current.hedge+=want;\n      setHedge(active.current.hedge);"
  },
  {
    "region": "mm",
    "a": "var TIP_MM =",
    "b": "var TIP_GAMES =",
    "old": "    function afterFill() {\n      setPhase(\"fill\");\n      setTimeout(() => {",
    "next": "    function afterFill() {\n      if(!isOpen())return;\n      active.current.closed=true;\n      setPhase(\"fill\");\n      delay(() => {"
  },
  {
    "region": "mm",
    "a": "var TIP_MM =",
    "b": "var TIP_GAMES =",
    "old": "    function nextRound() {\n      const res2 = { pnl: roundPnl, val, pos };",
    "next": "    function nextRound() {\n      if(phase!==\"settle\"||active.current.settled||active.current.key!==qKey)return;\n      active.current.settled=true;\n      const res2 = { pnl: roundPnl, val, pos };"
  },
  {
    "region": "mm",
    "a": "var TIP_MM =",
    "b": "var TIP_GAMES =",
    "old": "      setPos(0);\n      setCash(0);\n      setHedge(0);",
    "next": "      active.current.pos=0;active.current.hedge=0;\n      setPos(0);\n      setCash(0);\n      setHedge(0);"
  }
];
edits.push(...[
  {
    "region": "extra",
    "a": "function Cards({ settings: s, onFinish, onRestart })",
    "b": "const EVENTS =",
    "old": "    const shown = deal.mid.slice(0, ri);",
    "next": "    const active=useRef({phase:\"quote\",ri:0,pos:0,used:new Set()});\n    const shown = deal.mid.slice(0, ri);"
  },
  {
    "region": "extra",
    "a": "function Cards({ settings: s, onFinish, onRestart })",
    "b": "const EVENTS =",
    "old": "    const fill = (side, px, who) => {\n      if (Math.abs(pos + side) > s.limit) {",
    "next": "    const fill = (side, px, who) => {\n      if (Math.abs(active.current.pos + side) > s.limit) {"
  },
  {
    "region": "extra",
    "a": "function Cards({ settings: s, onFinish, onRestart })",
    "b": "const EVENTS =",
    "old": "      setPos((p) => p + side);\n      setCash((c) => c - side * px);",
    "next": "      active.current.pos+=side;setPos(active.current.pos);\n      setCash((c) => c - side * px);"
  },
  {
    "region": "extra",
    "a": "function Cards({ settings: s, onFinish, onRestart })",
    "b": "const EVENTS =",
    "old": "      if (phase !== \"quote\") return;\n      const b = parseFloat(bid), a = parseFloat(ask);",
    "next": "      if (phase!==\"quote\"||active.current.phase!==\"quote\"||active.current.ri!==ri)return;\n      timeout=!!timeout||Date.now()-pt0>=s.time*1000;\n      const b=String(bid).trim()===\"\"?NaN:Number(bid),a=String(ask).trim()===\"\"?NaN:Number(ask);"
  },
  {
    "region": "extra",
    "a": "function Cards({ settings: s, onFinish, onRestart })",
    "b": "const EVENTS =",
    "old": "      setErr(\"\");\n      if (timeout) {",
    "next": "      active.current.phase=\"take\";active.current.used.clear();\n      setErr(\"\");\n      if (timeout) {"
  },
  {
    "region": "extra",
    "a": "function Cards({ settings: s, onFinish, onRestart })",
    "b": "const EVENTS =",
    "old": "        let p = pos;\n        deal.bots.forEach((c, j) => {\n          const f = fairFor(c);\n          if (f > a + 0.5 && Math.abs(p - 1) <= s.limit) {\n            if (fill(-1, a, BOTS[j])) p -= 1;\n          } else if (f < b - 0.5 && Math.abs(p + 1) <= s.limit) {\n            if (fill(1, b, BOTS[j])) p += 1;\n          }\n        });",
    "next": "        deal.bots.forEach((c,j)=>{\n          const f=fairFor(c);\n          if(f>a+0.5)fill(-1,a,BOTS[j]);\n          else if(f<b-0.5)fill(1,b,BOTS[j]);\n        });"
  },
  {
    "region": "extra",
    "a": "function Cards({ settings: s, onFinish, onRestart })",
    "b": "const EVENTS =",
    "old": "      if (phase !== \"take\" || quotes[i].used) return;\n      const q = quotes[i];\n      if (Math.abs(pos + side) > s.limit) {\n        setErr(\"Position limit reached\");\n        return;\n      }\n      setPos((p) => p + side);",
    "next": "      if(phase!==\"take\"||active.current.phase!==\"take\"||active.current.ri!==ri||Date.now()-pt0>=s.time*1000||!quotes?.[i]||quotes[i].used||active.current.used.has(i))return;\n      const q=quotes[i];\n      if(Math.abs(active.current.pos+side)>s.limit){setErr(\"Position limit reached\");return;}\n      active.current.used.add(i);active.current.pos+=side;setPos(active.current.pos);"
  },
  {
    "region": "extra",
    "a": "function Cards({ settings: s, onFinish, onRestart })",
    "b": "const EVENTS =",
    "old": "    function next() {\n      if (phase !== \"take\") return;\n      if (ri + 1 >= rounds) {\n        setPhase(\"done\");",
    "next": "    function next() {\n      if(phase!==\"take\"||active.current.phase!==\"take\"||active.current.ri!==ri)return;\n      active.current.phase=\"quote\";active.current.ri=ri+1;\n      if (ri + 1 >= rounds) {\n        active.current.phase=\"done\";setPhase(\"done\");"
  },
  {
    "region": "extra",
    "a": "function Superday({ onFinish, onRestart, diff })",
    "b": "const base = { tip: true, version: V, playFilter: PF };",
    "old": "    const st = STAGES[si];",
    "next": "    const st = STAGES[si], completedStage=useRef(new Set());"
  },
  {
    "region": "extra",
    "a": "function Superday({ onFinish, onRestart, diff })",
    "b": "const base = { tip: true, version: V, playFilter: PF };",
    "old": "      const qe = r.quoteErr == null ? 99 : r.quoteErr, base2 = Math.max(0, 1 - qe / (id === \"mm\" ? 4 : 12)), miss = r.quotes ? r.miss / r.quotes : 1;",
    "next": "      if(!r.quotes||r.miss>=r.quotes)return 0;\n      const qe = r.quoteErr == null ? 99 : r.quoteErr, base2 = Math.max(0, 1 - qe / (id === \"mm\" ? 4 : 12)), miss = r.quotes ? r.miss / r.quotes : 1;"
  },
  {
    "region": "extra",
    "a": "function Superday({ onFinish, onRestart, diff })",
    "b": "const base = { tip: true, version: V, playFilter: PF };",
    "old": "    const finishStage = (r) => {\n      const o =",
    "next": "    const finishStage = (r) => {\n      if(completedStage.current.has(si)||done)return;\n      completedStage.current.add(si);\n      const o ="
  },
  {
    "region": "extra",
    "a": "var TIP_MM =",
    "b": "var TIP_GAMES =",
    "old": "sd: (st, k) => st.prod ? Math.max(1, 0.6 * dice.ev(st, k)) : Math.sqrt((st.d.length - k) * PIPS),",
    "next": "sd: (st, k) => {\n      const hidden=st.d.length-k;\n      if(!st.prod)return Math.sqrt(hidden*PIPS);\n      const shown=st.d.slice(0,k).reduce((a,b)=>a*b,1);\n      return shown*Math.sqrt(Math.max(0,Math.pow(91/6,hidden)-Math.pow(3.5,2*hidden)));\n    },"
  }
]);
module.exports=function auditMarketGames(s){
 for(const {a,b,old,next} of edits){
  const start=s.indexOf(a),end=s.indexOf(b,start+a.length);
  if(start<0||end<0)throw Error("Market audit scope: "+a+" / "+b);
  const part=s.slice(start,end);
  if(part.split(old).length!==2)throw Error("Market audit marker: "+a+" / "+old.slice(0,100));
  s=s.slice(0,start)+part.replace(old,()=>next)+s.slice(end);
 }
 return s;
};
