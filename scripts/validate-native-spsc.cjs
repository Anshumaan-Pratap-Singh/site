"use strict";
const fs=require("node:fs"),path=require("node:path"),{spawnSync}=require("node:child_process");
const assert=require("node:assert/strict");
const file=process.argv[2]&&fs.realpathSync(process.argv[2]);
const repo=path.resolve(__dirname,"..");
assert.ok(file&&!file.startsWith(repo+path.sep),"Use a private bank outside this checkout");
assert.equal(fs.statSync(file).mode&0o077,0,"Private bank file must be mode 0600");
const bank=JSON.parse(fs.readFileSync(file,"utf8")).codingQuestions;
const solution=bank.find(q=>q.id==="spsc-ring-buffer")?.cpp?.solution;
assert.ok(solution?.includes("int main()"));
const dir=fs.mkdtempSync(path.join(path.dirname(file),"native-spsc-"));
try{
 const source=path.join(dir,"reference.cpp"),binary=path.join(dir,"reference");
 const harness=fs.readFileSync(path.join(repo,"tests/native-spsc-driver.inc"),"utf8");
 fs.writeFileSync(source,"#include <thread>\n"+solution.replace("int main()","int sequential_checks()")+"\n"+harness,{mode:0o600});
 const build=spawnSync("g++",["-std=c++20","-O2","-fno-exceptions","-pthread",source,"-o",binary],{timeout:60000,encoding:"utf8"});
 assert.equal(build.status,0,"Native C++ compile failed");
 const run=spawnSync(binary,[],{timeout:30000,encoding:"utf8"});
 assert.equal(run.status,0,"Native threaded SPSC checks failed");
 assert.equal(run.stdout.split("\n").filter(line=>line.startsWith("PASS ")).length,8);
 console.log("Eight native SPSC checks passed across four capacities.");
}finally{fs.rmSync(dir,{recursive:true,force:true});}
