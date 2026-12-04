# Competitor digest, 2026-12-04

8 changes across 2 competitors. 0 pages unchanged.
Summaries by sample reply (examples/model-reply.json). Every item quotes the page change it is based on; "Why it may matter" is the model's interpretation, not a fact.

## High importance

### Acme Prospecting: Acme raised Pro from $39 to $49 and added an AI research assistant

*packaging*

**What changed.** Pro went from $39 to $49 per user per month. Pro now includes the Acme AI research assistant with 200 briefs per month, and CRM sync adds HubSpot.

**Why it may matter.** Acme is bundling AI research into its core plan, so prospects may compare our price against a $49 seat that already includes briefs. The HubSpot sync removes one of our differences for HubSpot teams.

> Added on [Pricing](https://acme.example/pricing): "$49 per user / month"
>
> Removed on [Pricing](https://acme.example/pricing): "$39 per user / month"
>
> Added on [Pricing](https://acme.example/pricing): "Acme AI research assistant (200 briefs per month)"

### Acme Prospecting: Acme launched Acme AI with cited research briefs

*product*

**What changed.** The changelog announces Acme AI on December 2: one-click account research where every brief cites its sources. It is limited to Pro and Enterprise.

**Why it may matter.** "Every brief cites its sources" is close to our own core message. We may need proof of how our quote checking goes further than a link list.

> Added on [Changelog](https://acme.example/changelog): "Every brief cites its sources."
>
> Added on [Changelog](https://acme.example/changelog): "Available on Pro and Enterprise."

### Brightlead: Brightlead repositioned from contact database to AI sales agent

*positioning*

**What changed.** The homepage headline changed from a contact database for SDR teams to an AI sales agent that books meetings, finds accounts, writes emails and follows up.

**Why it may matter.** Brightlead now pitches replacing SDR work rather than supporting it. That could open a contrast for us around human approval before anything is sent.

> Removed on [Home](https://brightlead.example/): "The contact database for SDR teams"
>
> Added on [Home](https://brightlead.example/): "The AI sales agent that books meetings while you sleep"

## Medium importance

### Brightlead: Brightlead is hiring for AI research and enterprise sales

*hiring*

**What changed.** Three new roles: Head of AI Research, Machine Learning Engineer for LLM agents, and an Enterprise Account Executive in New York.

**Why it may matter.** The hires back up the agent repositioning and suggest a move upmarket.

> Added on [Careers](https://brightlead.example/careers): "Head of AI Research (Remote)"
>
> Added on [Careers](https://brightlead.example/careers): "Account Executive, Enterprise (New York)"

## Low importance

### Acme Prospecting: Acme halved free Starter lookups

*packaging*

**What changed.** Starter now includes 25 company lookups per month, down from 50.

**Why it may matter.** A tighter free tier may push more trial users to compare paid options.

> Added on [Pricing](https://acme.example/pricing): "25 company lookups per month"

## Other changes

Changes the summary did not cite, so nothing is hidden:

- Acme Prospecting, [Pricing](https://acme.example/pricing): 1 added, 1 removed (D3)
- Brightlead, [Home](https://brightlead.example/): 1 added, 1 removed (D7)

## Dropped by the quote check

The model wrote these, but their quotes did not match the page changes, so they were left out:

- Brightlead says it doubled its customer count

## Raw diffs

<details><summary>D1 · Acme Prospecting · Pricing</summary>

```diff
  Starter
  $0 per user / month
- 50 company lookups per month
+ 25 company lookups per month
  Chrome extension
  Pro
```

</details>

<details><summary>D2 · Acme Prospecting · Pricing</summary>

```diff
  Chrome extension
  Pro
- $39 per user / month
+ $49 per user / month
  1,000 company lookups per month
```

</details>

<details><summary>D3 · Acme Prospecting · Pricing</summary>

```diff
  1,000 company lookups per month
- CRM sync with Salesforce
+ CRM sync with Salesforce and HubSpot
  Email sequences
```

</details>

<details><summary>D4 · Acme Prospecting · Pricing</summary>

```diff
  Email sequences
+ Acme AI research assistant (200 briefs per month)
  Enterprise
  Contact sales
```

</details>

<details><summary>D5 · Acme Prospecting · Changelog</summary>

```diff
  Changelog
+ December 2
+ Introducing Acme AI: research any account in one click. Every brief cites its sources.
+ Available on Pro and Enterprise.
  November 12
  Faster CSV export for lists over 10,000 rows.
```

</details>

<details><summary>D6 · Brightlead · Home</summary>

```diff
- The contact database for SDR teams
+ The AI sales agent that books meetings while you sleep
+ Brightlead finds the right accounts, writes the emails and follows up for you.
  Find verified emails and direct dials for 200 million professionals.
```

</details>

<details><summary>D7 · Brightlead · Home</summary>

```diff
  Find verified emails and direct dials for 200 million professionals.
- Trusted by 3,000 sales teams.
+ Trusted by 3,500 sales teams.
```

</details>

<details><summary>D8 · Brightlead · Careers</summary>

```diff
  Careers
  Account Executive, Mid-Market (Remote, US)
+ Account Executive, Enterprise (New York)
+ Head of AI Research (Remote)
+ Machine Learning Engineer, LLM Agents (Toronto)
  Senior Backend Engineer (Toronto)
```

</details>
