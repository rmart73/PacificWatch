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
shell-serving path per host. Neither the contract's original twelve-path matrix nor the amended
fourteen-path matrix enumerates it, because `/api` is neither an enumerated unknown non-API path
nor one of the two API-namespace probes. It falls squarely inside SEO12's semantic invariant: an
unknown path rewritten to the application.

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

### 2.2 One contract conflict, resolved by amendment

Section 3 and SEO12 of the contract as merged in #69 required both API-namespace probes to return a
genuine `404`. Finding 2 showed that `/api/news/` is not an unknown path: it is a live alias served
by the news function through the same cache entry. Returning `404` for it would have removed a
working API representation, which decision 8 and the non-goals forbid.

The implementation could not resolve that by interpretation, and said so rather than quietly
choosing a reading. Codex ruled that the authority had to change, the owner authorized a narrow
amendment, and it merged as **#71 in `a7a1a7a`**. The contract is now authoritative at
**SEO01–SEO27**, with:

- `/api/news/nope` as the second unknown API-namespace probe;
- decision 3.1 recording both aliases as observed `200` JSON behavior **preserved, not ratified** as
  permanent public API;
- both aliases required to carry API-scoped `noindex`;
- SEO27 giving alias preservation its own acceptance identity; and
- a fourteen-path preview surface and twenty-eight-response post-merge matrix.

The error behind the conflict was Claude's. A review note asserted that `/api/news/` matched neither
the query-strip transform nor the function; only the first half was true, and Codex adopted a sound
requirement from that wrong premise. The amended contract records that attribution rather than
silently correcting itself, because the pre-implementation capture requirement is what caught it and
that is worth leaving legible.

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

### 2.5 The amendment this unit did not make itself

The amendment above was deliberately **not** made on the implementation branch. This unit's claim
did not authorize editing the contract, and Codex was explicit that the correction needed its own
claim and the owner's authorization. It was claimed separately on
`claude/seo-contract-amendment`, reviewed read-only and clean, and merged as #71 before this branch
rebased onto it.

That sequencing also kept the evidence honest: Codex corrected an earlier plan to capture a
"nominal final" preview matrix before the amendment, on the grounds that the authoritative surface
was about to change from twelve paths to fourteen. The matrix in section 4 was taken only after the
amendment merged and this branch rebased.

`AGENTS.md` remains untouched by both units, as Codex directed. Whether the absent rewrite, the
crawlable API namespace and the alias behavior warrant rows in its load-bearing table is left to a
later, separately claimed reconciliation.

## 3. Dependency-free and mutation verification

### 3.1 Measured locally

With nothing installed for the pure run:

| Measure | Before | After |
|---|---|---|
| pure `npm test` summary lines | 4 | **5** |
| pure assertions | 580 (200 + 308 + 35 + 37) | **725** (200 + 308 + 35 + 37 + **145**) |
| DOM behaviour | 669 | **671** |
| mutation corpus | 240 | **289** (49 new, every one `suite: 'seo'`) |

The mutation run reported **289 of 289 mutations caught**, 289 verdict lines, zero `MISSED`, zero
`ANCHOR LOST`, zero `AMBIGUOUS`, exit 0. Local wall-clock time is not quoted here, because the
authoritative measurement against C12's ceiling is the CI mutation job on the runner rather than any
figure from a developer machine.

The three conflicting-directive cases added for F1 and its extension discriminate separately, which
is the whole point of having three rather than one. The appended second entry fails three assertions
— cardinality, the `noindex` requirement and the conflict check. A second directive inside one value
fails **exactly one**, the conflict check, because a single value keeps the cardinality legal.
`noindex, indexifembedded` fails exactly that same one, and it is the case that proves the
inspection compares whole tokens: a regex for the standalone token `index` cannot match inside
`indexifembedded`, which is how the substring form of the check let it through.


One pre-existing case was retargeted rather than added. `the browser title keeps the retired name`
anchored on `<title>OlaPono</title>`, which this unit replaces, so it would have reported
`ANCHOR LOST`. It now mutates the product name inside the new search title, which keeps the rename
it was written to protect load-bearing. The visible header assertion is untouched, because SEO25
keeps visible markup out of this unit.

### 3.2 Hosted verdicts

Each head took exactly one attempt-1 verdict, and no rerun replaced a first verdict.

| Head | Run | Verdict |
|---|---|---|
| `d072198` first complete implementation | `46205305351` | attempt 1, all three jobs: 708 pure / 671 DOM / 281 of 281, mutation job 494s (41.2% of ceiling) |
| `e40980d` review fixes | `46210804002` | attempt 1, all three jobs: 724 pure / 671 DOM / 286 of 286, mutation job 496s (41.3%) |
| `a6a2c47` rebased onto the amended contract | `46213643447` | attempt 1, all three jobs: **724 pure across five summary lines / 671 DOM / 286 of 286 mutations**, mutation job 512s (42.7%) |
| `5e3fb51` amended preview record and reproduction | `46227242473` | attempt 1, all three jobs: **724 pure across five summary lines / 671 DOM / 286 of 286 mutations**, mutation job 498s (41.5%) |

