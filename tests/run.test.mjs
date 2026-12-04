import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { run, validateWatchlist, slug, postToSlack } from "../src/run.js";
import { askClaudeJSON } from "../src/claude.js";

const watchlist = { about: { product: "Us" }, competitors: [{ name: "Acme Co.", pages: [{ label: "Pricing", kind: "pricing", url: "https://acme.example/pricing" }, { label: "Blog", url: "https://acme.example/blog" }] }] };
const site = (pages) => async (url) => (url in pages ? new Response(pages[url], { headers: { "content-type": "text/html" } }) : new Response("", { status: 404 }));
const tmp = () => mkdtemp(join(tmpdir(), "cw-test-"));

test("watchlist validation explains every problem", () => {
  assert.throws(() => validateWatchlist({}), /competitors/);
  assert.throws(() => validateWatchlist({ competitors: [{ name: "A", pages: [{ label: "x" }] }] }), /needs a url/);
  assert.throws(() => validateWatchlist({ competitors: [{ name: "A", pages: [{ label: "P", url: "u" }, { label: "p", url: "v" }] }] }), /two pages/);
  assert.throws(() => validateWatchlist({ competitors: [{ name: "A", pages: [{ url: "u", ignore: ["("] }] }] }), /regular expression/);
});

test("slug is filesystem-safe", () => {
  assert.equal(slug("Acme Co. / Pricing!"), "acme-co-pricing");
});

test("first run saves snapshots; second run diffs; failures are reported, not fatal", async () => {
  const dir = await tmp();
  try {
    const r1 = await run({ watchlist, dir, date: "2026-11-27", fetch: site({ "https://acme.example/pricing": "<p>Pro</p><p>$39</p>" }), apiKey: "" });
    assert.equal(r1.digest.firstSeen.length, 1);
    assert.equal(r1.digest.errors.length, 1);
    assert.equal(await readFile(join(dir, "snapshots/acme-co/pricing.txt"), "utf8"), "Pro\n$39\n");

    const r2 = await run({ watchlist, dir, date: "2026-12-04", fetch: site({ "https://acme.example/pricing": "<p>Pro</p><p>$49</p>", "https://acme.example/blog": "<p>Post</p>" }), apiKey: "" });
    assert.equal(r2.digest.changes.length, 1);
    assert.deepEqual(r2.digest.changes[0].added, ["$49"]);
    assert.equal(r2.digest.mode, "plain");
    assert.deepEqual((await readdir(join(dir, "digests"))).sort(), ["2026-11-27.md", "2026-12-04.md", "latest.md"]);
    assert.equal(await readFile(join(dir, "digests/latest.md"), "utf8"), r2.markdown);

    const r3 = await run({ watchlist, dir, date: "2026-12-11", fetch: site({ "https://acme.example/pricing": "<p>Pro</p><p>$49</p>", "https://acme.example/blog": "<p>Post</p>" }), apiKey: "" });
    assert.equal(r3.digest.changes.length, 0);
    assert.equal(r3.digest.unchanged.length, 2);
    assert.match(r3.markdown, /No changes this time/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("with a key, Claude's items are checked; if Claude fails the run still writes a plain digest", async () => {
  const dir = await tmp();
  const pages = (p) => site({ "https://acme.example/pricing": p, "https://acme.example/blog": "<p>Post</p>" });
  try {
    await run({ watchlist, dir, date: "a", fetch: pages("<p>$39</p>"), apiKey: "" });
    let sent;
    const claudeFetch = async (_url, init) => { sent = JSON.parse(init.body); return new Response(JSON.stringify({ model: "m1", content: [{ type: "text", text: '{"items":[{"headline":"Price up","importance":"high","evidence":[{"change":"D1","side":"added","quote":"$49"}]},{"headline":"Invented","evidence":[{"change":"D1","quote":"$99"}]}]}' }] })); };
    const r = await run({ watchlist, dir, date: "b", fetch: pages("<p>$49</p>"), claudeFetch, apiKey: "k" });
    assert.match(sent.messages[0].content, /\$49/);
    assert.equal(r.digest.mode, "ai");
    assert.deepEqual(r.digest.items.map((i) => i.headline), ["Price up"]);
    assert.match(r.markdown, /Dropped by the quote check[\s\S]*Invented/);

    const failing = async () => new Response("bad request", { status: 400 });
    const r2 = await run({ watchlist, dir, date: "c", fetch: pages("<p>$59</p>"), claudeFetch: failing, apiKey: "k" });
    assert.equal(r2.digest.mode, "plain");
    assert.match(r2.markdown, /summary step failed \(Claude API 400/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("Claude client retries 429/5xx then succeeds, and does not retry 4xx", async () => {
  let n = 0;
  const f = async () => (++n < 3 ? new Response("busy", { status: 529 }) : new Response(JSON.stringify({ content: [{ type: "text", text: "{\"ok\":true}" }] })));
  const r = await askClaudeJSON({ prompt: "x" }, { fetch: f, apiKey: "k", sleep: async () => {} });
  assert.deepEqual(r.json, { ok: true });
  assert.equal(n, 3);
  let m = 0;
  await assert.rejects(askClaudeJSON({ prompt: "x" }, { fetch: async () => { m++; return new Response("no", { status: 401 }); }, apiKey: "k", sleep: async () => {} }), /401/);
  assert.equal(m, 1);
  await assert.rejects(askClaudeJSON({ prompt: "x" }, { apiKey: "" }), /ANTHROPIC_API_KEY/);
});

test("slack post sends text and surfaces failures", async () => {
  let body;
  await postToSlack({ date: "d", changes: [], items: [] }, { webhook: "https://hooks", fetch: async (_u, i) => { body = JSON.parse(i.body); return new Response("ok"); } });
  assert.match(body.text, /No changes/);
  await assert.rejects(postToSlack({ date: "d", changes: [], items: [] }, { webhook: "w", fetch: async () => new Response("", { status: 403 }) }), /403/);
});
