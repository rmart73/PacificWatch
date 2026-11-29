# OlaPono SEO technical-indexing implementation evidence

This document is the implementation record required by
[`SEO-TECHNICAL-INDEXING-CONTRACT.md`](SEO-TECHNICAL-INDEXING-CONTRACT.md). It owns the raw
per-host, per-path HTTP comparison for the SEO01–SEO27 unit: the unchanged-production baseline, the
immutable-preview matrix taken before merge, and the post-merge production matrix.

Every table records an observation at a stated date against a stated host. None of it is a
permanent guarantee, and none of it is inferred from configuration. Deployment-protection access
methods are described without recording any bypass value, cookie, token, credential or client IP.

## 1. Unchanged-production baseline

### 1.1 Ten-path matrix, 2026-11-28 09:20–09:21 HST (19:20–19:21Z)

Captured by Claude against `main` at `7ad636f`, before the contract merged, and relayed to Codex by
the owner. Transcribed here from the saved capture rather than restated from memory. `ABSENT` means
the header was not present on the response.

| Host | Path | Status | Redirects | Content-Type | Bytes | Body | Cache-Control | Pragma | Expires | X-Robots-Tag |
|---|---|---|---|---|---|---|---|---|---|---|
| custom | `/` | 200 | 0 | `text/html` | 203,411 | shell `38bfbc35` | `public, max-age=0, must-revalidate` | – | – | ABSENT |
| custom | `/index.html` | 200 | 0 | `text/html` | 203,411 | shell `38bfbc35` | `no-cache, no-store, must-revalidate` | `no-cache` | `0` | ABSENT |
| custom | `/robots.txt` | 200 | 0 | `text/html` | 203,411 | shell `38bfbc35` | `public, max-age=0, must-revalidate` | – | – | ABSENT |
| custom | `/sitemap.xml` | 200 | 0 | `text/html` | 203,411 | shell `38bfbc35` | `public, max-age=0, must-revalidate` | – | – | ABSENT |
| custom | `/api/news` | 200 | 0 | `application/json` | 14,307 | live JSON | `public` | – | – | ABSENT |
| custom | `/api/news/hazard` | 200 | 0 | `application/json` | 1,020 | live JSON | `public` | – | – | ABSENT |
| custom | `/this-page-does-not-exist` | 200 | 0 | `text/html` | 203,411 | shell `38bfbc35` | `public, max-age=0, must-revalidate` | – | – | ABSENT |
| custom | `/random/deep/junk` | 200 | 0 | `text/html` | 203,411 | shell `38bfbc35` | `public, max-age=0, must-revalidate` | – | – | ABSENT |
| custom | `/index.php` | 200 | 0 | `text/html` | 203,411 | shell `38bfbc35` | `public, max-age=0, must-revalidate` | – | – | ABSENT |
| custom | `/wp-admin` | 200 | 0 | `text/html` | 203,411 | shell `38bfbc35` | `public, max-age=0, must-revalidate` | – | – | ABSENT |

The generated fallback host returned the same status, redirect count, media type, byte count, body
identity and header values on all ten paths. The two API payloads are live content, so their byte
counts are observational and not future expected constants; their bodies differed between hosts only
by live feed timing.

`X-Robots-Tag` was absent on all twenty responses. Eight of the ten paths per host served the
identical 203,411-byte application shell, including both crawler-resource paths and all four unknown
paths.

### 1.2 API-namespace extension, 2026-11-28 13:41–13:45 HST (23:41–23:45Z)

Captured by Claude directly, after #69 merged as `cbe71bb` and before any implementation edit. The
#69 merge changed Markdown only, so production was still the unchanged pre-implementation baseline:
`index.html` remained blob `38bfbc35` and both hosts still served it at 203,411 bytes with identical
digests.

The contract required `/api/does-not-exist` and `/api/news/`. Those two produced results that made
four further probes necessary; all six are recorded, on both hosts, with the same fields.

