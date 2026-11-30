# OlaPono — Vercel Web Analytics Acceptance Contract

**Status:** Authoritative at VA01–VA20; a second narrow CSP evidence-form clarification is
owner-authorized and under Codex read-only review

**Contract owner:** ChatGPT Codex

**Implementation owner after this contract merges and the owner separately authorizes it:** Claude Code

**Authority date:** 2026-11-29, Hawaiʻi time

## 1. Objective

Enable Vercel Web Analytics for OlaPono's single static application page without ending the
project's dependency-free runtime, weakening its Content Security Policy, scripting the inert
404 page, or implying that infrastructure availability proves visitor data was collected.

This unit covers the standard page-view signal produced by Vercel's official plain-HTML snippet.
It does not add custom events, tab or hash-route tracking, user identifiers, consent controls,
experimentation, Speed Insights, or a new analytics vendor.

## 2. Dated baseline and evidence limits

The following observations establish the starting state. They are dated external state, not
permanent guarantees:

- The owner reported enabling Web Analytics in the Vercel dashboard on **2026-11-29 HST**.
- Codex inspected the authenticated project Analytics page on **2026-11-29 HST**. It displayed
  **Get Started**, **0 visitors**, **0 page views**, and no collected data for the selected period.
- After the #73 deployment, Codex observed both production hosts return `200` JavaScript for
  `/_vercel/insights/script.js` at 4,518 bytes. This proves that the Analytics client route was
  served at those requests; it does not prove that OlaPono loaded it or transmitted a page view.
- Codex inspected that served client on **2026-11-29 HST** and confirmed that its page-view request
  uses `POST` with a JSON body. The deployed client may change, so the browser must still measure
  the final preview and production requests rather than inherit this observation.
- A repository scan found no Analytics bootstrap or script element on `main` at `29a8fa4`.
  `package.json` had no runtime dependencies. The CSP allowed the external same-origin script and
  collection request through `'self'`; its existing `'unsafe-inline'` source allowed the proposed
  inline bootstrap.

The evidence classes remain distinct:

| Evidence | What it proves | What it does not prove |
|---|---|---|
| Script route returns `2xx` JavaScript | Vercel served an Analytics client for that request | The application referenced it, it executed, or data was received |
| Browser Network shows `POST /_vercel/insights/view` returning `200`–`299` | That browser transmitted the standard page-view request and Vercel returned a successful HTTP status | Dashboard aggregation, completeness across visitors, or legal/privacy compliance |
| Dashboard later shows a page view | Vercel reported receiving and aggregating at least one event for the dated observation | Complete measurement, attribution accuracy, or tracking for blocked clients |

Vercel's statements that Web Analytics uses no third-party cookies and derives a daily visitor
hash are vendor documentation, not an independent privacy audit. See
<https://vercel.com/docs/analytics/privacy-policy>.

## 3. Binding implementation decisions

### 3.1 Plain HTML, same-origin, dependency-free

Implementation uses the official Vercel plain-HTML bootstrap exactly once in `index.html`, followed
by exactly one deferred, same-origin script element whose source is
`/_vercel/insights/script.js`:

```html
<script>
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
</script>
<script defer src="/_vercel/insights/script.js"></script>
```

The bootstrap precedes the external script. No `async`, integrity guess, external CDN hostname,
package import, build transform or framework adapter substitutes for this pair. The implementation
must follow Vercel's current official plain-HTML instructions, but a later vendor-doc change that
requires a materially different integration stops the unit for contract review rather than being
silently adopted. Official quickstart: <https://vercel.com/docs/analytics/quickstart>.

Under decision 3.3, application code makes no manual `va()` call, so the queue initializer is
functionally inert for this implementation: the external client emits the standard page view by
itself. The bootstrap is retained solely for fidelity to Vercel's published plain-HTML snippet, not
because this contract treats it as necessary for page-view collection. That choice has a CSP cost
recorded below.

`package.json` retains no `dependencies` member with runtime packages, `package-lock.json` retains
only verification dependencies, and `npm test` continues to work with nothing installed.

### 3.2 CSP and security headers remain exact

The external same-origin script and collection path are permitted by the current
`script-src 'self'` and `connect-src 'self'`. The inline bootstrap is permitted only by the current
`script-src 'unsafe-inline'`; `'self'` does not authorize inline code. This unit therefore makes the
bootstrap depend on a source the policy already contains. A future CSP-hardening unit that removes
`'unsafe-inline'` must hash the exact bootstrap or deliberately remove it under a new decision.

The implementation does **not** add `va.vercel-scripts.com`,
`cdn.vercel-insights.com`, a wildcard Vercel origin, `unsafe-eval`, a nonce, or any other CSP source.
The complete Content Security Policy and the other four security headers remain byte-for-byte equal
to the contract baseline.

