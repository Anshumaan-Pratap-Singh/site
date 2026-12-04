export const dayMs = 86_400_000;
export const cronMs = 15 * 60_000;
export const coverageRevision = 3;
// Daily UTC budgets, sized against the Cloudflare Workers Free plan (see
// docs/recruitment-tracker-autonomy.md for the arithmetic). Queue operations stay
// below 10,000/day: about three per dispatch plus retries.
export const limits = Object.freeze({
  dispatch: 1700, source: 1400, link: 350, consume: 2600, external: 5500,
  audit: 4, retry: 2200, admin: 600, detail: 900, discovery: 20, discover: 48,
});
const bind = (db, sql, ...values) => db.prepare(sql).bind(...values);

// A single SQLite upsert checks and increments the UTC daily counter atomically.
export async function reserve(db, kind, count, now) {
  const limit = limits[kind];
  if (!limit || !Number.isSafeInteger(count) || count < 1 || count > limit) return false;
  const result = await bind(db, `INSERT INTO tracker_usage(day,kind,used) VALUES (?,?,?)
    ON CONFLICT(day,kind) DO UPDATE SET used=used+excluded.used
    WHERE used+excluded.used<=?`, Math.floor(now / dayMs), kind, count, limit).run();
  return result.meta.changes > 0;
}

export async function record(db, key, time) {
  await bind(db, `INSERT INTO scheduler(key,value) VALUES(?,?)
    ON CONFLICT(key) DO UPDATE SET value=MAX(value,excluded.value)`, key, time).run();
}

export async function originLease(db, origin, owner, now) {
  const result = await bind(db, `INSERT INTO tracker_origin(origin,owner,expires) VALUES (?,?,?)
    ON CONFLICT(origin) DO UPDATE SET owner=excluded.owner,expires=excluded.expires
    WHERE expires<=? OR owner=excluded.owner`, origin, owner, now + 150_000, now).run();
  return result.meta.changes > 0;
}

export function originRelease(db, owner, now) {
  return bind(db,"UPDATE tracker_origin SET owner='',expires=? WHERE owner=?",now + 1500,owner).run();
}

export function diagnostic(metrics, error, extras = {}) {
  return {
    phase: error?.phase || metrics.phase || "processing",
    status: error?.status || metrics.status || null,
    category: error?.code || (error ? "internal_processing" : null),
    robots: metrics.robots || null,
    redirects: metrics.redirects || 0,
    redirectCategory: error?.redirectCategory || null,
    bytes: error?.bytes ?? metrics.bytes ?? null,
    sizeLimit: error?.limit || null,
    network: error?.network || null,
    retryAfterMs: error?.retry || null,
    ...extras,
  };
}