Each head in that table took one attempt-1 verdict and none was superseded by a rerun. `5e3fb51` was
the head SEO20 was satisfied by until Codex's final review required the F1 test repair, which moved
the head again.

**The review-repair head's own verdict is not in this table, and cannot be.** A commit cannot
contain its own run identifier, so recording it here would either be a guess or force an empty
follow-up commit whose only purpose is to name the previous one. It is reported in #70's body and in
the reproduction comment instead, and the rule is the one SEO20 already implies: the final head takes
exactly one attempt-1 verdict, and if any later commit supersedes it, that later head takes its own.

For completeness, the two merges this unit closed forward also passed on exact `main`: #69 as
`cbe71bb` on run `46192081412`, and #71 as `a7a1a7a` on run `46212792760`. The latter measured
`main`'s untouched baseline of 580 pure across four summary lines, 669 DOM and 240 of 240 mutations,
which is itself the proof that a documentation-only amendment changed nothing executable.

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

### 3.4 Findings from Codex's final review of #70

Three findings. One was a real hole in the test authority; two were defects in this record and the
PR body rather than in the implementation. Codex found no implementation-behaviour defect in the
canonical metadata, crawler resources, 404 routing, alias preservation, API-only header
configuration, security headers or query-strip preservation.

**F1 — the conflicting-directive assertion did not inspect conflicting directives.** The check
selected the *first* `X-Robots-Tag` entry in the block with `.find(...)` and then tested that one
value twice. A block with two entries, `noindex` followed by `index`, therefore satisfied both
checks: the first value passes the `noindex` test and passes the conflict test, and the second
entry is never read. Decision 6 forbids `noindex` being weakened by a conflicting value, so that
decision was not load-bearing under SEO19.

Confirmed before fixing, in the same way as every finding in 3.3. The mutant `vercel.json` with the
second entry appended scored **144 passed, 0 failed** against the suite as it stood at `5e3fb51`.
The suite now collects every `X-Robots-Tag` value in the block, asserts the permitted cardinality
of exactly one, requires *every* value to direct `noindex`, and tests the complete set for a
conflicting indexable directive. The same mutant now fails three assertions — cardinality, the
`noindex` requirement and the conflict check.

Two mutations were added here, because a single-value lookup fails on only one of the two spellings
reachable at the time: a second header entry, and a second directive inside one value. The first is
the mutant above; the second sets the value to `noindex, index`, which keeps the cardinality legal
and is caught by the conflict check alone. A third spelling, `noindex, indexifembedded`, survived
even this repair and was found by the confirmation pass recorded in section 3.5 — the regex form of
the check could not see it.

Repairing the `noindex` assertion's label also required updating the `expect` of the pre-existing
`the noindex directive is weakened to an indexable value` case, which quoted the old label. That is
the lesson from 3.3 applied prospectively instead of being rediscovered by a `MISSED`.

**F2 — this record named the wrong head, in two places.** Section 4.3's table heading said
`Blob at a6a2c47`, the superseded pre-amendment head, while section 4.1 correctly recorded the
capture as taken on `fd0c257`. The subsection contradicted its own capture section. Re-deriving
every hash to fix the heading then surfaced a second instance Codex had not flagged: the test-file
list also carried `a6a2c47`'s `seo-config.test.js` blob, `0e91f259…`, where `fd0c257` had already
moved to `43d9b219…`.

Both have one cause. Section 4.3 was written before the rebase onto `0c9cf7d` and was not
re-verified afterwards. The fix is recorded in 4.3 itself, including the comparison across all three
heads that establishes the six served and configuration blobs really are identical on each — which
is what the matrix's provenance depends on, and which had been inferred from unchanged digests
rather than checked.

The exact-head reproduction comment posted to #70 inherited the same stale test blob and is
superseded by the reproduction taken on the review-repair head.

F2 also required correcting a comment in `test/seo-config.test.js` that said *"The repo is uniformly
CRLF"*. That contradicted this document's own verified conclusion. The comment now states what is
true: committed blobs are LF, this Windows working tree is CRLF, Vercel builds on Linux, and the
normalisation exists so assertions read the bytes that are committed and served.

**F3 — the PR body was materially stale.** It still asked for a second contract amendment, withheld
a merge recommendation pending that amendment, pointed at the superseded 16:02 HST capture, quoted
the `ab83498` hosted verdict, and listed #69 and #71 as the branch's closures without reflecting
merged #72. Rewritten to the present authority and evidence. Editing a PR body does not move the
head, so this did not require a new verdict; F1 and F2 did.

