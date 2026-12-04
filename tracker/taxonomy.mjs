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

// A spring week names spring in its title ("Spring Week", "Spring Insight Programme").
// Insight, discovery, open and taster days without "spring" are insights.
export function springOrInsight(title) {
  return /\bspring\b/i.test(String(title || "")) ? "Spring" : "Insight";
}

const competitionWord = /\b(?:competitions?|challenges?|hackathons?|datathons?|olympiads?|tournaments?|estimathons?|trading games?|quant cup|code ?sprints?|case (?:study )?competitions?|prosperity)\b/i;
// Job titles that merely mention a challenge are not competitions.
const notCompetition = /\b(?:engineer|developer|manager|director|vice president|vp|associate|recruit(?:er|ing)|coordinator|counsel|assistant|lead)\b/i;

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