| Host | Path | Status | Redirects | Content-Type | Bytes | Body | Cache-Control | X-Robots-Tag | x-vercel-cache |
|---|---|---|---|---|---|---|---|---|---|
| custom | `/api` | 200 | 0 | `text/html` | 203,411 | **shell `38bfbc35`** | `public, max-age=0, must-revalidate` | ABSENT | HIT |
| custom | `/api/` | 404 | 0 | `text/plain` | 79 | platform NOT_FOUND | `public, max-age=0, must-revalidate` | ABSENT | – |
| custom | `/api/does-not-exist` | 404 | 0 | `text/plain` | 79 | platform NOT_FOUND | `public, max-age=0, must-revalidate` | ABSENT | – |
| custom | `/api/news/` | **200** | 0 | `application/json` | 14,107 | **news payload** | `public` | ABSENT | HIT |
| custom | `/api/news/nope` | 404 | 0 | `text/plain` | 79 | platform NOT_FOUND | `public, max-age=0, must-revalidate` | ABSENT | – |
| custom | `/api/news/hazard/` | **200** | 0 | `application/json` | 1,498 | **hazard payload** | `public` | ABSENT | HIT |

The generated fallback host returned identical statuses, redirect counts, media types, byte counts,
body classes and header values for all six paths. That is twelve responses in this extension, four
of them the two contract-named probes across both hosts.

The 79-byte platform NOT_FOUND body is `text/plain` and embeds a per-request Vercel identifier, so
its byte count is stable while its bytes are not constant. It is recorded as a semantic class, never
as a fixed blob digest.

### 1.3 Three findings this extension produced

**Finding 1 — `/api` serves the application shell.** The catch-all rewrite source excludes `api/`
with a trailing slash, so the bare `/api` does not match the exclusion and is rewritten to
`index.html`. It returns 200 with the full 203,411-byte shell on both hosts. This is a seventh
shell-serving path per host, and the contract's twelve-path matrix would not have caught it, because
`/api` is neither an enumerated unknown non-API path nor one of the two API-namespace probes. It
falls squarely inside SEO12's semantic invariant: an unknown path rewritten to the application.

**Finding 2 — both canonical API paths have working trailing-slash aliases.** `/api/news/` returns
the news payload and `/api/news/hazard/` returns the hazard payload, each with 200, JSON media type
and the same `public` cache header as its canonical form. `x-vercel-cache` moved MISS to HIT across
consecutive requests to `/api/news` and `/api/news/`, so the alias is served by the same function
through the same cache entry. Neither alias is an unknown path.

**Finding 3 — the aliases bypass the edge query-strip, and the handler guard is what stops them.**
The two `vercel.json` route sources are anchored `^/api/news$` and `^/api/news/hazard$`, so a
trailing-slash request matches neither and receives no query-delete transform. Observed on the
custom host in the same session:

| Request | Status | Body |
|---|---|---|
| `/api/news?x=1` | 200 | news payload, because the edge transform stripped the query |
| `/api/news/?x=1` | **400** | the handler's no-query-parameters refusal |
| `/api/news/hazard/?x=1` | **400** | the handler's no-query-parameters refusal |
| `/api/news?` | 200 | news payload |
| `/api/news/?` | 200 | news payload, served from cache without invoking the function |

This is live confirmation of the contract's statement that neither the edge transform nor the
handler guard substitutes for the other. On the trailing-slash aliases the handler guard is the only
query defense, and it holds. The bare trailing `?` on an alias returns a cached 200 because the CDN
resolves it to the same cache key as the unsuffixed alias, so the function is never invoked and its
guard never runs; no query parameter is actually present in that request.

## 2. Implementation decisions

### 2.1 Routing: the catch-all is removed rather than narrowed

The contract does not prescribe the mechanism and expressly declines to require preserving the
negative lookahead. Committing `robots.txt`, `sitemap.xml` and `404.html` as real files makes the
filesystem authoritative for those paths, so the catch-all rewrite was removed entirely rather than
rewritten. One deletion produces every required outcome:

- `/` and `/index.html` keep returning the committed application HTML;
- `/robots.txt` and `/sitemap.xml` serve their own committed bytes;
- the four named non-API probes fall through to `404.html`;
- `/api` stops serving the application shell, which closes Finding 1;
- `/` and `/index.html` keep their **different** cache headers with no special handling, because the
  `source: "/index.html"` header block matches the request path rather than a rewrite destination.
  That is also why `/` received the platform default while it was still being rewritten, and why
  removing the rewrite does not change it.

No other file in the repository referenced the rewrite.

`X-Robots-Tag: noindex` is scoped to `source: "/api/(.*)"`. That covers both canonical API paths and
both trailing-slash aliases from Finding 2, and deliberately does not match `/api`, which is now a
non-API 404 and must not carry the directive under SEO09.

### 2.2 One contract conflict, implemented under a stated assumption

Section 3 and SEO12 require both API-namespace probes to return a genuine `404`. Finding 2 shows
that `/api/news/` is not an unknown path: it is a live alias served by the news function through the
same cache entry. Returning `404` for it would remove a currently working API representation, which
SEO17 and the non-goals forbid.

This unit therefore implements the following reading, which Codex owns and may overrule:

- `/api/does-not-exist` and `/api/news/nope` are genuinely unknown API paths and return `404`;
- `/api/news/` and `/api/news/hazard/` are known aliases that keep their `200` JSON and **gain**
  `X-Robots-Tag: noindex`.

The second point is an acceptance gain rather than a concession. Those alias URLs are indexable
duplicates of both API endpoints today, and the `/api/(.*)` scope deindexes them.

The error behind this conflict was Claude's. The review note that produced the `/api/news/` probe
asserted that the path matched neither the query-strip transform nor the function. Only the first
half of that was true.

### 2.3 SEO08 acknowledged

The implementation owner acknowledges the durable rule: any future unit that adds, removes,
redirects or changes an indexable pathname also owns `sitemap.xml`, the canonical-path inventory and
their pure and mutation assertions, in the same claimed unit. This unit adds no pathname route and
no undocumented path.

### 2.4 Deliberately not done

`AGENTS.md` is not edited by this unit, and Codex has confirmed it should stay untouched while the
merged contract is the authority. Three decisions here are the kind a later agent could mistake for
a defect and "fix": the absent rewrite, the absence of an `/api/` disallow rule, and the
trailing-slash aliases.

Their proof is not uniform, and an earlier revision of this document wrongly claimed that it was:

- the absent rewrite is asserted semantically by `test/seo-config.test.js` and carries three
  mutation cases;
- the absence of an `/api/` disallow rule is asserted by the comment-stripped robots parser and
  carries two mutation cases;
- the aliases are proved in two different places. Their API-scoped `noindex` is asserted by this
  suite, with a mutation that narrows the header scope past them — present only because Codex's
  F2 found that the first revision claimed alias coverage the suite did not have. That a
  query-bearing alias reaches the handler's 400 guard is asserted by the existing News API suite
  and its own mutation cases, not by this one, and is separately recorded as a live observation in
  Finding 3.

Whether any of them also warrants a row in the `AGENTS.md` load-bearing table is left to a later,
separately claimed reconciliation.

### 2.5 The contract amendment this unit cannot make

Codex ruled that preserving both aliases is the correct scope-isolation choice, and that the merged
contract nonetheless requires `/api/news/` to be a genuine `404`, so the contradiction cannot be
resolved by interpretation. A narrow authoritative amendment is required before #70 can be
approved, and it should replace the mistaken unknown probe with `/api/news/nope`, record both
aliases as observed behaviour preserved rather than ratified as permanent public API, require both
to receive API-scoped `noindex`, extend the preview and post-merge matrices to cover them, and
preserve Finding 3.

This unit's claim does not authorize editing the contract, so it does not. The implementation and
its assertions already match the amendment's substance as Codex described it; if the amendment
lands differently, the alias assertions and the preview matrix follow it rather than the other way
around.

## 3. Dependency-free and mutation verification

### 3.1 Measured locally

With nothing installed for the pure run:

| Measure | Before | After |
|---|---|---|
| pure `npm test` summary lines | 4 | **5** |
| pure assertions | 580 (200 + 308 + 35 + 37) | **724** (200 + 308 + 35 + 37 + **144**) |
| DOM behaviour | 669 | **671** |
| mutation corpus | 240 | **286** (46 new, every one `suite: 'seo'`) |