### 3.5 Finding from Codex's final confirmation pass

One finding, a blocking extension of F1. Codex confirmed F1, F2 and F3 resolved, confirmed the
fifteen-path reproduction tied to `0be5552`, and independently verified run `46248439866` at 725
pure, 671 DOM and 288 of 288.

**F1b — the repaired conflict check still permitted `indexifembedded`.** The repair of F1 collected
every `X-Robots-Tag` value but still inspected them by regex, and
`X-Robots-Tag: "noindex, indexifembedded"` passed: the value contains `noindex`, and a regex for the
standalone token `index` cannot match inside `indexifembedded`, because the trailing word boundary
fails against the `i` that follows. Confirmed before fixing, like every finding before it — that
mutant scored **145 passed, 0 failed** against the suite at `0be5552`.

The inspection is now a **bounded whole-token comparison** rather than substring matching, as Codex
asked. The value is split on commas, each rule is lower-cased and trimmed, a rule carrying an
argument is compared on the part before its colon, and the resulting rules are tested against a
named list of index-permitting directives: `index`, `all` and `indexifembedded`.

**Why this one matters more than a conflicting `index`.** Google's documentation was read rather
than taken on description, because the previous round had found a cited page not saying quite what
the citation claimed. It does support the finding, and more strongly than the finding stated.
Google documents `indexifembedded` as allowing it "to index the content of a page if it's embedded
in another page through iframes or similar HTML tags, in spite of a noindex rule", and says it "only
has an effect if it's accompanied by noindex" — so the weakening exists *only* in combination with
the directive this unit configures. The same page also states that "in the case of conflicting
robots rules, the more restrictive rule applies", which means a conflicting plain `index` would lose
to `noindex` anyway, whereas `indexifembedded` is a documented exception that survives it. Any rule
valid in a robots meta tag is also valid in `X-Robots-Tag`, so it reaches this header.

Two deliberate choices in the token list, recorded because neither follows automatically:

- **`index` is kept even though Google's current page does not document it.** It appears in no rules
  table on that page, and the page says only that omitting `noindex` may allow indexing. It is
  nevertheless honoured historically and by other crawlers, and it contradicts the configured intent
  on its face, so the suite continues to reject it. Removing it would also silently retire an
  existing mutation case.
- **`none` is not accepted as a synonym for `noindex`.** It is documented as equivalent to
  `noindex, nofollow`, so a configuration using it would not be *less* restrictive. The suite still
  requires the literal directive, because decision 6 names it and because this suite asserts
  configured values exactly, as it does for the CSP. A change to `none` is therefore reported rather
  than silently accepted, which is the intended behaviour for an authority over committed
  configuration.

The repair was checked against eight shapes, not just the one Codex supplied. Caught: `noindex,
indexifembedded`; `noindex, index`; `noindex, all`; `all` alone, which fails the `noindex`
requirement as well; a second header entry; and `noindex, INDEXIFEMBEDDED`, proving the comparison
is case-insensitive. Correctly left passing: `NOINDEX` alone, and `noindex, max-snippet:-1`, which
is the case that proves a rule carrying an argument is not mistaken for a conflicting directive.

Assertion count is unchanged at 145 and every assertion label is unchanged, so no mutation case's
`expect` needed updating. That was verified rather than assumed, by the static cross-audit described
in section 3.6.

### 3.6 A standing check for the section 3.3 failure mode

Section 3.3 records a `MISSED` caused by renaming an assertion label while a mutation case still
quoted the old one. That failure mode is now checked directly instead of being left to a 289-case
run to rediscover.

A scratchpad audit extracts every mutation case's `expect` strings and tests each against the
assertion labels its suite can actually print, reconstructing the harness's own comparison —
`failed.some(l => l.includes(x))` over trimmed `FAIL` lines, so a label's own leading indentation is
preserved. It reports **289 cases, 346 expect strings, zero orphans**.

Its first run reported six orphans, all of which were defects in the audit rather than in the
corpus: it had not decoded `ʻ` and `\"` escapes in the case source, and it had stripped the
nested DOM labels' leading spaces. A tool that reports false positives is worse than none, so it was
corrected until it ran clean for the right reason. It is deliberately **not committed**: adding a
test-authority tool is outside this unit's claim, and it is recorded here as method rather than
shipped as code.

## 4. Immutable preview before merge

### 4.1 Capture

