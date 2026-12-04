// One run: fetch every watched page, diff against the last snapshot, write a digest.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fetchPage } from "./fetchPage.js";
import { hunks } from "./diff.js";
import { askClaudeJSON, MODEL } from "./claude.js";
import { buildPrompt, validateItems, plainItems, renderMarkdown, renderSlack } from "./digest.js";

export const slug = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 60) || "page";
const MAX_HUNK_LINES = 60;

export function validateWatchlist(w) {
  const errs = [];
  if (!w || !Array.isArray(w.competitors) || !w.competitors.length) errs.push("watchlist needs a non-empty \"competitors\" list");
  const seen = new Set();
  for (const [i, c] of (w?.competitors || []).entries()) {
    if (!c.name) errs.push(`competitors[${i}] needs a name`);
    if (!Array.isArray(c.pages) || !c.pages.length) errs.push(`${c.name || `competitors[${i}]`} needs at least one page`);
    for (const [j, p] of (c.pages || []).entries()) {
      if (!p.url) errs.push(`${c.name} pages[${j}] needs a url`);
      const key = slug(c.name) + "/" + slug(p.label || p.kind || p.url);
      if (seen.has(key)) errs.push(`${c.name} has two pages with the label "${p.label || p.kind}"; give each a different label`);
      seen.add(key);
      for (const re of p.ignore || []) { try { new RegExp(re); } catch { errs.push(`${c.name} ${p.label}: ignore pattern ${re} is not a valid regular expression`); } }
    }
  }
  if (errs.length) throw new Error("Invalid watchlist:\n- " + errs.join("\n- "));
  return w;
}

/**
 * @param {object} opts
 * @param {object} opts.watchlist
 * @param {string} opts.dir  folder holding snapshots/ and digests/
 * @param {string} [opts.date] YYYY-MM-DD
 * @param {typeof fetch} [opts.fetch]  used for pages (and Claude, unless claudeFetch is given)
 * @param {typeof fetch} [opts.claudeFetch]
 * @param {string} [opts.apiKey]
 * @param {(m: string) => void} [opts.log]
 */
export async function run({ watchlist, dir, date = new Date().toISOString().slice(0, 10), fetch: f = globalThis.fetch, claudeFetch, apiKey = process.env.ANTHROPIC_API_KEY, log = () => {} }) {
  validateWatchlist(watchlist);
  const robotsCache = new Map();
  const changes = [], errors = [], unchanged = [], firstSeen = [];

  for (const c of watchlist.competitors) {
    for (const p of c.pages) {
      const label = p.label || p.kind || "Page";
      const file = join(dir, "snapshots", slug(c.name), slug(label) + ".txt");
      const page = { ...p, label };
      log(`${c.name} / ${label}`);
      const got = await fetchPage(page, { fetch: f, robotsCache });
      if (!got.ok) { errors.push({ competitor: c.name, label, url: p.url, error: got.error }); continue; }
      const old = await readFile(file, "utf8").catch(() => null);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, got.text + "\n");
      if (old === null) { firstSeen.push({ competitor: c.name, label, url: p.url }); continue; }
      const hs = hunks(old.replace(/\n$/, ""), got.text, { ignore: p.ignore || [] });
      if (!hs.length) { unchanged.push({ competitor: c.name, label, url: p.url }); continue; }
      for (const h of hs) {
        changes.push({
          id: "D" + (changes.length + 1), competitor: c.name, page: { label, url: p.url, kind: p.kind },
          before: h.before, after: h.after,
          removed: h.removed.slice(0, MAX_HUNK_LINES), added: h.added.slice(0, MAX_HUNK_LINES),
        });
      }
    }
  }

  let items = [], rejected = [], mode = "plain", model, note;
  if (changes.length && apiKey) {
    try {
      const { json, model: m } = await askClaudeJSON({ prompt: buildPrompt(changes, watchlist.about) }, { fetch: claudeFetch || f, apiKey });
      ({ items, rejected } = validateItems(json, changes));
      mode = "ai"; model = m;
    } catch (e) {
      note = `The summary step failed (${e.message}), so this digest lists raw changes.`;
      log(note);
    }
  }
  if (mode === "plain") items = plainItems(changes);

  const digest = { date, items, rejected, changes, errors, unchanged, firstSeen, mode, model: model || MODEL() };
  let markdown = renderMarkdown(digest);
  if (note) markdown = markdown.replace(/\n\n/, `\n\n> ${note}\n\n`);
  await mkdir(join(dir, "digests"), { recursive: true });
  const path = join(dir, "digests", `${date}.md`);
  await writeFile(path, markdown);
  await writeFile(join(dir, "digests", "latest.md"), markdown);
  return { digest, markdown, path };
}

/** Post a short summary to a Slack incoming webhook. */
export async function postToSlack(digest, { webhook, link, fetch: f = globalThis.fetch }) {
  const r = await f(webhook, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: renderSlack(digest, link) }) });
  if (!r.ok) throw new Error(`Slack webhook returned HTTP ${r.status}`);
}
