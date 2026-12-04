"use strict";
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createServer}=require('./static-server.cjs');
test('test server preserves staged routes, redirects, asset bytes and MIME types',async t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'orbi-server-')),root=path.join(tmp,'site');fs.mkdirSync(path.join(root,'coding'),{recursive:true});
 fs.writeFileSync(path.join(root,'index.html'),'home');fs.writeFileSync(path.join(root,'coding/index.html'),'coding');fs.writeFileSync(path.join(root,'engine.wasm'),Buffer.from([0,97,115,109]));fs.writeFileSync(path.join(root,'sw.js'),'self.ready=true;');fs.writeFileSync(path.join(tmp,'secret.txt'),'private');fs.symlinkSync(path.join(tmp,'secret.txt'),path.join(root,'external.txt'));
 const server=createServer(root);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));fs.rmSync(tmp,{recursive:true,force:true});});
 const base='http://127.0.0.1:'+server.address().port;
 let r=await fetch(base+'/');assert.equal(await r.text(),'home');assert.match(r.headers.get('content-type'),/^text\/html/);
 r=await fetch(base+'/coding?q=1',{redirect:'manual'});assert.equal(r.status,301);assert.equal(r.headers.get('location'),'/coding/?q=1');
 assert.equal(await (await fetch(base+'/coding/')).text(),'coding');
 r=await fetch(base+'/engine.wasm');assert.equal(r.headers.get('content-type'),'application/wasm');assert.deepEqual(Buffer.from(await r.arrayBuffer()),Buffer.from([0,97,115,109]));
 r=await fetch(base+'/sw.js',{method:'HEAD'});assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/javascript/);assert.equal(await r.text(),'');
 assert.equal((await fetch(base+'/missing')).status,404);assert.equal((await fetch(base+'/external.txt')).status,403);assert.equal((await fetch(base+'/%2e%2e%2fsecret.txt')).status,403);
});