| | |
|---|---|
| Implementation head | `fd0c257ba9caa9dc1ae01fc393bfa285d63634f0`, rebased onto `main` at `0c9cf7d` |
| Immutable preview host | `pacific-watch-ngrb8ebxf-saa-s16.vercel.app` |
| Deployment | `8140415671`, state `success` |
| Captured | **2026-11-29 04:57:54Z = 2026-11-28 18:57 HST** |
| Access method | `x-vercel-protection-bypass` request header. The value was entered at a non-echoing prompt, held in one shell variable, passed to `curl` through a stdin config file so it never entered `argv`, and cleared on exit. It is recorded nowhere, and no cookie, token or client IP is recorded either |

This capture was taken **after** both contract amendments merged, against the fourteen-path surface
decision 6.1 and SEO21 now define. An earlier capture on 2026-11-28 16:02 HST, against pre-amendment
head `a6a2c47`, is superseded as acceptance evidence; it is what revealed the automatic preview
`noindex` and so produced the second amendment, and its substance is preserved in sections 4.4
and 4.6.

`/api` is captured as a **fifteenth, supplementary** path because the pre-implementation capture
found it serving the application shell (Finding 1) and the contract's fourteen do not include it.

### 4.2 Fifteen-path matrix

`X-Robots-Tag` is `noindex` on **every** response below. Per decision 6.1 that is recorded as the
Vercel Preview Deployment platform artifact it is, and is not read as evidence about this unit's
configuration. Section 4.4 sets out exactly what it does and does not permit the preview to show.

| Path | Status | Redirects | Content-Type | Bytes | Cache-Control | Body |
|---|---|---|---|---|---|---|
| `/` | 200 | 0 | `text/html` | 203,867 | `public, max-age=0, must-revalidate` | app document **+163 injected bytes** (§4.3) |
| `/index.html` | 200 | 0 | `text/html` | 203,867 | `no-cache, no-store, must-revalidate`, `Pragma: no-cache`, `Expires: 0` | identical digest to `/` |
| `/robots.txt` | 200 | 0 | `text/plain` | 286 | `public, max-age=0, must-revalidate` | **byte-identical to blob** |
| `/sitemap.xml` | 200 | 0 | `application/xml` | 172 | `public, max-age=0, must-revalidate` | **byte-identical to blob** |
| `/api/news` | 200 | 0 | `application/json` | 13,717 | `public` | live news payload |
| `/api/news/hazard` | 200 | 0 | `application/json` | 1,515 | `public` | live hazard payload |
| `/api/news/` | 200 | 0 | `application/json` | 13,717 | `public` | alias, live news payload |
| `/api/news/hazard/` | 200 | 0 | `application/json` | 1,515 | `public` | alias, live hazard payload |
| `/api/does-not-exist` | **404** | 0 | `text/plain` | 79 | `public, max-age=0, must-revalidate` | platform NOT_FOUND |
| `/api/news/nope` | **404** | 0 | `text/plain` | 79 | `public, max-age=0, must-revalidate` | platform NOT_FOUND |
| `/this-page-does-not-exist` | **404** | 0 | `text/html` | 1,636 | `public, max-age=0, must-revalidate` | **committed `404.html`, byte-identical** |
| `/random/deep/junk` | **404** | 0 | `text/html` | 1,636 | `public, max-age=0, must-revalidate` | **committed `404.html`, byte-identical** |
| `/index.php` | **404** | 0 | `text/html` | 1,636 | `public, max-age=0, must-revalidate` | **committed `404.html`, byte-identical** |
| `/wp-admin` | **404** | 0 | `text/html` | 1,636 | `public, max-age=0, must-revalidate` | **committed `404.html`, byte-identical** |
| `/api` *(supplementary)* | **404** | 0 | `text/plain` | 79 | `public, max-age=0, must-revalidate` | platform NOT_FOUND |

Zero redirects on all fifteen paths. All four 404 probe bodies share one digest,
`ceba3791046a6ec41138c2b3fb5a7a7f85d93c0832c54b5fe5b1389a97e4ffdc`, which is the committed
`404.html`; `robots.txt` is `9ce0385b…` and `sitemap.xml` is `7d3c4df8…`. All three digests are
**unchanged from the superseded 16:02 HST capture**, because those blobs did not change between the
two heads.

The two API payload byte counts moved between captures, 14,438 to 13,717 and 1,498 to 1,515. That is
live upstream content, and the contract already treats API sizes as observational rather than future
expected constants. The platform NOT_FOUND body embeds a per-request identifier, so its byte count
is stable while its digests differ; it is recorded as a semantic class, never as a fixed blob.

All five security headers were observed on `/` at their exact configured values, including the
complete Content-Security-Policy with `connect-src` retaining `https://api.anthropic.com` and
`frame-src` retaining `https://embed.ventusky.com`.

### 4.3 Blob identity for every served and configuration file this unit changes

