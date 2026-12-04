import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRobots, robotsAllows, fetchPage } from "../src/fetchPage.js";

test("robots: our agent group beats *, longest rule wins, Allow wins ties", () => {
  const txt = "User-agent: *\nDisallow: /\n\nUser-agent: competitor-watch\nDisallow: /private\nAllow: /private/pricing\n";
  const rules = parseRobots(txt);
  assert.equal(robotsAllows(rules, "/pricing"), true);
  assert.equal(robotsAllows(rules, "/private/x"), false);
  assert.equal(robotsAllows(rules, "/private/pricing"), true);
});

test("robots: falls back to * and supports wildcards and $", () => {
  const rules = parseRobots("User-agent: *\nDisallow: /*.pdf$\nDisallow:\n");
  assert.equal(robotsAllows(rules, "/a.pdf"), false);
  assert.equal(robotsAllows(rules, "/a.pdf?x=1"), true);
  assert.equal(robotsAllows(rules, "/pricing"), true);
});

test("robots: consecutive user-agent lines share a group", () => {
  const rules = parseRobots("User-agent: foo\nUser-agent: competitor-watch\nDisallow: /x\n");
  assert.equal(robotsAllows(rules, "/x"), false);
});

const respond = (map) => async (url) => {
  const v = map[url];
  if (v === undefined) return new Response("", { status: 404 });
  if (v instanceof Error) throw v;
  return new Response(v, { headers: { "content-type": url.endsWith(".txt") ? "text/plain" : "text/html" } });
};

test("fetchPage skips pages robots.txt disallows", async () => {
  const f = respond({ "https://a.example/robots.txt": "User-agent: *\nDisallow: /pricing", "https://a.example/pricing": "<p>x</p>" });
  const r = await fetchPage({ url: "https://a.example/pricing" }, { fetch: f });
  assert.equal(r.ok, false);
  assert.match(r.error, /robots/);
});

test("fetchPage returns text, reports HTTP errors and empty pages", async () => {
  const f = respond({ "https://a.example/p": "<main><p>Hi</p></main>", "https://a.example/js": "<div id=root></div>" });
  assert.deepEqual(await fetchPage({ url: "https://a.example/p" }, { fetch: f }), { ok: true, status: 200, text: "Hi" });
  assert.equal((await fetchPage({ url: "https://a.example/none" }, { fetch: f })).error, "HTTP 404");
  assert.match((await fetchPage({ url: "https://a.example/js" }, { fetch: f })).error, /JavaScript/);
  assert.match((await fetchPage({ url: "ftp://a.example/x" }, { fetch: f })).error, /http/);
});

test("fetchPage reports network failures", async () => {
  const f = respond({ "https://a.example/p": new Error("ECONNRESET") });
  assert.match((await fetchPage({ url: "https://a.example/p" }, { fetch: f })).error, /ECONNRESET/);
});
