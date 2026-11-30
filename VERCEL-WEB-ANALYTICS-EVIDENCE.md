# OlaPono — Vercel Web Analytics implementation evidence

**Unit:** Vercel Web Analytics implementation, VA01–VA20

**Governing contract:** [`VERCEL-WEB-ANALYTICS-CONTRACT.md`](VERCEL-WEB-ANALYTICS-CONTRACT.md), merged as #76 in `1f2d63a`

**Implemented by:** Claude Code, under owner authorization dated 2026-11-29, Hawaiʻi time

**Status:** local verification complete; **browser, production and dashboard evidence NOT CAPTURED** — those steps are owner-executed

This record separates what the committed source proves from what only a browser can prove. A green
suite proves the document declares the contracted integration. It proves nothing about whether any
browser executed the client, transmitted a page view, or whether Vercel aggregated anything. Those
are VA11–VA13 and VA16, and they are not satisfied by anything in this file yet.

## 1. What this unit changed

| File | Change |
|---|---|
| `index.html` | the Analytics pair from decision 3.1, added once in `<head>` immediately before `</head>`, with a comment recording why the initializer is inert and which CSP source it depends on |
| `test/seo-config.test.js` | 22 new assertions, a `scripts()` reader, the bounded snippet constants, and `package-lock.json` as a non-served subject |
| `test/mutation-check.js` | 15 new cases and `package-lock.json` as a mutation subject |
| `AI-HANDOFF.md` | the claim, #76's merge record, and the swept current-state region |
| `VERCEL-WEB-ANALYTICS-EVIDENCE.md` | this file |

Nothing else. No `vercel.json`, no CSP or security header, no `404.html`, no API function, no
`package.json`, no `package-lock.json`, no workflow, no Vercel or dashboard setting, and no
dependency of any kind. `package.json` still declares no `dependencies` member and
`devDependencies` is still `jsdom` alone.

### 1.1 The committed document's new identity (VA15 is not yet met)

| | blob | committed LF bytes | SHA-256 of committed content |
|---|---|---|---|
| before, `main` at `1f2d63a` | `ca9e4e44541b` | 203,704 | `d528c6c3f379f513…` |
| after, this branch | `f279e2e815d3` | 204,349 | `69966225ca1501c0…` |

These are **committed bytes, not served bytes**, and the distinction is not pedantic here. The
immutable preview is protection-gated and can carry platform injection, so a committed blob is not
evidence of a response body by definition. **VA15 is satisfied only by the post-merge two-host
capture**, which supplies the actual served byte count and either establishes or rejects byte
identity against merged `main`.

The integration costs **645 committed bytes**, of which the comment is the larger part.
`d528c6c3…` is now **historical**: it was the production identity through #76 and is no longer
current once this merges.

## 2. Implementation decisions

### 2.1 Placement

The pair sits in `<head>`, immediately before `</head>`, after the stylesheet links and the
pre-paint theme script. Decision 3.1 fixes the snippet and its internal order but not its position,
so the position was chosen to keep the critical rendering path untouched: the theme script must run
before first paint, and nothing was inserted ahead of it.

### 2.2 The CSP is unchanged, and the dependency is now recorded

No CSP source was added, and the complete policy and the other four security headers are
byte-for-byte what they were. The external client and its collection request are same-origin and
permitted by `script-src 'self'` and `connect-src 'self'`.

The inline initializer is a different matter, and the contract's §3.2 is explicit about it: `'self'`
does not authorize inline code, so the initializer is permitted **only** by the existing
`script-src 'unsafe-inline'`. This unit therefore makes a new thing depend on a source the policy
already contained. The comment in `index.html` says so at the point of use, because that is where a
future CSP-hardening unit will be reading.

### 2.3 The initializer is inert, and is asserted anyway

Decision 3.3 forbids manual `va()` calls, and the external client emits the standard page view by
itself, so nothing will ever enqueue anything and the queue initializer does no work here. It is
retained for fidelity to Vercel's published plain-HTML snippet, which §3.1 requires, and it is
asserted exactly — including its internal order relative to the client — because a vendor-fidelity
requirement is still a requirement. VA02's assertion is about fidelity to the published snippet, not
about page-view collection, and the suite's comments say so.

