const test=require("node:test"),assert=require("node:assert/strict");
const {classify,jobs,productionChanges}=require("../scripts/select-audits.cjs");
const edit=(path,status="M")=>({path,status});

test("only the isolated dashboard sources select two dashboard jobs",()=>{
 const sources=[edit("src/dashboard-orbit.js"),edit("src/dashboard-orbit.css"),edit("README.md")];
 assert.deepEqual(classify(sources).include.map(job=>[job.browser,job.orbitalScope]),[
  ["chromium","dashboard"],["webkit","dashboard"]
 ]);
});

test("dashboard-only geometry regressions use the two targeted browser jobs",()=>{
 for(const status of ["A","M"])for(const path of ["tests/dashboard-orbit-check.cjs","tests/dashboard-orbit.test.cjs"]){
  assert.deepEqual(classify([edit("src/dashboard-orbit.js"),edit(path,status)]).include.map(j=>j.name),["dashboard-chromium","dashboard-webkit"]);
 }
 assert.deepEqual(classify([edit("tests/orbital-smoke.cjs")]).include,jobs);
 assert.deepEqual(classify([edit("tests/dashboard-orbit-check.cjs","D")]).include,jobs);
});

test("public shell inputs run both public browsers and combine with pending dashboard edits",()=>{
 assert.deepEqual(classify([edit("demo-games.css")]).include.map(job=>job.name),["public-chromium","public-webkit"]);
 assert.deepEqual(classify([edit("landing-orbit-adapter.js"),edit("src/dashboard-orbit.css")]).include.map(job=>job.name),
  ["dashboard-chromium","dashboard-webkit","public-chromium","public-webkit"]);
});

test("shared, sensitive, native and unknown changes require every suite",()=>{
 for(const path of ["orbital-v21.css","orbital-v21.js","app-orbital-v21.js","worker/billing.mjs",
  "migrations/0003_rankings.sql","android/VERSION",".github/workflows/pages.yml","unclassified.js"]){
  assert.deepEqual(classify([edit("src/dashboard-orbit.js"),edit(path)]).include,jobs,path);
 }
 for(const status of ["A","D","T","U"]){
  assert.deepEqual(classify([edit("src/dashboard-orbit.js",status)]).include,jobs,status);
 }
});

test("manual and nightly runs keep the full matrix",()=>assert.deepEqual(classify([],true).include,jobs));
test("docs and an empty diff keep the universal smoke test",()=>{
 assert.deepEqual(classify([edit("README.md")]).include.map(j=>j.name),["quick"]);
 assert.deepEqual(classify([]).include.map(j=>j.name),["quick"]);
});

test("selection uses all pending changes from the promoted commit, preserving git paths and deletions",()=>{
 const calls=[];
 const changes=productionChanges(args=>{
  calls.push(args);
  return args[0]==="diff"?"M\0src/dashboard-orbit.js\0D\0unknown with space\n.css\0":"";
 });
 assert.deepEqual(calls,[
  ["merge-base","--is-ancestor","origin/production-release","HEAD"],
  ["diff","--no-renames","--name-status","-z","origin/production-release","HEAD"]
 ]);
 assert.deepEqual(changes,[edit("src/dashboard-orbit.js"),edit("unknown with space\n.css","D")]);
 assert.deepEqual(classify(changes).include,jobs);
 assert.throws(()=>productionChanges(()=>{throw Error("no baseline")}));
 assert.throws(()=>productionChanges(()=>"M\0"),/Unexpected Git diff/);
});

test("isolated tracker server changes select targeted browser checks without weakening shared changes",()=>{
 const changes=[edit("tracker/worker.mjs"),edit("tracker/migrations/0018_example.sql","A"),edit("worker/tracker-admin-page.mjs"),edit("tests/tracker.test.mjs")];
 assert.deepEqual(classify(changes).include.map(x=>x.name),["quick","navigation","account"]);
 assert.deepEqual(classify([...changes,edit("worker/billing.mjs")]).include,jobs);
 assert.deepEqual(classify([...changes,edit("tracker/worker.mjs","D")]).include,jobs);
 assert.deepEqual(classify([...changes,edit("sections/tracker.js")]).include,jobs);
 assert.deepEqual(classify(changes,true).include,jobs);
});
