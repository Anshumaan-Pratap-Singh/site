#!/usr/bin/env python3
"""Validate every protected Coding Bank question against its own reference solutions.

Usage: python3 -I scripts/coding-reference-check.py PRIVATE_PACK_DIR

PRIVATE_PACK_DIR holds the `<sha256>.pack` objects from the private R2 bucket (outside this
checkout). The manifest and the in-app Python harness are read from the repository. Only
question IDs, check names and aggregate counts are printed: never prompts, tests or code.

Checks per question:
  integrity   every part's bytes match the manifest digest and parse as JSON
  py-ref      the Python reference passes every evaluation test with the app's own harness
              (same comparison, approx tolerance and limits as the browser), and every sample
  py-starter  the starter defines the entry point and does NOT pass all tests (tests bite)
  py-stdlib   the reference imports only modules the browser runtime has (Pyodide stdlib)
  py-samples  each worked example `input` evaluates to the shown `output` with the reference
  counts      sample/evaluation counts shown to users match the test lists and C++ drivers
  cpp-ref     reference + sample driver and + evaluation driver compile (g++ -std=c++20 -O2),
              exit 0, print exactly checkCount PASS lines and no FAIL
  cpp-starter starter + evaluation driver compiles (signatures match) and does not pass
  cpp-threads reference uses threads (the in-browser C++ runner has none) -> warning only
"""
import ast, hashlib, json, os, re, subprocess, sys, tempfile, time

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PACKS = os.path.realpath(sys.argv[1])
assert not PACKS.startswith(REPO + os.sep), "private packs must stay outside the checkout"

manifest = json.load(open(os.environ.get("CODING_MANIFEST") or os.path.join(REPO, "data/coding-manifest.json")))
# The exact in-app Python harness, extracted by scripts/coding-harness-extract.cjs.
harness = subprocess.run(["node", os.path.join(REPO, "scripts/coding-harness-extract.cjs")], capture_output=True, text=True, check=True).stdout
H = {"__name__": "orbi_harness"}
exec(compile(harness, "<harness>", "exec"), H)

STDLIB = set(sys.stdlib_module_names)
packs = {}
def part(qid, name):
    obj, off, length, digest = manifest["records"][qid][name]
    if obj not in packs:
        packs[obj] = open(os.path.join(PACKS, obj + ".pack"), "rb").read()
        assert hashlib.sha256(packs[obj]).hexdigest() == obj, "pack digest"
    raw = packs[obj][off:off + length]
    assert len(raw) == length and hashlib.sha256(raw).hexdigest() == digest, "part digest"
    return json.loads(raw.decode("utf8"))

def run_py(spec, code, hidden=True):
    s = {"kind": spec.get("kind") or "function", "entry": spec.get("entry"), "tests": spec.get("tests") or [],
         "check": spec.get("check") or "exact", "tol": spec.get("tol", 1e-9) if spec.get("tol") is not None else 1e-9,
         "checker": spec.get("checker")}
    t = time.perf_counter()
    out = json.loads(H["tm_run"](json.dumps(s), code, hidden))
    out["ms"] = (time.perf_counter() - t) * 1000
    return out

def py_pass(out, n):
    res = out.get("results") or []
    return not out.get("compile_error") and len(res) == n and all(r.get("ok") for r in res)

def imports(code):
    names = set()
    try:
        for node in ast.walk(ast.parse(code)):
            if isinstance(node, ast.Import): names |= {a.name.split(".")[0] for a in node.names}
            elif isinstance(node, ast.ImportFrom) and node.module and not node.level: names.add(node.module.split(".")[0])
    except SyntaxError:
        names.add("<syntax error>")
    return names

CXX = os.environ.get("CXX", "g++")
CLANG = os.environ.get("CLANG")  # optional second compiler (the browser runner is clang)
def run_cpp(source, timeout=20):
    with tempfile.TemporaryDirectory() as d:
        src, exe = os.path.join(d, "m.cpp"), os.path.join(d, "m")
        open(src, "w").write(source)
        c = subprocess.run([CXX, "-std=c++20", "-O2", "-pthread", "-w", src, "-o", exe], capture_output=True, text=True, timeout=120)
        if c.returncode: return {"compiled": False}
        try:
            r = subprocess.run([exe], capture_output=True, text=True, timeout=timeout)
        except subprocess.TimeoutExpired:
            return {"compiled": True, "timeout": True, "pass": 0, "fail": 0, "exit": None}
        lines = [l for l in r.stdout.splitlines() if re.match(r"^(PASS|FAIL)\b", l)]
        return {"compiled": True, "timeout": False, "exit": r.returncode,
                "pass": sum(l.startswith("PASS") for l in lines), "fail": sum(l.startswith("FAIL") for l in lines)}

def norm_out(text):
    text = text.strip()
    for parse in (json.loads, ast.literal_eval):
        try: return H["_tm_norm"](parse(text))
        except Exception: pass
    return text

