"use strict";
const fs=require("node:fs"),path=require("node:path"),{createHash}=require("node:crypto");
const assert=require("node:assert/strict");
const repo=path.resolve(__dirname,"..");
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const baseline=[
  "top-of-book","price-time-lob","vwap-window","spsc-ring-buffer","mc-option-pricer",
  "reservoir-sampling","moving-median","matrix-exp-fib","stock-fee-dp","dice-sum-dp",
  "lru-cache","microprice-imbalance","merge-k-feeds","token-bucket","thread-pool-schedule","pattern-wait-time",
];
const topicCounts={
  "Arrays, strings, hashing and searching":18,
  "Advanced data structures and algorithms":16,
  "Order books and exchange matching":16,
  "Market data and time-series processing":14,
  "Graphs and trees":14,
  "Quantitative finance and probability simulation":14,
  "Dynamic programming":12,
  "Concurrency and multithreading":12,
  "Low-latency systems and networking":10,
  "Numerical methods and linear algebra":8,
};
const by=(arr,key)=>Object.fromEntries(Object.keys(Object.groupBy(arr,x=>x[key])).map(k=>[k,arr.filter(x=>x[key]===k).length]));
const normal=value=>value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g," ").trim();
const text=(v,min=1)=>typeof v==="string"&&v.trim().length>=min;
const fields=(q,required)=>required.every(x=>Object.hasOwn(q,x));

function validate(bank){
  assert.ok(Array.isArray(bank.codingQuestions));
  const all=bank.codingQuestions,newQuestions=all.slice(baseline.length);
  assert.equal(all.length,150);
  assert.deepEqual(all.slice(0,baseline.length).map(q=>q.id),baseline);
  assert.deepEqual(by(all,"difficulty"),{Easy:45,Medium:75,Hard:30});
  assert.deepEqual(by(newQuestions,"difficulty"),{Easy:39,Medium:67,Hard:28});
  assert.deepEqual(by(newQuestions,"topic"),topicCounts);
  for(const key of ["id","title","prompt"])assert.equal(new Set(all.map(q=>normal(q[key]))).size,150,"Duplicate "+key);
  for(const q of all){
    const require=(condition,field)=>assert.ok(condition,`${q.id} invalid ${field}`);
    require(/^[a-z0-9][a-z0-9-]{0,127}$/.test(q.id),"id");
    require(["title","prompt","editorial","topic","constraints"].every(key=>text(q[key])),"text");
    require(text(q.complexity?.time)&&text(q.complexity?.space),"complexity");
    require(q.hints?.length>0&&q.hints.every(s=>text(s)),"hints");
    require(q.samples?.length>0&&q.samples.every(x=>text(x.input)&&text(x.output)),"examples");
    require([q.python?.starter,q.python?.solution,q.cpp?.starter,q.cpp?.solution].every(x=>text(x)),"code");
    require(Array.isArray(q.python.tests)&&q.python.tests.length>0,"Python tests");
    if(baseline.includes(q.id))continue;
    require(q.hints.length>=3,"progressive hints");
    require(q.samples.length>=2,"worked examples");
    require(q.python.kind==="function"&&text(q.python.entry),"entry point");
    require(q.python.tests.length>=12&&q.python.tests.filter(t=>t.hidden===true).length>=8,"test coverage");
    require(q.python.tests.every(t=>Array.isArray(t.args)&&fields(t,["expected"])),"test arguments");
    require(new Set(q.python.tests.map(t=>JSON.stringify(t.args))).size===q.python.tests.length,"repeated cases");
    require(text(q.cpp.sampleDriver)&&text(q.cpp.evaluationDriver),"C++ test drivers");
  }
  return all;
}

