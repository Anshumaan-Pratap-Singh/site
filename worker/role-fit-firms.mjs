// Role Fit recruiter profiles (9 Dec 2026): how the first screen at each kind of firm reads a CV, so the
// review grades and advises the way that firm's recruiter would. These are general screening priorities for
// the firm type and role family, not facts about any firm's internal process. Firm ids match FIRMS in
// app-orbital-v21.js; unknown companies fall back to a type guessed from the company name, role and job ad.

const TYPE_OF={
  optiver:"mm",imc:"mm",flow:"mm",akuna:"mm",janestreet:"pt",sig:"mm",citsec:"mm",drw:"pt",maven:"mm",davinci:"mm",
  belvedere:"mm",ctc:"mm",peak6:"pt",fiverings:"pt",mako:"mm",wintermute:"mm",keyrock:"mm",jump:"pt",hrt:"pt",tower:"pt",
  xtx:"pt",virtu:"mm",geneva:"pt",graviton:"pt",maverick:"mm",
  twosigma:"quantfund",gresearch:"quantfund",deshaw:"quantfund",squarepoint:"quantfund",qrt:"quantfund",point72:"pod",
  marshallwace:"pod",man:"quantfund",brevan:"macro",balyasny:"pod",millennium:"pod",citadel:"pod",capula:"macro",
  goldman:"bank",jpmorgan:"bank",morganstanley:"bank",bofa:"bank",citi:"bank",wellsfargo:"bank",barclays:"bank",
  deutsche:"bank",ubs:"bank",bnp:"bank",socgen:"bank",hsbc:"bank",nomura:"bank",natwest:"bank",lloyds:"bank",rbc:"bank",
  macquarie:"bank",stanchart:"bank",jefferies:"bank"
};