### 2.4 Where each property is actually proved

| Property | Proved by | Mutation-proven by |
|---|---|---|
| exactly one Analytics client, at the contract path | `index.html loads the Analytics client exactly once`, `the Analytics client source is exactly the contract path`, `a script element immediately follows the Analytics queue initializer` | client removed; pair duplicated; wrong same-origin path |
| the client is same-origin | `the Analytics client names no remote origin` | loaded from the vendor CDN |
| the client is deferred | `the Analytics client is deferred` | `defer` dropped |
| exactly one initializer, matching the snippet | `declares the Analytics queue initializer exactly once`, `matches the contract snippet exactly` | initializer removed; pair duplicated; initializer rewritten unbounded |
| the initializer precedes the client | `the Analytics queue initializer precedes the Analytics client` | client placed first |
| OlaPono supplies nothing to the queue | `no script outside the initializer calls the Analytics function`, `…touches the Analytics queue` | manual call added; queue push added |
| only the application document is instrumented | per-role `carries no Analytics snippet` | snippet placed on the 404 page |
| no Analytics package, runtime or dev | `package.json names no Analytics package`, `package-lock.json contains no Analytics package`, `package-lock.json declares no runtime dependency` | runtime dependency added; dev dependency added; lockfile entry added |
| the CSP is unchanged | section 9's per-directive assertions, unchanged | CSP widened with the vendor origin |

### 2.5 Two deliberate non-additions

**VA05 reuses an existing mutation.** `404.html remains inert and script-free` is already proved by
`404.html loads no script` and the existing case `the 404 page loads application code`. The
contract's §4 clause permits that reuse and forbids a duplicate verdict line that merely renames
existing proof, so none was added. The new 404 case is a different invariant — an Analytics
reference in a file that is not the application document, which would also catch an initializer
smuggled in without a script element — and it names the Analytics-specific label.

**VA04 adds no assertion.** Section 9 already asserts the complete CSP directive by directive, so
widening `script-src` fails `the CSP keeps script-src unchanged`. The CSP-widening case lands on
that existing assertion. Note that the pre-existing CSP cases all *remove* a source or directive;
this is the first case that *adds* one, which is the direction this unit would have been tempted to
move the policy.

The per-role `carries no Analytics snippet` assertions are a generated family, like the per-directive
CSP assertions, and are proved by one representative case rather than one case per file.

### 2.6 The lockfile is a subject, but not a production file

VA03 gives this suite authority over `package-lock.json`. It is not a served artifact, so it stays
out of the suite's production-file denominator — the hostname loop there is about public artifacts,
and a lockfile naming a package registry is not a leak. It is read through a separate `AUX_ROLES`
map and is a mutation subject, because an assertion no case can reach is unproven.

### 2.7 Three selector errors, each found by a different mechanism

**The first was a vacuous pass.** The initial assertions selected the Analytics client by matching
`insights` against each script's `src`. That is self-defeating: the mutant that matters most —
repointing the client at `https://va.vercel-scripts.com/v1/script.js` — contains no `insights`, so
the selector would have found no element, the "names no remote origin" assertion would have tested
the empty string, and the case would have passed vacuously. It was caught by writing the
cross-origin case and reasoning about what it would actually hit, rather than by running it.

**The second was a scope error, and it was mine to see and I did not.** The fix was to assert over
the document-wide census of external scripts — "exactly one external script" — and this record
previously described the consequence, that any new remote script would fail the suite, as a
by-product *stronger* than the fix. That was the tell. VA02 requires exactly one **Analytics**
script. It does not authorize this unit to forbid a later, separately approved same-origin script
for an unrelated purpose, and dependency-freedom is a claim about runtime packages, not about the
number of script elements. An implementation unit announcing a new architectural constraint as a
bonus is making a decision that belongs to a contract. Codex's read-only review of #77 caught it.

**The shape that satisfies both constraints** identifies the bootstrap exactly and takes the client
to be whichever script element immediately follows it. A CDN substitution remains the element under
test, so the vacuity fix is preserved; an unrelated script elsewhere in the document is not an
Analytics-contract violation, so the overreach is gone. Cardinality is counted on the contracted
path alone, and the ordering assertion is stated over the contracted-path element so that a
reversed pair fails *that* assertion directly instead of being diagnosed as a missing client.

