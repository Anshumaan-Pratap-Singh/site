const test=require("node:test"),assert=require("node:assert/strict"),{classify,jobs}=require("../scripts/select-audits.cjs");
const names=(p,f)=>classify(p,f).include.map(j=>j.name);
test("docs and native-only changes keep the universal smoke test",()=>{assert.deepEqual(names(["README.md","android/app/build.gradle"]),["quick"]);});
test("demo-only change runs both public browsers",()=>{assert.deepEqual(names(["demo-games.css"]),["quick","public-chromium","public-webkit"]);});
test("practice styles test both phone engines, tablet and demos",()=>{assert.deepEqual(names(["game-fit.css"]),["quick","desktop-practice","phone-chromium","phone-webkit","public-chromium","public-webkit"]);});
test("billing changes retain account and public tests",()=>{for(const n of ["account","public-chromium","public-webkit"])assert.ok(names(["worker/billing.mjs"]).includes(n));});
test("multiple pending changes are combined",()=>{const n=names(["demo-games.css","clang/worker.js"]);for(const j of ["public-webkit","coding","orbital","quick"])assert.ok(n.includes(j));});
test("unknown, shared, version and workflow changes fail closed",()=>{for(const p of ["app-orbital-v21.js","android/VERSION",".github/workflows/pages.yml","unclassified.js","scripts/select-audits.cjs"])assert.equal(names([p]).length,jobs.length);});
test("nightly or manual full audit includes all checks",()=>{assert.equal(names([],true).length,jobs.length);});
