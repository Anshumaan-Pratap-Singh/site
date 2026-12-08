// Immutable content addresses come from the reviewed release manifest.
// Only the gateway and the administrative editor call this module.
export const codingParts = Object.freeze(["question", "hints", "editorial", "sample", "evaluation"]);
export const codingId = /^[a-z0-9][a-z0-9-]{0,127}$/;
const digestPattern = /^[0-9a-f]{64}$/;
const maximumObject = 2 * 1024 * 1024;
const contentCaches = new WeakMap();
const manifests = new WeakMap();

function remember(cache, key, load, limit) {
  if (cache.has(key)) {
    const previous = cache.get(key);
    cache.delete(key);
    cache.set(key, previous);
    return previous;
  }
  const value = Promise.resolve().then(load);
  cache.set(key, value);
  if (cache.size > limit) cache.delete(cache.keys().next().value);
  value.catch(() => { if (cache.get(key) === value) cache.delete(key); });
  return value;
}

export async function codingManifest(env) {
  let cache = manifests.get(env.ASSETS);
  if (!cache) manifests.set(env.ASSETS, cache = new Map());
  return remember(cache, "manifest", async () => {
    const response = await env.ASSETS.fetch(new Request("https://assets.internal/data/coding-manifest.json"));
    if (!response.ok) throw Error("Coding manifest unavailable");
    const manifest = await response.json();
    if (!digestPattern.test(manifest.bankVersion) || !manifest.records || Array.isArray(manifest.records)) {
      throw Error("Invalid Coding Bank release");
    }
    return manifest;
  }, 1);
}

export async function codingObject(env, manifest, id, part) {
  if (!codingId.test(id) || !codingParts.includes(part) || !Object.hasOwn(manifest.records, id)) return null;
  const address = manifest.records[id]?.[part];
  if (!Array.isArray(address) || address.length !== 4) throw Error("Invalid Coding Bank shard address");
  const [pack, offset, length, digest] = address;
  if (!digestPattern.test(pack) || !digestPattern.test(digest) ||
      !Number.isSafeInteger(offset) || offset < 0 ||
      !Number.isSafeInteger(length) || length <= 0 || length > maximumObject) {
    throw Error("Invalid Coding Bank shard address");
  }
  const bucket = env.CODING_CONTENT;
  if (!bucket) throw Error("Coding storage unavailable");
  let cache = contentCaches.get(bucket);
  if (!cache) contentCaches.set(bucket, cache = new Map());
  return remember(cache, digest, async () => {
    const object = await bucket.get("sha256/" + pack + ".pack", {range: {offset, length}});
    if (!object || object.size < offset + length) throw Error("Coding shard unavailable");
    const bytes = await object.arrayBuffer();
    if (bytes.byteLength !== length) throw Error("Coding shard range mismatch");
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    const actual = Array.from(hash, n => n.toString(16).padStart(2, "0")).join("");
    if (actual !== digest) throw Error("Coding shard failed integrity verification");
    const content = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!content || typeof content !== "object" || Array.isArray(content)) throw Error("Invalid Coding Bank shard");
    return content;
  }, 24);
}

export async function codingBaseQuestion(env, row) {
  const manifest = await codingManifest(env);
  const parts = await Promise.all(["question", "hints", "editorial"].map(part => codingObject(env, manifest, row.id, part)));
  if (parts.some(part => part === null)) throw Error("Coding question unavailable");
  return { ...row, ...parts[0], ...parts[1], ...parts[2] };
}