// What the screener at each type of firm is paid to find, what makes them stop reading, and what each
// criterion's 8+ looks like there.
const TYPES={
  mm:{
    name:"options market maker / trading firm",
    reader:"A campus recruiter, often with a trader, skims each CV in under a minute before online numeracy and probability tests. They hire for raw quantitative speed, sound decisions under uncertainty and competitive drive, and teach finance on the job.",
    signals:["top grades in maths-heavy subjects (A*/7/45 IB, First or top-of-cohort marks, strong maths/STEM degree)","maths or informatics olympiads, UKMT/BMO, Putnam, IMC Prosperity, trading or estimation competitions, with ranks","games of skill or strategy at a real level (poker, chess, bridge, esports) with ratings or results","self-started trading, betting-model or simulation projects with measured results","teamwork under pressure: team sport, captaincy, competitive societies","a prior insight programme or internship at a trading firm"],
    flags:["long finance jargon with no numbers","generic 'passionate about markets' claims with no evidence","grades missing or vague","projects with no result or scale","fluff skills (MS Office, 'hard-working')"],
    anchors:{quant:"8+: top marks in maths-heavy subjects plus quantitative work with numbers",comps:"8+: ranked results in selective maths/olympiad/trading competitions or rated strategy games",code:"for traders, scripting (Python) used in a real project is enough; 8+ needs a project with results",impact:"8+: most bullets carry a number, rank or outcome",fit:"8+: clear evidence of quick numerical thinking, decision-making under uncertainty and interest in trading (games, competitions, projects), not just finance interest"},
    weights:{trader:{quant:25,comps:20,code:10,impact:15,fit:20,format:10}}
  },
  pt:{
    name:"proprietary / quantitative trading firm",
    reader:"Screens are run by recruiters with engineers or researchers, and the bar is academic excellence plus proof of exceptional problem-solving. They look for raw ability over polish and want to see things built or won.",
    signals:["outstanding academic record at a top STEM programme with marks or ranks","olympiad or programming contest results (IMO/IOI/BMO, ICPC, Codeforces/AtCoder ratings), Putnam","substantial self-built software or research with technical depth and results","research experience, papers or strong theses","prior internship at a trading, tech or research firm"],
    flags:["buzzwords without technical depth","coursework presented as projects","no measurable results","finance-heavy CV for a technical role"],
    anchors:{quant:"8+: exceptional marks in maths/CS/physics or research-level work",comps:"8+: national/international olympiad or contest results, high contest ratings",code:"8+: non-trivial systems or performance-aware code in C++/Python/OCaml/Rust with results",impact:"8+: results stated as performance, scale or ranking",fit:"8+: evidence of curiosity and problem-solving beyond the curriculum, matching the role's track"},
    weights:{}
  },
  quantfund:{
    name:"systematic / quantitative hedge fund",
    reader:"Screeners look for scientific rigour: the strongest academic signals, research or data work done properly, and engineering skill. They value depth over breadth and distrust unsupported claims.",
    signals:["top marks in maths, statistics, physics or CS at a leading university","research projects, theses or publications with clear methodology","data science or ML projects evaluated out of sample with stated metrics","programming depth (Python data stack, C++)","competition results (olympiads, Kaggle, Putnam)"],
    flags:["backtests without out-of-sample testing or costs","ML buzzwords without evaluation","no grades","vague 'analysed data' bullets"],
    anchors:{quant:"8+: top-tier marks and rigorous statistical or mathematical work",comps:"8+: strong olympiad/Kaggle/contest results",code:"8+: clean, substantial data or systems code with measurable results",impact:"8+: findings stated with metrics and validation",fit:"8+: research mindset shown through properly evaluated projects"},
    weights:{}
  },
  pod:{
    name:"multi-manager / discretionary hedge fund",
    reader:"Screeners want evidence of investment judgement and commercial sharpness alongside strong academics: real market views, stock pitches or portfolios with outcomes, and quantitative grounding for quant pods.",
    signals:["strong grades at a target university","stock pitches, investment society roles or personal portfolios with results and reasoning","internships in markets, research or investment roles","quantitative skills used on market data","competitions such as investment or trading challenges with ranks"],
    flags:["market interest claimed without any views, pitches or results","generic leadership bullets","no grades"],
    anchors:{quant:"8+: strong quantitative marks and analysis of market data",comps:"8+: ranked investment, trading or maths competition results",code:"for investing roles Python or Excel modelling used on real data is enough",impact:"8+: outcomes such as returns, pitch results or scale",fit:"8+: concrete investment work showing judgement and market knowledge"},
    weights:{investing:{quant:20,comps:10,code:10,impact:25,fit:25,format:10}}
  },
  macro:{
    name:"macro / relative-value hedge fund",
    reader:"Screeners want strong academics plus genuine macro and rates interest backed by work: market commentary, trade ideas, economics research or quantitative analysis of macro data.",
    signals:["top grades in economics, maths or physics","macro research, trade ideas or market commentary written and tracked","quantitative analysis of rates, FX or macro data","investment society or competition results","markets internships"],
    flags:["no evidence of following markets","generic finance interest","no grades"],
    anchors:{quant:"8+: strong marks and quantitative macro or rates analysis",comps:"8+: ranked investment/economics competition results",code:"Python/Excel for data analysis is enough",impact:"8+: outcomes with numbers",fit:"8+: concrete macro work and views"},
    weights:{investing:{quant:20,comps:10,code:10,impact:25,fit:25,format:10}}
  },
  bank:{
    name:"investment bank",
    reader:"HR screeners and analysts read for competencies: academic threshold (usually a 2:1 or equivalent and strong school grades), commercial awareness, teamwork and leadership with outcomes, and a clear reason for the division. Applications go through online tests and strengths-based interviews.",
    signals:["on-track 2:1/First and strong A-levels","prior insight weeks, spring weeks or internships in finance","leadership with outcomes (society roles with members, money raised, events run)","commercial awareness shown through investment societies, pitches or market writing","teamwork, client-facing or part-time work","languages for international desks"],
    flags:["no grades","responsibilities instead of achievements","spelling or formatting errors","no evidence of interest in the division applied for"],
    anchors:{quant:"for markets and quant roles, strong maths marks; for IBD and others, strong overall academics and numerical work",comps:"case, investment or trading competition results, or academic prizes",code:"only matters for quant, strats and tech roles; Excel/VBA/Python is a plus elsewhere",impact:"8+: achievements with numbers (members, money, growth, rankings)",fit:"8+: clear evidence of commercial awareness and motivation for this division"},
    weights:{trader:{quant:20,comps:10,code:5,impact:20,fit:35,format:10},business:{quant:15,comps:10,code:5,impact:25,fit:35,format:10}}
  },
  general:{
    name:"finance employer",
    reader:"The screener reads for the strongest evidence of the skills the job ad asks for, with grades, achievements with numbers and clear motivation for the role.",
    signals:["strong academics","relevant internships or projects with outcomes","skills the job ad names, shown in use"],
    flags:["responsibilities instead of achievements","no grades","generic claims"],
    anchors:{quant:"strong marks and quantitative work",comps:"competition or prize results",code:"programming shown in real projects when the role needs it",impact:"achievements with numbers",fit:"evidence matching the job ad"},
    weights:{}
  }
};

