// Line diff between two snapshots, grouped into hunks, with noise filtering.

export const DEFAULT_IGNORE = [
  /^(©|\(c\)|copyright\b)/i, // footer years
  /^(last )?updated( on)?:? /i, // "Last updated: ..."
  /^\d+ (min|minute)s? read$/i,
];

const norm = (l) => l.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Longest-common-subsequence diff over lines. Common prefix and suffix are trimmed first,
 * so the quadratic part only runs over the region that changed.
 * @returns {{op: "=" | "-" | "+", line: string}[]}
 */
export function diffLines(a, b) {
  const A = a.split("\n"), B = b.split("\n");
  if (a === "") A.length = 0;
  if (b === "") B.length = 0;
  let pre = 0;
  while (pre < A.length && pre < B.length && A[pre] === B[pre]) pre++;
  let suf = 0;
  while (suf < A.length - pre && suf < B.length - pre && A[A.length - 1 - suf] === B[B.length - 1 - suf]) suf++;
  const a2 = A.slice(pre, A.length - suf), b2 = B.slice(pre, B.length - suf);
  const n = a2.length, m = b2.length;
  if (n * m > 25_000_000) throw new Error(`Page changed too much to diff (${n} x ${m} lines). Narrow it with a selector.`);
  const L = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a2[i] === b2[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = A.slice(0, pre).map((line) => ({ op: "=", line }));
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a2[i] === b2[j]) { out.push({ op: "=", line: a2[i] }); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) out.push({ op: "-", line: a2[i++] });
    else out.push({ op: "+", line: b2[j++] });
  }
  while (i < n) out.push({ op: "-", line: a2[i++] });
  while (j < m) out.push({ op: "+", line: b2[j++] });
  for (const line of A.slice(A.length - suf)) out.push({ op: "=", line });
  return out;
}

/**
 * Group a diff into hunks of consecutive changes, with up to `context` unchanged lines either side.
 * Lines matching an ignore pattern, and pure whitespace/case edits, are dropped.
 * @returns {{removed: string[], added: string[], before: string[], after: string[]}[]}
 */
export function hunks(oldText, newText, { ignore = [], context = 2 } = {}) {
  const patterns = [...DEFAULT_IGNORE, ...ignore.map((p) => (p instanceof RegExp ? p : new RegExp(p, "i")))];
  const noisy = (l) => patterns.some((p) => p.test(l));
  const d = diffLines(oldText, newText);
  const out = [];
  let cur = null;
  d.forEach((x, idx) => {
    if (x.op === "=") { if (cur) { out.push(cur); cur = null; } return; }
    if (!cur) {
      const before = [];
      for (let k = idx - 1; k >= 0 && before.length < context && d[k].op === "="; k--) before.unshift(d[k].line);
      cur = { removed: [], added: [], before, after: [], end: idx };
    }
    (x.op === "-" ? cur.removed : cur.added).push(x.line);
    cur.end = idx;
  });
  if (cur) out.push(cur);
  for (const h of out) {
    for (let k = h.end + 1; k < d.length && h.after.length < context && d[k].op === "="; k++) h.after.push(d[k].line);
    delete h.end;
    h.removed = h.removed.filter((l) => !noisy(l));
    h.added = h.added.filter((l) => !noisy(l));
    // Drop lines that only moved or changed case/spacing within the hunk.
    const r = new Set(h.removed.map(norm)), a = new Set(h.added.map(norm));
    h.removed = h.removed.filter((l) => !a.has(norm(l)));
    h.added = h.added.filter((l) => !r.has(norm(l)));
  }
  return out.filter((h) => h.removed.length || h.added.length);
}
