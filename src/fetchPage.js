// Polite page fetching: identifies itself, honors robots.txt, times out, caps size.
import { htmlToText } from "./html.js";

export const USER_AGENT = "competitor-watch/1.0 (+https://github.com/luqiu01/competitor-watch)";
const MAX_BYTES = 3_000_000;

/** Parse robots.txt and return the rules that apply to our agent (falls back to "*"). */
export function parseRobots(txt, agent = "competitor-watch") {
  const groups = [];
  let g = null, lastWasAgent = false;
  for (const raw of String(txt || "").split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === "user-agent") {
      if (!lastWasAgent) groups.push((g = { agents: [], rules: [] }));
      g.agents.push(val.toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (g && (key === "allow" || key === "disallow")) g.rules.push({ allow: key === "allow", path: val });
    }
  }
  const mine = groups.filter((x) => x.agents.some((a) => a !== "*" && agent.toLowerCase().startsWith(a)));
  return (mine.length ? mine : groups.filter((x) => x.agents.includes("*"))).flatMap((x) => x.rules);
}

/** Longest matching rule wins; Allow wins ties. Supports * and $ in paths. */
export function robotsAllows(rules, path) {
  let best = null;
  for (const r of rules) {
    if (!r.path) continue; // "Disallow:" with no value allows everything
    const re = new RegExp("^" + r.path.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$|\$$/, "$"));
    if (!re.test(path)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
  }
  return !best || best.allow;
}

/**
 * Fetch one page and return its text.
 * @param {{url: string, selector?: string, keepLayout?: boolean}} page
 * @param {{fetch?: typeof fetch, robotsCache?: Map, timeoutMs?: number}} [deps]
 */
export async function fetchPage(page, { fetch: f = globalThis.fetch, robotsCache = new Map(), timeoutMs = 20000 } = {}) {
  let url;
  try { url = new URL(page.url); } catch { return { ok: false, error: "Not a valid URL" }; }
  if (!/^https?:$/.test(url.protocol)) return { ok: false, error: "Only http and https URLs are watched" };

  if (!robotsCache.has(url.origin)) {
    let rules = [];
    try {
      const r = await withTimeout(f(url.origin + "/robots.txt", { headers: { "user-agent": USER_AGENT } }), timeoutMs);
      if (r.ok) rules = parseRobots(await r.text());
    } catch { /* no robots.txt reachable: treat as allowed */ }
    robotsCache.set(url.origin, rules);
  }
  if (!robotsAllows(robotsCache.get(url.origin), url.pathname + url.search)) return { ok: false, error: "robots.txt asks crawlers not to fetch this page, so it was skipped" };

  try {
    const r = await withTimeout(f(url.href, { headers: { "user-agent": USER_AGENT, accept: "text/html,text/plain;q=0.9,*/*;q=0.1" }, redirect: "follow" }), timeoutMs);
    if (!r.ok) return { ok: false, status: r.status, error: `HTTP ${r.status}` };
    const body = await r.text();
    if (body.length > MAX_BYTES) return { ok: false, error: "Page is larger than 3 MB" };
    const type = (r.headers?.get?.("content-type") || "text/html").toLowerCase();
    const text = type.includes("html") ? htmlToText(body, page) : body.replace(/\r\n/g, "\n").trim();
    if (!text) return { ok: false, error: "Page had no readable text (it may need JavaScript to render)" };
    return { ok: true, status: r.status, text };
  } catch (e) {
    return { ok: false, error: e.name === "TimeoutError" ? "Timed out" : `Fetch failed: ${e.message}` };
  }
}

function withTimeout(p, ms) {
  let t;
  return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(Object.assign(new Error("timeout"), { name: "TimeoutError" })), ms); })]).finally(() => clearTimeout(t));
}