// Short, widely reported emphases per firm, added to its type. Kept general on purpose.
const FIRM_NOTES={
  optiver:"Optiver's early screens test mental arithmetic speed and probability; recruiters like competitive, numerate candidates who make quick decisions and work well in a team.",
  imc:"IMC screens weight reasoning and probability tests and look for curiosity about markets and technology.",
  janestreet:"Jane Street values curiosity, clear reasoning and collaboration over finance knowledge; developers often use functional programming (OCaml), so functional or systems projects stand out.",
  sig:"SIG is known for its emphasis on decision-making under uncertainty and game theory, including poker; evidence of strategic games and probabilistic thinking is valued.",
  citsec:"Citadel Securities screens are highly academic: top grades, contest results and technical depth matter most.",
  jump:"Jump Trading looks for strong technical and research ability; low-latency, systems or research work stands out.",
  hrt:"Hudson River Trading prizes strong programming and algorithmic ability; contest ratings and serious software projects stand out.",
  xtx:"XTX Markets is research and machine-learning heavy; rigorous statistics, ML evaluated properly and strong academics stand out.",
  fiverings:"Five Rings screens for exceptional mathematical problem-solving; olympiad-level results stand out.",
  drw:"DRW looks for strong quantitative ability and ownership; trading-related projects and competitions help.",
  twosigma:"Two Sigma values a scientific approach to data: rigorous, well-evaluated data or engineering work and strong academics.",
  gresearch:"G-Research screens for exceptional academics in maths, statistics, physics or CS and real research or engineering depth.",
  deshaw:"D. E. Shaw values exceptional academic achievement and intellectual breadth, with depth in at least one field.",
  qrt:"QRT looks for strong quantitative research and engineering skills with rigorous methodology.",
  squarepoint:"Squarepoint looks for strong quantitative and engineering skills applied to data.",
  man:"Man Group values research rigour and strong programming for quant roles, and commercial sense for others.",
  millennium:"Millennium values evidence of investment judgement, discipline and analytical skill.",
  citadel:"Citadel screens are very selective on academics and want clear evidence of investment judgement or quantitative depth.",
  goldman:"Goldman Sachs screens strongly on academics, leadership with outcomes, commercial awareness and teamwork.",
  jpmorgan:"J.P. Morgan reads for academics, teamwork and leadership with outcomes, and clear interest in the business area.",
  morganstanley:"Morgan Stanley values academics, leadership and teamwork with measurable outcomes, and motivation for the division.",
  barclays:"Barclays reads for academics, commercial awareness and teamwork, with clear interest in the area applied for."
};