If the immutable preview or production browser evidence shows that the official same-origin
integration requires an external origin or a CSP relaxation, stop and return for a contract
decision. Do not widen the policy merely to make a request pass.

The CSP verdict is attribution-scoped and evidence-based. For every violation, record the blocked
URI, the effective directive and the Console's document or source location. The effective directive
is worth recording precisely rather than paraphrasing: a blocked script element reports `script-src`
when `script-src-elem` is absent from the policy, so the directive named is the one that actually
matched and not necessarily the one a reader would expect.

A **Network initiator or initiator chain is required only when a request row exists.** A resource
blocked by CSP before the request is issued never produces one — the enforcement happens in the
document, not on the wire — so for a pre-request block the report instead states explicitly that no
request row exists, and the Console fields above are the complete required evidence. An initiator
that cannot exist is not missing evidence, and demanding it would stop acceptance on the most common
violation shape rather than on anything unproven.

**The absence of a request is not by itself attribution.** It establishes only that enforcement
preceded the wire, and it is equally consistent with a blocked Analytics resource. Attribution must
be corroborated from the blocked URI or path together with the surrounding successful requests. A
violation is Analytics-attributable when its blocked URI is an Analytics integration path, or when
its initiator chain — where one exists — traces to the contracted bootstrap, client, request or
another resource that client causes to load. It is an unrelated platform artifact only when its
blocked URI is an origin or path outside the integration, that origin is absent from the configured
policy, and the contracted Analytics requests are separately observed to have succeeded.

If the evidence is absent or ambiguous, the applicable criterion is not satisfied and the unit stops
for review rather than assigning the violation to the more convenient class. An unrelated platform
artifact neither fails nor proves the Analytics integration, and does not authorize an allowlist
entry for injected preview tooling.

This is the CSP consequence of the same injected-toolbar behavior recorded in SEO decision 6.1 as
a preview-only response-header and byte-identity artifact. The SEO contract governs its indexing
consequence; this contract governs attribution of the resulting browser CSP evidence.

### 3.3 Only the application document is instrumented

The snippet appears in `index.html` only. It is absent from `404.html`, API functions, crawler
resources and every test fixture that could become served content. `404.html` remains script-free,
self-contained, under 4,096 bytes as served before transport encoding, and free of remote origins.

The unit records standard document-load page views. It does not add manual `va()` calls, custom
events, tracking for the five in-page views, hash transitions, alert identifiers, island selection,
search parameters, API responses, feed contents, the Anthropic key or any local-storage value.
The vendor client currently reads its own `__va_attribution` local-storage namespace; this contract
does not claim the vendor script never accesses local storage. It requires OlaPono not to supply its
own local-storage or application values and requires the actual test request to be inspected.

The observed client also contains two conditional capabilities that this unit does not activate.
`va("enableCookie")` can issue `GET /_vercel/insights/session`, but OlaPono makes no `va()` calls, so
that request should be absent. A dynamic import of a same-origin flags sibling can occur only when
the document contains `[data-flag-values]`; `index.html` contains none. Adding either activation is
a separate behavioral decision, not an incidental extension of this contract.

### 3.4 Existing SEO and routing behavior is preserved

The canonical, title, description, `robots.txt`, `sitemap.xml`, genuine 404 behavior, API-only
`noindex` boundary, trailing-slash API aliases, query-strip routes, security headers and both
production hostnames remain governed by SEO01–SEO27. Analytics does not change their acceptance
status. The committed HTML blob identity necessarily changes; the prior `d528c6c3…` digest remains
historical rather than being described as current after deployment.

### 3.5 Draft Vercel Agent PRs are quarantined

Draft PRs **#74** and **#75** were generated outside the project's claim-first workflow and overlap
the implementation. They are not an implementation base, authority, or evidence source. In
particular, the implementation must not inherit their runtime dependency, lockfile expansion,
external CSP origins, scripted 404 page or weakened dependency assertions. Closing or deleting
either draft or branch is a separate owner decision and is not authorized by this contract.

## 4. Test and mutation authority

The implementation adds dependency-free assertions to the existing pure SEO/config suite. The
suite must emit its normal numeric summary, remain one of the five measured pure suites, and make
the following properties independently visible:

1. exactly one Analytics bootstrap and exactly one Analytics script exist in `index.html`;
2. the bootstrap is the bounded queue initializer, and it precedes the external script;
3. the external script source is exactly `/_vercel/insights/script.js`, is relative/same-origin and
   carries `defer`;
4. no Analytics script or bootstrap exists in `404.html` or another production file;
5. `package.json` still has no runtime dependencies and the lockfile has no runtime Analytics
   package;
