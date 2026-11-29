# OlaPono technical-indexing acceptance contract

Status: **authoritative upon merge**. This document defines the acceptance boundary for the
subsequent implementation. Merging it does not itself change application behavior, routing,
deployment configuration, search-engine state or any external service.

## Purpose

OlaPono is one indexable application page served through two production hostnames. On the baseline
deployment, one catch-all rewrite also serves that complete application page with status `200` for
every non-API path. That creates unlimited duplicate URLs and causes the missing `robots.txt` and
`sitemap.xml` paths to return the application shell instead of crawler resources.

This contract establishes one public search identity, genuine not-found behavior, valid crawler
resources, API-only indexing controls, accurate page metadata and evidence that proves the deployed
HTTP behavior rather than inferring it from configuration. It does not promise a ranking outcome.

The decisions follow Google's current primary guidance:

- [`rel="canonical"` is a strong canonicalization signal](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls), while sitemap inclusion is weaker;
- [`noindex` directives can be read only when crawlers may fetch the response](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag);
- [sitemaps list the canonical URLs a site wants discovered](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap);
- [titles should be descriptive and concise](https://developers.google.com/search/docs/appearance/title-link); and
- [a meta description may supply a better snippet when visible content does not](https://developers.google.com/search/docs/appearance/snippet).

These sources explain the search-facing decisions. Repository tests and live HTTP evidence own the
actual acceptance verdict.

## Dated pre-implementation baseline

The owner relayed Claude's read-only production capture from **2026-11-28 09:20–09:21 HST
(19:20–19:21Z)**, against `main` at `7ad636f`. Claude used both production hostnames and the ten
paths in the initial matrix below. This is dated external evidence attributed to Claude, not a
direct Codex observation.

Production hostnames:

- preferred public origin: `https://olapono.nechicoa.app`;
- generated fallback origin: `https://pacific-watch.vercel.app`.

| Paths per host | Baseline response |
|---|---|
| `/`, `/index.html`, `/robots.txt`, `/sitemap.xml`, `/this-page-does-not-exist`, `/random/deep/junk`, `/index.php`, `/wp-admin` | `200`, zero redirects, `text/html`, 203,411 bytes, all byte-identical to Git blob `38bfbc3555e8ae25815635d6468808f2974ed7f3` |
| `/api/news` | `200` JSON, 14,307 bytes in that capture; live content, so size is observational rather than a future expected constant |
| `/api/news/hazard` | `200` JSON, 1,020 bytes in that capture; live content, so size is observational rather than a future expected constant |

Six paths per host are meant to stop serving the 203,411-byte shell: the two crawler-resource paths
and four unknown paths. Their measured baseline transfer is **1,220,466 bytes per host** and
**2,440,932 bytes across both hosts** for one request to each path. The implementation records the
corresponding after-bytes as search, transfer-cost and abuse-surface hardening. It earns **no G1
acceptance credit**: these static paths do not invoke `/api/news` or fan out to upstream feeds.

`X-Robots-Tag` was absent on all twenty responses. The baseline cache behavior differs by path:

- `/` returned `Cache-Control: public, max-age=0, must-revalidate` through the platform default;
- `/index.html` returned the configured `Cache-Control: no-cache, no-store, must-revalidate`, plus
  `Pragma: no-cache` and `Expires: 0`.

The current crawler-resource and unknown-path headers are artifacts of serving `index.html` through
the catch-all rewrite. Once those paths stop serving the shell, their platform-assigned headers may
legitimately differ from either baseline value. That change is expected and is not, by itself, a
cache regression. The strict preservation requirements apply separately to `/` and `/index.html`.
Preserving those two observed values is scope isolation for this unit, not an endorsement of the
root path's weaker platform-default value. Aligning `/` with the configured `no-store` intent is a
separate question requiring its own authorization and evidence.

The initial capture did not include an unknown path under the excluded API namespace. Before the
first implementation edit, the implementation owner must extend the unchanged-production baseline on
both hosts with the unknown API paths `/api/does-not-exist` and `/api/news/nope`, and with the two
trailing-slash aliases `/api/news/` and `/api/news/hazard/`, recording the same fields. The combined
implementation matrix therefore has fourteen paths per host. The implementation record must
transcribe Claude's saved initial matrix and this eight-response extension before changing routing.
This contract preserves the durable summary; the implementation unit owns the raw per-path
comparison and its after-state evidence.

**Amended 2026-11-28.** The original text named `/api/news/` as the second unknown API-namespace
probe. The pre-implementation capture disproved that premise: `/api/news/` is not an unknown path
but a live alias served by the news function through the same cache entry, returning `200` JSON on
both production hostnames. This amendment replaces it with `/api/news/nope` and promotes both
trailing-slash aliases to named evidence paths governed by decision 3.1. The error originated in a
Claude review note that asserted the path matched neither the query-strip transform nor the
function; only the first half was true.

## Decisions

### 1. One canonical search identity, with two working HTML entry paths

The canonical public URL is exactly:

```text
https://olapono.nechicoa.app/
```

`index.html` contains exactly one HTML canonical link in `<head>`, with an absolute `href` equal to
that URL. The same committed HTML is served on the custom hostname, generated fallback hostname and
immutable preview, so all three surfaces intentionally advertise the production custom URL.
Advertising the production canonical from a preview is expected evidence, not a defect.

Both `/` and `/index.html` continue returning `200` and the same canonical. Google prefers a
redirect as a stronger signal, but the owner has deliberately retained both the literal HTML path
and generated hostname without authorizing a redirect. The canonical plus sitemap express the
preference; this unit does not redirect or remove either production hostname or the literal path.

Fragments are not server routes. Existing alert deep links remain hash-only and continue reaching
the root document; the server never receives the fragment. There are no client-side pathname routes
that justify a catch-all HTML rewrite.

### 2. Hostname dependence is limited to three public artifacts

Before implementation, no production code or configuration contains either production hostname.
This unit intentionally gives up that portability only where an absolute search identity requires
it. The custom hostname appears in exactly three public production artifacts:

1. `index.html`, in the canonical link;
2. `sitemap.xml`, in the sole `<loc>`;
3. `robots.txt`, in the `Sitemap:` directive.

Those three values normalize to the same custom origin and canonical root. The generated Vercel
hostname and preview hostnames appear in none of them. No hostname is introduced into
`vercel.json`, API handlers, client JavaScript, package metadata or `404.html`.

The deterministic production-file denominator for this rule is exactly `index.html`, `api/news.js`,
`api/news/hazard.js`, `vercel.json`, `package.json`, `404.html`, `robots.txt` and `sitemap.xml` after
implementation. Tests, mutation definitions and documentation may name the expected host in order
to prove this boundary; they are not public production artifacts. Any future product rename,
canonical-host change or domain decision owns all three public artifacts and their pure and mutation
assertions in one claimed unit.

### 3. Unknown paths return a genuine, small 404

The catch-all behavior ends. Each unknown path in the evidence matrix returns a genuine HTTP `404`
and never the application shell. The four named non-API probes must serve the committed body below.
The two unknown API-namespace probes, `/api/does-not-exist` and `/api/news/nope`, must prove the
API exclusion with `404` and no application shell; the platform may serve a different 404 body for
those API paths. The two trailing-slash aliases are not unknown paths and are governed by decision
3.1 instead. The implementation commits a dependency-free `404.html` that:

- clearly says the page was not found;
- identifies OlaPono without making an emergency-status claim;
- includes a normal link to `/`;
- loads no application script, feed or external dependency;
- contains no canonical hostname or canonical link; and
- is no more than 4,096 bytes as committed and as served before transport encoding.

The immutable preview must prove Vercel serves that committed body with status `404` on all four
named non-API probes. Serving the body with `200` fails. A platform-generated body that bypasses the
committed file on one of those probes also fails. That preview requirement is the
application-routing proof and is **not** relaxed by anything below. On production, where a platform
mitigation layer may reach a probe before routing does, **decision 3.2** governs what may be
recorded and what it may be read to prove.

The routing implementation is not prescribed. Static-file precedence, a narrowed rewrite, route
ordering or another dependency-free Vercel configuration may satisfy the outcome. The contract does
not require preserving a literal negative-lookahead expression that becomes unnecessary when the
broad rewrite is removed. It requires the semantic invariant: no HTML rewrite captures either API
path, and no unknown non-API path is rewritten to `index.html`.

### 3.1 Trailing-slash API aliases are preserved, not ratified

The pre-implementation capture established, on both production hostnames, that `/api/news/` and
`/api/news/hazard/` return `200` with their canonical JSON payloads, served by the same functions
through the same cache entries. They are existing representations of the API, not unknown paths.

This unit therefore **preserves** that observed behavior. Both aliases continue to return `200` JSON
with unchanged payload semantics. Making either return `404` would remove a working API
representation, which decision 8 and this contract's non-goals forbid.

Preservation is scope isolation, not ratification. Nothing here commits the project to supporting
these aliases as permanent public API. Whether to canonicalize, redirect or retire them is a
separate question requiring its own claim, authorization and evidence.

Because they are indexable duplicates of both canonical endpoints, both aliases **must** carry the
API-scoped `X-Robots-Tag: noindex` of decision 6. An implementation whose header scope covers the
canonical paths but misses the aliases does not satisfy this contract.

The capture also established that the anchored route sources `^/api/news$` and `^/api/news/hazard$`
do not match the trailing-slash forms, so neither alias receives the edge query-delete transform. A
query-bearing request to either alias is refused by the handler guard instead: `/api/news/?x=1` and
`/api/news/hazard/?x=1` both return the handler's `400` no-query-parameters refusal. That is live
confirmation that the edge transform and the handler guard do not substitute for each other, which
is why decision 8 forbids crediting either as coverage for the other. A bare trailing `?` on an
alias returns a cached `200` without invoking the function, because the CDN resolves it to the same
cache key; no query parameter is present in that request.

### 3.2 A platform mitigation response may intercept a probe before routing

**Amended 2026-11-29.** Decision 3's outcome is unchanged. What this adds is a distinction between
two evidence classes that the post-merge production verification forced into the open.

On the exact `main` deployment `8149534714`, `/index.php` and `/wp-admin` returned **`403` with a
59-byte `Forbidden` body** on both production hostnames, carrying `X-Vercel-Mitigated: deny`, rather
than the committed `404.html`. Vercel's firewall reaches those two paths before routing does. The
other two non-API probes, `/this-page-does-not-exist` and `/random/deep/junk`, returned the
committed `404` body byte-identically on both hosts.

The immutable preview proved the **application-routing** result for all four probes. Production
proved that **platform mitigation** intercepts two of them first. Both are true, and neither
substitutes for the other:

- the **immutable preview continues to require all four** named non-API probes to return the
  committed `404` body. This is the application-routing proof and decision 3 is unweakened for it;
- **production may record an earlier `403`** in place of that `404` **only** when the response
  carries `X-Vercel-Mitigated: deny`, is non-`200`, serves neither the application shell nor
  `X-Robots-Tag: noindex`, and is **no more than 4,096 bytes as served before transport
  encoding** — the same bound decision 3 already places on the committed `404.html`, so the
  limit is measurable rather than a judgement;
- such a `403` is **WAF or platform evidence, not application-routing evidence**, and must never be
  cited as proof that routing returns the committed body; and
- **both probe classes are retained.** The WAF-neutral probes and the common attack probes stay as
  they are. The attack probes are **not** replaced with paths the firewall ignores merely to
  manufacture four production `404`s — that would discard the mitigation signal rather than record
  it.

A production `403` that fails any condition in the second bullet — a `200`, an application shell, a
`noindex`, a body larger than 4,096 bytes as served before transport encoding, or a missing
mitigation header — is **not** covered by this decision and is
a failure of decision 3.

**This decision does not establish anything about the WAF's configuration.** The observed responses
prove live mitigation on four requests at one recorded time. They do not establish the rule
inventory, which rule matched, the intended rule identity, the dashboard configuration or the
publication procedure, and the owner-only WAF procedure is **not** marked executed on their
strength. Any claim about those belongs to a unit that inspects them directly.

### 4. `robots.txt` is host-agnostic and keeps API responses crawlable

One committed `robots.txt` is served unchanged through both production hostnames and previews. It:

- applies to all user agents;
- permits crawling of the site;
- contains no `Disallow: /api/` rule;
- contains no hostname-specific suppression or fallback-host exclusion; and
- advertises `https://olapono.nechicoa.app/sitemap.xml` exactly once.

This is not tied to how the team tests the header. `X-Robots-Tag: noindex` can work only when a
crawler may retrieve the API response and read the directive. Blocking `/api/` in `robots.txt`
could hide `noindex` while a bare URL discovered elsewhere remains eligible to appear in results.
Therefore no future cleanup may add `Disallow: /api/` while API deindexing relies on the HTTP
header.

The fallback host deliberately serves the same file and advertises the custom host's sitemap. Do
not introduce host-aware robots behavior or try to suppress duplicate indexing with a robots rule;
both HTML hosts remain crawlable so the canonical can be observed.

### 5. The sitemap contains only the canonical root

The committed `sitemap.xml` is valid XML using the standard sitemap namespace. It contains exactly
one `<url>` and exactly one `<loc>`:

```text
https://olapono.nechicoa.app/
```

It contains no generated hostname, preview hostname, `/index.html`, fragment, API URL, unknown path,
`lastmod` guess or non-indexable resource. It is served through both production hosts and previews
with an XML media type.

The owner of any future unit that adds, removes, redirects or changes an indexable pathname also
owns updating `sitemap.xml`, the canonical-path inventory and their pure and mutation assertions.
A stale sitemap is not deferred bookkeeping.

### 6. `noindex` belongs only to API responses

Both `/api/news` and `/api/news/hazard`, and both trailing-slash aliases `/api/news/` and
`/api/news/hazard/`, return:

```text
X-Robots-Tag: noindex
```

The directive may be expressed with equivalent case and whitespace but may not be weakened by
conflicting values. It is scoped to `/api/*` only. An unknown path within `/api/*` may therefore
carry the directive, and the scope must be wide enough to include the two trailing-slash aliases of
decision 3.1 — a scope covering only the two canonical paths does not satisfy this decision. Neither
`/` nor `/index.html`, `robots.txt`, `sitemap.xml` nor any unknown non-API response receives
`X-Robots-Tag: noindex`.

The existing global security-header block must not receive `X-Robots-Tag`. Applying it at
`/(.*)` would deindex the application while tests that inspect only API responses could still pass.
The post-merge production path matrix therefore proves both the positive API cases and negative
HTML/resource cases.


#### 6.1 Preview deployments cannot evidence this decision

**Amended 2026-11-28.** Everything in decision 6 states **required production behavior** and is
unchanged by this amendment. What changes is which surface may be used to evidence it.

Vercel adds `X-Robots-Tag: noindex` to Preview Deployments automatically. Its response-header
documentation says so directly:

> "We add this header automatically with a value of `noindex` to prevent search engines from
> crawling your Preview Deployments and outdated Production Deployments, which could cause them to
> penalize your site for duplicate content."

The fourteen-path preview capture confirmed the effect: the directive appeared on every captured
path, including `/`, `/index.html`, `/robots.txt`, `/sitemap.xml` and all four non-API probes, none
of which an `/api/*`-scoped header rule can match. Exactly one such header is present per response,
so a configured value and the platform value are indistinguishable there.

Two consequences follow, and they are limits on evidence rather than on the implementation:

- a preview **cannot prove the negative half** of this decision — that no HTML path, crawler
  resource or non-API 404 carries the directive; and
- a preview **cannot attribute the positive half** to the application's own configuration.

The documentation also records two ways to prevent the header on a preview: assigning a production
domain to the branch, or disabling it in `vercel.json`. So the boundary is **not** unobservable in
principle. It is not provable **without a configuration or domain change that this unit does not
authorize**, and the non-goals forbid both. Any future unit that wants preview-side proof of this
decision owns that change, its authorization and its evidence.

This contract attributes the header to Preview Deployment platform behavior and deliberately makes
no claim about whether Deployment Protection is a precondition. The cited documentation does not
address that, and no requirement here depends on the answer.

Accordingly, before merge the application-controlled scope is carried by the dependency-free
configuration assertions and their discriminating mutations — removal, application at the global
`/(.*)` scope, weakening to an indexable value, and narrowing the scope until it misses the
trailing-slash aliases. Operational proof of the boundary belongs to the post-merge production
matrix.


### 7. Page metadata is exact and non-authoritative

The rendered document title is exactly:

```text
OlaPono — Hawaiʻi Alerts, Weather & Earthquakes
```

In HTML source, `&` may be escaped as `&amp;`. The document contains exactly one non-empty meta
description, whose decoded value is exactly:

```text
Track Hawaiʻi National Weather Service alerts, weather observations, tides, earthquakes, hazard news, maps, and links to official emergency sources.
```

The title names the principal public search concepts without pretending to enumerate every feature.
The description attributes alerts to the National Weather Service and describes links to official
sources; neither string may imply that OlaPono issues an alert, verifies an all-clear, replaces an
agency or covers every emergency category.

This unit adds no keywords tag, structured data, social metadata, favicon, hidden search copy,
visible heading or webcam-alt rewrite.

### 8. Existing routing and security invariants remain load-bearing

The two query-stripping entries in `vercel.json` remain structurally unchanged:

- `^/api/news$`;
- `^/api/news/hazard$`.

Each remains a continuing request-query delete transform with the existing empty-prefix target.
The API handler still refuses query-bearing requests, including a bare trailing `?`, so neither the
edge transform nor handler guard substitutes for the other.

All five existing global security headers and their values remain unchanged:

- `X-Content-Type-Options`;
- `X-Frame-Options`;
- `Referrer-Policy`;
- `Permissions-Policy`;
- `Content-Security-Policy`.

The CSP source lists, `base-uri`, `form-action` and `frame-ancestors` restrictions are not SEO
implementation details and may not be loosened. API behavior, cache identity, whole-pool hazard
filtering, response caps, WAF scope and dependency-free runtime remain unchanged except for the
new API-only robot header.

The pre-existing mutation cases named `bare trailing ? allowed through again` and `405 made
cacheable` mutate `api/news.js`; they do **not** prove the two `vercel.json` query transforms. The
implementation must add direct structural assertions and discriminating mutations for the config
entries rather than claiming those handler cases as coverage.

### 9. Dependency-free structural proof is part of `npm test`

Add one dependency-free test authority, expected to be `test/seo-config.test.js`, and invoke it from
`npm test` with nothing installed. It reads committed text and parses JSON/XML/HTML only with Node
built-ins or bounded purpose-specific parsing written in the test. It does not make network calls.
The pre-implementation `npm test` baseline is **580 assertions across four suite summaries**. The
new suite must print the repository's standard `N passed, 0 failed` summary line so the pure job's
measured count includes it. Acceptance records the exact before/after assertion totals and proves
that `npm test` emits five suite summaries; a suite that executes silently but leaves the measured
total at 580 does not satisfy this contract.

The suite proves at least:

- exactly one absolute canonical and the exact title and description;
- the three-public-artifact hostname boundary;
- valid, host-agnostic robots directives with no API disallow;
- one canonical sitemap URL and no extras;
- the bounded, script-free 404 document with its root link;
- the two exact query-strip route objects;
- API-only `noindex` configuration and absence from the global header block;
- all five security headers and exact existing values;
- no rewrite shape that captures the two API paths or turns arbitrary unknown paths into the app;
- `package.json` invokes the suite from the dependency-free `test` script; and
- no runtime dependency is added.

The test asserts semantic outcomes where the old syntax is no longer necessary. In particular, it
must not require a pointless negative lookahead merely to preserve its spelling.

### 10. Mutation coverage proves the assertions can fail

Extend the existing harness to mutate the relevant committed subject files and run the SEO/config
suite. Do not loosen the harness's one-verdict-per-case, anchor, ambiguity, complete-summary or
nonzero-exit rules.

At minimum, independent mutations must demonstrate detection when:

- the catch-all HTML rewrite is restored or unknown paths become rewrite-eligible;
- either API path becomes eligible for the HTML rewrite;
- either query-strip route or its delete transform is removed or changed;
- one global security header is removed or its value is weakened;
- API `noindex` is removed;
- `noindex` is moved onto the global `/(.*)` header block;
- the canonical is removed, made relative, duplicated, pointed at the fallback host or pointed at
  `/index.html`;
- title or description reverts to an incomplete or absent value;
- robots disallows `/api/`, suppresses a hostname or advertises the wrong sitemap;
- the sitemap gains a second URL or loses the canonical root;
- `404.html` loses its root link, loads application code or exceeds its bound; and
- the custom hostname is introduced into another production artifact.

Cases may be combined only when one mutation is genuinely killed by every named assertion. An
`expect` list remains a conjunction. A mutation that reaches dead code or an assertion that the
mutation cannot break must be replaced, not re-labelled.

## Required live evidence

Local suites cannot prove Vercel status codes, media types, deployed headers, rewrite precedence or
the served 404 body. Passing local tests is necessary and insufficient.

### Before implementation

The implementation record preserves the relayed 2026-11-28 production baseline in a per-host,
per-path table and captures `/api/does-not-exist`, `/api/news/nope`, `/api/news/` and
`/api/news/hazard/` on both unchanged production hosts
before editing configuration. It distinguishes observed response facts from source identity and does
not infer a deployed Function blob from JSON behavior.

### Immutable preview before merge

On the final pushed implementation head, use the immutable Vercel preview and record all fourteen paths:

1. `/`
2. `/index.html`
3. `/robots.txt`
4. `/sitemap.xml`
5. `/api/news`
6. `/api/news/hazard`
7. `/api/news/`
8. `/api/news/hazard/`
9. `/api/does-not-exist`
10. `/api/news/nope`
11. `/this-page-does-not-exist`
12. `/random/deep/junk`
13. `/index.php`
14. `/wp-admin`

For every response record the dated observation, exact immutable host, status, redirect count,
media type, relevant cache headers, `X-Robots-Tag`, uncompressed body byte count and body identity or
semantic class. Record the access method if deployment protection is present, but never record a
bypass value, cookie, token, residential IP or credential.

The preview must prove:

- both HTML paths are `200`, contain the exact metadata and advertise the production canonical;
- crawler resources have their required status, media type and content;
- the two canonical API paths are JSON and preserve their application semantics;
- both unknown API-namespace paths are genuine `404`, never serve the application shell and are
  recorded with whatever API-scoped robot header and 404 body Vercel actually serves;
- both trailing-slash aliases return `200` JSON with unchanged payload semantics, per decision 3.1;
- all four unknown paths are `404`, serve the committed small body and never the app shell;
- the automatic Preview Deployment `X-Robots-Tag: noindex` is **recorded as the platform artifact it
  is**, on every path where it appears, per decision 6.1. The preview is not required, and must not
  be read, to prove that non-API responses lack the directive or that API responses receive it from
  this configuration;
- `/` and `/index.html` retain their distinct observed freshness semantics; and
- security headers remain present on every path to which the global rule applies.

The crawler-resource and 404 cache headers are recorded, not compared to their rewrite-generated
baseline values. A surprising new value is reviewed for safety, but difference alone is expected.

### Production after an owner-approved merge

Repeat the fourteen-path matrix against **both** production hostnames on the exact `main`
deployment. That is twenty-eight responses. Associate the evidence with the exact merge SHA and
successful deployment record. Prove the served root HTML against the merged `index.html` blob,
while preserving the H18 boundary: a successful exact-SHA deployment record plus behavior supports
API deployment identity; downloaded JSON does not prove the deployed Function source blob.

Current production is not a Preview Deployment, so the platform adds no automatic `noindex` there.
This matrix therefore owns the **operational** proof of decision 6, in both directions, on both
hosts:

- the four API representations — `/api/news`, `/api/news/hazard`, `/api/news/` and
  `/api/news/hazard/` — **carry** `X-Robots-Tag: noindex`; and
- `/`, `/index.html`, `/robots.txt`, `/sitemap.xml` and every non-API `404` **do not**.

Both halves are required results, not observations. **If either is wrong in production, acceptance
stops and an immediate revert PR is opened rather than recording the discrepancy and continuing.**
A deindexed application and an indexable API are each a live defect, and neither waits for a later
unit.


The four non-API probes are governed by **decision 3.2** on this surface. A probe intercepted by
platform mitigation records an earlier `403` under the conditions that decision sets, and that
response is WAF evidence rather than application-routing evidence. The routing result for all four
remains the immutable preview's to prove.

Record after-bytes for the six changed paths per host and compare them with the 1,220,466-byte
per-host baseline. This measurement is evidence, not a fixed pass threshold beyond the explicit
4,096-byte 404 bound and the prohibition on serving the application shell.

**Attribution is split rather than reported as one number**, because the six paths did not all stop
serving the shell for the same reason:

- the paths attributable **directly to the routing change** — `/robots.txt`, `/sitemap.xml`,
  `/this-page-does-not-exist` and `/random/deep/junk` — are reported with their own before and after
  totals;
- the paths **intercepted by platform mitigation** — `/index.php` and `/wp-admin` — are reported
  separately, noting that the routing change alone would also have ended shell service on them, as
  the preview demonstrates, so the mitigation is the proximate cause on this surface and not the
  only sufficient one; and
- the **combined measured saving** is reported as its own figure, distinct from both.

A single combined number would credit the routing change with a saving that platform mitigation
delivered on two paths, which is the kind of claim this contract already declines to make elsewhere
by forbidding G1 credit for this measurement.


Search Console submission and indexing results happen only after production verification and
require separate owner action. They are not inferred from correct HTTP responses.

## Acceptance criteria

| ID | Required result | Required evidence before implementation merge |
|---|---|---|
| SEO01 | `index.html` contains exactly one absolute canonical equal to `https://olapono.nechicoa.app/`. | Dependency-free source test, DOM assertion and mutations for removal, duplication, relative form, fallback host and `/index.html`. |
| SEO02 | `/` and `/index.html` remain `200` on preview, carry the same canonical and are deliberately not redirected. | Immutable-preview path matrix with redirect counts and parsed HTML. |
| SEO03 | The immutable preview advertises the production canonical rather than its preview hostname. | Preview HTML capture and SEO01 source assertion. |
| SEO04 | Across the eight-file production denominator, the custom hostname occurs in exactly the three authorized public artifacts, with no generated or preview hostname in any of them and no hostname added to another production file. | Dependency-free scan of the enumerated production files and discriminating mutations in an authorized and unauthorized file. |
| SEO05 | The rendered title and decoded meta description exactly match the contract and do not present OlaPono as an issuing authority. | Source/DOM tests plus exact-value mutations; read-only copy review. |
| SEO06 | `robots.txt` is host-agnostic, permits crawling, advertises the custom sitemap once and does not disallow `/api/` or suppress either hostname. | Dependency-free parser, mutations and preview response. |
| SEO07 | `sitemap.xml` is valid XML with one `<url>` and the sole canonical-root `<loc>`. | Dependency-free parser, add/remove/wrong-host mutations and preview response. |
| SEO08 | Future indexable-path changes own the sitemap and its assertions. | Durable rule in this contract plus implementation handoff acknowledgement; no undocumented path is added by this unit. |
| SEO09 | Both News API representations and both trailing-slash aliases carry `X-Robots-Tag: noindex`; no HTML, crawler-resource or non-API 404 response carries it. | Config test, removal, global-scope and scope-narrowing mutations, and complete preview matrix. |
| SEO10 | The four named probe paths return genuine `404`, serve the committed `404.html` body and never serve `index.html`. | Immutable-preview status/body capture for all four paths. |
| SEO11 | `404.html` is dependency-free, script/feed-free, contains a root link, makes no emergency-state claim, contains no canonical hostname and is at most 4,096 bytes. | Dependency-free source assertions, content review, served-body comparison and mutations. |
| SEO12 | No HTML rewrite captures either canonical API path, an unknown API-namespace path or an arbitrary unknown non-API path; hash alert deep links remain unaffected. | Semantic config test, rewrite mutations, existing deep-link DOM suite and fourteen-path preview matrix. |
| SEO13 | As scope isolation rather than ratification, `/` retains `public, max-age=0, must-revalidate`; `/index.html` retains `no-cache, no-store, must-revalidate` plus `Pragma: no-cache` and `Expires: 0`. | Before and immutable-preview header matrix; repeated after merge on both production hosts. |
| SEO14 | New crawler-resource and 404 cache headers are recorded without treating departure from rewrite-generated baseline headers as an automatic regression. | Preview evidence and explicit review note for each new resource class. |
| SEO15 | Both query-strip route objects and their delete transforms remain unchanged. | Parsed-config assertions and direct config mutations; existing API handler cases receive no false credit. |
| SEO16 | All five global security headers and exact values remain unchanged, with no CSP weakening. | Parsed-config assertions, one or more value/removal mutations and preview header matrix. |
| SEO17 | API response shapes, caps, query refusal, cache identity, hazard filtering and failure semantics remain unchanged apart from the robot header. | Existing pure/DOM/news suites plus preview API observations. |
| SEO18 | The SEO/config suite runs under `npm test` with nothing installed and adds no runtime dependency. | Clean dependency-free run, `package.json` inspection and package-script mutation. |
| SEO19 | Every new decision class is load-bearing under the existing complete mutation verdict. | Final mutation log: one verdict per declared case, complete `X of X`, zero `MISSED`, zero `ANCHOR LOST`, zero `AMBIGUOUS`. |
| SEO20 | The final implementation head receives one attempt-1 hosted verdict under the existing required jobs and C12 ceiling. | GitHub check records tied to the exact head; no rerun replaces the first verdict. |
| SEO21 | The immutable preview proves the platform-behavior bullets it can prove across the fourteen enumerated paths, and records the automatic Preview Deployment `noindex` as a platform artifact. | Dated matrix with exact host, access method, headers, bytes and body class; no secret or IP retained. Per decision 6.1 the preview does not evidence the `noindex` boundary; configuration assertions and discriminating mutations carry the application-controlled scope before merge. |
| SEO22 | Post-merge production verification repeats all fourteen paths on both hosts, associates them with the exact successful deployment, and proves the decision 6 header boundary **operationally in both directions**: the four API representations carry `noindex`, and HTML, crawler resources and non-API 404s do not. | Twenty-eight-response matrix, merge SHA, deployment record and HTML blob comparison. A wrong boundary in production stops acceptance and opens an immediate revert PR. |
| SEO23 | The six changed paths per host no longer transfer six copies of the application shell, with before/after bytes reported under **split attribution** per decision 3.2 — the paths the routing change ended, the paths platform mitigation intercepts, and the combined saving each stated separately — and without claiming G1 credit. | Measured production comparison against 1,220,466 bytes per host. |
| SEO24 | Search Console submission and observed indexing are not claimed by repository or HTTP evidence. | Explicit `NOT DONE` until separately authorized owner action records dated Search Console evidence. |
| SEO25 | Visible headings, webcam alt text and other accessibility/content work remain unchanged. | Diff inspection; those findings stay queued for a separate visible-markup unit. |
| SEO26 | The SEO/config suite contributes to the pure job's measured total rather than executing silently. | `npm test` moves from the 580-assertion/four-suite baseline to a recorded `580 + N` total across five standard summary lines, with zero failures. |
| SEO27 | Both trailing-slash API aliases still return `200` with unchanged JSON payload semantics; this unit converts neither into a `404`, a redirect or a canonicalized form. | Preview and post-merge matrices plus the existing API suites. Preservation is recorded as scope isolation, not ratification of permanent public API. |

## Non-goals

This unit does not authorize:

- a redirect between production hostnames or between `/index.html` and `/`;
- deletion of the generated hostname or either remote branch;
- Search Console registration, sitemap submission or an indexing claim;
- visible heading, webcam-alt, layout, navigation or accessibility changes;
- Open Graph, social-card, favicon, manifest, structured-data or keywords metadata;
- new pathname routes, service workers, offline behavior or a build system;
- API payload, classifier, feed, cache, WAF or rate-limit behavior beyond API-only `noindex`;
- certificate purchase, installation or TLS-termination changes for either Vercel-served hostname;
- a runtime dependency or third-party SEO package;
- CSP, security-header, query-normalization or branch-protection weakening; or
- any change to the owner-accepted page-weight deferral, G1 verdict or browser matrix.

The later implementation is one bounded unit because routing, crawler resources, canonical identity,
metadata and their deployment evidence are one coupled technical-indexing surface. The visible
heading and alternative-text findings remain separate because they change page content and require
their own accessibility and browser review.
