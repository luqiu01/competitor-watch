#!/usr/bin/env node
// Usage: node bin/watch.mjs [--watchlist watchlist.json] [--dir .] [--date YYYY-MM-DD] [--check]
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { run, postToSlack, validateWatchlist } from "../src/run.js";

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf("--" + name); return i >= 0 ? args[i + 1] : dflt; };

const watchlistPath = resolve(opt("watchlist", "watchlist.json"));
const dir = resolve(opt("dir", "."));
let watchlist;
try { watchlist = JSON.parse(await readFile(watchlistPath, "utf8")); }
catch (e) { console.error(`Could not read ${watchlistPath}: ${e.message}`); process.exit(1); }

if (args.includes("--check")) {
  try { validateWatchlist(watchlist); } catch (e) { console.error(e.message); process.exit(1); }
  const n = watchlist.competitors.reduce((s, c) => s + c.pages.length, 0);
  console.log(`Watchlist OK: ${watchlist.competitors.length} competitors, ${n} pages.`);
  console.log(process.env.ANTHROPIC_API_KEY ? "ANTHROPIC_API_KEY is set: digests will include summaries." : "ANTHROPIC_API_KEY is not set: digests will list raw changes only.");
  process.exit(0);
}

try {
  const { digest, path } = await run({ watchlist, dir, date: opt("date"), log: (m) => console.log("·", m) });
  console.log(`\nWrote ${path}: ${digest.changes.length} changes, ${digest.items.length} items, ${digest.errors.length} fetch errors.`);
  if (process.env.SLACK_WEBHOOK_URL && (digest.changes.length || digest.errors.length)) {
    const repo = process.env.GITHUB_REPOSITORY, server = process.env.GITHUB_SERVER_URL || "https://github.com";
    const link = repo ? `${server}/${repo}/blob/main/digests/${digest.date}.md` : undefined;
    await postToSlack(digest, { webhook: process.env.SLACK_WEBHOOK_URL, link });
    console.log("Posted to Slack.");
  }
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
