"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const site=process.env.ORBI_CODING_TEST_URL||"http://127.0.0.1:8765";
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.ORBI_CHROMIUM_PATH});
 try{
  const context=await browser.newContext({serviceWorkers:"block"});
  const page=await context.newPage();
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  const requested=[];
  page.on("request",req=>requested.push(new URL(req.url()).pathname));
  for(const f of ["auth.js","cloud.js"])await page.route("**/"+f,r=>r.fulfill({body:"",contentType:"application/javascript"}));
  const index=await (await page.request.get(site+"/data/coding.json")).json();
  const first=index.codingQuestions[0];
  assert.equal(index.codingQuestions.length,150);
  const detailRoute="/api/coding/"+index.bankVersion+"/"+first.id+"/";
  await page.goto(site+"/dashboard/");
  await page.locator(".app .hero").waitFor();
  await page.waitForFunction(()=>performance.getEntriesByType("resource").some(e=>e.name.endsWith("/data/coding.json")));
  await page.evaluate(()=>window.OrbiRoute.hash="coding");
  await page.locator(".orb-coding-home [data-coding-topic]").first().waitFor();
  const actual=await page.locator(".orb-coding-home [data-coding-topic]").evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>[n.dataset.codingTopic,Number(n.querySelector(".orb-topic-count").textContent.split(" ")[0])])));
  assert.deepEqual(actual,{"Algorithms & Data Structures":37,"Graphs & Trees":14,"Dynamic Programming":16,"Markets & Market Data":33,"Quantitative Methods":24,"Systems & Concurrency":26});
  for(const [group,count] of Object.entries(actual)){await page.locator(".orb-coding-home [data-coding-topic]").filter({hasText:group}).click();await page.locator(".orb-coding-library .orb-question-row").first().waitFor();assert.equal(await page.locator(".orb-coding-library .orb-question-row").count(),count);await page.getByRole("button",{name:"Coding Bank",exact:true}).click();await page.locator(".orb-coding-home [data-coding-topic]").first().waitFor();}
  assert.ok(requested.includes("/data/coding.json"));
  assert.ok(!requested.some(p=>p.startsWith("/api/coding/")));
  const metadata=await page.evaluate(()=>performance.getEntriesByType("resource").find(e=>e.name.endsWith("/data/coding.json")).decodedBodySize);
  assert.ok(metadata<33000);
  async function select(){
   await page.evaluate(()=>window.OrbiRoute.hash="coding-library");
   await page.getByRole("textbox",{name:"Search problems"}).fill(first.title);
   const row=page.locator(".orb-coding-library .orb-question-row").filter({hasText:first.title});
   await row.click();
   await page.locator(".orb-coding-detail .editor textarea").waitFor();
  }
  await select();
  assert.equal(requested.filter(p=>p===detailRoute+"question").length,1);
  assert.ok(!requested.some(p=>/\/(hints|editorial|sample|evaluation)$/.test(p)));
  await page.getByRole("button",{name:/Show Hint 1/}).click();
  await page.getByText("Think about addition.").waitFor();
  assert.equal(requested.filter(p=>p===detailRoute+"hints").length,1);
  await page.getByRole("button",{name:/Show Editorial Solutions/}).click();
  await page.getByText("Doubling x is x plus x.").waitFor();
  assert.equal(requested.filter(p=>p===detailRoute+"editorial").length,1);
  const editor=page.locator(".orb-coding-detail .editor textarea");
  const code="def fixture_double(x):\n\treturn 2*x\n";
  await editor.fill(code);
  await page.getByRole("button",{name:"Run Sample Tests",exact:true}).click();
  await page.getByText("1 of 1 passed", {exact:true}).waitFor();
  assert.ok(!requested.includes(detailRoute+"evaluation"));
  await page.getByRole("button",{name:"Submit (all tests)",exact:true}).click();
  await page.getByText("2 of 2 passed",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Mark Unsolved",exact:true}).waitFor();
  await page.getByRole("button",{name:"Bookmark",exact:true}).click();
  await page.getByRole("button",{name:"Bookmarked",exact:true}).waitFor();
  await page.getByRole("button",{name:"Back to problems",exact:true}).click();
  await page.locator(".orb-coding-library .orb-question-row").filter({hasText:first.title}).click();
  await editor.waitFor();
  assert.equal(requested.filter(p=>p===detailRoute+"question").length,1);
  assert.equal(await editor.inputValue(),code);
  await page.goto(site+"/coding/?view=library");
  try{await select();}catch(error){
   throw Error("Coding Bank reload failed at "+page.url()+" ("+
     await page.locator("body").innerText({timeout:5000}).then(x=>x.slice(0,450))+
     "). Browser errors: "+errors.join(", "),{cause:error});
  }
  assert.equal(await editor.inputValue(),code);
  await page.getByRole("button",{name:"Mark Unsolved",exact:true}).waitFor();
  await page.getByRole("button",{name:"Bookmarked",exact:true}).waitFor();
  assert.equal(await page.locator(".katex-error,.err-screen").count(),0);
  console.log("Coding Bank metadata bytes",metadata,"and protected navigation, lazy sections, submission, draft and progress verified.");
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
