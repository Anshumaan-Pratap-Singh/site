"use strict";
// Test-only server for staged assets; no external dependencies or network access.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8','.xml':'application/xml','.gz':'application/gzip','.zip':'application/zip'};
function createServer(directory){
 const root=fs.realpathSync(directory);
 return http.createServer(async(req,res)=>{
  const fail=(code)=>{res.writeHead(code,{'Content-Type':'text/plain; charset=utf-8'});res.end(http.STATUS_CODES[code]);};
  if(req.method!=='GET'&&req.method!=='HEAD')return fail(405);
  try{
   const url=new URL(req.url,'http://127.0.0.1'),name=decodeURIComponent(url.pathname);
   if(name.includes('\0')||name.includes('\\'))return fail(400);
   const coding=name.match(/^\/api\/coding\/([0-9a-f]{64})\/([a-z0-9-]+)\/(question|hints|editorial|sample|evaluation)$/);
   if(coding){
    const index=JSON.parse(await fs.promises.readFile(path.join(root,"data/coding.json"),"utf8"));
    if(index.bankVersion!==coding[1]||!index.codingQuestions.some(q=>q.id===coding[2]))return fail(404);
    const parts=require("./coding-browser-fixture.cjs");
    res.writeHead(200,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"private, no-store"});
    res.end(JSON.stringify(parts[coding[3]]));return;
   }
   let file=path.resolve(root,'.'+name);
   const inside=p=>p===root||p.startsWith(root+path.sep);
   if(!inside(file))return fail(403);
   let stat=await fs.promises.stat(file);
   if(stat.isDirectory()){
    if(!url.pathname.endsWith('/')){res.writeHead(301,{Location:url.pathname+'/'+url.search,'Content-Length':0});return res.end();}
    file=path.join(file,'index.html');stat=await fs.promises.stat(file);
   }
   file=await fs.promises.realpath(file);
   if(!inside(file))return fail(403);
   if(!stat.isFile())return fail(404);
   res.writeHead(200,{'Content-Type':mime[path.extname(file).toLowerCase()]||'application/octet-stream','Content-Length':stat.size,'Last-Modified':stat.mtime.toUTCString()});
   if(req.method==='HEAD')return res.end();
   const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
  }catch(err){if(res.headersSent)return res.destroy();return fail(err instanceof URIError?400:err.code==='ENOENT'||err.code==='ENOTDIR'?404:err.code==='EACCES'?403:500);}
 });
}
module.exports={createServer};
if(require.main===module){const server=createServer(process.argv[2]||'_site');server.listen(8765,'127.0.0.1',()=>console.log('Staged site listening on 127.0.0.1:8765'));}