**The third was an unbounded assertion message, and only CI found it.** The positional selector
fixed the scope error but introduced a new hazard: when a mutant removes the client, the element
immediately following the initializer is the application's own inline script, and the body
assertion then printed that script as its `got` value — **one line of 132,919 characters**, since
`index.html` carries about 130 KB of inline application code.

That is not merely an unreadable diagnostic. On the hosted run the child process emitting it had its
output truncated, so the harness saw three of the five assertions that actually failed, did not see
`index.html loads the Analytics client exactly once` among them, and reported **`MISSED` against a
case the suite catches**. Locally the same mutant produced all five failures and was `CAUGHT`. The
first hosted run of the rebased head therefore failed on a case that was not actually unproven, and
the earlier hosted runs passed only because they happened not to be truncated at that point.

Two changes close it. The body is now compared **by length** rather than by content, so the printed
value is a number — the longest line the suite can emit on any mutant is now 122 characters against
132,919 before. And the candidate client is only treated as a client when it is actually external,
so a mis-selection is reported once, on its own terms, instead of cascading through every shape
assertion against unrelated code. The cardinality check also moved **first**, so the clearest single
failure is the earliest line printed and survives truncation.

The general lesson is worth more than the fix: **an assertion that can print an unbounded value is a
latent failure in the harness, not just an ugly message.** A test suite whose output volume depends
on the mutant is one whose verdict depends on the environment, and that is exactly the property C13
exists to prevent. The three errors were found three different ways — the first by reasoning about a
case before running it, the second by Codex's read-only review, the third only by a hosted run
behaving differently from a local one.

## 3. Measured local verification

Figures are read from the runs' own output, not inferred.

| Suite | Before (`main` at `1f2d63a`) | After | Delta |
|---|---|---|---|
| pure, across five suite summaries | 725 | **747** | +22 |
| DOM behaviour | 671 | **671** | 0 |
| mutation corpus, declared cases | 289 | **304** | +15 |

The DOM total is unchanged, and that was verified rather than assumed: the suite builds its DOM with
`runScripts: 'dangerously'` but without `resources: 'usable'`, so jsdom does not fetch external
scripts and the new `<script src>` element adds no DOM behaviour. Had `resources` been set, this
unit would have introduced a network fetch into a suite that must run offline.

The five pure summary lines are 200, 35, 37, 308 and 167.

### 3.1 Mutation corpus

Measured locally: **304 of 304 mutations caught**, **304 verdict lines for 304 declared cases**,
zero `MISSED`, zero `ANCHOR LOST`, zero `AMBIGUOUS`, exit 0. This local run is what made the head
worth pushing; the hosted attempt-1 verdict on the final head is what VA09 and VA10 are satisfied
by, and it is reported where a run id can honestly be attached — see §8 on VA10.

Every anchor was checked for uniqueness in its subject before the cases were written, because
`runCase` reports `AMBIGUOUS` for an anchor that appears twice and `ANCHOR LOST` for one that has
moved, and both are fail-closed rather than informational.

**Four of the fifteen new cases fail exactly one assertion**, so those four assertions are each
proved in isolation rather than riding on a neighbour:

| Case | Assertion it is the sole proof of |
|---|---|
| the Analytics client loses its defer attribute | `the Analytics client is deferred` |
| the Analytics queue initializer is rewritten unbounded | `the Analytics queue initializer matches the contract snippet exactly` |
| application code calls the Analytics function directly | `no script outside the initializer calls the Analytics function` |
| application code pushes onto the Analytics queue | `no script outside the initializer touches the Analytics queue` |

The remaining eleven fail two to eight assertions each. Per-case counts, measured: 6, 5, 8, 4, 1, 3,
4, 1, 1, 1, 2, 2, 2, 2, 2.

