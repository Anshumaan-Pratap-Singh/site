/* Local Python runner. A single warm interpreter; each invocation still uses
   the original test harness and a fresh user namespace. No result caching. */
"use strict";
let runtime=null,runner=null,initialising=null;
async function init(harness){
 if(!initialising)initialising=(async()=>{
   importScripts("./pyodide.js");
   const indexURL=new URL("./",self.location.href).href;
   runtime=await loadPyodide({indexURL,stdLibURL:indexURL+"python_stdlib.wasm"});
   runtime.runPython(harness);
   runner=runtime.globals.get("tm_run");
 })();
 return initialising;
}
self.onmessage=async({data:m})=>{
 if(m.t==="init"){
   try{await init(m.harness);postMessage({t:"ready"});}catch(e){postMessage({t:"fatal",error:String(e.message||e)});}return;
 }
 if(m.t!=="run")return;
 try{
   if(!runner)throw Error("Python is not ready");
   const start=performance.now(),result=JSON.parse(runner(m.spec,m.code,m.includeHidden));
   result.totalMs=Math.round(performance.now()-start);
   postMessage({t:"done",id:m.id,result});
 }catch(e){postMessage({t:"error",id:m.id,error:String(e.message||e)});}
};
