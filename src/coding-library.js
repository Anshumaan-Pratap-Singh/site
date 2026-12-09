const codingPayloads = new Map();
const codingPayloadLimit = 18;
let codingSession = 0;

function clearCodingPayloads() {
  codingPayloads.clear();
  codingSession += 1;
}
addEventListener("pagehide", clearCodingPayloads);
addEventListener("orbi-auth-ready", clearCodingPayloads);
addEventListener("orbitrading:signed-out", clearCodingPayloads);

function fetchCodingPart(question, part) {
  const path = "api/coding/" + question.bankVersion + "/" + question.id + "/" + part;
  // An evaluation response is retained only while that submission is running.
  const cacheable = part !== "evaluation";
  if (cacheable && codingPayloads.has(path)) {
    const previous = codingPayloads.get(path);
    codingPayloads.delete(path);
    codingPayloads.set(path, previous);
    return previous;
  }
  const session = codingSession;
  const data = fetch(path, { cache: "no-store", credentials: "same-origin" }).then(async response => {
    if (session !== codingSession) throw Error("Session changed. Reopen the question.");
    if (response.status === 403 || response.status === 401) {
      clearCodingPayloads();
      throw Error("Sign in with an active subscription to load Coding Bank content.");
    }
    if (response.status === 409) throw Error("The Coding Bank was updated. Reload to continue.");
    if (!response.ok) throw Error("Question content is temporarily unavailable.");
    return response.json();
  });
  if (cacheable) {
    codingPayloads.set(path, data);
    if (codingPayloads.size > codingPayloadLimit) codingPayloads.delete(codingPayloads.keys().next().value);
    data.catch(() => { if (codingPayloads.get(path) === data) codingPayloads.delete(path); });
  }
  return data;
}

function CodingQuestionView({question, onBack, crumb, color}) {
  const R = TIP.R, H = TIP.TH;
  const [attempt, retry] = R.useState(0);
  const [result, setResult] = R.useState(null);
  R.useEffect(() => {
    if (!question.protected) return;
    let active = true;
    setResult(null);
    fetchCodingPart(question, "question").then(
      value => { if (active) setResult({value}); },
      error => { if (active) setResult({error: error.message}); },
    );
    return () => { active = false; };
  }, [question.id, question.bankVersion, question.protected, attempt]);
  if (!question.protected) return H(Lg, {p: question, onBack, crumb, color});
  if (result?.value) return H(Lg, {p: {...question, ...result.value}, onBack, crumb, color});
  // Same crumb, banner and single card as the loaded question, so nothing jumps when it arrives.
  return H("div", {className: "view orb-coding-view orb-coding-detail", style: {"--question-color": color || "#559ce8"}},
    H("div", {className: "orb-qcrumb"},
      H("button", {className: "ghost sm orb-lesson-back orb-question-back", onClick: onBack}, H(se, {name: "left"}), crumb || "Problems"),
      H("span", {"aria-hidden": true}, "\u203A"),
      H("span", {className: "orb-qcrumb-current"}, question.title)),
    H("div", {className: "orb-qbanner"}, H("h2", null, crumb || "Coding Bank"), H("p", null, "Practise interview problems in Python and C++.")),
    H("section", {className: "orb-qdetail-card orb-coding-card", "aria-label": "Problem"},
      H("div", {className: "orb-qdetail-header"}, H("h3", {style: {margin: 0}}, question.title)),
      H("div", {className: "orb-qdetail-scroll"},
        result?.error
          ? H("div", {className: "col", role: "alert", style: {gap: 8}}, result.error,
              H("div", null, H("button", {className: "btn sm", onClick: () => retry(n => n+1)}, "Retry")))
          : H("div", {className: "small muted", role: "status"}, "Loading question…"))));
}

function attachCodingParts(question, hints, editorial) {
  if (!question.protected) return question;
  return {
    ...question,
    hints: hints ?? [],
    complexity: editorial?.complexity,
    editorial: editorial?.editorial,
    python: {...question.python, solution: editorial?.pythonSolution},
    cpp: {...question.cpp, solution: editorial?.cppSolution},
  };
}
