import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Script,createContext} from "node:vm";
import {adminDashboardPage} from "../worker/admin-dashboard.mjs";
import {adminPage} from "../worker/tracker-admin-page.mjs";

test("admin browser scripts are self-contained literals, independent of Worker bundling",async()=>{
  for(const [name,source] of [["admin-dashboard",adminDashboardPage],["tracker-admin-page",adminPage]]){
    const module=readFileSync(new URL("../worker/"+name+".mjs",import.meta.url),"utf8");
    assert.doesNotMatch(module,/\b(?:dashboard|themeBoot)\.toString\(/);
    const url=name==="admin-dashboard"?"/admin/view.js":"/tracker-admin/view.js";
    const response=source(url,"GET");
    assert.equal(response.status,200);
    assert.match(response.headers.get("content-type"),/text\/javascript/);
    const script=await response.text();
    assert.doesNotMatch(script,/\b__name\s*\(/);
    new Script(script);
  }
  new Script(await adminDashboardPage("/admin/theme.js","GET").text());
  // Browser code is embedded as JSON string literals generated from worker/admin-panel/*.
  const assets=readFileSync(new URL("../worker/admin-panel/assets.mjs",import.meta.url),"utf8");
  for(const name of ["panelScript","trackerScript","panelCss","trackerCss"])assert.match(assets,new RegExp("export const "+name+"=\x22"));
  const {execFileSync}=await import("node:child_process");
  execFileSync(process.execPath,[new URL("../scripts/build-admin-panel.cjs",import.meta.url).pathname,"--check"]);
});

test("Admin Panel uses the shared app shell, name and capitalised display values",async()=>{
  const html=await adminDashboardPage("/admin/","GET").text();
  assert.match(html,/<div id="root"><div class="app orbi-admin-app"><header class="top"><div class="brand"><div class="logo">OrbiTrading<\/div><\/div><nav id="admin-navigation" class="tabs admin-orbit"/);
  assert.match(html,/href="\/workspace\.css"/);
  assert.match(html,/Admin Panel/);assert.doesNotMatch(html,/Admin dashboard/i);
  const tracker=await adminPage("/tracker-admin/","GET").text();
  assert.match(tracker,/<header class="top">/);assert.match(tracker,/data-admin-view="tracker" class="tab on"|class="tab on"[^>]*data-admin-view="tracker"/);
  const script=await adminDashboardPage("/admin/view.js","GET").text();
  const cap=new Function(script.match(/const WORDS=[^\n]*\n\s*const cap=[^\n]*/)[0].replace(/\n/g,";")+";return cap;")();
  for(const [raw,shown] of [["production","Production"],["enforced","Enforced"],["past_due","Past due"],["provider-confirmed","Provider confirmed"],["d1","D1"],["test","Test"],["RV50","RV50"],["a@b.example","a@b.example"],["price_1UhPxF3q0YxabAGfNx6OWRFr","price_1UhPxF3q0YxabAGfNx6OWRFr"],["2026-12-06","2026-12-06"],["cus_abc","cus_abc"],["sub_1","sub_1"],["abc123","abc123"],["greenhouse:imc","greenhouse:imc"],["Already Capital","Already Capital"]])assert.equal(cap(raw),shown,raw);
});

test("admin bootstrap terminates a stalled identity check and keeps the workspace hidden",async()=>{
  const elements=new Map(),timers=new Map();let timerId=0;
  const get=id=>{if(!elements.has(id))elements.set(id,{hidden:true,textContent:"",replaceChildren(){},removeAttribute(){},setAttribute(){}});return elements.get(id);};
  const document={getElementById:get,addEventListener(){}};
  const window={tipCloud:{ready:()=>new Promise(()=>{}),user:null},addEventListener(){}};
  const context=createContext({document,window,setTimeout:(fn,ms)=>{timers.set(++timerId,{fn,ms});return timerId;},clearTimeout:id=>timers.delete(id)});
  new Script(await adminDashboardPage("/admin/view.js","GET").text()).runInContext(context);
  await Promise.resolve();
  const watchdog=[...timers.values()].find(t=>t.ms===12000);
  assert.ok(watchdog);watchdog.fn();
  assert.equal(get("admin-status").textContent,"Sign-in service did not load. Try again.");
  assert.equal(get("admin-retry").hidden,false);
  assert.equal(get("admin-workspace").hidden,true);
  assert.equal(get("admin-navigation").hidden,true);
});

test("admin bootstrap reports a broken dashboard script instead of spinning indefinitely",async()=>{
  const status={textContent:"Checking administrator access…"},retry={hidden:true},listeners={};
  const document={getElementById:id=>id==="admin-status"?status:id==="admin-retry"?retry:null,addEventListener(){}};
  const window={addEventListener:(name,fn)=>{listeners[name]=fn;}};
  const context=createContext({document,window,setTimeout:()=>1,location:{reload(){}}});
  new Script(await adminDashboardPage("/admin/theme.js","GET").text()).runInContext(context);
  listeners.error({target:{src:"https://example.com/admin/view.js"}});
  assert.match(status.textContent,/could not start/);
  assert.equal(retry.hidden,false);
});
