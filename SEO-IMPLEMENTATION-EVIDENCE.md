# OlaPono SEO technical-indexing implementation evidence

This document is the implementation record required by
[`SEO-TECHNICAL-INDEXING-CONTRACT.md`](SEO-TECHNICAL-INDEXING-CONTRACT.md). It owns the raw
per-host, per-path HTTP comparison for the SEO01–SEO26 unit: the unchanged-production baseline, the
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

`AGENTS.md` is not edited by this unit. Three decisions here are the kind a later agent could
mistake for a defect and "fix": the absent rewrite, the absence of an `/api/` disallow rule, and the
trailing-slash aliases depending on the handler guard rather than the edge transform. All three are
asserted by `test/seo-config.test.js`, proven by mutation, and stated in the contract. Whether they
also warrant a row in the `AGENTS.md` load-bearing table is left to Codex, whose claim boundary over
that file is unsettled.

## 3. Dependency-free and mutation verification

Measured locally on the implementation head, with nothing installed for the pure run:

| Measure | Before | After |
|---|---|---|
| pure `npm test` summary lines | 4 | **5** |
| pure assertions | 580 (200 + 308 + 35 + 37) | **708** (200 + 308 + 35 + 37 + **128**) |
| DOM behaviour | 669 | **671** |
| mutation corpus | 240 | **281** (41 new, every one `suite: 'seo'`) |

The local mutation run reported **281 of 281 mutations caught**, 281 verdict lines, zero `MISSED`,
zero `ANCHOR LOST`, zero `AMBIGUOUS`, exit 0. It took 600 seconds, 50% of C12's 20-minute ceiling,
on a slower machine than the runner; the authoritative figure is the hosted run on the final pushed
head.

One pre-existing case was retargeted rather than added. `the browser title keeps the retired name`
anchored on `<title>OlaPono</title>`, which this unit replaces, so it would have reported
`ANCHOR LOST`. It now mutates the product name inside the new search title, which keeps the rename
it was written to protect load-bearing. The visible header assertion is untouched, because SEO25
keeps visible markup out of this unit.

## 4. Immutable preview before merge

`NOT CAPTURED` — recorded on the final pushed implementation head, per the contract's twelve-path
preview requirement.

## 5. Production after an owner-approved merge

`NOT CAPTURED` — recorded after the owner merges, across both hostnames on the exact `main`
deployment.

## 6. Search Console

`NOT DONE` — registration and submission are owner-only actions and are not inferred from HTTP
behavior.
