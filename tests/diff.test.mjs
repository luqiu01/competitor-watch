import { test } from "node:test";
import assert from "node:assert/strict";
import { diffLines, hunks } from "../src/diff.js";

test("diffLines finds inserts, deletes and keeps order", () => {
  const d = diffLines("a\nb\nc", "a\nx\nc\nd");
  assert.deepEqual(d.map((x) => x.op + x.line), ["=a", "-b", "+x", "=c", "+d"]);
});

test("empty old text is all additions", () => {
  assert.deepEqual(diffLines("", "a\nb").map((x) => x.op), ["+", "+"]);
});

test("hunks group changes with context", () => {
  const h = hunks("Pro\n$39\nSeats\nA\nB\nC\nD\nEnd", "Pro\n$49\nSeats\nA\nB\nC\nD\nEnd\nNew");
  assert.equal(h.length, 2);
  assert.deepEqual(h[0], { removed: ["$39"], added: ["$49"], before: ["Pro"], after: ["Seats", "A"] });
  assert.deepEqual(h[1].added, ["New"]);
  assert.deepEqual(h[1].before, ["D", "End"]);
});

test("copyright years and case/spacing edits are noise", () => {
  assert.deepEqual(hunks("Hello world\n© 2025 Acme", "hello  World\n© 2026 Acme"), []);
});

test("custom ignore patterns", () => {
  assert.deepEqual(hunks("Jobs: 12 open", "Jobs: 14 open", { ignore: ["^Jobs: \\d+ open$"] }), []);
});

test("numbers are not noise by default (prices matter)", () => {
  assert.equal(hunks("$39", "$49").length, 1);
});

test("refuses absurdly large diffs instead of hanging", () => {
  const a = Array.from({ length: 6000 }, (_, i) => "a" + i).join("\n");
  const b = Array.from({ length: 6000 }, (_, i) => "b" + i).join("\n");
  assert.throws(() => diffLines(a, b), /too much/);
});