def check(qid):
    fails, warns, slow = [], [], False
    fail = lambda q, c: fails.append(c)
    warn = lambda q, c: warns.append(c)
    try:
        q, ed, sample, ev = (part(qid, p) for p in ("question", "editorial", "sample", "evaluation"))
        part(qid, "hints")
    except Exception:
        fail(qid, "integrity"); return fails, warns, slow
    spec, sol = ev["python"], ed.get("pythonSolution") or ""
    n_all, n_pub = len(spec["tests"]), len(sample["python"]["tests"])
    # counts shown to users
    if q.get("sampleCount") != n_pub or q.get("evaluationCount") != n_all - n_pub or sample.get("checkCount") != n_pub or ev.get("checkCount") != n_all:
        warn(qid, "counts")
    pub_ids = [json.dumps(t, sort_keys=True) for t in spec["tests"] if not t.get("hidden")]
    if pub_ids != [json.dumps(t, sort_keys=True) for t in sample["python"]["tests"]]: fail(qid, "sample-subset")
    out = run_py(spec, sol)
    if not py_pass(out, n_all): fail(qid, "py-ref")
    if out["ms"] > 3000: slow = True
    if not py_pass(run_py(sample["python"], sol, False), n_pub): fail(qid, "py-ref-sample")
    st = run_py(spec, q["python"]["starter"])
    if st.get("compile_error") and "Couldn't find" in (st.get("compile_error") or ""): fail(qid, "py-starter-entry")
    elif py_pass(st, n_all): fail(qid, "py-starter-passes")
    bad = imports(sol) - STDLIB
    if bad: fail(qid, "py-stdlib")
    # worked examples, best effort: only `entry(...)` calls for function questions
    if (spec.get("kind") or "function") == "function":
        ns = {"__name__": "__main__"}
        try: exec(compile(sol, "<ref>", "exec"), ns)
        except Exception: ns = None
        for ex in q.get("samples") or []:
            inp = ex.get("input", "").strip()
            if ns is None or not re.match(r"^" + re.escape(spec["entry"]) + r"\(.*\)$", inp, re.S): continue
            try: got = H["_tm_norm"](eval(inp, dict(ns)))
            except Exception: warn(qid, "py-samples-error"); continue
            want = norm_out(ex.get("output", ""))
            if not H["_tm_eq"](got, want, spec.get("check") or "exact", spec.get("tol") or 1e-9): warn(qid, "py-samples-mismatch")
    # C++
    csol, cstart = ed.get("cppSolution") or "", q["cpp"]["starter"]
    if ev.get("cppDriver"):
        for name, driver, count in (("sample", sample.get("cppDriver"), sample.get("checkCount")), ("evaluation", ev["cppDriver"], ev.get("checkCount"))):
            r = run_cpp(csol + "\n" + driver)
            if not r["compiled"]: fail(qid, "cpp-ref-" + name + "-compile")
            elif r["timeout"]: fail(qid, "cpp-ref-" + name + "-timeout")
            elif r["exit"] != 0 or r["fail"] or r["pass"] != count: fail(qid, "cpp-ref-" + name)
        r = run_cpp(cstart + "\n" + ev["cppDriver"], timeout=10)
        if not r["compiled"]: fail(qid, "cpp-starter-compile")
        elif not r["timeout"] and r["exit"] == 0 and not r["fail"] and r["pass"] == ev.get("checkCount"): fail(qid, "cpp-starter-passes")
    else:
        r = run_cpp(csol)  # baseline questions: self-contained main() printing PASS/FAIL
        if not r["compiled"] or r.get("timeout") or r["exit"] != 0 or r["fail"] or not r["pass"]: fail(qid, "cpp-ref-selfcontained")
    if re.search(r"std::(thread|jthread|async)\b|<thread>|<future>", csol): warn(qid, "cpp-threads")
    if CLANG and ev.get("cppDriver"):
        with tempfile.TemporaryDirectory() as d:
            src = os.path.join(d, "m.cpp"); open(src, "w").write(csol + "\n" + ev["cppDriver"])
            if subprocess.run([CLANG, "-std=c++20", "-fsyntax-only", "-w", src], capture_output=True, timeout=120).returncode: warn(qid, "cpp-clang-syntax")

    return fails, warns, slow

failures, warnings, slowest = {}, {}, []
ids = list(manifest["records"])
if __name__ == "__main__":
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(max_workers=os.cpu_count() or 2) as pool:
        for qid, (f, w, sl) in zip(ids, pool.map(check, ids)):
            for c in f: failures.setdefault(c, []).append(qid)
            for c in w: warnings.setdefault(c, []).append(qid)
            if sl: slowest.append(qid)
    print("Questions checked:", len(ids))
    print("Failures:", json.dumps({k: sorted(v) for k, v in sorted(failures.items())}, indent=1))
    print("Warnings:", json.dumps({k: sorted(v) for k, v in sorted(warnings.items())}, indent=1))
    print("Slow Python references (>3 s):", sorted(slowest))
    sys.exit(1 if failures else 0)