const ROLE_FAMILIES=[
  ["dev",/develop|engineer|software|\bdev\b|\bswe\b|programmer|technolog|infrastructure|\bsre\b/],
  ["research",/research|\bqr\b|scien|statist|machine learning|\bml\b|data/],
  ["business",/banking|\bibd\b|m&a|advisory|sales|structur|operations|\bops\b|compliance|audit|wealth|consult|business|corporate/],
  ["investing",/invest|equity analyst|equities analyst|discretionary|fundamental|portfolio|long.?short|macro analyst|asset management/],
  ["trader",/trad|market mak|quant(?!itative research)|insight|discover|spring|summer|intern|graduate/]
];
export function roleFamily(role){
  const r=String(role||"").toLowerCase();
  for(const [k,re] of ROLE_FAMILIES)if(re.test(r))return k;
  return "trader";
}
export function firmType(firmId,company,jobAd){
  if(TYPE_OF[firmId])return TYPE_OF[firmId];
  const t=(String(company||"")+" "+String(jobAd||"").slice(0,1500)).toLowerCase();
  if(/market mak|options trad|liquidity provi|proprietary trad|prop trad/.test(t))return "mm";
  if(/hedge fund|systematic|quant(itative)? research|alpha/.test(t))return "quantfund";
  if(/\bbank\b|investment banking|capital markets|global markets|sales (and|&) trading/.test(t))return "bank";
  return "general";
}
export function recruiterProfile(firmId,company,role,jobAd){
  const type=firmType(firmId,company,jobAd),T=TYPES[type],family=roleFamily(role);
  return {type,family,name:T.name,reader:T.reader,signals:T.signals,flags:T.flags,anchors:T.anchors,weights:T.weights[family]||null,note:FIRM_NOTES[firmId]||""};
}
export function profileText(p){
  return [
    "HOW THIS FIRM'S SCREEN READS A CV (type: "+p.name+"; role family: "+p.family+"):",
    p.reader,
    p.note?"Firm emphasis: "+p.note:"",
    "Strongest evidence for this screen: "+p.signals.join("; ")+".",
    "What makes this screener stop reading: "+p.flags.join("; ")+".",
    "What 8+ looks like per criterion here: "+Object.entries(p.anchors).map(([k,v])=>k+" = "+v).join(" | ")+"."
  ].filter(Boolean).join("\n");
}

// Evidence found in plain code, handed to the model so its scores rest on what is actually there.
const SIGNALS=[
  ["grades",/\b(A\*|first[- ]class|\bfirst\b(?= class| in)|1st class|2:1|upper second|GPA\s*\d(\.\d+)?|\b4[0-5]\s*\/\s*45\b|\b\d{2}(\.\d)?%\s*(average|avg)|predicted\s+(A\*|first|1st|2:1))/i],
  ["olympiad or contest",/olympiad|\bIMO\b|\bBMO\b|\bUKMT\b|\bIOI\b|\bICPC\b|putnam|codeforces|atcoder|leetcode contest|kaggle|\bmedal\b/i],
  ["trading, quant or investment competition",/prosperity|(trading|quant|quantitative|estimation|investment|case|stock[- ]pitch) (competition|challenge|game|contest)|stock pitch|investment society/i],
  ["strategy games",/poker|chess|bridge|\belo\b|go \(game\)|backgammon|esports?/i],
  ["prior finance experience",/spring (week|insight)|insight (week|programme|program|day)|intern(ship)?|summer analyst|off[- ]cycle/i],
  ["programming",/\b(python|c\+\+|java|rust|ocaml|haskell|kdb|\bq\b|sql|matlab|javascript|typescript|go(lang)?|julia|r\b)/i],
  ["leadership",/\b(president|captain|founder|co-?founder|head of|chair|led|lead(?:er)?|committee)\b/i],
  ["results stated",/\b(ranked|placed|top \d|\d+(st|nd|rd|th) (of|out of)|won|winner|finalist|award|prize|scholarship)\b/i]
];
export function detectSignals(text){
  const t=String(text||"");
  return SIGNALS.filter(([,re])=>re.test(t)).map(([k])=>k);
}

// Shown while a review runs (10 Dec 2026): what this firm's screen looks for, from the same profile the
// review grades against. No AI call and nothing stored.
export function screenTips(firmId,company,role,jobAd){
  const type=firmType(firmId,company,jobAd),T=TYPES[type]||TYPES.general;
  const half=Math.ceil(T.signals.length/2),list=a=>a.join("; ")+".";
  const tips=[FIRM_NOTES[firmId]||"",T.reader,"What stands out: "+list(T.signals.slice(0,half)),"What makes them stop reading: "+list(T.flags.slice(0,3)),T.signals.length>half?"Also noticed: "+list(T.signals.slice(half)):""];
  return {type,tips:tips.filter(Boolean).slice(0,4)};
}
