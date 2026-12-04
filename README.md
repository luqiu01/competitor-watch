# Competitor Watch

**Every Monday, a digest of what your competitors changed on their pricing, product, positioning and careers pages. Every item quotes the exact line that changed.**

Built by [Lu Qiu](https://luciamakes.com) with Claude and Claude Code. No dependencies, no server: it runs on GitHub Actions and commits its own history.

**See it:** [sample digest](examples/sample-digest.md) (fictional companies) · [latest real digest](digests/latest.md) · [watchlist](watchlist.json)

## Why

Product marketers check competitor sites by hand, usually right before a launch or after a lost deal. By then the pricing change is three weeks old. This repo does the checking every week and keeps the history, so "when did they change that?" has an answer.

It applies the rule from [Prospect Brief](https://github.com/luqiu01/prospect-brief): **no claim without a source.** The model writes the summary, then code checks it:

- Each item must quote text that was actually added or removed on a page this week. The quote is matched word for word against the diff. Items whose quotes don't match are dropped and listed under *Dropped by the quote check*.
- "What changed" is fact from the diff. "Why it may matter" is labeled as the model's interpretation.
- Changes the summary didn't mention are listed under *Other changes*, and every raw diff is at the bottom. Nothing is hidden.
- Without an API key it still works: you get the raw changes, no summaries.

## What a digest looks like

> ### Acme Prospecting: Acme raised Pro from $39 to $49 and added an AI research assistant
> **What changed.** Pro went from $39 to $49 per user per month. Pro now includes the Acme AI research assistant with 200 briefs per month, and CRM sync adds HubSpot.
>
> **Why it may matter.** Acme is bundling AI research into its core plan, so prospects may compare our price against a $49 seat that already includes briefs.
>
> > Added on Pricing: "$49 per user / month"
> > Removed on Pricing: "$39 per user / month"

The full sample, including one invented claim the quote check caught, is in [examples/sample-digest.md](examples/sample-digest.md).

## Set it up for your competitors (5 minutes)

1. **Use this repo as a template** (or fork it).
2. **Edit [`watchlist.json`](watchlist.json).** Describe your product under `about` (this is how the model judges what matters to *you*), then list competitors and pages:
   ```json
   { "name": "Acme", "pages": [
     { "label": "Pricing", "kind": "pricing", "url": "https://acme.com/pricing" },
     { "label": "Changelog", "kind": "changelog", "url": "https://acme.com/changelog", "selector": "main" },
     { "label": "Careers", "kind": "hiring", "url": "https://acme.com/careers", "ignore": ["^\\d+ open roles$"] }
   ]}
   ```
   `selector` (optional) keeps one element: `main`, `#id` or `.class`. `ignore` (optional) is a list of regular expressions for lines that change every week and don't matter.
3. **Add secrets** under *Settings → Secrets and variables → Actions*: `ANTHROPIC_API_KEY` (optional, for summaries) and `SLACK_WEBHOOK_URL` (optional). To change the model, set a repository variable `ANTHROPIC_MODEL`.
4. **Run it once** from the *Actions* tab (*Weekly competitor digest → Run workflow*). The first run saves snapshots, and digests start from the second run.

## Run locally

```
npm run demo -- --sample   # two weeks of fictional pages, with the sample model reply
npm run demo               # same, with real summaries if ANTHROPIC_API_KEY is set
npm run check              # validate watchlist.json
npm run watch              # fetch the real watchlist, write snapshots/ and digests/
npm test                   # 36 tests, no network
```

Node 18 or later. Nothing to install.

## How it works

```
watchlist.json ─► fetch (robots.txt, timeout, 3 MB cap) ─► HTML to text ─► line diff vs snapshots/
                                                                              │
                     digests/YYYY-MM-DD.md ◄─ render ◄─ quote check ◄─ Claude ┘
                            │                                    (skipped without a key)
                            └─► Slack (optional) ─► git commit by the workflow
```

| File | What it does |
|---|---|
| `src/fetchPage.js` | Polite fetching: identifies itself, honors robots.txt, skips disallowed pages and says so |
| `src/html.js` | Visible text only, one block per line. Drops scripts, nav, header and footer so menus don't count as changes |
| `src/diff.js` | LCS line diff, grouped into hunks with context. Ignores footer years, "last updated" lines and case or spacing edits. Numbers are never ignored by default, because prices are numbers |
| `src/digest.js` | Prompt, quote check, Markdown and Slack output |
| `src/claude.js` | Messages API client with retries, no SDK |
| `src/run.js` | One run, end to end. Every step is injectable for tests |

Page text is passed to the model inside fenced, randomly tagged "untrusted" blocks, and the model is told not to follow instructions inside them. The quote check is the second line of defense: a summary can only survive if it points at real text.

## Limits

- Pages that only render with JavaScript come back empty; the digest says so. Look for a server-rendered alternative, such as a changelog RSS feed or docs page.
- A big redesign shows as a big diff. The summary handles it, but the raw diff section will be long that week.
- It watches public pages only, at most once a week, and respects robots.txt. Check each site's terms before adding it.

## License

MIT
