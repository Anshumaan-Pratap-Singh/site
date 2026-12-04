// Programme types tracked by OrbiTrading (owner decision, 4 December 2026):
// spring weeks, insights, summer internships and competitions. Nothing else is stored.
//
// Spring/Summer acceptance still comes from listings.category(), unchanged. This module
// only splits the old "Spring" bucket into spring weeks and insights, and recognises
// firm-run or firm-sponsored competitions.

// Kinds that installed clients validate strictly. Without scope=all the API maps
// Insight to Spring and omits Competition.
export const LEGACY_KINDS = Object.freeze(["Spring", "Summer"]);
export const KINDS = Object.freeze(["Spring", "Insight", "Summer", "Competition"]);

export const CATEGORY_LABELS = Object.freeze({
  spring_week: "Spring week",
  insight: "Insight programme or day",
  summer_internship: "Summer internship",
  competition: "Competition",
});

// Owner rule (4 Dec 2026): a programme is a spring week when its title says "spring"
// or it lasts three days or more, whatever it is called ("Insight Programme" over a
// week is a spring week). Shorter or undated insight, discovery, open and taster
// days are insights. Keep in step with kindOf() in app-orbital-v21.js.
const numberWords = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const count = word => numberWords[String(word).toLowerCase()] ?? Number(word);
const months = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
// "4-day", "four days", "two weeks"; not "within 5 days", "after two weeks".
const spanWord = /(?<!\b(?:within|after|before|by|every|next|last|to|up to|least|than)\s)\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)[\s-](days?|weeks?)\b/gi;
// "5–8 April", "5 to 8 April".
const dateRange = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:[–—-]|to)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:${months})\\b`, "gi");
const weekWord = /\b(?:(?:insight|discovery|explore|experience|academy|taster|spring)\s+week|week[\s-]long|weeklong|full week)\b/i;

export function lastsThreeDays(text = "", start = null, end = null) {
  const from = Date.parse(start), to = Date.parse(end);
  if (Number.isFinite(from) && Number.isFinite(to) && to >= from) return to - from >= 2 * 86_400_000;
  const value = String(text || "").slice(0, 12000);
  if (weekWord.test(value)) return true;
  for (const m of value.matchAll(spanWord)) if (/week/i.test(m[2]) ? count(m[1]) >= 1 : count(m[1]) >= 3) return true;
  for (const m of value.matchAll(dateRange)) if (Number(m[2]) - Number(m[1]) >= 2) return true;
  return false;
}

export function springOrInsight(title, text = "", start = null, end = null) {
  return /\bspring\b/i.test(String(title || "")) || lastsThreeDays(`${title || ""} ${text || ""}`, start, end) ? "Spring" : "Insight";
}

const competitionWord = /\b(?:competitions?|challenges?|hackathons?|datathons?|olympiads?|tournaments?|estimathons?|trading games?|quant cup|code ?sprints?|case (?:study )?competitions?|prosperity)\b/i;
// Job titles that merely mention a challenge are not competitions.
// That includes the competition-law and competition-economics practices of consultancies
// ("Competition Economist", "Intern (European Competition practice)").
const notCompetition = /\b(?:engineer|developer|manager|director|vice president|vp|associate|recruit(?:er|ing)|coordinator|counsel|assistant|lead|economists?|economics|antitrust|practice|principal|consultant|analyst|interns?|internship|placement|officer|specialist|partner|lawyer|solicitor|trainee|paralegal|policy|regulat\w*|compliance|scientist|researcher|graduate programme)\b/i;

export function isCompetition(title) {
  const text = String(title || "");
  return competitionWord.test(text) && !notCompetition.test(text);
}

export function categoryOf(kind) {
  return kind === "Spring" ? "spring_week" : kind === "Insight" ? "insight" : kind === "Summer" ? "summer_internship" :
    kind === "Competition" ? "competition" : null;
}

// Clients without scope=all only understand Spring and Summer.
export function legacyKind(kind) {
  return kind === "Insight" ? "Spring" : LEGACY_KINDS.includes(kind) ? kind : null;
}
