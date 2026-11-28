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

## 2. Immutable preview before merge

`NOT CAPTURED` — recorded on the final pushed implementation head, per the contract's twelve-path
preview requirement.

## 3. Production after an owner-approved merge

`NOT CAPTURED` — recorded after the owner merges, across both hostnames on the exact `main`
deployment.

## 4. Search Console

`NOT DONE` — registration and submission are owner-only actions and are not inferred from HTTP
behavior.