function parts(q){
  const {entry,kind,check,tol,checker,tests,starter,solution}=q.python;
  const spec={entry,kind,check,tol,checker};
  const publicCases=tests.filter(x=>!x.hidden);
  const question={
    prompt:q.prompt,constraints:q.constraints,samples:q.samples,
    hintCount:q.hints.length,sampleCount:publicCases.length,evaluationCount:tests.length-publicCases.length,
    python:{starter},cpp:{starter:q.cpp.starter,driver:!!q.cpp.evaluationDriver},
  };
  return {
    question,hints:{hints:q.hints},
    editorial:{editorial:q.editorial,complexity:q.complexity,pythonSolution:solution,cppSolution:q.cpp.solution},
    sample:{python:{...spec,tests:publicCases},cppDriver:q.cpp.sampleDriver,checkCount:publicCases.length},
    evaluation:{python:{...spec,tests},cppDriver:q.cpp.evaluationDriver,checkCount:tests.length},
  };
}
function manifest(questions,dir) {
  const records=Object.create(null),metadata=[];
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  // Store related objects in bounded bundles. The Worker reads only the
  // requested byte range and verifies its own digest before parsing.
  const groups=new Map();
  for(const q of questions){
    const {id,title,topic,difficulty}=q;
    metadata.push({id,title,topic,difficulty,languages:q.languages||["Python","C++"],protected:true});
    records[id]=Object.create(null);
    for(const [part,value] of Object.entries(parts(q))){
      const bytes=Buffer.from(JSON.stringify(value));
      assert.ok(bytes.length<=2*1024*1024,`${id} ${part} exceeds the shard size limit`);
      if(!groups.has(part))groups.set(part,[]);
      groups.get(part).push({id,bytes});
    }
  }
  for(const [part,entries] of groups){
    let pending=[],offset=0;
    function flush(){
      if(!pending.length)return;
      const pack=Buffer.concat(pending.map(entry=>entry.bytes)),object=sha(pack);
      fs.writeFileSync(path.join(dir,object+".pack"),pack,{mode:0o600});
      let start=0;
      for(const {id,bytes} of pending){
        records[id][part]=[object,start,bytes.length,sha(bytes)];
        start+=bytes.length;
      }
      pending=[];offset=0;
    }
    for(const entry of entries){
      if(offset+entry.bytes.length>98304)flush();
      pending.push(entry);offset+=entry.bytes.length;
    }
    flush();
  }
  const bankVersion=sha(JSON.stringify({records,metadata}));
  return {index:{bankVersion,codingQuestions:metadata},manifest:{bankVersion,records}};
}
const allowedMeta=new Set(["id","title","topic","difficulty","languages","protected"]);
function validatePublic(index,catalogue) {
  assert.ok(/^[0-9a-f]{64}$/.test(index.bankVersion));
  assert.deepEqual(Object.keys(index).sort(),["bankVersion","codingQuestions"]);
  assert.equal(index.codingQuestions.length,150);
  assert.equal(index.bankVersion,catalogue.bankVersion);
  const all=index.codingQuestions;
  assert.deepEqual(all.slice(0,baseline.length).map(q=>q.id),baseline);
  assert.deepEqual(by(all,"difficulty"),{Easy:45,Medium:75,Hard:30});
  assert.deepEqual(by(all.slice(baseline.length),"topic"),topicCounts);
  assert.deepEqual(by(all.slice(baseline.length),"difficulty"),{Easy:39,Medium:67,Hard:28});
  assert.equal(new Set(all.map(q=>q.id)).size,150);
  assert.equal(new Set(all.map(q=>normal(q.title))).size,150);
  assert.equal(Object.keys(catalogue.records).length,150);
  for(const q of all){
    assert.equal(Object.keys(q).length,allowedMeta.size);
    assert.ok(Object.keys(q).every(k=>allowedMeta.has(k)));
    assert.ok(q.protected===true&&text(q.title)&&text(q.topic)&&q.languages.includes("Python")&&q.languages.includes("C++"));
    const record=catalogue.records[q.id];
    assert.deepEqual(Object.keys(record).sort(),["editorial","evaluation","hints","question","sample"]);
    assert.ok(Object.values(record).every(value=>Array.isArray(value)&&value.length===4&&
      /^[0-9a-f]{64}$/.test(value[0])&&Number.isSafeInteger(value[1])&&value[1]>=0&&
      Number.isSafeInteger(value[2])&&value[2]>0&&value[2]<=2*1024*1024&&/^[0-9a-f]{64}$/.test(value[3])));
  }
  assert.equal(index.bankVersion,sha(JSON.stringify({records:catalogue.records,metadata:all})));
}

function cli(){
  const [source,dir,mode]=process.argv.slice(2);
  if(!source||!dir||mode&&mode!=="--write-release-manifest")throw Error("Usage: node scripts/pack-coding-bank.cjs PRIVATE_BANK_JSON PRIVATE_OUTPUT_DIRECTORY [--write-release-manifest]");
  const file=fs.realpathSync(source),destination=path.resolve(dir);
  const outside=p=>p!==repo&&!p.startsWith(repo+path.sep);
  assert.ok(outside(file)&&outside(destination),"Protected data must stay outside the repository");
  fs.mkdirSync(destination,{recursive:true,mode:0o700});
  assert.ok(outside(fs.realpathSync(destination)),"Protected output resolves into the repository");
  assert.equal(fs.statSync(fs.realpathSync(destination)).mode&0o077,0,"Private output directory must be mode 0700");
  assert.equal(fs.statSync(file).mode&0o077,0,"Private input file must be mode 0600");
  const bank=JSON.parse(fs.readFileSync(file));
  const questions=validate(bank);
  const result=manifest(questions,path.join(destination,"sha256"));
  validatePublic(result.index,result.manifest);
  for(const [name,data] of [["coding.json",result.index],["coding-manifest.json",result.manifest]]) {
    fs.writeFileSync(path.join(destination,name),JSON.stringify(data)+"\n",{mode:0o600});
    if(mode)fs.writeFileSync(path.join(repo,"data",name),JSON.stringify(data)+"\n");
  }
  console.log("Validated "+questions.length+" records. Version "+result.index.bankVersion);
}
module.exports={validate,parts,manifest,validatePublic};
if(require.main===module) cli();
