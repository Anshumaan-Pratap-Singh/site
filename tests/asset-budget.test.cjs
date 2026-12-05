const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),{inspect}=require("../scripts/asset-budget.cjs");
test("asset guard reports raw and gzip sizes and catches regressions",()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"orbi-budget-"));
 try{
  fs.writeFileSync(path.join(dir,"a.js"),"x".repeat(500));
  assert.equal(inspect(dir,{"a.js":500}).failed.length,0);
  const report=inspect(dir,{"a.js":499});
  assert.equal(report.failed[0].file,"a.js");
  assert.ok(report.rows[0].gzipBytes<500);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
