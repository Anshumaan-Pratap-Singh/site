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

function CodingQuestionView({question, onBack}) {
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
  if (!question.protected) return H(Lg, {p: question, onBack});
  if (result?.value) return H(Lg, {p: {...question, ...result.value}, onBack});
  return H("div", {className: "view orb-coding-view orb-coding-detail"},
    H("div", {className: "row"},
      H("button", {className: "btn sm", onClick: onBack}, H(se, {name: "left"}), "Back to problems"),
      H("h2", {style: {fontSize: 18}}, question.title)),
    result?.error
      ? H("div", {className: "card col", role: "alert"}, result.error,
          H("button", {className: "btn sm", onClick: () => retry(n => n+1)}, "Retry"))
      : H("div", {className: "card", role: "status"}, "Loading question…"));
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
