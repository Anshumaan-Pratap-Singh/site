const { readFileSync } = require("node:fs");
const assert = require("node:assert/strict");
const test = require("node:test");

const bundle = readFileSync("app-orbital-v21.js", "utf8");
const progress = new Function("window", bundle.slice(bundle.indexOf("const tipAppStamp"),
  bundle.indexOf("function tipAns")) + "return {tipAppRecord,tipMergeApplications,tipApplicationEdit,tipMergeExtra};")({});
const { tipAppRecord: pick, tipMergeApplications: merge, tipApplicationEdit: edit, tipMergeExtra } = progress;

test("offline reset survives stale whole-document merge across devices and allows a newer edit", () => {
  const key = "trk:D. E. Shaw|Insight Programme (London)";
  const older = { apps: { [key]: { s: "applied", t: 10 } } };
  const offline = structuredClone(older);
  edit(offline, [key], "", 15);
  assert.deepEqual(offline.apps[key], { s: "", t: 15 });
  assert.deepEqual(merge(older.apps, offline.apps), offline.apps);
  assert.deepEqual(merge(offline.apps, older.apps), offline.apps);
  const stale = structuredClone(older);
  tipMergeExtra(stale, offline);
  assert.deepEqual(stale.apps, offline.apps);
  edit(stale, [key], "final", 20);
  assert.equal(merge(offline.apps, stale.apps)[key].s, "final");
});

test("a renamed programme clears stale values under both stable and legacy aliases", () => {
  const old = "trk:X|Old programme", stable = "trk:id:greenhouse:x:100";
  const offline = { apps: { [old]: { s: "phone", t: 100 }, [stable]: { s: "test", t: 90 } } };
  edit(offline, [old, stable], "", 40);
  const sync = merge({ [stable]: { s: "applied", t: 99 } }, offline.apps);
  assert.deepEqual(sync[old], { s: "", t: 101 });
  assert.deepEqual(sync[stable], sync[old]);
  assert.equal(pick(sync[old], { s: "applied", t: 101 }).s, "");
  assert.equal(pick({ s: "final", t: 102 }, { s: "offer", t: 102 }).s, "final");
});

test("a favourite tombstone defeats legacy arrays and equal-clock conflicts but allows a new star", () => {
  const cloud = readFileSync("cloud.js", "utf8");
  const mergeStars = new Function(cloud.slice(cloud.indexOf("  const STARS_KEY"), cloud.indexOf("  function localStars")) +
    "return mergeStars;")();
  const legacy = { v: '["imc","deshaw"]', t: 100 };
  const offline = { v: '["imc"]', t: 30, ops: { deshaw: { on: false, t: 30 } } };
  const conflict = { v: '["deshaw","optiver"]', t: 30, ops: { deshaw: { on: true, t: 30 } } };
  assert.deepEqual(mergeStars(legacy, offline), mergeStars(offline, legacy));
  assert.deepEqual(JSON.parse(mergeStars(mergeStars(legacy, offline), conflict).v), ["imc","optiver"]);
  assert.equal(mergeStars(offline, { v: '["deshaw"]', ops: { deshaw: { on: true, t: 31 } } }).v, '["deshaw","imc"]');
});