**This was six before §2.7's scope fix, and the drop is a real cost of that fix rather than a
regression.** The positional selector couples the assertions deliberately: when the client is
identified as the element following the bootstrap, a wrong path or a reversed pair disturbs the
cardinality, path, origin and ordering checks together, so no single case is the sole proof of the
path or the ordering assertion any more. Each case still breaks the assertion it names, which is
what the contract requires of a case; what changed is that four assertions rather than six can be
shown to fail alone. Trading some isolation for not imposing an unauthorized architectural rule is
the right trade, but it is a trade and the record should say so rather than quietly restate "six".

### 3.2 The expect/label cross-audit

Every `expect` string of every `suite: 'seo'` case was checked against the labels the suite actually
prints, before the corpus was run: **64 seo cases, 68 expect strings, 0 orphans.** This is standing
practice here because a renamed assertion label silently converts a case into a `MISSED`, which has
happened in this repo once. It earned its place twice in this unit: labels moved when the
assertions were first written, and moved again when §2.7's scope error was corrected, which renamed
four expectations across the removal, duplication, ordering and wrong-path cases. The audit is what
confirms none was left quoting an old label.

The audit script is not committed. It reads the corpus as text rather than requiring it, because
requiring `test/mutation-check.js` executes the entire run.

## 4. Dated observation of the tested Analytics client

**Observed 2026-11-29 HST.** The client served at `/_vercel/insights/script.js` was **4,518 bytes**,
`application/javascript; charset=utf-8`, SHA-256 `ff99d37b7bef6369…`, **byte-identical on both
production hostnames**.

This section describes **that build of the vendor client on that date**. It is not a statement of
timeless vendor behaviour, and the deployed client may change without notice — which is precisely
why VA11 and VA13 require the browser to measure the final preview and the merged production
deployment rather than inherit anything recorded here.

What that client does:

- the page-view request is `POST /_vercel/insights/view` with a JSON body, issued through `fetch`
  with `keepalive`, so it appears under **Fetch/XHR** in a browser's Network panel. The event *type*
  is `pageview` while the *endpoint* is `view`;
- it builds its endpoints as `/_vercel/insights/<name>` and binds `view`, `event`, `session`,
  `identify` and `group`;
- `GET /_vercel/insights/session` exists but is **not** issued automatically. Its only call site is
  the `enableCookie` branch of `window.va`, reachable only by an explicit `va("enableCookie")` call
  or a `window.vaq` entry replayed into it. This unit makes no such call, so the request should be
  absent, and its appearance would mean something outside this contract ran;
- a dynamic import of a same-origin flags module occurs only when the document contains
  `[data-flag-values]`. `index.html` contains none, so it never fires;
- it reads its own `__va_attribution` local-storage namespace. This record does not claim the vendor
  script never touches local storage; VA06 constrains what **OlaPono** supplies, which is nothing.

### 4.1 The navigation coupling (dated, and the reason it matters)

Decision 3.3 says this unit adds no tracking for the five in-page views or for hash transitions.
That is true of OlaPono's source, and on the client observed on 2026-11-29 it is also true of the
client's own behaviour — which is the part that could have falsified it without any change to the
snippet.

On that build: the client patches **`history.pushState` only** and listens for `popstate`. Both
route through a guard that emits a page view only when the pathname differs, and it returns early
for a hash-only change. `index.html` navigates with **`history.replaceState`** and
**`location.hash`**, and never calls `pushState`. `replaceState` is not patched, hash-only changes
are excluded, and the pathname never changes — so the integration should send **exactly one
page-view request per document load**.

**The latent coupling, recorded because it is not obvious:** if a later unit moved those five
in-page views to `pushState` with distinct pathnames, this client would begin emitting a page view
per transition **with no change to the snippet, the CSP, this contract or these tests**. A
navigation change in this application is therefore also an Analytics-behaviour change, and should be
treated as one.

## 5. Immutable preview evidence (VA11, VA12) — NOT CAPTURED

Owner-executed under §5.1, in the owner's already-authenticated Vercel browser session. **No
protection-bypass value is created, requested or used for this unit.** Claude's environment cannot
supply browser evidence, which is why these criteria are not and cannot be marked met here.

When the final head's immutable preview is ready, the owner is asked to record, for one clean
document load:

1. the deployment id, the immutable hostname, and the final-head commit;
2. that the document and `/_vercel/insights/script.js` both load, and that the script is served from
   the same preview origin as the document;
3. the page-view request's **method, path and status** — the criterion is `POST
   /_vercel/insights/view` returning `200`–`299`;
4. the **served CSP value** read from the authenticated preview document's response headers in
   DevTools — or, if that specific method cannot supply a trustworthy value, the method attempted
   and the specific reason it failed. Deployment Protection is not a standing exemption, and
   equality with the baseline is never inferred. **If the captured value differs from the pinned
   baseline, acceptance stops**: both values are recorded in full and the difference is resolved by
   an authorized code, configuration or contract change before merge, never set aside as a presumed
   platform artifact;
5. whether the Console reported any CSP violation and, **for each one, its blocked URI, the
   effective directive, the Console document or source location, and either the Network initiator
   chain or an explicit statement that no request row exists** — followed by the attribution and
   what corroborates it. The effective directive is recorded as reported rather than paraphrased: a
   blocked script element names `script-src` when `script-src-elem` is absent from the policy, so
   the directive is the one that matched rather than the one a reader expects.

   A Network initiator is required **only where a request row exists**. A resource blocked before
   the request is issued never produces one, because enforcement happens in the document rather
   than on the wire, so an initiator that cannot exist is not missing evidence.

   The absence of a request is **not** attribution: it is equally consistent with a blocked
   Analytics resource. A violation counts as an unrelated platform artifact only when its blocked
   URI is outside the integration, that origin is absent from the configured policy, **and** the
   contracted Analytics requests are separately observed to have succeeded. Absent or ambiguous
   evidence stops acceptance rather than defaulting to the convenient class;
6. whether `GET /_vercel/insights/session` appeared, and if so its status and initiator — it is not
   required, and its status is never the VA11 verdict;
7. whether any query parameter or request-body field carried an Anthropic key, a local-storage
   value, an alert or feed body, an island selection, a custom event, or any other application
   datum.

Items 4 and 5 are what #78 and #79 settled, each after a preview pass exposed a problem the previous
wording could not handle. A capture cropped before the method, status or body fields does not
satisfy VA12. If the preview returns a non-`2xx` for a documented platform reason, that is recorded
as a preview artifact and VA13 carries the transmission proof on production; an unexplained
rejection or a missing request stops the unit.

### 5.1 Two superseded captures — historical, not acceptance evidence

Two owner-authenticated passes have been taken, on heads that are no longer final. Both are recorded
because each one produced a contract change, and because deleting them would hide how the acceptance
surface reached its current form.

**`1cfa3cb`, 2026-11-29 15:30–15:32 HST, deployment `8154438955`.** The client loaded from the same
preview origin, `POST /_vercel/insights/view` returned **`200`** initiated by `script.js` in 142 ms,
the payload held only the preview origin, client version and an empty referrer, and **no** session
request appeared. One CSP violation: Vercel's preview-toolbar injection attempting
`https://vercel.live/_next-live/feedback/feedback.js`. That pass produced **#78**, because VA11 then
read "without a CSP violation" unscoped and the toolbar's violation defeated its literal wording
while leaving its substance intact.

**`372e34f`, 2026-11-29 17:14 HST, deployment `8155818479`.** With cache disabled the client was
**network-fresh** — `200`, 2.4 kB transferred of a 4.5 kB resource, initiator `(index):499`, which is
exactly the line holding the client element in the committed document. The view `POST` returned
`200`. The served document CSP was captured in full and is **byte-identical to the pinned baseline**,
476 characters, verified against `vercel.json` and the suite's `EXPECTED_CSP`. No session request, in
a complete retained log of 123 requests. The payload was `{o, sv, r: ""}` — three fields, all of them
accounted for by the client source. One CSP violation again, the same toolbar script, with the
effective directive reported as `script-src` because `script-src-elem` is absent from the policy,
and **no Network initiator because the block happened before any request was issued.** That pass
produced **#79**, because §3.2 required an initiator chain that a pre-request block cannot produce.

**Neither is VA11, VA12 or VA04 evidence for the current head**, on two independent grounds.

