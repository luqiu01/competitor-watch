// Runs two weeks of the fictional example watchlist from examples/before and examples/after.
// No network: pages are served from files. Usage:
//   npm run demo              summaries from Claude if ANTHROPIC_API_KEY is set, raw changes otherwise
//   npm run demo -- --sample  uses the hand-written model reply in examples/model-reply.json
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { run } from "../src/run.js";

const here = dirname(fileURLToPath(import.meta.url));
const ex = join(here, "..", "examples");
const watchlist = JSON.parse(await readFile(join(ex, "watchlist.json"), "utf8"));
const files = {
  "https://acme.example/pricing": "acme-pricing.html",
  "https://acme.example/changelog": "acme-changelog.html",
  "https://brightlead.example/": "brightlead-home.html",
  "https://brightlead.example/careers": "brightlead-careers.html",
};
const pageFetch = (week) => async (url) => {
  const name = files[url];
  if (!name) return new Response("", { status: 404 });
  return new Response(await readFile(join(ex, week, name), "utf8"), { headers: { "content-type": "text/html" } });
};

const sample = process.argv.includes("--sample");
const dir = await mkdtemp(join(tmpdir(), "competitor-watch-"));
try {
  await run({ watchlist, dir, date: "2026-11-27", fetch: pageFetch("before"), apiKey: "" });
  const opts = { watchlist, dir, date: "2026-12-04", fetch: pageFetch("after") };
  if (sample) {
    const reply = await readFile(join(ex, "model-reply.json"), "utf8");
    opts.apiKey = "sample";
    opts.claudeFetch = async () => new Response(JSON.stringify({ model: "sample reply (examples/model-reply.json)", content: [{ type: "text", text: reply }] }), { headers: { "content-type": "application/json" } });
  }
  const { markdown } = await run(opts);
  process.stdout.write(markdown);
} finally {
  await rm(dir, { recursive: true, force: true });
}