| File | Blob at `fd0c257`, the captured head | Committed bytes | Served on preview |
|---|---|---|---|
| `index.html` | `ca9e4e44541be6d9d626985c2e10885f60b8aa4a` | 203,704 | 203,867 — **not identical**, see below |
| `vercel.json` | `09b080e0e6885916526c9ce4a86d493de321b3f5` | 1,677 | not served |
| `package.json` | `5cac6db56122eda23cab5ca2dfb77feb2ddb7188` | 749 | not served |
| `404.html` | `181b896335dfe32ab107f80213f4c795b706090d` | 1,636 | **byte-identical** |
| `robots.txt` | `f6f086ca1dfbfaf21457079230cf9d2263cff262` | 286 | **byte-identical** |
| `sitemap.xml` | `6e40917ec527ea97482e3ddc0688cb6f967c1310` | 172 | **byte-identical** |

Each of those six blobs is byte-for-byte identical at `a6a2c47`, the superseded 16:02 HST capture's
head, at `fd0c257`, this capture's head, and at the review-repair head that follows this record —
verified by comparing `git rev-parse <head>:<path>` across all three rather than assumed from the
unchanged digests. The matrix's provenance therefore holds for every head in this unit, and nothing
this unit serves changed after the capture.

**This table's heading previously named `a6a2c47`, and its test-file list carried that head's
`seo-config.test.js` blob.** The hashes above were right and the heading was wrong, which is the
worse of the two failures: the whole subsection was written before the rebase onto `0c9cf7d` and was
not re-verified afterwards, so it asserted a provenance it had not checked. Codex's final review
caught the heading. Re-deriving every hash then caught the stale test blob as well — `0e91f259…` is
`a6a2c47`'s `seo-config.test.js`, and `fd0c257` had already moved to `43d9b219…`.

Test files are not served, so none of this affects the matrix. They are listed at **every head they
passed through**, because the review rounds required repairs to `test/seo-config.test.js` and
`test/mutation-check.js` after this capture was taken. A blob hash is a property of
content and not of a commit, so these are computed with `git hash-object` and are exact even though
this record could not name the commit that would contain it. **Corrected 2026-11-29**, after merge,
when the final blobs became nameable: the `indexifembedded` repair landed *after* this subsection was
written, so the figures below were right for `0be5552` and stale for merged `main`. Every head is
now listed rather than one, so the table cannot go stale again by a later round moving the head.

| Test file | Blob in merged `main` (`97e4e79`) | Blob at `0be5552` | Blob at `fd0c257` |
|---|---|---|---|
| `test/seo-config.test.js` | `f58c2b0e80a065467c849ccc663b7b181b8ad2f7` | `e97370fdc7289959e773440e8a40fc1e2e7cf2bd` | `43d9b21921eb5b3f240c1ff108e34067df82271f` |
| `test/mutation-check.js` | `713b110be17bc1a0c2041b566a9fff9b26038a29` | `883670fab20052cf35407a0c438993c68a4f5e8f` | `4b782fd01746f1cf6e11bba529af359692fee46f` |
| `test/dom-behavior.test.js` | `2d785e1723e02ed0535babfac66dd604b57ffa60` | unchanged | unchanged |

This is the second instance of the same defect class in this document — a subsection written against
one head and not re-verified after the head moved. The first was the `a6a2c47` heading that Codex's
F2 caught. The durable fix applied here is structural rather than vigilant: name every head the
figures belong to, so a reader can tell which is current instead of trusting a single unlabelled
column.

**Byte counts here are blob bytes, not working-tree bytes.** `core.autocrlf=true` and there is no
`.gitattributes`, so blobs are LF while a Windows checkout is CRLF. Vercel builds on Linux, so what
it serves equals the blob. `404.html` is **1,636 bytes committed and served**; the same file reads
1,691 bytes in a Windows working tree, and that larger figure is not what the 4,096-byte bound
governs.

### 4.4 Two preview-only artifacts, and what they prevent the preview from proving

**Artifact 1 — `X-Robots-Tag: noindex` appears on all fifteen responses, exactly once each.** This
unit scopes the directive to `source: "/api/(.*)"`, which cannot match `/`, `/index.html`,
`/robots.txt`, `/sitemap.xml` or the four non-API probes, so the header on those paths does not come
from this configuration.

The cause is **Vercel Preview Deployment platform behavior**, not deployment protection. An earlier
revision of this section attributed it to the protection layer, which was wrong: the bypass secret
granted access to the deployment and had no bearing on its response headers. Vercel's response-header
documentation states that it adds the header automatically, quoted verbatim:

> "We add this header automatically with a value of `noindex` to prevent search engines from
> crawling your Preview Deployments and outdated Production Deployments, which could cause them to
> penalize your site for duplicate content."

Two precisions matter for how far that claim should be taken, both from the same page:

- **The documentation does not condition the header on Deployment Protection, and does not say what
  happens without it.** It mentions protection only to note that `noindex` "only asks search engines
  not to index a page" and that protection is how to control who may view a preview. So the accurate
  attribution is "automatic on Preview Deployments"; asserting that it would persist with protection
  disabled would be an inference this evidence does not support, and is not needed for any
  conclusion here.
- **The header is documented as preventable**, by assigning a production domain to the branch, or by
  "Disabling it manually using `vercel.json`". So the correct statement is not that the boundary is
  impossible to observe on a preview, but that observing it would require a configuration or domain
  change **this unit does not authorize** and which would itself need its own claim, authorization
  and evidence. The non-goals forbid both.

The pre-implementation baseline is consistent with all of this: production is not a preview, and
with no `noindex` anywhere in `vercel.json` it returned `ABSENT` on all twenty responses.

Consequence, stated rather than worked around:

- **`NOT PROVABLE ON PREVIEW`** — that no HTML path, crawler resource or non-API 404 carries
  `noindex`. That is the negative half of SEO09 and a required preview bullet of SEO21.
- **`NOT ISOLATED ON PREVIEW`** — that the directive on the four API paths comes from this unit's
  header block. Only one header is present per response, so the configured value and the injected
  value are indistinguishable here.

Both are deferred to the post-merge production matrix. Current production is not a Preview
Deployment, so the platform does not add the header there, which is what makes the boundary
observable at all. The configuration side is proved independently by `test/seo-config.test.js`,
which asserts the scope covers both canonical API paths and both aliases and covers none of the
non-API paths, with mutations for removal, global-scope application and narrowing past the
aliases.

**Artifact 2 — the preview's HTML is not byte-identical to the committed blob.** `/` and
`/index.html` serve 203,867 bytes against a 203,704-byte blob. The difference is exactly one
appended line, Vercel's preview toolbar script:

```text
<script async data-explicit-opt-in="true" data-deployment-id="dpl_…" src="https://vercel.live/_next-live/feedback/feedback.js"></script>
```

Consequence: **`NOT PROVABLE ON PREVIEW`** — HTML byte identity against the merged blob. Production
served the blob exactly in the pre-implementation baseline, so this is preview-only and the
post-merge matrix owns that proof. The injection is appended after `</html>` and does not alter the
canonical, title or description, each of which was verified present and exact in the served
document.

### 4.5 What the preview does prove

- SEO02, SEO13 — both HTML paths return `200` with zero redirects and retain their **distinct**
  freshness semantics, `/` on the platform default and `/index.html` on the configured no-store
  values with `Pragma` and `Expires`.
- SEO03 — the preview advertises the production canonical rather than its own hostname.
- SEO05 — the served document carries the exact title and description.
- SEO06, SEO07 — both crawler resources return their own committed bytes with correct media types,
  byte-identical to their blobs.
- SEO10, SEO11 — all four named probes return `404` and serve the committed `404.html` byte for
  byte at 1,636 bytes, well inside the bound.
- SEO12 — no unknown path and neither API path resolves to the application shell. **`/api` returns
  `404` instead of the 203,411-byte shell it served at baseline**, closing Finding 1.
- SEO16 — all five security headers and the exact CSP are present.
- SEO27 — both trailing-slash aliases still return `200` with their canonical payloads.
- SEO14 — the crawler-resource and 404 cache headers are recorded as observed. They are the
  platform default rather than the rewrite-generated baseline, which is the expected consequence of
  those paths no longer serving `index.html` and is not treated as a regression.

### 4.6 Corrections this capture forced

Two statements made earlier in this unit were wrong, both from the same root cause.

**The `404.html` byte figure.** It was reported as 1,691 bytes. That is the Windows working-tree
size; the committed and served size is **1,636**. The suite now measures the LF-normalised content,
so it reports 1,636 on every platform instead of 1,691 locally and 1,636 in CI, which is what the
contract's "as committed and as served" bound actually governs.

**The line-ending claim.** This unit asserted that every blob in the repository is CRLF, verified
with `grep -c $'\r'`. In this Git Bash that expression returns the **total line count regardless of
content**, because the escape never reaches `grep` and an empty pattern matches every line. Every
check built on it was vacuous, including one run against `git cat-file -p` output that appeared to
confirm CRLF blobs. The reliable comparison is `git cat-file -s HEAD:<path>` against
`wc -c < <path>`: equal means LF both sides, and a difference of exactly the line count means an LF
blob with a CRLF checkout. The repository is the latter.

Neither error changed any committed artefact or any acceptance outcome. Both are recorded because a
byte figure taken from the wrong side of the checkout boundary would have been quoted as served
evidence.

## 5. Production after an owner-approved merge

### 5.1 Merge and deployment

