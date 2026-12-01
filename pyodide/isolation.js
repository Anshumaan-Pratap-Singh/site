// The frame has an opaque origin, and its worker can load only the runtime
// blobs supplied by the workspace. It inherits neither cookies nor storage.
function runPythonFrame() {
  function start(event) {
    if (event.source !== parent || event.data?.type !== "orbi-python-runtime" || !event.ports[0]) return;
    window.removeEventListener("message", start);
    const port = event.ports[0];
    const assets = event.data.assets;
    function blob(data, type) {
      return URL.createObjectURL(new Blob([data], { type }));
    }
    try {
      const indexURL = "https://python-runtime.invalid/";
      const stdLibURL = blob(assets.stdlib, "application/zip");
      const lockFileURL = blob(assets.lock, "application/json");
      const wasmURL = blob(assets.wasm, "application/wasm");
      const config = JSON.stringify({ indexURL, stdLibURL, lockFileURL });
      const bootstrap = [
        "self.orbiPythonRuntime=" + config + ";",
        "const runtimeFetch=self.fetch.bind(self);",
        "self.fetch=(input,options)=>runtimeFetch(String(input)===" +
          JSON.stringify(indexURL + "pyodide.asm.wasm") + "?" + JSON.stringify(wasmURL) + ":input,options);"
      ].join("\n");
      const url = URL.createObjectURL(new Blob([
        bootstrap, "\n", assets.asm, "\n", assets.loader, "\n", assets.worker
      ], { type: "text/javascript" }));
      const worker = new Worker(url);
      worker.onmessage = e => port.postMessage(e.data);
      worker.onerror = e => port.postMessage({ t: "fatal", error: e.message || "Python worker failed" });
      worker.onmessageerror = () => port.postMessage({ t: "fatal", error: "Python worker communication failed" });
      port.onmessage = e => worker.postMessage(e.data);
    } catch (error) {
      port.postMessage({ t: "fatal", error: String(error.message || error) });
    }
  }
  window.addEventListener("message", start);
}

function createIsolatedPythonWorker(base) {
  const channel = new MessageChannel();
  const cancel = new AbortController();
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.title = "Isolated Python runtime";
  frame.setAttribute("sandbox", "allow-scripts");
  const csp = "default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; connect-src blob:; worker-src blob:";
  const adapter = {
    postMessage(message) { channel.port1.postMessage(message); },
    terminate() {
      cancel.abort();
      channel.port1.close();
      frame.remove();
    }
  };
  channel.port1.onmessage = event => adapter.onmessage?.(event);
  channel.port1.onmessageerror = event => adapter.onmessageerror?.(event);

  const ready = new Promise(resolve => frame.addEventListener("load", resolve, { once: true, signal: cancel.signal }));
  frame.srcdoc = '<meta http-equiv="Content-Security-Policy" content="' + csp + '">' +
    "<script>(" + runPythonFrame.toString() + ")()<" + "/script>";
  document.body.append(frame);
  const files = {
    worker: "runner-worker.js",
    loader: "pyodide.js",
    asm: "pyodide.asm.js",
    wasm: "pyodide.asm.wasm",
    stdlib: "python_stdlib.wasm",
    lock: "pyodide-lock.json"
  };
  const resources = Promise.all(Object.entries(files).map(async ([key, file]) => {
    const result = await fetch(new URL("pyodide/" + file, base), { signal: cancel.signal });
    if (!result.ok) throw Error("Python runtime download failed");
    return [key, await result.arrayBuffer()];
  }));
  Promise.all([ready, resources]).then(([, entries]) => {
    if (cancel.signal.aborted) return;
    frame.contentWindow.postMessage({ type: "orbi-python-runtime", assets: Object.fromEntries(entries) }, "*",
      [channel.port2, ...entries.map(([, data]) => data)]);
  }).catch(error => {
    if (!cancel.signal.aborted) adapter.onerror?.(error);
  });
  return adapter;
}
