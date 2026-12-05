"use strict";
const fs=require("node:fs"),path=require("node:path"),zlib=require("node:zlib");
// Initial ceilings allow measured headroom. Review a ceiling explicitly when
// intentional features grow the shipping bundle; never silently relax it.
const ceilings={"app-orbital-v21.js":1900000,"workspace.css":1750000,"cloud.js":300000,"dice3d.js":550000};
function inspect(root,limits=ceilings){
 const rows=Object.entries(limits).map(([file,limit])=>{
  const bytes=fs.readFileSync(path.join(root,file));
  return {file,bytes:bytes.length,gzipBytes:zlib.gzipSync(bytes).length,limit};
 });
 return {rows,failed:rows.filter(x=>x.bytes>x.limit)};
}
module.exports={inspect,ceilings};
if(require.main===module){
 const report=inspect(process.argv[2]||"_site");
 console.log("Asset performance budget",JSON.stringify(report));
 if(process.env.GITHUB_STEP_SUMMARY){
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,"## Asset performance budget\n\n|Asset|Raw bytes|Gzip bytes|Raw ceiling|\n|---|---:|---:|---:|\n"+report.rows.map(x=>"|"+x.file+"|"+x.bytes+"|"+x.gzipBytes+"|"+x.limit+"|").join("\n")+"\n");
 }
 if(report.failed.length){console.error("Asset budget exceeded: "+report.failed.map(x=>x.file).join(", "));process.exitCode=1;}
}