6. the CSP and four other security-header values are unchanged exactly;
7. SEO01–SEO27's crawler, routing, API and 404 assertions remain green; and
8. the Analytics region matches the bounded snippet exactly, and application source contains zero
   `va()`-style invocations outside the queue initializer. Whether a browser request contains an
   application datum belongs to the Network inspection in VA06/VA12, not a source assertion.

The mutation harness adds one discriminating case for each independently restorable defect at
minimum: remove the bootstrap, remove the external script, duplicate the pair, reverse their order,
drop `defer`, change to a wrong same-origin path, change to a cross-origin source, place the snippet
on `404.html`, add a runtime Analytics dependency, and widen the CSP. Every new case must be shown
capable of breaking the named assertion; zero `MISSED`, `ANCHOR LOST` and `AMBIGUOUS` is required.
An existing mutation case may supply the `404.html` proof if its mutation and expectation actually
exercise the same invariant; do not add a duplicate verdict line merely to rename existing proof.

Pure, DOM and mutation totals are recorded before and after. A green suite proves only the
assertions above, not browser transmission or dashboard collection.

## 5. Live evidence sequence

### 5.1 Immutable final-head preview

After the last implementation commit and before merge, test that exact immutable preview in the
owner's already authenticated Vercel browser session. The owner performs the browser evidence steps,
with Codex assisting in that authenticated session if requested. Claude's environment cannot supply
this evidence. **No protection-bypass value is created or used for this unit.** No cookie, token,
authenticated URL or IP address may enter the repository, PR body, PR comment or test output.

Record the dated deployment id, immutable hostname and final-head commit, then verify:

- the document and `/_vercel/insights/script.js` load successfully;
- the script response is JavaScript and comes from the same preview origin;
- Network shows `POST /_vercel/insights/view` returning a `200`–`299` response for a clean document
  load;
- no CSP violation attributable to the Analytics integration is emitted. Record any unrelated
  preview-platform violation and its blocked origin separately; it neither satisfies nor defeats
  this proof;
- the authenticated preview document's response headers are inspected in DevTools and the served
  CSP is recorded for comparison with the exact baseline. If that specific method cannot supply a
  trustworthy value, record the method attempted and the specific reason it failed rather than
  invoking preview protection as a standing exemption or inferring equality. VA04's post-merge
  capture on both production hosts remains the authoritative exact live-value proof either way.
  **If the captured value differs from the pinned baseline, acceptance stops**: record both values
  in full, and resolve the difference through an authorized code, configuration or contract change
  before merge. A difference is never set aside as a presumed platform artifact, because the
  platform is not known to rewrite this header and treating an unexplained difference as benign
  would discard the only measurement that could reveal a real policy change;
- the request URL and body contain no Anthropic key, local-storage value, alert/feed body, island,
  custom event or other application datum; and
- the 404 page, crawler resources, API `noindex` boundary and representative routing matrix retain
  their contracted behavior.

Content blockers may prevent Analytics requests. The evidence pass uses a clean browser context
without such blocking and records that condition; it does not claim all visitor browsers will send.
If preview protection itself adds platform headers, record them as platform artifacts rather than
using them to prove production behavior.

The owner reports the request method, same-origin URL path, response status, the preview document's
served CSP value or the failed method and specific reason it could not be captured, and whether the
Console showed any CSP violation. For each violation the report gives the blocked URI, the effective
directive, the Console document or source location, and either the Network initiator chain or an
explicit statement that no request row exists, followed by the resulting attribution and what
corroborates it. The report also states whether any query or request-body field carried a prohibited
application datum. A screenshot cropped before those fields is not sufficient.

If the preview returns a non-`2xx` response for a documented platform reason, record the method,
status and platform evidence
as a preview artifact and let VA13 carry the operational transmission proof on production. An
unexplained rejection or missing request stops the unit for contract review.

Network inspection also records whether `GET /_vercel/insights/session` appears. It is not required
for page-view acceptance and should be absent because this unit never calls `va("enableCookie")`.
If it appears, record its status and initiator and investigate the unexpected activation; do not
mistake it for the required page-view `POST` or treat its status as the VA11 page-view verdict.

### 5.2 Post-merge production

After an owner-approved merge and successful exact-`main` deployment, repeat the browser Network
proof on **both** `https://olapono.nechicoa.app/` and
`https://pacific-watch.vercel.app/`. Each host must load its own same-origin script and send an
`POST /_vercel/insights/view` request that returns `200`–`299`, without a CSP violation attributable
to the Analytics integration. Any other production CSP violation is recorded and reviewed
separately rather than silently accepted. Re-run the production SEO/API boundary checks affected by
the new deployment and record the new served `index.html` blob, byte count and SHA-256 digest
against merged `main`.

