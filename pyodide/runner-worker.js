/* Local Python runner. A single warm interpreter; each invocation still uses
   the original test harness and a fresh user namespace. No result caching. */
"use strict";
let runtime=null,runner=null,initialising=null;
async function init(harness){
 if(!initialising)initialising=(async()=>{
   if(typeof loadPyodide!=="function")importScripts("./pyodide.js");
   const config=self.orbiPythonRuntime;
   if(config)runtime=await loadPyodide(config);
   else{
     const indexURL=new URL("./",self.location.href).href;
     runtime=await loadPyodide({indexURL,stdLibURL:indexURL+"python_stdlib.wasm"});
   }
   // Keep only the output tail the original UI displays. Huge debug prints
   // should not allocate an ever-growing StringIO buffer.
   const bounded = "class _OrbiOutput(io.StringIO):\n    def write(self, text):\n        n = len(text)\n        super().write(text[-8192:])\n        if self.tell() > 16384:\n            tail = self.getvalue()[-8192:]\n            self.seek(0)\n            self.truncate(0)\n            super().write(tail)\n        return n\n\n";
   const marker="def tm_run(";
   if(!harness.includes(marker)||!harness.includes("buf = io.StringIO()"))throw Error("Python test harness changed");
   // Each invocation deserializes its own JSON tree. Cloning those inputs
   // again inside the trace charges trusted setup work to the user program.
   // Custom checkers still need pristine arguments if the solution mutates
   // its inputs. Take those snapshots before executing the submitted code.
   const replacements = [
     ["spec = json.loads(spec_json)", "spec = json.loads(spec_json)\n    checker_args = [copy.deepcopy(test.get('args', [])) for test in spec['tests']] if spec.get('check') == 'custom' else None"],
     ["entry(*copy.deepcopy(t.get('ctor', [])))", "entry(*t.get('ctor', []))"],
     ["getattr(obj, op[0])(*copy.deepcopy(op[1:]))", "getattr(obj, op[0])(*op[1:])"],
     ["entry(*copy.deepcopy(t['args']))", "entry(*t['args'])"],
     ["checker(entry, copy.deepcopy(t['args']), got)", "checker(entry, checker_args[i], got)"],
   ];
   let adapted=harness.replace(marker,bounded+marker).replace("buf = io.StringIO()","buf = _OrbiOutput()");
   // Keep the runner's lightweight bootstrap interface available to diagnostics.
   if (adapted.includes("spec = json.loads(spec_json)")) {
     for (const [before,after] of replacements) {
       if (!adapted.includes(before)) throw Error("Python input setup changed");
       adapted=adapted.replace(before,after);
     }
   }
   runtime.runPython(adapted);
   runner=runtime.globals.get("tm_run");
 })().catch(e=>{runtime=null;runner=null;initialising=null;throw e;});
 return initialising;
}
self.onmessage=async({data:m}={})=>{
 if(!m||typeof m!=="object"||Array.isArray(m))return;
 if(m.t==="init"){
   if(typeof m.harness!=="string"){postMessage({t:"fatal",error:"Invalid Python harness"});return;}
   try{await init(m.harness);postMessage({t:"ready"});}catch(e){postMessage({t:"fatal",error:String(e.message||e)});}return;
 }
 if(m.t!=="run")return;
 try{
   if(typeof m.spec!=="string"||typeof m.code!=="string")throw Error("Invalid Python request");
   if(!runner)throw Error("Python is not ready");
   const start=performance.now(),result=JSON.parse(runner(m.spec,m.code,m.includeHidden));
   result.totalMs=Math.round(performance.now()-start);
   postMessage({t:"done",id:m.id,result});
 }catch(e){postMessage({t:"error",id:m.id,error:String(e.message||e)});}
};
