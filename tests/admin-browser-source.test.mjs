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
    assert.match(module,/const dashboardScript=(?:\x60|\x22)/);
    const url=name==="admin-dashboard"?"/admin/view.js":"/tracker-admin/view.js";
    const response=source(url,"GET");
    assert.equal(response.status,200);
    assert.match(response.headers.get("content-type"),/text\/javascript/);
    const script=await response.text();
    assert.doesNotMatch(script,/\b__name\s*\(/);
    new Script(script);
  }
  new Script(await adminDashboardPage("/admin/theme.js","GET").text());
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
