import { test } from "node:test";
import assert from "node:assert/strict";
import { htmlToText, decodeEntities, pick } from "../src/html.js";

test("drops scripts, styles, nav and footer; keeps visible text one block per line", () => {
  const html = `<html><head><title>x</title><style>.a{}</style></head><body><nav>Menu</nav><main><h1>Pricing</h1><p>Pro <b>$49</b> / month</p><script>var a=1</script></main><footer>&copy; 2026</footer></body></html>`;
  assert.equal(htmlToText(html), "Pricing\nPro $49 / month");
});

test("keepLayout keeps nav and footer", () => {
  assert.match(htmlToText("<nav>Menu</nav><p>Body</p>", { keepLayout: true }), /Menu/);
});

test("decodes named and numeric entities", () => {
  assert.equal(decodeEntities("Tom&apos;s &amp; &#8364;5 &#x2014; &bogus;"), "Tom's & €5 — &bogus;");
});

test("collapses repeated adjacent lines", () => {
  assert.equal(htmlToText("<p>Same</p><p>Same</p><p>Other</p>"), "Same\nOther");
});

test("selector keeps only the matching element, nested tags included", () => {
  const html = `<div id="a"><p>skip</p></div><div id="plans"><div><p>Pro</p></div><p>$49</p></div><p>after</p>`;
  assert.equal(htmlToText(html, { selector: "#plans" }), "Pro\n$49");
  assert.equal(htmlToText(html, { selector: ".missing" }), "skip\nPro\n$49\nafter");
  assert.equal(pick("<main class='x y'>in</main>", ".y"), "in");
});