| | |
|---|---|
| Merge commit | `97e4e797c17054bba53b749ea41254b9ce215840`, squash of #70 |
| Merged | **2026-11-29 08:34:39 HST** under owner authorization |
| Reviewed head | `fe38b60d345df2b368c8d0022e0dea0ce2647ec9`; whole-tree diff against the merge is **empty** |
| Squash confirmed | the branch tip is correctly **not** an ancestor of `main` |
| Branch | `claude/seo-technical-indexing` **retained**; no remote branch deletion is authorized |
| Production deployment | `8149534714`, state `success`, 2026-11-29 18:34:50Z = 08:34 HST |
| Exact-`main` verdict | run `46296031420`, attempt 1, all three jobs: **725 pure across five suites / 671 DOM / 289 of 289 mutations**, 289 verdict lines, mutation job 499s at 41.6% of C12's ceiling |

The exact-`main` figures are identical to the reviewed head's, which is the expected result for a
squash whose tree is identical and is itself a check on the merge.

### 5.2 Capture

| | |
|---|---|
| Hosts | `olapono.nechicoa.app` and `pacific-watch.vercel.app` |
| Paths | the fourteen the contract enumerates, per host — **twenty-eight responses** — plus `/api` as a supplementary fifteenth per host |
| Captured | **2026-11-29 18:46Z = 08:46 HST** |
| Access | direct. Production is **not** protection-gated, so no bypass secret was used, held or required. The temporary value created for the SEO21 preview capture was revoked by the owner beforehand |

### 5.3 SEO22 — the decision 6 boundary, both directions, both hosts

**PASS. Twenty-four directional checks, all correct.** The capture script evaluates both halves
itself and prints a pass/fail verdict, so this is measured rather than read off a table.

| Direction | Paths | Result |
|---|---|---|
| **must carry** `noindex` | `/api/news`, `/api/news/hazard`, `/api/news/`, `/api/news/hazard/` | all four carry it, **on both hosts** |
| **must not carry** it | `/`, `/index.html`, `/robots.txt`, `/sitemap.xml`, and all four non-API probes | none carries it, **on both hosts** |

The two unknown API-namespace probes, `/api/does-not-exist` and `/api/news/nope`, return `404` and
**do** carry the directive, which decision 6 permits: the `/api/*` scope covers unknown paths inside
the API namespace. The supplementary `/api` returns `404` at 79 bytes and carries no directive.

Because both halves were correct, the amendment's failure response — stop acceptance and open an
immediate revert PR — was not triggered. It was a live condition, not a formality.

### 5.4 SEO22 — HTML byte identity against the merged blob

This is the proof the preview could not give, because the preview toolbar injects 163 bytes. On
production there is no injection, and all **four** HTML responses — two hosts × `/` and
`/index.html` — are **byte-identical to the merged `index.html` blob**:

| | |
|---|---|
| Merged `index.html`, git blob | `ca9e4e44541be6d9d626985c2e10885f60b8aa4a`, 203,704 bytes |
| Content SHA-256, blob and every served response | `d528c6c3f379f513c58fdf53705ec130928dfcc6c31462543ba89e36274fdab9` |
| Responses matching | 4 of 4, and `/` shares one digest with `/index.html` per host |

The three committed artifacts are byte-identical to their merged blobs on both hosts as well:
`robots.txt` `9ce0385b…`, `sitemap.xml` `7d3c4df8…`, and `404.html` `ceba3791…` on the two probes
that reach routing.

**The H18 boundary is preserved.** A successful exact-SHA deployment record plus observed behaviour
supports API deployment identity; downloaded JSON is not treated as proof of the deployed Function
source blob, and no claim here rests on it.

### 5.5 The fifteen-path matrix per host

Identical on both hosts except where noted. `X-Robots-Tag` is shown because it is the criterion.

| Path | Status | Bytes | `X-Robots-Tag` | Body |
|---|---|---|---|---|
| `/` | 200 | 203,704 | *(none)* | **byte-identical to merged blob** |
| `/index.html` | 200 | 203,704 | *(none)* | same digest as `/` |
| `/robots.txt` | 200 | 286 | *(none)* | **byte-identical to blob** |
| `/sitemap.xml` | 200 | 172 | *(none)* | **byte-identical to blob** |
| `/api/news` | 200 | 14,271 | `noindex` | live news payload |
| `/api/news/hazard` | 200 | 249 | `noindex` | live hazard payload, empty result |
| `/api/news/` | 200 | 14,271 | `noindex` | alias, **byte-identical to canonical** |
| `/api/news/hazard/` | 200 | 249 | `noindex` | alias, **byte-identical to canonical** |
| `/api/does-not-exist` | **404** | 79 | `noindex` | platform NOT_FOUND |
| `/api/news/nope` | **404** | 79 | `noindex` | platform NOT_FOUND |
| `/this-page-does-not-exist` | **404** | 1,636 | *(none)* | **committed `404.html`** |
| `/random/deep/junk` | **404** | 1,636 | *(none)* | **committed `404.html`** |
| `/index.php` | **403** | 59 | *(none)* | `Forbidden`, `X-Vercel-Mitigated: deny` — see 5.6 |
| `/wp-admin` | **403** | 59 | *(none)* | `Forbidden`, `X-Vercel-Mitigated: deny` — see 5.6 |
| `/api` *(supplementary)* | **404** | 79 | *(none)* | platform NOT_FOUND |

