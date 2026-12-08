"""Validate the new bank references in a trusted, private release environment."""
import concurrent.futures
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile

REPO = Path(__file__).resolve().parents[1]


def equal(a, b, mode, tolerance):
    if isinstance(b, list):
        return isinstance(a, (list, tuple)) and len(a) == len(b) and all(
            equal(x, y, mode, tolerance) for x, y in zip(a, b)
        )
    if mode == "approx" and type(b) in (int, float):
        return math.isfinite(a) and abs(a - b) <= tolerance * max(1, abs(b))
    return a == b


def check(question, private_dir):
    python = question["python"]
    count = len(python["tests"])
    variables = {}
    exec(compile(python["solution"], "<private Python reference>", "exec"), variables)
    function = variables[python["entry"]]
    compile(python["starter"], "<private Python starter>", "exec")
    for i, case in enumerate(python["tests"], 1):
        actual = function(*case["args"])
        if not equal(actual, case["expected"], python.get("check"), python.get("tol", 1e-9)):
            raise ValueError(f"Python case {i} failed")
    with tempfile.TemporaryDirectory(dir=private_dir) as directory:
        cpp = Path(directory) / "reference.cpp"
        binary = Path(directory) / "reference"
        cpp.write_text(question["cpp"]["solution"] + "\n" + question["cpp"]["evaluationDriver"], encoding="utf-8")
        compilation = subprocess.run(
            ["g++", "-std=c++20", "-O2", "-fno-exceptions", str(cpp), "-o", str(binary)],
            capture_output=True, timeout=90,
        )
        if compilation.returncode:
            raise ValueError("C++ compilation failed")
        result = subprocess.run([binary], capture_output=True, timeout=20)
        passed = sum(line.startswith(b"PASS ") for line in result.stdout.splitlines())
        if result.returncode or passed != count:
            raise ValueError(f"C++ checks passed {passed}/{count}")
    return count


def main():
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 scripts/validate-native-coding.py PRIVATE_BANK_JSON")
    source = Path(sys.argv[1]).resolve(strict=True)
    if source.is_relative_to(REPO) or source.stat().st_mode & 0o077:
        raise SystemExit("Use a mode-0600 private bank outside the checkout")
    release = json.loads(source.read_text(encoding="utf-8"))
    questions = [q for q in release["codingQuestions"] if q["cpp"].get("evaluationDriver")]
    failures = total = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        tasks = {pool.submit(check, q, source.parent): q["id"] for q in questions}
        for task in concurrent.futures.as_completed(tasks):
            try:
                total += task.result()
            except Exception as exc:
                failures += 1
                detail = str(exc) if type(exc) is ValueError and str(exc).startswith(("Python case ", "C++ ")) else type(exc).__name__
                print(tasks[task], detail, flush=True)
    print(f"{len(questions) - failures}/{len(questions)} references passed in each language, {total} checks per language")
    raise SystemExit(bool(failures))


if __name__ == "__main__":
    main()
