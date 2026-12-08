// Fixed evidence targets per competency. A medium solution gives two points
// and a hard solution gives three. An area needs several independent solves.
const codingCompetencies = {
  algorithms: {target: 15, topics: [
    "Data Structures", "Dynamic Programming", "Arrays, strings, hashing and searching",
    "Advanced data structures and algorithms", "Graphs and trees", "Dynamic programming",
  ]},
  markets: {target: 12, topics: [
    "Order Books", "Order books and exchange matching", "Market data and time-series processing",
  ]},
  research: {target: 12, topics: [
    "Probability Simulation", "Quantitative finance and probability simulation", "Numerical methods and linear algebra",
  ]},
  systems: {target: 12, topics: [
    "Concurrency", "Low-Latency Systems", "Concurrency and multithreading", "Low-latency systems and networking",
  ]},
};
const codingCompetencyByTopic = new Map(Object.entries(codingCompetencies)
  .flatMap(([area, config]) => config.topics.map(topic => [topic.toLowerCase(), area])));
const codingDifficultyPoints = {easy: 1, medium: 2, hard: 3};

function codingReadiness(ctx, now, historical) {
  const solved = ctx.progress.solvedC || {};
  const evidence = ctx.progress.orbiCodingEvidence || {};
  const competencies = Object.fromEntries(Object.keys(codingCompetencies).map(key => [key, 0]));
  const seen = new Set();
  let n = 0, verified = 0, last = null;
  for (const question of ctx.coding || []) {
    const {id, topic, difficulty} = question;
    if (question.custom || !Object.hasOwn(solved, id) || !solved[id] || seen.has(id)) continue;
    const area = codingCompetencyByTopic.get(String(topic).toLowerCase());
    if (!area) continue;
    const attempt = Object.hasOwn(evidence, id) ? evidence[id] : null;
    if (historical && (!Number.isFinite(attempt?.ts) || attempt.ts > now)) continue;
    const points = codingDifficultyPoints[String(difficulty).toLowerCase()];
    if (!points) continue;
    seen.add(id);
    n += 1;
    const valid = Number.isFinite(attempt?.ts) && attempt.ts <= now && attempt.ts >= now-60*DAY &&
      (attempt.lang === "Python" || attempt.lang === "C++") && Number.isInteger(attempt.tests) && attempt.tests > 0;
    if (valid) {
      verified += 1;
      last = Math.max(last ?? 0, attempt.ts);
    }
    competencies[area] += points * (valid ? 1 : 0.1);
  }
  const rates = Object.fromEntries(Object.entries(competencies).map(([area, points]) => [
    area, Math.min(1, points/codingCompetencies[area].target),
  ]));
  const coverage = Object.values(rates);
  const mean = coverage.reduce((total, rate) => total+rate, 0)/coverage.length;
  // Breadth contributes 25%. Completing one area cannot substitute for others.
  const score = n < MIN ? null : Math.round(100*(0.65*mean+0.35*Math.min(...coverage)));
  return {n, score, last, coding:true, verified, competencies:rates};
}