Neither head is final: #78 and then #79 merged, this branch was rebased each time, and §5.1 requires
the pass on *that exact* immutable preview. Both rebases changed the board only — `index.html` is
blob-identical at `f279e2e8` throughout, as are both test files — but byte-identical inputs are not
substituted for observing how a new deployment behaves. That argument was tried and correctly
refuted during the SEO unit, and reusing it here would be worse, because the party making it is the
one who avoids repeating a capture.

And each predates the clarification its own findings produced. The 15:30 pass carries no served-CSP
value at all. The 17:14 pass carries one, and is complete in substance, but it reports the violation
in the form #78 required rather than the form #79 settled on — so even it would be judged against
rules written after it was taken.

What the 17:14 pass established durably, and what the next one should reproduce rather than assume:
the preview serves **the configured policy**, not a platform-relaxed one. The CSP matched baseline
exactly, and the toolbar was blocked rather than allowed. Before that measurement the strongest
available claim was an inference from the block alone; it is now a measurement, which is the better
kind of evidence and the reason the clarifications were worth their cost.

## 6. Post-merge production evidence (VA04, VA13, VA14, VA15) — NOT CAPTURED

Owner-executed on **both** `https://olapono.nechicoa.app/` and `https://pacific-watch.vercel.app/`
after an owner-approved merge and a successful exact-`main` deployment. Each host must load its own
same-origin client and return `200`–`299` for `POST /_vercel/insights/view` **without a CSP
violation attributable to the Analytics integration**, classified from the blocked URI, violated
directive and initiator evidence. Any other production CSP violation is recorded for separate review
rather than silently accepted — and in production there is no preview toolbar, so a violation there
would not have the explanation the preview's did.

**This pass carries the authoritative exact-CSP proof.** #78 made the two-host production header
capture the authority for VA04's live value, with the preview attempt recorded but never used to
infer equality. So the complete `Content-Security-Policy` and the four other security headers are
read from both hosts and compared byte for byte with the baseline the suite pins at
`test/seo-config.test.js`.

The served `index.html` blob, byte count and SHA-256 must be recorded against **merged `main`**, and
the prior `d528c6c3…` identity recorded as historical. This is the only step that can satisfy VA15,
since §1.1's figures are committed bytes rather than served bytes. The SEO boundary checks affected
by a new deployment — the API-only `noindex` directions on both hosts — are re-run at the same time.

## 7. Dashboard observation (VA16) — NOT DONE

Owner-visible and owner-executed. A bounded recheck of the **Production** environment between **5
and 15 minutes** after the two-host verification window, recording the recheck time, both tested
hostnames, the selected environment and the displayed visitor and page-view counts. If the counts
are still zero, that exact observation stays open under §8 rather than being treated as a pass or
silently dropped. Failing to perform the bounded recheck does not satisfy VA16.

## 8. What remains unproven

- **VA11, VA12, VA13, VA16** — no browser or dashboard evidence exists yet. Nothing in this file
  should be read as partial satisfaction of them.
- **VA10** is external evidence by construction and is deliberately not asserted in this file. The
  required GitHub checks establish it for whichever commit is final, and no commit can name the run
  that tests it, because that run starts after the commit exists. Writing a run id here would make
  this record name a verdict for a head it is not part of — the defect it would be claiming to fix.
  The run and head figures live in the PR body and the board, which are updated after the run
  completes.
- **VA14** — the exact-`main` deployment and its required jobs — correctly remains post-merge and
  unproven.
- **Browser coverage beyond those explicit checks stays `NOT TESTED`** (VA20). No iOS Safari,
  Chrome, Edge, Firefox or mobile Chromium result is claimed or inferred.
- **Whether any real visitor is measured.** An accepted request from one clean browser proves that
  browser transmitted and Vercel returned success. It says nothing about completeness, about clients
  with content blocking — which the contract explicitly declines to claim — or about attribution
  accuracy.
- **Vercel's privacy statements remain Vercel's** (VA17). Nothing here is an independent privacy
  audit or a legal conclusion.
- **Draft PRs #74 and #75** are quarantined under VA18. Neither has been merged, rebased into,
  copied from or cited, and neither diff has been read.