The Vercel dashboard observation is a separate, dated owner-visible check. The owner rechecks the
Production environment between **5 and 15 minutes** after the two-host verification window. Record
the recheck time, the two tested hostnames, selected environment and the displayed visitor/page-view
counts. A delayed dashboard row does not rewrite the browser evidence. If the counts remain zero,
retain an Outstanding Verification item with those exact observations; if the bounded recheck is
not performed, VA16 is not satisfied.

## 6. Acceptance criteria

| ID | Criterion | Required evidence |
|---|---|---|
| VA01 | The owner-authorized dashboard enablement and the zero-data starting state are recorded with date and source | Board and implementation evidence |
| VA02 | `index.html` contains exactly one vendor-fidelity bootstrap, recorded as inert under 3.3, followed by exactly one deferred `/_vercel/insights/script.js` element | Pure source test and mutation cases |
| VA03 | The integration is same-origin and adds no runtime package, framework adapter, build step or external analytics origin | Package/lockfile/config assertions and diff review |
| VA04 | The complete CSP and four other security headers remain exact. The authenticated preview document's CSP header is recorded from DevTools, or the attempted method and specific reason it could not supply a trustworthy value are recorded; preview protection alone is not an exemption. A captured preview value that differs from the pinned baseline stops acceptance until the difference is resolved by an authorized change. The authoritative exact live-value proof is supplied post-merge on both production hosts | Pure config assertion, CSP-widening mutation, dated preview header attempt and two-host live production header capture |
| VA05 | `404.html` remains inert, self-contained, script-free and no more than 4,096 bytes as served before transport encoding | Pure test and preview/production response |
| VA06 | No custom events, manual navigation tracking, user identifiers or application/feed/local-storage data are supplied by OlaPono to Analytics | Exact-region source test, diff review and Network request inspection |
| VA07 | SEO01–SEO27, both API aliases and the API-only `noindex` boundary remain satisfied | Existing suites plus preview/production matrix |
| VA08 | Every new pure assertion contributes to the standard summary; before/after totals and five suite summaries are recorded | Hosted pure-job log |
| VA09 | Each new mutation case is discriminating; the final hosted corpus has one verdict per declared case and zero failure classes | Mutation log and tally |
| VA10 | Pure, DOM and mutation jobs pass attempt 1 on the immutable final head | Required GitHub checks |
| VA11 | The immutable preview loads the client and either returns `200`–`299` for `POST /_vercel/insights/view` without a CSP violation attributable to Analytics, or records a demonstrated platform rejection that VA13 must supersede. Every violation is classified from its blocked URI, effective directive and Console source, plus the initiator chain where a request row exists or an explicit statement that none does; attribution is corroborated by the blocked origin and the separately observed success of the contracted requests, never by the absence of a request alone. Ambiguous attribution stops acceptance, and an unrelated preview-platform violation is neither an Analytics failure nor evidence of success | Dated owner-controlled browser Network and Console capture |
| VA12 | The preview request exposes none of the prohibited secret or application data classes; the report distinguishes the required view `POST` from any unexpected session `GET` | Dated request URL/body and initiator inspection |
| VA13 | Both production hosts independently load the same-origin client and return `200`–`299` for `POST /_vercel/insights/view` after merge without a CSP violation attributable to Analytics, classified by the same evidence form §3.2 sets for the preview; any other production CSP violation is recorded for separate review, and production has no injected preview toolbar to explain one | Dated owner-controlled browser Network and Console captures |
| VA14 | The exact-`main` deployment is successful and its required jobs pass | Deployment record and GitHub checks |
| VA15 | The new production HTML blob, size and SHA-256 are tied to merged `main`; the prior digest is historical | Git blob and two-host response comparison |
| VA16 | The owner performs the bounded 5–15-minute Production-dashboard recheck and records its time, both tested hosts, selected environment and displayed counts; a zero result remains open | Dated owner-visible dashboard observation |
| VA17 | Vendor privacy statements are attributed to Vercel and are not presented as an audit or legal conclusion | Evidence record wording |
| VA18 | Draft PRs #74/#75 are not merged, rebased into, copied from or cited as implementation authority | Git/PR review |
| VA19 | The preview uses the owner's authenticated Vercel session; no protection-bypass value is created or used, and no access material enters public artifacts | Owner report plus repository and PR scan |
| VA20 | Browser coverage beyond the explicit preview and two-host Network checks remains `NOT TESTED` | Board and evidence record |

## 7. Failure responses and ownership

Stop the implementation and return for contract review if the official integration requires an
external Analytics origin, runtime dependency, scripted 404 page, CSP relaxation, custom payload,
or materially different vendor snippet. Do not reinterpret a failing criterion as optional.

After this contract merges, Claude Code may claim the implementation only under separate owner
authorization. The implementation claim stays active through merge because it changes production
behavior. Post-merge browser, dashboard and blob evidence must remain attributable and dated; any
unverified item stays live on the board rather than being inferred from a green suite.