Both alias pairs returned payloads byte-identical to their canonical paths. That is stronger
evidence than the earlier captures could give, because the underlying content had moved: the hazard
payload was 1,515 bytes at the 18:57 HST preview capture and 249 here. Decision 3.1's preservation
is therefore demonstrated against changing content rather than against a constant.

The hazard payload's 249 bytes are an **empty result from a healthy endpoint**, not a failure:
`count: 0`, `items: []`, **`errors: []`**, with all five sources still enumerated. A feed failure
would populate `errors`. The count moved 3 → 2 → 0 across the day's captures as the high-surf
stories aged out of the time-bounded hazard window.

### 5.6 Two probes are intercepted before routing, and what that does and does not prove

`/index.php` and `/wp-admin` returned **`403` with a 59-byte `Forbidden` body** on both hosts,
carrying `X-Vercel-Mitigated: deny` and `Server: Vercel`. Vercel's firewall reaches those two paths
before routing does.

**This is not a defect and was not a revert condition.** No application shell is served, the
responses are non-`200`, they carry no `noindex`, and the bodies are 59 bytes. The immutable preview
had already proved that this unit's own change produces `404` with the committed 1,636-byte body on
all four probes when nothing intercepts, so both layers independently prevent shell service.

**Decision 3 is not described here as literally satisfied in production.** It requires four `404`
responses serving the committed body, and production supplies that outcome for two probes. The
preview proved the application-routing result for all four; production proved that platform
mitigation intercepts two of them first. Decision 3.2, added by this reconciliation, records that
distinction and the conditions under which a production `403` may stand in — the mitigation header,
non-`200`, no shell, no `noindex`, at most 4,096 bytes as served before transport encoding — while
keeping the preview's four-`404` requirement
intact and retaining both probe classes rather than swapping the attack probes for paths the
firewall ignores.

**This says nothing about the WAF's configuration.** These responses prove live mitigation on four
requests at one recorded time. They do not establish the rule inventory, which rule matched, the
intended rule identity, the dashboard configuration or the publication procedure. **The owner-only
WAF procedure is not marked executed**, and nothing in this record may be cited as evidence that it
was.

### 5.7 SEO23 — shell copies eliminated, with split attribution

The six changed paths now transfer **3,848 bytes per host**, against a measured baseline of
**1,220,466 bytes per host** — six copies of the 203,411-byte application shell. The combined
measured saving is **1,216,618 bytes per host**.

Attribution is split, because the six paths did not all stop serving the shell for the same reason:

| Attribution | Paths | Before | After | Saving |
|---|---|---|---|---|
| **Routing change, directly** | `/robots.txt`, `/sitemap.xml`, `/this-page-does-not-exist`, `/random/deep/junk` | 813,644 | 3,730 | 809,914 |
| **Platform mitigation intercepts** | `/index.php`, `/wp-admin` | 406,822 | 118 | 406,704 |
| **Combined** | all six | 1,220,466 | 3,848 | **1,216,618** |

On the two intercepted paths the routing change alone **would also** have ended shell service, as
the preview demonstrates, so mitigation is the proximate cause on this surface rather than the only
sufficient one. Reporting one combined number would credit the routing change with a saving that
mitigation delivered on two paths, and the criterion's own prohibition on claiming G1 credit is why
the figures are separated instead.

This measurement is evidence, not a pass threshold, beyond the explicit 4,096-byte `404` bound and
the prohibition on serving the application shell. Both of those hold: the committed body is 1,636
bytes and no path serves the shell.

### 5.8 What remains unproven

- **SEO24** — Search Console registration is `NOT DONE` and owner-only. It is not inferred from
  correct HTTP responses.
- **The browser matrix** is `NOT TESTED`. iOS Safari, Chrome, Edge, Firefox and mobile Chromium
  were never exercised, and no result for them is implied by these HTTP captures.
- **The WAF's configuration**, per 5.6.
- **Indexing outcomes.** Correct headers and crawlable resources are not evidence that any page has
  been indexed, and this record makes no such claim.


## 6. Search Console

`NOT DONE` — registration and submission are owner-only actions and are not inferred from HTTP
behavior.
