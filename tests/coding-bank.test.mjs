import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import {createRequire} from "node:module";
import worker from "../worker/billing.mjs";
import {codingObject, codingManifest} from "../worker/coding-bank.mjs";
import {contentQuestion} from "../worker/admin-store.mjs";

const require=createRequire(import.meta.url);
const {validatePublic}=require("../scripts/pack-coding-bank.cjs");
const index=require("../data/coding.json");
const manifest=require("../data/coding-manifest.json");
const sha=s=>createHash("sha256").update(s).digest("hex");
const id="fixture-question",version="a".repeat(64);
const cookie="a".repeat(64);
const state={question:{prompt:"FIXTURE PROMPT"},hints:{hints:["FIXTURE HINT"]},
 editorial:{editorial:"FIXTURE EDITORIAL",pythonSolution:"FIXTURE SOLUTION"},
 sample:{python:{tests:[{args:[1],expected:1}]}},
 evaluation:{python:{tests:[{args:[2],expected:2,hidden:true}]}}};
const entries=Object.entries(state).map(([key,value])=>[key,Buffer.from(JSON.stringify(value))]);
const bytes=Buffer.concat(entries.map(([,data])=>data)),digest=sha(bytes);
const records={};
for(let offset=0,i=0;i<entries.length;i++){
 const [key,data]=entries[i];records[key]=[digest,offset,data.length,sha(data)];offset+=data.length;
}
function environment({corrupt=false}={}){
 let reads=0;
 const sqlite=new DatabaseSync(":memory:");
 sqlite.exec("CREATE TABLE sessions(token_hash TEXT PRIMARY KEY, uid TEXT, expires_at INTEGER); CREATE TABLE entitlements(uid TEXT PRIMARY KEY, active INTEGER, checked_at INTEGER); CREATE TABLE admin_access_policy(uid TEXT PRIMARY KEY, kind TEXT, expires_at INTEGER);");
 sqlite.prepare("INSERT INTO sessions VALUES (?, 'subscriber', ?)").run(sha(cookie),Date.now()+60000);
 sqlite.prepare("INSERT INTO entitlements VALUES ('subscriber',1,?)").run(Date.now());
 sqlite.exec("CREATE TABLE admin_question_archive(bank TEXT,question_id TEXT); CREATE TABLE admin_revisions(id INTEGER PRIMARY KEY,bank TEXT,question_id TEXT,state TEXT,patch TEXT,original TEXT,at INTEGER);");
 const env={
   PAYWALL_MODE:"enforced",
   BILLING_DB:{prepare(sql){return {bind(...parameters){return {
     first:async()=>sqlite.prepare(sql).get(...parameters),
     all:async()=>({results:sqlite.prepare(sql).all(...parameters)}),
   };}};}},
   ASSETS:{fetch:async req=>{
     const p=new URL(req.url).pathname;
     if(p==="/data/coding-manifest.json")return Response.json({bankVersion:version,records:{[id]:records}});
     if(p==="/data/coding.json")return Response.json({bankVersion:version,codingQuestions:[{id,title:"Fixture",topic:"Order Books",difficulty:"Easy",protected:true}]});
     return new Response("missing",{status:404});
   }},
   CODING_CONTENT:{get:async(key,{range:{offset,length}})=>{
     reads+=1;
     assert.equal(key,"sha256/"+digest+".pack");
     const range=Buffer.from(bytes.subarray(offset,offset+length));
     if(corrupt)range[0]^=1;
     return {size:bytes.length,arrayBuffer:async()=>range.buffer.slice(range.byteOffset,range.byteOffset+range.byteLength)};
   }},
 };
 return {env,sqlite,reads:()=>reads};
}
const request=(route,auth=true)=>new Request("https://orbitrading.example"+route,
  {headers:auth?{cookie:"__Host-orbi_session="+cookie}:{}});
const part=(name,v=version,key=id)=>"/api/coding/"+v+"/"+key+"/"+name;

test("release index has exact distributions and contains only metadata and integrity addresses",()=>{
 validatePublic(index,manifest);
 const encoded=JSON.stringify(index);
 assert.doesNotMatch(encoded,/"(?:prompt|editorial|python|cpp|solution|tests|starter|constraints|hints)"\s*:/);
 assert.ok(Buffer.byteLength(encoded)<33000);
});

test("anonymous users cannot retrieve any part even after the subscriber warms the cache",async()=>{
 const {env,reads}=environment();
 for(const key of Object.keys(state)){
   assert.equal((await worker.fetch(request(part(key),false),env)).status,403);
   const res=await worker.fetch(request(part(key)),env);
   assert.equal(res.status,200,key);
   assert.match(res.headers.get("cache-control"),/private, no-store/);
   assert.deepEqual(await res.json(),state[key]);
   assert.equal((await worker.fetch(request(part(key),false),env)).status,403);
 }
 assert.equal(reads(),5);
 const disabled={...env,PAYWALL_MODE:"disabled"};
 assert.equal((await worker.fetch(request(part("editorial"),false),disabled)).status,403);
});

test("version mismatches, unknown IDs, other routes, and archived content fail closed",async()=>{
 const {env,sqlite,reads}=environment();
 assert.equal((await worker.fetch(request(part("question","b".repeat(64))),env)).status,409);
 assert.equal((await worker.fetch(request(part("question",version,"nonexistent")),env)).status,404);
 assert.equal((await worker.fetch(request(part("private")),env)).status,404);
 assert.equal(reads(),0);
 sqlite.exec("INSERT INTO admin_question_archive VALUES ('coding','fixture-question')");
 assert.equal((await worker.fetch(request(part("editorial")),env)).status,404);
 assert.equal(reads(),0);
});

test("range digest mismatch is rejected before parsing and deduplicated reads succeed",async()=>{
 const {env,reads}=environment();
 const catalogue=await codingManifest(env);
 const rows=await Promise.all([codingObject(env,catalogue,id,"question"),codingObject(env,catalogue,id,"question")]);
 assert.deepEqual(rows,[state.question,state.question]);
 assert.equal(reads(),1);
 const bad=environment({corrupt:true});
 const status=await worker.fetch(request(part("question")),bad.env);
 assert.equal(status.status,503);
 assert.doesNotMatch(await status.text(),/FIXTURE PROMPT/);
});

test("administrator edits stay attached to stable IDs and published fields override delivered parts",async()=>{
 const {env,sqlite}=environment();
 const fields=(await contentQuestion(env,"coding",id)).fields;
 assert.equal(fields.prompt,state.question.prompt);
 assert.equal(fields.editorial,state.editorial.editorial);
 const patch={prompt:"Updated synthetic prompt"};
 sqlite.prepare("INSERT INTO admin_revisions VALUES (1,'coding',?,'published',?,?,0)")
   .run(id,JSON.stringify(patch),JSON.stringify(fields));
 const res=await worker.fetch(request(part("question")),env);
 assert.equal(res.status,200);
 assert.deepEqual(await res.json(),patch);
});
