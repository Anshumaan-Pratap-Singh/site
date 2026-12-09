export const agent = "OrbiTradingTracker";
const headers = { "user-agent": agent, accept: "application/json, text/html;q=0.8, text/plain;q=0.5" };

export class SourceError extends Error {
  constructor(code, retry = 0, detail = {}) {
    super(code);
    this.code = code;
    this.retry = retry;
    Object.assign(this, detail);
  }
}

export function retryAfter(value, now = Date.now()) {
  const ms = /^\d+$/.test(value || "") ? Number(value) * 1000 : Date.parse(value) - now;
  return Number.isFinite(ms) ? Math.max(0, Math.min(86_400_000, ms)) : 0;
}

export function safeTarget(raw) {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password || url.port ||
      !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(url.hostname) ||
      /(?:^|\.)(?:internal|localhost|local|test|invalid)$/.test(url.hostname)) {
    throw new SourceError("unsafe_target");
  }
  return url;
}

export async function request(url, options = {}, fetcher = fetch) {
  const { phase = "board", timeout = 9000, metrics, headers: supplied, method = "GET", body: payload } = options;
  if (metrics) metrics.phase = phase;
  try {
    const response = await fetcher(safeTarget(url), {
      method, headers: { ...headers, ...supplied }, ...(payload === undefined ? {} : { body: payload }),
      redirect: "manual", signal: AbortSignal.timeout(timeout),
    }, phase);
    if (metrics) metrics.status = response.status;
    return response;
  } catch (e) {
    if (e instanceof SourceError) { e.phase ||= phase; throw e; }
    const network = e?.cause?.code || e?.code || "";
    const cause = /^(?:ENOTFOUND|EAI_AGAIN)$/.test(network) ? "dns" :
      /^(?:ERR_TLS_|CERT_|UNABLE_TO_VERIFY|DEPTH_ZERO|SELF_SIGNED)/.test(network) ? "tls" : null;
    throw new SourceError(e?.name === "TimeoutError" || e?.name === "AbortError" ? "timeout" : cause || "network", 0, { phase, network: cause });
  }
}

export function requireOK(response, phase = "board") {
  if (response.ok) return;
  const status = response.status;
  throw new SourceError(status === 429 ? "rate_limit" : status === 401 ? "authentication_required" :
    status === 403 ? "restricted" : status === 404 || status === 410 ? "endpoint_missing" :
    status >= 500 ? "upstream" : status >= 300 && status < 400 ? "redirect" : "http_" + status,
  retryAfter(response.headers.get("retry-after")), { phase, status,
    // Cloudflare-fronted platforms (Workday) answer automated clients with a bot challenge, not a quota.
    ...(response.headers.get("cf-mitigated") === "challenge" ? { mitigated: "challenge" } : {}) });
}

const measurement = new WeakMap();
export function observeResponse(response, metrics) {
  measurement.set(response, metrics);
}
export async function body(response, limit, metrics = measurement.get(response)) {
  const size = Number(response.headers.get("content-length"));
  if (size > limit) {
    await response.body?.cancel();
    throw new SourceError("response_too_large", 0, { bytes: size, limit });
  }
  if (!response.body) return "";
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let count = 0, text = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) { if (metrics) metrics.bytes = (metrics.bytes || 0) + count; return text + decoder.decode(); }
      count += value.byteLength;
      if (count > limit) throw new SourceError("response_too_large", 0, { bytes: count, limit });
      text += decoder.decode(value, { stream: true });
    }
  } catch (e) {
    try { await reader.cancel(); } catch {}
    throw e instanceof SourceError ? e : new SourceError(e?.name === "TimeoutError" || e?.name === "AbortError" ? "timeout" : "response_interrupted", 0, { bytes: count, limit });
  } finally { reader.releaseLock(); }
}

export function robotsAllows(rules, target) {
  const groups = [];
  let group;
  for (const input of rules.split(/\r?\n/)) {
    const match = input.split("#", 1)[0].match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/);
    if (!match) continue;
    const [, directive, value] = match;
    const name = directive.toLowerCase();
    if (name === "user-agent") {
      if (!group || group.rules.length || group.delay) groups.push(group = { names: [], rules: [], delay: 0 });
      group.names.push(value.toLowerCase());
    } else if (group && /^(allow|disallow)$/.test(name)) {
      if (value.startsWith("/")) group.rules.push([name, value]);
    } else if (group && name === "crawl-delay") group.delay = Number(value) || 0;
  }
  const specific = groups.filter(g => g.names.includes(agent.toLowerCase()));
  const chosen = specific.length ? specific : groups.filter(g => g.names.includes("*"));
  const { pathname, search } = new URL(target);
  let length = -1, allow = true;
  for (const [name, pattern] of chosen.flatMap(g => g.rules)) {
    const anchored = pattern.endsWith("$");
    const rule = (anchored ? pattern.slice(0, -1) : pattern).split("*");
    const targetPath = pathname + search;
    const first = rule.shift();
    if (!targetPath.startsWith(first)) continue;
    if (!rule.length && anchored && targetPath !== first) continue;
    const end = anchored && rule.length ? rule.pop() : "";
    if (end && !targetPath.endsWith(end)) continue;
    let position = first.length;
    for (const part of rule) {
      const match = targetPath.indexOf(part, position);
      if (match === -1) { position = Infinity; break; }
      position = match + part.length;
    }
    if (position <= targetPath.length - end.length &&
      (pattern.length > length || pattern.length === length && name === "allow")) {
      length = pattern.length;
      allow = name === "allow";
    }
  }
  return { allow, delay: Math.max(0, ...chosen.map(g => g.delay)) };
}
