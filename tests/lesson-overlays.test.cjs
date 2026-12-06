const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{Script}=require("node:vm"),prepare=require("../scripts/lesson-overlays.cjs");
test("lesson overlay derives actual compiled catalogue and applies only matching text revisions",()=>{
 const source=fs.readFileSync(path.join(__dirname,"../app-orbital-v21.js"),"utf8"),out={};
 const result=prepare(source,(p,v)=>out[p]=JSON.parse(v)),bank=out["data/lessons.json"].lessons;
 assert.ok(bank.length>=40);
 const from=result.indexOf("var TIP_LP1 ="),to=result.indexOf("var TIP_LEARN =");
 assert.ok(from>=0&&to>from);
 const first=bank[0],get=overrides=>new Script(result.slice(from,to)+"\nJSON.stringify(TIP_LEARN_DATA.LESSONS);").runInNewContext({window:{OrbiLessonOverrides:overrides}},{timeout:2000});
 const base=JSON.parse(get({})),patch={title:"Fixture revision"},rows=JSON.parse(get({[first.id]:{patch,original:{title:first.title}}}));
 assert.equal(rows[0].id,base[0].id);assert.equal(rows[0].title,patch.title);assert.deepEqual(rows[0].checks,base[0].checks);
 assert.equal(JSON.parse(get({[first.id]:{patch,original:{title:"Stale"}}}))[0].title,base[0].title);
 assert.equal(JSON.parse(get({[first.id]:{patch:{checks:[]},original:{checks:base[0].checks}}}))[0].checks.length,base[0].checks.length);
});