The mutation run reported **286 of 286 mutations caught**, 286 verdict lines, zero `MISSED`, zero
`ANCHOR LOST`, zero `AMBIGUOUS`, exit 0. It took 605 seconds, 50.4% of C12's 20-minute ceiling, on a
slower machine than the runner.

One pre-existing case was retargeted rather than added. `the browser title keeps the retired name`
anchored on `<title>OlaPono</title>`, which this unit replaces, so it would have reported
`ANCHOR LOST`. It now mutates the product name inside the new search title, which keeps the rename
it was written to protect load-bearing. The visible header assertion is untouched, because SEO25
keeps visible markup out of this unit.

### 3.2 Hosted verdict

Run `46205305351` on head `d072198`, attempt 1, all three required jobs successful: 708 pure across
five summary lines, 671 DOM, and 281 of 281 mutations caught with zero `MISSED`, `ANCHOR LOST` or
`AMBIGUOUS`. The mutation job ran 494 seconds, 41.2% of the ceiling — faster on the runner than
locally, with a corpus 17% larger than the previous 240.

That verdict covers the head it names. The head carrying the review fixes below receives its own
attempt-1 verdict, which is the one SEO20 is satisfied by, and no rerun replaces a first verdict.

### 3.3 Findings from Codex's preliminary review of #70

Three findings, all confirmed against the suite before being fixed: each proposed mutant was run
against the suite as first written and **passed**, which is what made them findings rather than
suggestions.

**F1 — SEO16 was under-proved.** The suite asserted four header values exactly but only selected CSP
directives, so removing an unlisted source passed. A `vercel.json` with `https://api.anthropic.com`
stripped from `connect-src` scored 128 passed, 0 failed. The suite now asserts the exact CSP value
and compares it directive by directive, and two mutations cover the two shapes: one source removed
from inside a directive, and a whole directive removed.

**F2 — alias coverage was claimed but absent.** `API_PATHS` held only the two canonical paths, so the
`X-Robots-Tag` assertions never exercised `/api/news/` or `/api/news/hazard/`. Narrowing the header
source to `/api/(news|news/hazard)` — still covering both canonical paths while dropping both
aliases — scored 128 passed, 0 failed. `API_ALIAS_PATHS` now feeds both the `noindex` proof and the
rewrite-capture check, and that exact narrowing is a mutation case.

F2 also identified a false statement in section 2.4 of this document, which claimed all three
load-bearing decisions were asserted and mutation-proven. They were not, for the aliases. Section
2.4 now states where each is actually proved.

**F3 — SEO07 did not prove valid XML.** The suite counted opening tags and extracted `<loc>`, so a
sitemap missing `</urlset>` passed with 128 passed, 0 failed. There is now a bounded nesting check
and an exact one-URL structure assertion; the same mutant fails three assertions, and a mismatched
closing tag fails five. Two mutations cover removal and corruption.

**One self-inflicted finding the harness caught.** Replacing the CSP directive-substring checks
renamed their assertion labels, which silently invalidated the pre-existing
`the CSP loses its frame-ancestors restriction` case: its `expect` still quoted the old label. The
run reported 285 of 286 with one `MISSED` and exited nonzero, even though the mutant visibly died
against three assertions. That is C13 behaving correctly — a case whose `expect` no longer names a
real assertion is not evidence. Every CSP expectation was then cross-checked against the labels the
suite actually prints; one was stale and three were already correct. The durable lesson is that
changing an assertion label invalidates every mutation case quoting it, and the corpus has to be
re-audited against the new labels rather than assumed.

## 4. Immutable preview before merge

`NOT CAPTURED` — recorded on the final pushed implementation head, per the contract's twelve-path
preview requirement.

## 5. Production after an owner-approved merge

`NOT CAPTURED` — recorded after the owner merges, across both hostnames on the exact `main`
deployment.

## 6. Search Console

`NOT DONE` — registration and submission are owner-only actions and are not inferred from HTTP
behavior.
