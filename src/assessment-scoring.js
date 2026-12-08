// OrbiTrading internal practice rubric v2. Not an employer pass threshold.
const sdClamp = x => Math.max(0, Math.min(1, x));
function superdayRoundScore(id, r, diff) {
  const cap = diff === "Hard" ? 1 : diff === "Easy" ? .65 : .85;
  let q = 0;
  if (id === "math" || id === "prob") {
    if (!Number.isFinite(r.correct) || !Number.isFinite(r.total) || r.total <= 0) return 0;
    const correct = Math.min(Math.max(0, r.correct), r.total);
    const wrong = Math.min(r.total-correct, Math.max(0, Number.isFinite(r.wrong) ? r.wrong : r.total-correct));
    const acc = correct/r.total;
    // The two-minute 80-in-8-style round targets 20 net answers; 90% accuracy no longer earns full credit.
    if (id === "math") q = sdClamp((correct-wrong)/20)*Math.pow(acc,2);
    // Every one of the five questions matters; omissions count in the denominator.
    else q = Math.pow(sdClamp((Math.min(correct,5)-.5*wrong)/5),1.5);
  } else if (id === "mm" || id === "news") {
    if (!Number.isFinite(r.quoteErr) || r.quoteErr < 0 || !Number.isFinite(r.quotes) || r.quotes <= 0 || !Number.isFinite(r.miss)) return 0;
    const completion = sdClamp(1-r.miss/r.quotes);
    const tolerance = id === "mm" ? 1.5 : 6;
    // Realised P&L is deliberately excluded: a lucky settlement is not quoting skill.
    q = Math.pow(sdClamp(1-r.quoteErr/tolerance),1.4)*Math.pow(completion,2);
  }
  return Math.round(100*cap*sdClamp(q));
}
function superdayOverallScore(stages) {
  const ids = ["math","prob","mm","news"];
  const scores = ids.map(id => {
    const s = stages.find(x=>x.id===id)?.s;
    return Number.isFinite(s) ? Math.max(0,Math.min(100,s)) : 0;
  });
  const weakest = Math.min(...scores), mean = scores.reduce((a,b)=>a+b,0)/4;
  const cap = weakest < 25 ? 49 : weakest < 50 ? 64 : weakest < 70 ? 79 : weakest < 85 ? 89 : 100;
  return Math.round(Math.min(cap,.75*mean+.25*weakest));
}
