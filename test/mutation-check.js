/* Mutation check for the DOM suite. Opt-in like test:dom, since it needs jsdom.

   Why this exists: review of PR #14 found a regression test that could not fail — both
   fixtures in the section carried the same reading, so the bug it was written to catch
   would have passed. Assertions that cannot fail are not evidence, and nothing in a green
   test run distinguishes them from ones that can.

   This breaks one behaviour at a time in a copy of index.html, runs the real DOM suite
   against the mutant, and requires the intended assertion to fail. Production files are
   never modified: every mutant is written to a temporary directory and deleted after.

   Add a case here whenever you add a behaviour worth trusting. If a mutation is reported
   MISSED, the assertion covering it is decorative and should be tightened. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const ROOT = path.join(__dirname, '..');
/* Cases name the suite that is supposed to catch them. Both suites take an html path. */
const SUITES = {
  dom: path.join(__dirname, 'dom-behavior.test.js'),
  contrast: path.join(__dirname, 'contrast.test.js'),
  /* The pure health suite owns the Q007/Q008 observation clock, which has no DOM surface in
     stage 1 — its assertions would be unmutated otherwise. */
  health: path.join(__dirname, 'phase1-source-health.test.js'),
  /* The News API suite owns G1. Its subject is api/news.js, not index.html, which is why cases
     naming it must also set target: 'api'. */
  news: path.join(__dirname, 'news-api.test.js'),
  /* The SEO/config suite owns canonical identity, crawler resources, routing and the
     security-header values. Its subjects are committed configuration rather than code. */
  seo: path.join(__dirname, 'seo-config.test.js')
};
const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
/* G1 mutations act on the serverless handler rather than the page. A case selects its subject
   with target: 'api'; everything else defaults to the page as before. */
const apiSrc = fs.readFileSync(path.join(ROOT, 'api', 'news.js'), 'utf8').replace(/\r\n/g, '\n');
/* The SEO/config subjects are committed configuration and crawler resources rather than code.
   Each carries the extension its suite expects to read, and runCase passes the role name to the
   suite so that exactly one logical file is substituted per case. */
function readSubject(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
}
const SUBJECT = {
  html:     { src: src,    ext: '.html' },
  api:      { src: apiSrc, ext: '.js' },
  config:   { src: readSubject('vercel.json'),  ext: '.json' },
  pkg:      { src: readSubject('package.json'), ext: '.json' },
  notfound: { src: readSubject('404.html'),     ext: '.html' },
  robots:   { src: readSubject('robots.txt'),   ext: '.txt' },
  sitemap:  { src: readSubject('sitemap.xml'),  ext: '.xml' },
  /* VA03 gives the SEO/config suite authority over the lockfile. It is not a served file, so the
     suite keeps it out of its production-file denominator, but it still needs to be mutable or
     the lockfile assertions would be unproven. */
  lock:     { src: readSubject('package-lock.json'), ext: '.json' }
};

const mutations = [
  /* ---- PW-101 / PW-102, October Phase 1 ------------------------------------------------

     Each case restores a defect the ticket was filed about, or collapses a distinction the
     owner made binding. The truthfulness pair matters most: conflating "gone" with "could not
     check" is the same error the observation contract exists to prevent, now reachable through
     a deep link instead of a measurement. */

  /* ---- PW-106, the malformed-payload guard and the resize wiring --------------------

     These four restore the defect the consolidated-validation audit actually found: a malformed
     upstream payload used to throw out of the alert render. The failure mode that matters is not
     the crash but what a crash looks like downstream — nothing rendered, which reads as calm. */

  /* THE case for this unit. Removing the fetch-boundary validation restores the exact hazard
     found in review: a successful HTTP response carrying malformed features is accepted,
     sourceOk() marks the source current, the downstream guard drops the bad entries, and zero
     eligible products from a current source render as a verified all-clear. A garbage payload
     becomes "No active NWS alerts". */
  { name: 'the fetch boundary accepts malformed features again',
    from: "    if (badIndex !== -1) throw new Error('malformed alert feature at index ' + badIndex);",
    to:   "    if (false) throw new Error('malformed alert feature at index ' + badIndex);",
    expect: ['GAP1 a null entry leaves the source not current',
             'GAP1 a null entry produces no all-clear on any surface'],
    suite: 'dom' },

  /* The scan itself, not just the throw: a predicate that never finds a bad feature is the same
     defect wearing a different shape. */
  { name: 'the malformed-feature scan never finds anything',
    from: "      !f || typeof f !== 'object' || !f.properties || typeof f.properties !== 'object');",
    to:   "      false);",
    expect: ['GAP1 an entry with no properties leaves the source not current',
             'GAP1 an entry with no properties produces no all-clear on any surface'],
    suite: 'dom' },

  { name: 'a non-array payload is treated as a feature list again',
    from: "  return (Array.isArray(features) ? features : [])",
    to:   "  return (features || [])",
    /* Only the DOM assertion. The matching pure assertion lives in the health suite, and a case
       runs exactly one suite, so naming both made this a guaranteed MISSED even though the
       mutation genuinely broke the DOM one. expect is a conjunction. */
    expect: ['GAP1 a non-array in retained data does not crash the comparators'],
    suite: 'dom' },

  { name: 'the malformed-payload guard is removed',
    from: "    .filter(f => f && f.properties)\n",
    to:   "",
    expect: ['GAP1 a list of nulls in retained data does not crash the comparators',
             'GAP1 entries without properties in retained data does not crash the comparators'],
    suite: 'dom' },

  /* A string is truthy and has its own .slice(), so a truthiness check let it through as
     allFeatures and it then threw on .find() during deep-link resolution. */
  { name: 'allFeatures accepts a string payload again',
    from: "  snap.allFeatures = (Array.isArray(raw) ? raw : []).slice();",
    to:   "  snap.allFeatures = (raw || []).slice();",
    expect: ['GAP1 a non-array in retained data does not crash the comparators'],
    suite: 'dom' },

  /* There is deliberately no health-suite case for the guard. That suite builds pickLive by
     EXTRACTING this exact line by regex, so mutating it breaks the extraction and the suite throws
     before asserting anything — a crash prints no FAIL line, and the harness scores it MISSED. Any
     mutation of extracted source is untestable through the suite that extracts it. The DOM case
     above covers the same guard through the real render path. */

  /* GAP4. The resize path: PW-103 wired calibrateTicker() into the chrome listener, and nothing
     proved the two worked together until the audit. */
  { name: 'a resize no longer recalibrates the ticker',
    from: "  if (typeof calibrateTicker === 'function') calibrateTicker();",
    to:   "  if (false) calibrateTicker();",
    expect: ['GAP4 a resize publishes a duration at phone width',
             'GAP4 and the duration actually changed'],
    suite: 'dom' },

  /* ---- OlaPono, the selected product name and title face ------------------------------ */

  { name: 'the visible product name falls back to the retired name',
    from: '<div class="brand-text-main">OlaPono</div>',
    to:   '<div class="brand-text-main">Pacific Watch</div>',
    expect: ['the visible header name is OlaPono'],
    suite: 'dom' },

  { name: 'the browser title keeps the retired name',
    from: '<title>OlaPono — Hawaiʻi Alerts, Weather &amp; Earthquakes</title>',
    to:   '<title>Pacific Watch — Hawaiʻi Alerts, Weather &amp; Earthquakes</title>',
    expect: ['the document title is the contract search title'],
    suite: 'dom' },

  { name: 'the selected title face is removed from the brand role',
    from: ".brand-text-main{font-family:'Fira Sans','Syne',sans-serif;",
    to:   ".brand-text-main{font-family:'Syne',sans-serif;",
    expect: ['Fira Sans is scoped to the main brand title with a stable fallback'],
    suite: 'dom' },

  { name: 'the Fira Sans asset is removed from the font request',
    from: 'family=Fira+Sans:wght@800&family=Source+Serif+4',
    to:   'family=Source+Serif+4',
    expect: ['Fira Sans is requested from the existing font provider',
             'only the required Fira Sans 800 weight is requested'],
    suite: 'dom' },

  /* ---- PW-105, the wave logo -----------------------------------------------------------

     The loop is seamless only because the drift distance equals the wave's own wavelength. The
     most valuable case here breaks that equality by one unit: it would snap once every nine
     seconds, which is exactly the kind of defect a green suite misses and an eye catches. */

  { name: 'the drift no longer equals one wavelength, so the loop snaps',
    from: "@keyframes brand-wave{from{transform:translateX(0)}to{transform:translateX(-20px)}}",
    to:   "@keyframes brand-wave{from{transform:translateX(0)}to{transform:translateX(-19px)}}",
    expect: ['AC-105-02 the drift distance equals that same wavelength'],
    suite: 'dom' },

  { name: 'the duplicate set is offset by the wrong distance',
    from: "<g class=\"brand-wave-set\" transform=\"translate(20 0)\" aria-hidden=\"true\">",
    to:   "<g class=\"brand-wave-set\" transform=\"translate(24 0)\" aria-hidden=\"true\">",
    expect: ['AC-105-02 the second set is offset by one wavelength'],
    suite: 'dom' },

  /* Easing is what makes a seam visible: the two copies hand over at a changing rate. */
  { name: 'the drift gains an easing curve',
    from: ".brand-wave{animation:brand-wave 9s linear infinite;will-change:transform}",
    to:   ".brand-wave{animation:brand-wave 9s ease-in-out infinite;will-change:transform}",
    expect: ['AC-105-02 the drift is linear and endless'],
    suite: 'dom' },

  /* AC-105-03. Fading the middle line destroys the dominance that reads as the logo. */
  { name: 'the middle wave loses its dominance',
    /* Anchored on the FIRST set's opening tag, which is the one without a transform: the three
       paths are identical in both sets, so the path text alone appears twice and the harness
       rightly refuses an ambiguous anchor. */
    from: "<g class=\"brand-wave-set\">\n              <path d=\"M2 12c1.5-2 3-3 5-3s3.5 1 5 3 3.5 3 5 3 3.5-1 5-3\"/>",
    to:   "<g class=\"brand-wave-set\">\n              <path d=\"M2 12c1.5-2 3-3 5-3s3.5 1 5 3 3.5 3 5 3 3.5-1 5-3\" opacity=\".4\"/>",
    expect: ['AC-105-03 set 0 keeps one line fully opaque',
             '  set 0 fades exactly two of them'],
    suite: 'dom' },

  /* AC-105-06 / AC-105-08. Removing the override lets the blanket rule FINISH the animation,
     leaving the mark a wavelength left: the duplicate shown in place of the shipped paths. */
  { name: 'reduced motion finishes the wave instead of stopping it',
    from: "  .brand-wave{animation:none!important;transform:none!important}",
    to:   "  .brand-wave{opacity:1}",
    expect: ['AC-105-06 reduced motion stops the wave outright',
             'AC-105-08 and clears the drift so the shipped paths are what is shown'],
    suite: 'dom' },

  /* The duplicate is the same three lines again; announcing it twice is a real regression for a
     screen reader even though nothing visual changes. */
  { name: 'the duplicated wave set is exposed to assistive tech',
    from: "transform=\"translate(20 0)\" aria-hidden=\"true\"",
    to:   "transform=\"translate(20 0)\"",
    expect: ['the duplicated set is hidden from assistive tech'],
    suite: 'dom' },

  /* AC-105-04. Moving the animation onto the mark itself would animate a laid-out box rather
     than a composited group inside a clipped viewBox. */
  { name: 'the animation moves onto the laid-out mark',
    from: ".brand-wave{animation:brand-wave 9s linear infinite",
    to:   ".brand-mark{animation:brand-wave 9s linear infinite",
    expect: ['AC-105-04 the animation targets a group, not the svg or the mark'],
    suite: 'dom' },

  /* ---- PW-103, the mobile ticker -----------------------------------------------------

     The speed model is pure, so its cases aim at the health suite. The wiring, the reduced-motion
     fallback and the no-op refresh are DOM. The two most valuable cases here restore the two
     defects that a green suite would not have noticed: a reduced-motion ticker that is empty
     rather than calm, and a refresh that rewrites the node for no reason. */

  { name: 'the ticker duration goes back to one fixed value for every viewport',
    from: "animation:ticker var(--ticker-dur,70s) linear infinite",
    to:   "animation:ticker 70s linear infinite",
    expect: ['the duration is a variable with the old 70s as fallback',
             'no fixed 70s duration is left on the track'],
    suite: 'dom' },

  { name: 'the keyframe start stops being measured',
    from: "@keyframes ticker{0%{transform:translateX(var(--ticker-from,100vw))}",
    to:   "@keyframes ticker{0%{transform:translateX(100vw)}",
    expect: ['the keyframe start is a variable with the old 100vw as fallback'],
    suite: 'dom' },

  /* Reduced motion: the blanket rule finishes the animation on its last keyframe, which is
     off-screen left. Removing the override restores an empty ticker for those readers. */
  { name: 'reduced motion leaves the ticker finished off-screen and empty',
    from: "  .ticker-track{animation:none!important;transform:none!important;white-space:normal;display:block}",
    to:   "  .ticker-track{display:block}",
    expect: ['AC-103-07 reduced motion stops the ticker animation outright',
             'AC-103-07 and clears the transform that hid it off-screen'],
    suite: 'dom' },

  { name: 'reduced motion keeps the single-line clipping that hides the text',
    from: "  .ticker,.ticker-wrap{overflow:visible}",
    to:   "  .ticker,.ticker-wrap{overflow:hidden}",
    expect: ['AC-103-07 and stops the wrapper clipping the wrapped lines'],
    suite: 'dom' },

  /* AC-103-06. Rewriting identical text on every refresh is the unnecessary reset. */
  { name: 'an unchanged refresh rewrites the ticker node anyway',
    from: "  const next = prefix + items.join(' \\u00b7 ') + ' \\u00b7 ' + prefix + items.join(' \\u00b7 ');\n  if (track.textContent !== next) track.textContent = next;",
    to:   "  const next = prefix + items.join(' \\u00b7 ') + ' \\u00b7 ' + prefix + items.join(' \\u00b7 ');\n  track.textContent = next;",
    expect: ['AC-103-06 an unchanged refresh does not rewrite the ticker'],
    suite: 'dom' },

  /* There is deliberately no case for 'calibrateTicker is wired up'. Renaming the declaration
     breaks updateTicker's call site, and a thrown ReferenceError prints no FAIL line, so the
     harness would read a crash as MISSED. That assertion is a crash-guard for the suite rather
     than a behaviour, and inventing a contrived mutant to cover it would be worse than saying so. */

  /* A zero measurement must not be published: freezing --ticker-dur at 0s would stop the ticker
     dead on a page that simply had not laid out yet. */
  { name: 'the measurement is published before it is known to be real',
    from: "  const secs = tickerDurationSeconds(wrapW, trackW, window.innerWidth || 0);",
    to:   "  document.documentElement.style.setProperty('--ticker-from', wrapW + 'px');\n  const secs = tickerDurationSeconds(wrapW, trackW, window.innerWidth || 0);",
    expect: ['an unmeasured DOM publishes no start offset'],
    suite: 'dom' },

  /* ---- the pure speed model, aimed at the health suite ---- */

  { name: 'mobile scrolls at the desktop rate, erasing the calibration',
    from: "const TICKER_PX_PER_S_MOBILE = 37;",
    to:   "const TICKER_PX_PER_S_MOBILE = 45;",
    expect: ['and the gain is near the 25% calibration target',
             'mobile stays below desktop speed on purpose'],
    suite: 'health' },

  { name: 'mobile keeps its old slow rate',
    from: "const TICKER_PX_PER_S_MOBILE = 37;",
    to:   "const TICKER_PX_PER_S_MOBILE = 29;",
    expect: ['AC-103-02 mobile is faster than the old mobile baseline'],
    suite: 'health' },

  { name: 'desktop speed drifts off its baseline',
    from: "const TICKER_PX_PER_S_DESKTOP = 45;",
    to:   "const TICKER_PX_PER_S_DESKTOP = 70;",
    expect: ['AC-103-01 desktop duration stays within 5% of the 70s baseline'],
    suite: 'health' },

  /* The whole point of the unit: duration must follow distance, not sit fixed. */
  { name: 'duration stops following content length',
    from: "  const secs = distance / tickerSpeedPxPerS(viewportW);",
    to:   "  const secs = 70;",
    expect: ['AC-103-04 longer content takes longer'],
    suite: 'health' },

  { name: 'the mobile breakpoint moves off the stylesheet boundary',
    from: "const TICKER_MOBILE_MAX_W = 767;",
    to:   "const TICKER_MOBILE_MAX_W = 768;",
    expect: ['and 768 is already desktop'],
    suite: 'health' },

  { name: 'an unmeasured track is treated as a real distance',
    from: "  if (!distance) return null;",
    to:   "  if (false) return null;",
    expect: ['an unmeasured track yields no duration'],
    suite: 'health' },

  { name: 'the duration clamp is removed',
    from: "  return Math.min(TICKER_MAX_S, Math.max(TICKER_MIN_S, secs));",
    to:   "  return secs;",
    expect: ['a tiny track is clamped to the floor',
             'an enormous track is clamped to the ceiling'],
    suite: 'health' },

  /* ---- PW-104, the Ventusky precipitation default -------------------------------------

     The parameter and the two labels are one unit: a map showing three-hour accumulation under a
     name promising live radar is the same class of defect as an alert link labelled as the alert
     itself. Each is restored separately so a silent revert of any one of them fails. */

  { name: 'the embed falls back to the radar layer',
    from: "src=\"https://embed.ventusky.com/?p=20.7;-157.5;7&amp;l=rain-3h&amp;w=soft\"",
    to:   "src=\"https://embed.ventusky.com/?p=20.7;-157.5;7&amp;l=radar&amp;w=soft\"",
    expect: ['AC-104-01 the initial layer is precipitation',
             'AC-104-01 and radar is no longer the default'],
    suite: 'dom' },

  { name: 'the Pacific map position is lost',
    from: "src=\"https://embed.ventusky.com/?p=20.7;-157.5;7&amp;l=rain-3h&amp;w=soft\"",
    to:   "src=\"https://embed.ventusky.com/?p=0;0;3&amp;l=rain-3h&amp;w=soft\"",
    expect: ['AC-104-02 the map position and zoom are preserved'],
    suite: 'dom' },

  { name: 'the soft basemap parameter is dropped',
    from: "src=\"https://embed.ventusky.com/?p=20.7;-157.5;7&amp;l=rain-3h&amp;w=soft\"",
    to:   "src=\"https://embed.ventusky.com/?p=20.7;-157.5;7&amp;l=rain-3h\"",
    expect: ['AC-104-02 and the soft basemap is preserved'],
    suite: 'dom' },

  /* The outbound link and the embed must not disagree about what the reader is being shown. */
  { name: 'the outbound link still points at radar while the embed shows precipitation',
    from: "https://www.ventusky.com/?p=20.7;-157.5;7&amp;l=rain-3h",
    to:   "https://www.ventusky.com/?p=20.7;-157.5;7&amp;l=radar",
    expect: ['AC-104-03 and it agrees with the embed on the layer'],
    suite: 'dom' },

  { name: 'the visible name promises radar again',
    from: "<div class=\"map-tile-name\">Precipitation &middot; 3 h \u2014 Ventusky</div>",
    to:   "<div class=\"map-tile-name\">Live Radar \u2014 Ventusky</div>",
    expect: ['the visible name no longer promises radar',
             'and names precipitation instead'],
    suite: 'dom' },

  { name: 'the accessible title promises live radar again',
    from: "title=\"Ventusky precipitation map \u2014 Hawaii, three-hour totals\"",
    to:   "title=\"Ventusky live radar \u2014 Hawaii\"",
    expect: ['the accessible title no longer promises live radar',
             'and names precipitation'],
    suite: 'dom' },

  /* A total is not an intensity, and the title is where that distinction reaches a screen reader. */
  { name: 'the title drops the accumulation window',
    from: "title=\"Ventusky precipitation map \u2014 Hawaii, three-hour totals\"",
    to:   "title=\"Ventusky precipitation map \u2014 Hawaii\"",
    expect: ['and states the accumulation window, because a total is not an intensity'],
    suite: 'dom' },

  { name: 'the weather frame stops being fluid-width',
    from: ".radar-frame{display:block;width:100%;height:330px",
    to:   ".radar-frame{display:block;width:900px;height:330px",
    expect: ['AC-104-04 the frame is fluid-width'],
    suite: 'dom' },

  { name: 'the responsive height breakpoint is removed',
    from: "@media(min-width:768px){.radar-frame{height:440px}}",
    to:   "@media(min-width:768px){.radar-frame-x{height:440px}}",
    expect: ['AC-104-04 and has a responsive height rule'],
    suite: 'dom' },

  /* ---- absolute verdicts and owed focus, from Codex's second review round ---------------

     Blocker 1 is the mirror of the truthfulness error the observation contract already guards:
     `gone` required current state, `expired` and `filtered` did not. Blocker 2 is an
     accessibility failure that no visual check would surface, since the row looked right.
     Each case restores one defect on its own. */

  { name: 'expired is asserted from retained data after a failed refresh',
    from: "    if (snap.sourceState === 'current') {\n      const exp = anywhere.properties && anywhere.properties.expires;",
    to:   "    if (true) {\n      const exp = anywhere.properties && anywhere.properties.expires;",
    expect: ['AC-101-08 a stale source may NOT call the alert expired',
             'it reports the status unverified instead'],
    suite: 'dom' },

  { name: 'a stale source still reports checking instead of unverified',
    from: "    if (snap.sourceState === 'loading') return { state: 'checking', feature: anywhere };",
    to:   "    if (snap.sourceState !== 'current') return { state: 'checking', feature: anywhere };",
    expect: ['it reports the status unverified instead'],
    suite: 'dom' },

  { name: 'a deep link never records that its focus is owed',
    from: "    S.alertFocusPending = !focusSelectedAlert();",
    to:   "    focusSelectedAlert();",
    expect: ['and the focus is recorded as owed',
             'AC-101-07 the row is focused once it arrives'],
    suite: 'dom' },

  { name: 'the owed focus is never paid when the row arrives',
    from: "  if (S.alertFocusPending && S.selectedAlertKey) {",
    to:   "  if (false) {",
    expect: ['AC-101-07 the row is focused once it arrives'],
    suite: 'dom' },

  /* Paying the debt without clearing it turns every later background refresh into a focus
     steal — the opposite failure, and the reason the flag is cleared before the attempt. */
  { name: 'the owed focus is paid on every refresh instead of once',
    from: "    S.alertFocusPending = false;\n    focusSelectedAlert();",
    to:   "    focusSelectedAlert();",
    expect: ['a background refresh does NOT steal focus back'],
    suite: 'dom' },

  { name: 'leaving Alerts leaves the owed focus outstanding',
    from: "    S.alertHashReturnView = '';\n    S.alertFocusPending = false;",
    to:   "    S.alertHashReturnView = '';",
    expect: ['leaving Alerts cancels it'],
    suite: 'dom' },

  /* ---- the history lifecycle, from Codex's review of the rebased #47 head --------------

     The original code switched to Alerts when a fragment carried a key and did nothing when it
     did not, which left four separate defects behind one gap. These cases restore each of them
     individually, so none can regress under cover of the others. */

  /* The first version of this case also expected 'and leaves no fragment behind'. That assertion
     checks the URL after Back, which the BROWSER clears whether or not the view follows it — so it
     cannot discriminate this mutation, and since expect is a conjunction the case was reported
     MISSED despite genuinely breaking three assertions. Expect only what the mutation breaks. */
  { name: 'Back to the hashless state strands the reader in Alerts',
    from: "  } else if (changed && S.view === 'alerts') {",
    to:   "  } else if (false) {",
    expect: ['AC-101-06 Back from the first alert returns to Overview',
             'and one more Back ends the session at the origin'],
    suite: 'dom' },

  { name: 'leaving Alerts by tab keeps the stale fragment',
    from: "  if (v !== 'alerts' && S.selectedAlertKey) {",
    to:   "  if (false) {",
    expect: ['leaving Alerts by tab clears the stale fragment',
             'AC-101-06 re-selecting the SAME alert reopens Alerts',
             'AC-101-07 a refresh after leaving Alerts stays on Overview'],
    suite: 'dom' },

  /* The fragment is stripped with replaceState. Putting the hash back into the replacement URL
     is the subtle version of the same bug: the view changes, the URL does not. */
  { name: 'the fragment survives the replaceState that is meant to strip it',
    from: "    window.history.replaceState(null, '', location.pathname + location.search);",
    to:   "    window.history.replaceState(null, '', location.pathname + location.search + location.hash);",
    expect: ['leaving Alerts by tab clears the stale fragment',
             'AC-101-06 re-selecting the SAME alert reopens Alerts'],
    suite: 'dom' },

  /* Back returns to the origin, not unconditionally to Overview. */
  { name: 'Back always returns to Overview, ignoring where the reader came from',
    from: "    const back = S.alertHashReturnView || 'overview';",
    to:   "    const back = 'overview';",
    expect: ['and Back returns to Alerts, not Overview'],
    suite: 'dom' },

  /* Recording the origin on every hash application instead of once per session makes A -> B
     overwrite it with 'alerts', so Back can never leave the session. */
  { name: 'the origin is overwritten each time the fragment changes',
    from: "    if (!S.alertHashReturnView) S.alertHashReturnView = S.view;",
    to:   "    S.alertHashReturnView = S.view;",
    expect: ['the origin survives moving between alerts',
             'and one more Back ends the session at the origin'],
    suite: 'dom' },

  { name: 'the Overview card links out to the API again',
    from: "    ? '<a class=\"pri-link\" href=\"#' + ALERT_HASH_PREFIX + key + '\">View alert details</a>'",
    to:   "    ? '<a class=\"pri-link\" href=\"' + alertApiUrl(f) + '\" target=\"_blank\" rel=\"noopener noreferrer\">Official NWS alert</a>'",
    expect: ['AC-101-03 the priority card links inward, not to the API',
             'AC-101-03 and no Overview control points at api.weather.gov'],
    suite: 'dom' },

  /* A title-derived key is the fallback the brief forbids: two identically titled products
     collapse onto one address, which is exactly AC-101-04. */
  { name: 'alertKey falls back to a title-derived key',
    from: '  const id = alertSourceId(f);\n  if (!id) return \'\';',
    to:   '  const id = alertSourceId(f) || ((f.properties && f.properties.event) || \'\');\n  if (!id) return \'\';',
    expect: ['no id means no per-alert link',
             'two identically titled id-less alerts produce no addresses at all'],
    suite: 'dom' },

  /* The binding decision is that a missing provider id yields NO address at all. */
  /* The first version of this case mutated `const tail = ...`, which the guard above makes
     unreachable: alertKey() returns before it when there is no id. It was reported MISSED with
     zero failures, which is what an unreachable mutation looks like. Mutating the guard itself
     gives every id-less alert one shared address instead. */
  { name: 'a missing provider id still gets an address',
    from: "  if (!id) return '';",
    to:   "  if (!id) return 'unknown';",
    expect: ['no id means no per-alert link',
             'and the row carries no address'],
    suite: 'dom' },

  /* THE truthfulness case: a failed fetch must not be reported as the alert being gone. */
  { name: 'a failed fetch reports the alert as gone rather than unverified',
    from: "  if (snap.sourceState === 'current') return { state: 'gone' };",
    to:   "  return { state: 'gone' };",
    expect: ['a failed fetch says it could not be verified',
             'and never says it is no longer active'],
    suite: 'dom' },

  /* An island-filtered alert is active. Calling it expired is a false statement about NWS data. */
  { name: 'an island-filtered alert is reported as expired',
    from: "    return { state: expired ? 'expired' : 'filtered', feature: anywhere };",
    to:   "    return { state: 'expired', feature: anywhere };",
    expect: ['an island-filtered alert is reported hidden, not expired',
             'and explicitly says it has not expired'],
    suite: 'dom' },

  /* The notice was once omitted from the empty-list branch, so an island filter hid the answer
     entirely. The test caught it; this keeps it caught. */
  /* The unavailable path is a SECOND early return that skips renderAlerts() entirely. Dropping
     the notice there leaves a reader following a link during an NWS outage with a generic outage
     row and no answer about their alert. */
  { name: 'the deep-link notice is dropped when NWS is unavailable',
    from: "    const deep = snap ? selectedAlertNotice(resolveSelectedAlert(snap), snap) : '';",
    to:   "    const deep = '';",
    expect: ['a deep link still gets an answer when NWS is unreachable'],
    suite: 'dom' },

  { name: 'the deep-link notice is dropped when the visible list is empty',
    from: '    container.innerHTML = note + deepNotice + body + ptwcNote;',
    to:   '    container.innerHTML = note + body + ptwcNote;',
    expect: ['an island-filtered alert is reported hidden, not expired'],
    suite: 'dom' },

  /* PW-102. An api host is a data endpoint whatever field it arrived in. */
  { name: 'an api host is accepted as a human-readable destination',
    from: "    if (u !== '#' && !isAlertCollectionUrl(u) && !/^https?:\\/\\/api\\./i.test(u)) {",
    to:   "    if (u !== '#') {",
    expect: ['AC-102-06 a collection endpoint never becomes the destination',
             'AC-102-06 a collection query never becomes the destination'],
    suite: 'dom' },

  /* The label is the whole mechanism by which a general source cannot masquerade as the alert. */
  { name: 'the general source is labelled as the exact alert',
    from: "  if (isNws) return { href: NWS_OFFICE_URL, label: 'NWS Honolulu — general source', exact: false };",
    to:   "  if (isNws) return { href: NWS_OFFICE_URL, label: 'Official NWS alert', exact: true };",
    expect: ['AC-102-01 and says so in the label rather than implying the exact alert',
             'the label is machine-readable too, so callers cannot confuse the two'],
    suite: 'dom' },

  { name: 'island filter dropped from nwsEligible',
    from: '    .filter(f => alertMatchesIsland(f, S.island))',
    to:   '    .filter(f => true)',
    expect: ['rail omits the Kauai product under Maui', 'ticker omits it too'] },

  { name: 'age tick issues a network fetch',
    from: 'function ageTick() {\n  renderAlertSurfaces();',
    to:   "function ageTick() {\n  fetch('https://api.weather.gov/alerts/active?area=HI');\n  renderAlertSurfaces();",
    expect: ['the tick issued no network requests'] },

  { name: 'age tick never started',
    from: '\nstartAgeTick();',
    to:   '\n/* startAgeTick(); */',
    expect: ['a timer exists after load'] },

  { name: 'age tick refreshes the verification timestamp',
    from: 'function ageTick() {\n  renderAlertSurfaces();',
    to:   'function ageTick() {\n  S.sourceHealth.nwsAlerts.lastSuccess = Date.now();\n  renderAlertSurfaces();',
    expect: ['did not touch the verification timestamp'] },

  { name: 'island-scoped cards not withdrawn on switch',
    from: '    renderIslandScopedChecking();\n    renderAlertSurfaces();',
    to:   '    renderAlertSurfaces();',
    expect: ['the old reading is withdrawn immediately', 'card says it is checking the new area'] },

  { name: 'strip suppresses statements the way the banner does',
    from: "  ['warning', 'watch', 'advisory', 'statement'].forEach(t => {\n    if (snap.counts[t]) parts.push(tierCountLabel(t, snap.counts[t]));\n  });",
    to:   "  ['warning', 'watch', 'advisory'].forEach(t => {\n    if (snap.counts[t]) parts.push(tierCountLabel(t, snap.counts[t]));\n  });",
    expect: ['exact counts, every tier reported'] },

  /* PR 3: the Overview, its priority cards and the cross-view actions. */
  { name: 'more than three priority cards rendered',
    from: '  const items = snap.features.slice(0, PRIORITY_MAX);',
    to:   '  const items = snap.features.slice(0, 5);',
    expect: ['three shown in total'] },

  { name: 'the route reports the shown count instead of the real total',
    from: "    ? 'Showing ' + items.length + ' of ' + snap.total + ' active NWS products'",
    to:   "    ? 'Showing ' + items.length + ' of ' + items.length + ' active NWS products'",
    expect: ['the full count is stated, not the shown count'] },

  { name: 'a missing expiry is invented rather than stated',
    from: "  const expiry = isNaN(expMs) ? 'Expiry not provided' : 'Expires ' + fmtTime(new Date(expMs));",
    to:   "  const expiry = 'Expires ' + fmtTime(new Date(isNaN(expMs) ? Date.now() : expMs));",
    expect: ['missing expiry is stated, not invented'] },

  { name: 'switching views leaves the previous one active too',
    from: "  document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));",
    to:   "  /* mutation: previous view left active */",
    expect: ['exactly one view active'] },

  { name: 'a cross-view action navigates without moving focus',
    from: "function goToAlerts() {\n  switchView('alerts');\n  focusTarget('nws-alerts-heading');",
    to:   "function goToAlerts() {\n  switchView('alerts');",
    expect: ['and focuses its NWS heading'] },

  { name: 'the strip offers a route to the view already open',
    from: "  if (routeEl) routeEl.hidden = (S.view === 'alerts');",
    to:   "  if (routeEl) routeEl.hidden = false;",
    expect: ['on Alerts the route is not offered'] },

  /* Reading order is the DOM order, so the mutation is a markup move rather than a CSS
     value. Screen readers follow the document, which is what the 390px rule is about. */
  { name: 'the remaining priority cards moved ahead of the observations in the DOM',
    from: '    <div class="stat-bar" id="obs-primary">',
    to:   '    <div id="priority-rest"></div>\n    <div class="stat-bar" id="obs-primary">',
    expect: ['an observation precedes the remaining cards'] },

  /* PR 3 review defects. Each mutation restores the defect that was reported. */
  { name: 'the Alerts list caps at twelve products again',
    from: '  container.innerHTML = note + deepNotice + filtered.map(f => {',
    to:   '  container.innerHTML = note + deepNotice + filtered.slice(0,12).map(f => {',
    expect: ['the Alerts view lists all twenty'] },

  { name: 'the earthquake card survives an island switch',
    from: "   ['stat-tide', 'stat-tide-note', 'dot-tide'],\n   ['stat-quake', 'stat-quake-note', 'dot-quake']].forEach(ids => {",
    to:   "   ['stat-tide', 'stat-tide-note', 'dot-tide']].forEach(ids => {",
    expect: ['the earthquake card is withdrawn too'] },

  { name: 'desktop reorders the DOM instead of placing by grid',
    from: '  #priority-first{grid-column:1/-1;grid-row:1}',
    to:   '  #priority-first{order:1}',
    expect: ['desktop places by grid rather than reordering the DOM'], suite: 'dom' },

  { name: 'the Honolulu reference substitution is hidden again',
    from: "    const kept = sourceOk('nwsWeather', { p: data.properties, label: stationLabel(sta) }, token,",
    to:   "    const kept = sourceOk('nwsWeather', { p: data.properties, label: sta.label }, token,",
    expect: ['statewide discloses it too'] },

  /* Both sides of a cached label have to carry the qualifier. Fixing the weather path and
     leaving the tide path was the actual defect, so each is mutated separately. */
  { name: 'the tide cache stores the unqualified station name',
    from: "    const kept = sourceOk('noaaTides', { ft: ft, name: tideLabel(sta), t: typeof latest.t === 'string' ? latest.t : null }, token,",
    to:   "    const kept = sourceOk('noaaTides', { ft: ft, name: sta.name, t: typeof latest.t === 'string' ? latest.t : null }, token,",
    expect: ['and still does after a failed refresh'] },

  { name: 'the populated earthquake card drops its query scope',
    from: "    + ' \\u00b7 ' + quakeRadiusLabel() + capped + suffix;",
    to:   "    + capped + suffix;",
    expect: ['the populated earthquake card states its query radius'] },

  /* Functional acceptance: hostile content, unkeyed visitors, truthful loading, zoom. */
  { name: 'the priority card stops escaping the event name',
    from: "    + '<span class=\"pri-event\">' + esc(p.event || 'Alert') + '</span></div>'",
    to:   "    + '<span class=\"pri-event\">' + (p.event || 'Alert') + '</span></div>'",
    expect: ['no injected element was created in the priority card'] },

  /* PW-101 removed the Overview card's outbound link, so this anchor moved to the Alerts row's
     source link — which is now the new-tab link the rel assertion actually examines. The case
     still guards the same property: a new-tab link that keeps noopener but drops noreferrer. */
  { name: 'a new-tab link drops noreferrer',
    from: "link.href + '\" target=\"_blank\" rel=\"noopener noreferrer\"'",
    to:   "link.href + '\" target=\"_blank\" rel=\"noopener\"'",
    expect: ['every one carries noopener AND noreferrer'] },

  { name: 'the loading aggregate claims a refresh while sources are still checking',
    from: "    const checking = keys.filter(k => sourceState(k) === 'loading').length;",
    to:   "    const checking = 0;",
    expect: ['a first load says how many sources are still checking'] },

  { name: 'gust-only wind is presented as sustained wind',
    from: "      if (windNote) windNote.textContent = `Gust, sustained N/A \u00b7 ${label}${windSuffix}`;",
    to:   "      if (windNote) windNote.textContent = `${label}${windSuffix}`;",
    expect: ['a gust-only observation is labelled as such'] },

  { name: 'the view tabs go back to a hardcoded sticky offset',
    from: 'position:sticky;top:var(--hdr-h);z-index:50;flex-wrap:wrap}',
    to:   'position:sticky;top:160px;z-index:50;flex-wrap:wrap}',
    expect: ['the view tabs stick to the measured header height'] },

  { name: 'the bottom-nav spacer goes back to a fixed height',
    from: '.content-spacer{height:calc(var(--nav-h) + 12px)}',
    to:   '.content-spacer{height:72px}',
    expect: ['the bottom-nav spacer follows the measured nav'] },

  /* The unit defect that shipped to production: km/h data converted with the m/s factor,
     overstating every wind reading by 3.6x during a hurricane. */
  { name: 'wind converted with the metres-per-second factor again',
    from: "  'wmounit:km_h-1': 0.621371,",
    to:   "  'wmounit:km_h-1': 2.236936,",
    expect: ['the production case: 51.84 km/h reads as 32 mph'] },

  { name: 'an unrecognised unit is converted with a guessed factor',
    from: "  if (factor === undefined) {",
    to:   "  if (false) {",
    expect: ['an unknown unit is withheld, not guessed'] },

  { name: 'the declared unitCode is ignored and one factor is assumed',
    from: "  const factor = table[code];",
    to:   "  const factor = table['wmounit:m_s-1'];",
    expect: ['the production case: 51.84 km/h reads as 32 mph'] },

  { name: 'precipitation loses its unit handling',
    from: "  'wmounit:mm': 0.0393701,",
    to:   "  'wmounit:mm': 1,",
    expect: ['25.4 mm is one inch'] },

  { name: 'the tide reading drops its datum',
    from: "  if (tideNote) tideNote.textContent = 'ft MLLW · ' + name",
    to:   "  if (tideNote) tideNote.textContent = '' + name",
    expect: ['the tide reading carries its datum'] },

  { name: 'a truncated earthquake list reads as a complete count',
    from: '  const limitNote = quakes.length >= USGS_LIMIT',
    to:   '  const limitNote = false',
    expect: ['at the query limit the list says so'] },

  { name: 'a missing magnitude is rendered as a number',
    from: "    const mag = p.mag != null ? p.mag.toFixed(1) : 'unknown';",
    to:   "    const mag = (p.mag || 0).toFixed(1);",
    expect: ['a missing magnitude stays unknown, never a number'] },

  /* Breaks the page at section 1 rather than at the snapshot sections: with a current
     source reporting no data, every surface empties immediately. */
  { name: 'snapshot treats a current source as having no data',
    from: "  if (state === 'current') raw = entry ? entry.data : null;",
    to:   "  if (state === 'current') raw = usableCache('nwsAlerts');",
    expect: ['alerts rail shows the warning'] },

  { name: 'stale-with-all-expired reported as verified empty',
    from: "  if (!snap.total) snap.presentation = snap.stale ? 'stale-empty' : 'empty';",
    to:   "  if (!snap.total) snap.presentation = 'empty';",
    expect: ['7. all retained products expired'] },

  /* Review of PR #16, finding 1: a claimed check time must come from the fetch. */
  { name: 'strip check time taken from the render clock',
    from: "    meta = 'NWS Honolulu \\u00b7 Checked ' + checkedTime(snap);",
    to:   "    meta = 'NWS Honolulu \\u00b7 Checked ' + fmtTime(new Date());",
    expect: ['strip does not report the render time'] },

  { name: 'banner check time taken from the render clock',
    from: "    subtext = 'No active NWS alerts \\u00b7 updated ' + checkedTime(snap);",
    to:   "    subtext = 'No active NWS alerts \\u00b7 updated ' + fmtTime(new Date());",
    expect: ['banner does not report the render time'] },

  { name: 'checkedTime falls back to the clock when nothing was verified',
    from: "  return snap && snap.checkedAt ? fmtTime(new Date(snap.checkedAt)) : 'not yet verified';",
    to:   "  return fmtTime(new Date(snap && snap.checkedAt ? snap.checkedAt : Date.now()));",
    expect: ['with nothing verified, no time is invented'] },

  /* Review of PR #16, finding 2: strip text must clear 4.5:1 in both themes. */
  { name: 'strip watch text reverted to the display token',
    from: '.nws-strip.is-warn .strip-state{color:var(--strip-warn)}',
    to:   '.nws-strip.is-warn .strip-state{color:var(--warn)}',
    expect: ['light warn'], suite: 'contrast' },

  /* Reverts the [data-theme="dark"] block only, leaving the prefers-color-scheme block
     correct. Anchored with a newline and two spaces so it cannot match the four-space
     copy inside the media query. This is the drift a single-block edit would cause. */
  { name: 'dark unknown reverted in the [data-theme] block only',
    from: '\n  --strip-alert:#e14e2c; --strip-warn:#ea8a2e; --strip-ok:#4e9bb5; --strip-info:#2e92cc; --strip-unknown:#6a8497;',
    to:   '\n  --strip-alert:#e14e2c; --strip-warn:#ea8a2e; --strip-ok:#4e9bb5; --strip-info:#2e92cc; --strip-unknown:#5f7788;',
    expect: ['--strip-unknown matches in both dark blocks'], suite: 'contrast' },

  /* The ratios are computed from tokens, so the ways a rendered colour could differ from the
     measured one are themselves asserted. These prove those assertions bite. */
  { name: 'strip made translucent over the body background',
    from: '.nws-strip{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px 14px;padding:10px 16px;border-bottom:1px solid var(--rule);background:var(--card)}',
    to:   '.nws-strip{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px 14px;padding:10px 16px;border-bottom:1px solid var(--rule);background:var(--card);opacity:.8}',
    expect: ['does not make itself translucent'], suite: 'contrast' },

  { name: 'a later !important rule overrides strip text',
    from: '.nws-strip.is-unknown .strip-state{color:var(--strip-unknown)}',
    to:   '.nws-strip.is-unknown .strip-state{color:var(--strip-unknown)}\n.strip-state{color:var(--unknown)!important}',
    expect: ['no !important colour rule exists anywhere'], suite: 'contrast' },

  /* Passing contrast by flattening every severity to one colour must not be a way through. */
  { name: 'severity flattened to a single accessible colour',
    from: '  --strip-alert:#cc3110; --strip-warn:#b05f12; --strip-ok:#3b7d94; --strip-info:#1b7bb5; --strip-unknown:#637886;',
    to:   '  --strip-alert:#0a0507; --strip-warn:#0a0507; --strip-ok:#0a0507; --strip-info:#0a0507; --strip-unknown:#0a0507;',
    expect: ['light: five states, five distinct colours'], suite: 'contrast' },

  /* ---- Q007/Q008 stage 1: the observation clock ---- */

  /* The trap that actually bit during implementation. .map(sourceState) hands the array index
     to the injected-clock parameter, so index 0 asks for staleness as of the Unix epoch and
     every source reads current — the pill silently stops reporting DEGRADED. */
  { name: 'sourceState passed bare to .map, so the index becomes its clock',
    from: '  const states = Object.keys(S.sourceHealth).map(k => sourceState(k));',
    to:   '  const states = Object.keys(S.sourceHealth).map(sourceState);',
    expect: ['pill reads DEGRADED'], suite: 'dom' },

  /* A successful fetch must not make an old observation look current. Widening the weather
     window past the observed Nolo lag is exactly the "fix" the contract warns against. */
  { name: 'weather observation window widened past the Nolo case',
    from: '  nwsWeather: { currentMs: 75 * MIN, retainMs: 180 * MIN },',
    to:   '  nwsWeather: { currentMs: 95 * MIN, retainMs: 180 * MIN },',
    expect: ['76 minutes is stale', '77 minutes is stale'], suite: 'health' },

  /* Retention past which a fresh response may not revive a reading. */
  { name: 'weather retention removed, so nothing is ever withdrawn',
    from: '  nwsWeather: { currentMs: 75 * MIN, retainMs: 180 * MIN },',
    to:   '  nwsWeather: { currentMs: 75 * MIN, retainMs: 1800 * MIN },',
    expect: ['181 minutes is expired'], suite: 'health' },

  /* NOAA lst_ldt is HST. Treating it as UTC shifts every tide observation by ten hours. */
  { name: 'NOAA lst_ldt treated as UTC instead of HST',
    from: 'const HST_OFFSET_MS = 10 * HOUR;',
    to:   'const HST_OFFSET_MS = 0 * HOUR;',
    expect: ['normalizes lst_ldt as UTC-10'], suite: 'health' },

  /* A malformed future timestamp must not read as permanently current. */
  { name: 'future-skew guard dropped',
    from: "  if (signed < -OBS_SKEW_MS) return 'unusable';",
    to:   "  if (false) return 'unusable';",
    expect: ['6 minutes into the future is unusable'], suite: 'health' },

  /* Boundary direction: greater-than crosses, equality stays younger. */
  { name: 'observation boundary uses >= so equality crosses early',
    from: '  if (age > lim.currentMs) return \'stale\';',
    to:   '  if (age >= lim.currentMs) return \'stale\';',
    expect: ['75 minutes is current'], suite: 'health' },

  /* The measurement clock must travel with the reading it describes. */
  { name: 'sourceOk drops the observation clock',
    from: "      observedAt: at,",
    to:   "      observedAt: null,",
    expect: ['observedAt stored on the cache entry'], suite: 'health' },

  /* An expired measurement outranks a merely stale fetch, or a reconnect revives dead data. */
  { name: 'network state allowed to outrank an expired measurement',
    from: "  if (obs === 'expired') return 'observation-expired';",
    to:   "  if (false) return 'observation-expired';",
    expect: ['fetch current + past retention -> observation-expired'], suite: 'health' },

  /* ---- Review findings on stage 1 ---- */

  /* The island guard: without it the previous island's observation decides the newly selected
     island's state, which is the false attribution the request-scope guard exists to prevent. */
  { name: 'observation cache read without the island guard',
    from: "  if (ISLAND_SCOPED[key] && e.island !== S.island) return null;\n  return e;\n}",
    to:   "  return e;\n}",
    expect: ["another island's entry is not read"], suite: 'health' },

  /* An outstanding first request must not present an older reading as verified for a new
     selection. */
  { name: 'loading no longer outranks an existing reading',
    from: "  if (fetchState === 'loading') return 'checking';\n  const obs = observationState(key, entry.observedAt, now);",
    to:   "  const obs = observationState(key, entry.observedAt, now);",
    expect: ['an outstanding first request reports checking, not the older reading'], suite: 'health' },

  /* A missing or unconvertible value must not ride a good timestamp to 'current'. */
  { name: 'value usability ignored by the combined state',
    from: "  if (valueUsable === false) return 'value-unusable';",
    to:   "  if (false) return 'value-unusable';",
    expect: ['an unusable value outranks good clocks'], suite: 'health' },

  /* Unzoned ISO is parsed as LOCAL time by Date.parse, so dropping the shape check silently
     shifts every NWS observation by the reader's UTC offset. */
  { name: 'ISO timestamps accepted without an explicit zone',
    from: "(Z|[+-]\\d{2}:?\\d{2})$/;",
    to:   "(Z|[+-]\\d{2}:?\\d{2})?$/;",
    expect: ['rejects an unzoned ISO date-time'], suite: 'health' },

  /* T11: the measurement clock must never move backwards. */
  { name: 'older observation allowed to replace a newer cached one',
    from: "    if (prev && prev.island === island && prev.observedAt != null && at != null && at < prev.observedAt) {",
    to:   "    if (false) {",
    expect: ['an older observation does not replace it'], suite: 'health' },

  /* ---- Second review round ---- */

  /* The cache guard is only half of T11. These two put the refused reading back on screen, which
     is what the code did before: cache and card disagreed until some later render corrected it. */
  { name: 'fetchWeather renders the response instead of the accepted reading',
    from: "    if (kept) renderWeatherCard();",
    to:   "    renderWeather(data.properties, stationLabel(sta));",
    expect: ['the older observation does not reach the card'], suite: 'dom' },

  { name: 'fetchTides renders the response instead of the accepted reading',
    from: "    if (kept) renderTideCard();",
    to:   "    renderTide(ft, tideLabel(sta));",
    expect: ['the older tide observation does not reach the card'], suite: 'dom' },

  /* If sourceOk stops reporting what it kept, the callers have nothing truthful to render. */
  { name: 'sourceOk stops reporting the kept entry when it refuses one',
    from: "      return prev;",
    to:   "      return null;",
    expect: ['returns the KEPT entry when it refuses an older observation'], suite: 'health' },

  /* Date.parse rolls an impossible day forward rather than refusing it, so without this check
     2026-02-30 silently becomes March 2 — an impossible timestamp made plausible. */
  { name: 'impossible calendar dates accepted and rolled forward',
    from: "  if (!isRealCalendarDate(y, mo, d)) return null;\n  const ms = Date.parse(raw.trim());",
    to:   "  const ms = Date.parse(raw.trim());",
    expect: ['ISO: Feb 30 is rejected, not rolled to Mar 2'], suite: 'health' },

  /* The same rollover through the NOAA path. */
  { name: 'NOAA component ranges no longer checked',
    from: "  if (mo < 1 || mo > 12 || d < 1 || h > 23 || mi > 59 || se > 59) return null;\n  if (!isRealCalendarDate(y, mo, d)) return null;\n  const wall = Date.UTC(y, mo - 1, d, h, mi, se);",
    to:   "  const wall = Date.UTC(y, mo - 1, d, h, mi, se);",
    expect: ['NOAA: second 60 is rejected'], suite: 'health' },

  /* A validator that rejects the real leap day would be worse than none, so prove the assertion
     protecting it can fail too. */
  { name: 'calendar validation made too strict, rejecting real leap days',
    from: "  const back = new Date(Date.UTC(y, mo - 1, d));\n  return back.getUTCFullYear() === y && back.getUTCMonth() === mo - 1 && back.getUTCDate() === d;",
    to:   "  return mo === 2 ? d <= 28 : true;",
    expect: ['isRealCalendarDate: 2024-02-29 does'], suite: 'health' },

  /* ---- G1 abuse and cost bounding. Subject is api/news.js, so each case sets target: 'api'. ---- */

  /* The whole point of G1: surplus input must not reach fan-out. Removing the canonical check
     lets any query string through to five upstream fetches, restoring the unbounded vector. */
  { name: 'non-canonical input allowed to reach upstream fan-out',
    from: "  if (String(req.url || '').indexOf('?') !== -1) {",
    to:   "  if (false) {",
    expect: ['refused ?zzz=1 with 400', 'and attempted no upstream request'],
    suite: 'news', target: 'api' },

  /* A refusal that is cacheable re-creates the unbounded key space it exists to close. */
  { name: 'refusals made cacheable',
    from: "    res.setHeader('Cache-Control', 'no-store');\n    res.status(400).json({ error: 'this endpoint takes no query parameters' });",
    to:   "    res.status(400).json({ error: 'this endpoint takes no query parameters' });",
    expect: ['and is not cacheable'], suite: 'news', target: 'api' },

  /* Caller-selected item counts were part of the original unbounded key space. */
  /* The previous version of this case mutated the limit source, which the canonical-request
     guard already makes unobservable -- it reported MISSED, correctly. The cap VALUE is the
     behaviour worth trusting, and the bulk fixture overflows it. */
  { name: 'the 30-item cap widened',
    from: "  const limit = 30;",
    to:   "  const limit = 100;",
    expect: ['all-headlines caps at exactly 30 of the 60 available'], suite: 'news', target: 'api' },

  /* Without the method guard, a POST does five upstream fetches. */
  { name: 'method guard removed',
    from: "  if (req.method !== 'GET') {",
    to:   "  if (false) {",
    expect: ['POST is refused 405'], suite: 'news', target: 'api' },

  /* The Allow header is what makes a 405 actionable rather than a wall. */
  { name: 'Allow header dropped from 405',
    from: "    res.setHeader('Allow', 'GET, OPTIONS');",
    to:   "    res.setHeader('X-Nothing', 'GET, OPTIONS');",
    expect: ['with an Allow header'], suite: 'news', target: 'api' },

  /* Representation selection: the hazard path must filter, and must filter the whole pool. */
  { name: 'hazard selection bypassed, so both paths return all headlines',
    from: "  if (hazardOnly) items = items.filter(it => it.hazard);",
    to:   "  if (false) items = items.filter(it => it.hazard);",
    expect: ['hazard returns only hazard items', 'no non-hazard item leaks into the hazard representation'],
    suite: 'news', target: 'api' },

  /* Filtering AFTER the cap would silently drop qualifying items that fell outside the mixed
     cap -- the reason the two representations are not redundant. */
  { name: 'hazard filtered after the cap instead of over the whole pool',
    from: "  if (hazardOnly) items = items.filter(it => it.hazard);\n  items.sort((a, b) => b.ts - a.ts);\n  items = items.slice(0, limit)",
    to:   "  items.sort((a, b) => b.ts - a.ts);\n  items = items.slice(0, limit);\n  if (hazardOnly) items = items.filter(it => it.hazard);\n  items = items.slice(0, limit)",
    expect: ['hazard still finds all 30 of its items despite them being outside the newest 30'],
    suite: 'news', target: 'api' },

  /* Partial-feed honesty: one failing outlet must not fail the whole response. The previous
     version of this case replaced allSettled with a construction that THREW, and a crash prints
     no FAIL line, so the harness recorded MISSED. Mutating the failure threshold instead is
     observable: one failure becomes a 502. */
  { name: 'a single failing feed made fatal',
    from: "  if (!items.length && errors.length === FEEDS.length) {",
    to:   "  if (errors.length > 0) {",
    expect: ['and the response is still 200', 'one failure does not become a 502'],
    suite: 'news', target: 'api' },

  /* Star-Advertiser 403s a bare UA. Trimming it silently removes one outlet. */
  { name: 'browser user agent trimmed to a bare Mozilla/5.0',
    from: "const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';",
    to:   "const UA = 'Mozilla/5.0';",
    expect: ['every upstream request carries the complete browser UA'], suite: 'news', target: 'api' },

  /* The origin cache policy is what makes one miss serve everyone for five minutes. */
  { name: 'origin edge caching weakened',
    from: "  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=900');",
    to:   "  res.setHeader('Cache-Control', 'public');",
    expect: ['origin declares 300s fresh and 900s stale-while-revalidate'],
    suite: 'news', target: 'api' },

  /* ---- Hazard classifier, H01-H18 ---- */

  /* H03: the locality gate is the half that makes this a LOCAL hazard feed rather than a keyword
     search. Removing it restores the predecessor's behaviour on the two mainland stories. */
  { name: 'the locality gate removed',
    from: "  return hasLocalAnchor(qualified, clauses);",
    to:   "  return true;",
    expect: ['false: California wildfire forces thousands to evacuate.'],
    suite: 'news', target: 'api' },

  /* The converse: evidence alone must not be droppable either, or every local story qualifies. */
  /* Gate 2 is now a position list, so the way to remove it is to make it answer yes with nothing
     to point at. Without it "closed" is an active consequence on its own and the DMV comes back. */
  { name: 'the clause evidence gate answers yes with no evidence',
    from: "  return at.filter(p => hasPhrase(text, tokens[p]));",
    to:   "  return at.length ? at : [0];",
    expect: ['false: Honolulu DMV closed for holiday.'],
    suite: 'news', target: 'api' },

  /* H02: whole-token matching is what stops "vog" matching inside "vogue". Loosening it to bare
     containment is precisely the predecessor's defect. */
  { name: 'word boundaries loosened to substring containment',
    from: "  return (' ' + norm + ' ').indexOf(' ' + phrase + ' ') !== -1;",
    to:   "  return norm.indexOf(phrase) !== -1;",
    /* `hasPhrase` no longer decides the hazard or locality vocabularies -- both are position
       lists built from exact token matches. Where it still decides an answer is the FRAME
       vocabularies, which are tested with hasAny: `poll` sits inside `pollution`. */
    expect: ['an indirect-frame word does not match inside a longer word'],
    suite: 'news', target: 'api' },

  /* H05, one per context-dependent family: each must require its context, not just its term. */
  { name: 'erupt qualifies without volcanic context',
    from: "    context: ['volcano', 'volcanic', 'volcanoes', 'lava', 'kilauea', 'mauna loa', 'hvo',",
    to:   "    context: ['argument', 'volcano', 'volcanic', 'volcanoes', 'lava', 'kilauea', 'mauna loa', 'hvo',",
    expect: ['erupt WITHOUT volcanic context'],
    suite: 'news', target: 'api' },

  { name: 'swell qualifies without ocean context',
    from: "            ['ocean', 'surf', 'shore', 'shores', 'waves', 'coastal', 'sea', 'beaches']] },",
    to:   "            ['ocean', 'surf', 'shore', 'shores', 'waves', 'coastal', 'sea', 'beaches', 'record']] },",
    expect: ['a swelling fund still needs ocean context when the record is a forecast'],
    suite: 'news', target: 'api' },

  { name: 'emergency qualifies without declaration context',
    from: "    context: ['declaration', 'declared', 'proclamation', 'disaster', 'evacuation', 'evacuate',",
    to:   "    context: ['services', 'declaration', 'declared', 'proclamation', 'disaster', 'evacuation', 'evacuate',",
    expect: ['Emergency Medical Services still is not a declared emergency when an opening is asserted'],
    suite: 'news', target: 'api' },

  { name: 'warning qualifies without a named hazard',
    from: "    context: ['hurricane', 'tropical storm', 'tsunami', 'flood', 'flooding', 'flash flood',",
    /* 'sign' rather than 'economic': an "economic warning" is independently rejected by the
       indirect-aftermath frame, so loosening the vocabulary with that token changes no answer and
       the mutation would survive for a reason unrelated to the vocabulary under test. */
    to:   "    context: ['sign', 'hurricane', 'tropical storm', 'tsunami', 'flood', 'flooding', 'flash flood',",
    expect: ['a warning sign is still not a hazard warning when it is posted'],
    suite: 'news', target: 'api' },

  { name: 'shelter qualifies without emergency context',
    from: "    context: ['evacuation', 'evacuate', 'evacuee', 'evacuees', 'disaster',",
    to:   "    context: ['animal', 'evacuation', 'evacuate', 'evacuee', 'evacuees', 'disaster',",
    expect: ['shelter WITHOUT emergency context'],
    suite: 'news', target: 'api' },

  { name: 'outage qualifies without utility context',
    from: "  { terms: ['outage', 'outages'],\n    context: ['power', 'electric', 'electrical', 'utility', 'water', 'communications',\n              'cellular', 'cell', 'phone', 'internet', 'grid'] },",
    to:   "  { terms: ['outage', 'outages'],\n    context: ['service', 'at', 'a', 'power'] },",
    expect: ['outage WITHOUT utility context'],
    suite: 'news', target: 'api' },

  /* The idiom strip is what separates "a flood of donations" from a flood. */
  { name: 'idiom stripping removed',
    from: "  const text = stripPhrases(clause, HAZARD_IDIOMS);\n  const tokens = clause.split(' ');\n  let at = phrasePositions(tokens, HAZARD_DIRECT);",
    to:   "  const text = clause;\n  const tokens = clause.split(' ');\n  let at = phrasePositions(tokens, HAZARD_DIRECT);",
    expect: ['an idiom supplies no hazard evidence to the clause gate'],
    suite: 'news', target: 'api' },

  /* "closed" must never be independent evidence. Adding it back to the direct list is the
     single-word change that would resurrect the DMV false positive. */
  { name: 'closed restored as direct hazard evidence',
    from: "  'hurricane', 'hurricanes', 'tropical storm', 'tropical storms', 'tropical depression', 'tsunami',",
    to:   "  'closed', 'closure',\n  'hurricane', 'hurricanes', 'tropical storm', 'tropical storms', 'tropical depression', 'tsunami',",
    expect: ['false: Honolulu DMV closed for holiday.'],
    suite: 'news', target: 'api' },

  /* ---- Event assertion, H19-H24. One case per negative family and per surviving positive
       family, which is what H23 requires instead of a single opaque expression. ---- */

  /* H19: the gate itself. Removing it restores the behaviour the amendment was written against:
     hazard vocabulary plus a Hawaii anchor labelled a fee-cap hearing as a hazard. */
  { name: 'the event-assertion gate removed',
    from: "    if (clauseEventState(clauses[i])) qualified.push(i);",
    to:   "    qualified.push(i);",
    expect: ['false: Maui wildfire attorney fee caps debated.'],
    suite: 'news', target: 'api' },

  /* The other direction: a gate that answers yes unconditionally is not a gate. */
  { name: 'the event gate passes every clause',
    from: "function clauseEventState(clause) {",
    to:   "function clauseEventState(clause) {\n  return 'onset';",
    expect: ['false: Hilo marks the anniversary of the 1946 tsunami.'],
    suite: 'news', target: 'api' },

  /* H20: negation record-wide is the mistake that looks like a fix. It scores every negative and
     deletes a flash flood warning that is in effect beside a denied tsunami. */
  { name: 'negation becomes a record-wide veto',
    from: "  if (!qualified.length) return false;",
    to:   "  if (!qualified.length || clauses.some(c => hasAny(c, NEGATION))) return false;",
    expect: ['true:  negated claim beside an independent active one'],
    suite: 'news', target: 'api' },

  /* H20, the converse: negation ignored entirely brings back the denied-threat false positive. */
  /* Pointed at the record where the anchor-denial rule cannot also decide it: the denial follows
     the anchor, so the only thing negated is the forecast. */
  { name: 'negation ignored',
    from: "      if (reaches(negation, i, true)) continue;",
    to:   "",
    expect: ['a negated forecast does not qualify even when the anchor is not denied'],
    suite: 'news', target: 'api' },

  /* H20: the negation window. Widened to the whole clause, a denial of injuries cancels the
     evacuation mentioned after it. */
  { name: 'the claim-association window widened to the whole clause',
    from: "const CLAIM_REACH = 4;",
    to:   "const CLAIM_REACH = 40;",
    expect: ['a denial of injuries does not cancel the evacuation in the same clause'],
    suite: 'news', target: 'api' },

  /* H20: resolution record-wide deletes the contained fire whose evacuation order stands. */
  { name: 'resolution becomes a record-wide veto',
    from: "  /* Gate 3: locality that supports one of those assertions. */",
    to:   "  if (clauses.some(clause => hasAny(clause, RESOLUTION))) return false;",
    expect: ['true:  resolved hazard, active protective action'],
    suite: 'news', target: 'api' },

  /* H20, the converse: resolution ignored brings back the cancelled advisory. */
  { name: 'a resolved state no longer disqualifies its clause',
    from: "      if (namesTheAction) {",
    to:   "      if (false) {",
    expect: ['false: Tsunami advisory for Hawai\u02BBi has been cancelled.'],
    suite: 'news', target: 'api' },

  /* H20: a protective action NAMES what its clause is about, so a resolution anywhere in that
     clause resolves it. Scoping that one by proximity instead lets a cancellation five tokens
     away miss the advisory it cancels. */
  { name: 'a protective action resolved only by proximity',
    from: "        if (resolution.length > 0 && !resolvedElsewhere(i, 1) && !inForceElsewhere()) continue;",
    to:   "        if (reaches(resolution, i, false)) continue;",
    expect: ['false: Tsunami advisory for Hawai\u02BBi has been cancelled.'],
    suite: 'news', target: 'api' },

  /* H21: permanent terrain. Without the subtraction, `lava` vouches for a trail closure. */
  /* The subtraction now sits at the EVENT gate, not at gate 2: the hazard word stays observable
     and the record is rejected for asserting no event. Removing it lets a standing feature vouch
     for a closure and a season vouch for a hazard that continues. */
  { name: 'standing features allowed to supply an event',
    from: "  return hazardEvidencePositions(clause).filter(p => standing.indexOf(p) === -1);",
    to:   "  return hazardEvidencePositions(clause);",
    expect: ['a lava field is terrain, not an event',
             'a season on its own is background, not an event'],
    suite: 'news', target: 'api' },

  /* H21: history. The anniversary piece is the case publication recency cannot decide. */
  { name: 'the historical frame removed',
    from: "  return hasAny(clause, HISTORICAL_FRAME) || hasAny(clause, EXERCISE_FRAME) ||",
    to:   "  return hasAny(clause, EXERCISE_FRAME) ||",
    expect: ['an anniversary is not an event, however recently published'],
    suite: 'news', target: 'api' },

  /* H21: preparedness. A drill that `continues` is not a hazard that continues. */
  { name: 'the preparedness frame removed',
    from: "  return hasAny(clause, HISTORICAL_FRAME) || hasAny(clause, EXERCISE_FRAME) ||",
    to:   "  return hasAny(clause, HISTORICAL_FRAME) ||",
    expect: ['a preparedness drill is not an event'],
    suite: 'news', target: 'api' },

  /* H21: indirect aftermath, the family that prompted the amendment. */
  { name: 'the indirect-aftermath frame removed',
    from: "         hasAny(clause, INDIRECT_FRAME);",
    to:   "         false;",
    expect: ['litigation aftermath is not an event'],
    suite: 'news', target: 'api' },

  /* H21 in the other direction, which is the easy thing to get wrong: the disqualifiers must not
     reach a direct consequence, or a highway still closed by flood damage is deleted because the
     same sentence mentions rebuilding funds or an anniversary.

     This was TWO cases, one for history and one for indirect aftermath. They are one now because
     the code is: all three frames disqualify the same two groups and never the third, so they are
     a single named predicate and two cases would be the same mutation. Both records are asserted
     in the conjunction below. */
  { name: 'the frame disqualifiers also suppress active consequences',
    from: "  if (live(ACTIVE_CONSEQUENCE, false)) return 'consequence';",
    to:   "  if (!clauseDisqualified(clause) && live(ACTIVE_CONSEQUENCE, false)) return 'consequence';",
    expect: ['indirect aftermath does not suppress a still-open closure',
             'an anniversary framing does not close an open hazard closure'],
    suite: 'news', target: 'api' },

  /* H22: a denied local impact must not localize a remote event. */
  /* H22: an anchor inside a hazard denial cannot localize a claim outside it. The test is whether
     the negation covering the anchor also covers hazard vocabulary -- which is what keeps "no
     injuries in the Maui brush fire evacuation" working. */
  { name: 'the denial-scoped anchor rule removed',
    from: "      if (evidence.some(e => e >= n && e - n <= CLAIM_REACH)) { denied = true; break; }",
    to:   "      denied = true; break;",
    expect: ['a denial of injuries does not cancel the evacuation in the same clause'],
    suite: 'news', target: 'api' },

  /* H22, the other direction: the denial test is per ANCHOR, not per clause. Applied clause-wide
     it deletes a live evacuation because the same sentence reports no injuries. */
  { name: 'a negation anywhere disqualifies the clause anchor',
    from: "  for (const a of anchors) {",
    to:   "  if (negation.length) return false;\n  for (const a of anchors) {",
    expect: ['a denial of injuries does not cancel the evacuation in the same clause'],
    suite: 'news', target: 'api' },

  /* H23: clause splitting is the structure the whole gate rests on. Collapse it and a storm that
     has passed resolves an outage story that is still about outages. */
  { name: 'clause splitting collapsed to one clause per field',
    from: "    .split(CLAUSE_BREAK_RE)",
    to:   "    .split(/\\u0000/)",
    expect: ['\"Hawaiian Electric\" anchors'],
    suite: 'news', target: 'api' },

  /* H23: and the opposite error, splitting too eagerly. A comma boundary strands a continuation
     from the storm it continues. */
  { name: 'a comma treated as a clause boundary',
    from: "const CLAUSE_BREAK_RE = /(?<!\\b[a-z])[.!?;:]+(?=\\s|$)",
    to:   "const CLAUSE_BREAK_RE = /(?<!\\b[a-z])[.!?;:,]+(?=\\s|$)",
    /* Both directions of the comma decision, in one case. Splitting loses the storm that
       continues, AND it resurrects an order that was lifted and is no longer in effect. */
    /* Only the storm. With a hard comma boundary the expired order stays false for a different
       reason -- its anchor ends up in a fragment that may not lend -- so pairing it here would be
       a conjunction that cannot fire. The in-force rescue has its own two cases. */
    expect: ['a parenthetical comma does not break a storm away from its continuation'],
    suite: 'news', target: 'api' },

  /* H19: each of the three assertion groups carries records the other two do not. */
  { name: 'the hazard-onset group removed',
    from: "  if (!clauseDisqualified(clause) && live(EVENT_ONSET, false)) return 'onset';",
    to:   "",
    expect: ['true:  hazard continuation'],
    suite: 'news', target: 'api' },

  { name: 'the protective-action group removed',
    from: "  if (!clauseDisqualified(clause) && live(PROTECTIVE_ACTION, true)) return 'protective';",
    to:   "",
    expect: ['while an advisory in effect does'],
    suite: 'news', target: 'api' },

  { name: 'the active-consequence group removed',
    from: "  if (live(ACTIVE_CONSEQUENCE, false)) return 'consequence';",
    to:   "",
    expect: ['true:  resolved hazard, active closure'],
    suite: 'news', target: 'api' },

  /* ---- The four defects the 2026-10-29 capture found, each kept load-bearing ---- */

  { name: 'the capture-proved forecast language dropped',
    from: "  'possible', 'potential', 'risk', 'imminent', 'brace', 'braces', 'bracing',",
    to:   "",
    expect: ['a flash flood forecast qualifies on \"possible\"',
             'bracing for flash flooding is an asserted event'],
    suite: 'news', target: 'api' },

  { name: 'a season treated as an event again',
    from: "  'hurricane season', 'wildfire season', 'fire season', 'storm season', 'surf season',",
    to:   "",
    expect: ['a season on its own is background, not an event'],
    suite: 'news', target: 'api' },

  { name: 'mitigation and long-term recovery dropped from the indirect frame',
    from: "  'mitigation', 'mitigation work', 'recovery', 'recovery work', 'long term recovery', 'rebuilding',",
    to:   "",
    expect: ['and mitigation work underway is not an active hazard'],
    suite: 'news', target: 'api' },

  { name: 'the capture-proved Haleakala anchors dropped',
    from: "  'haleakala', 'kipahulu',",
    to:   "",
    expect: ['a Haleakala evacuation warning anchors'],
    suite: 'news', target: 'api' },

  { name: 'contracted negation forms ignored',
    from: "  \"don't\", \"doesn't\", \"didn't\", \"won't\", \"isn't\", \"aren't\", \"wasn't\", \"weren't\",",
    to:   "",
    expect: ['a contracted negation counts as a negation'],
    suite: 'news', target: 'api' },

  /* ---- The three defects read-only review found ---- */

  /* H22: the lending clause has to be ABOUT the claim. Without this, any non-denial clause lends,
     which is the original blocker: unrelated local prose localizes a hazard with no place. */
  /* H07/H22, the merged rule: the ONLY borrowing is an adjacent bare-locality fragment. Removing
     that requirement restores exactly the cross-field lending the contract forbids, and both
     records it was removed for come back. */
  { name: 'any anchored clause allowed to lend',
    from: "    if (!isLocalityFragment(clauses[i])) continue;",
    to:   "",
    expect: ['the northwest-swell record is an accepted recall boundary, not a precision win',
             'a hazard clause no longer lends to an unanchored protective action'],
    suite: 'news', target: 'api' },

  /* H07: and the converse -- without the continuation rule, required positive 11's complementary
     fields stop composing. */
  { name: 'the prepositional continuation rule removed',
    from: "  'for', 'in', 'on', 'at', 'near', 'across', 'through', 'over', 'along', 'from', 'to', 'of',",
    to:   "",
    expect: ['while a prepositional continuation of the assertion does lend its anchor'],
    suite: 'news', target: 'api' },

  /* §4 research, both directions. The object discriminates a finding from an observation, so
     removing it readmits the research family, and deleting the observation verbs instead -- which
     is what the previous round did -- deletes a real detection. */
  /* §4: an observation qualifies on what it observed, so the hazard has to come first. Without
     this a report ABOUT a hazard qualifies, whatever its object is called. */
  { name: 'the observation head test removed',
    from: "      if (reportVerbs.indexOf(i) !== -1 && !observesHazard(tokens, coverage, i)) continue;",
    to:   "",
    expect: ['and a report sitting beside the hazard word is still only a report',
             'a report about a hazard does not qualify, whatever the object is called',
             'and a research report does not qualify with the hazard before it'],
    suite: 'news', target: 'api' },

  { name: 'the observation verbs deleted again',
    from: "  'observed', 'detected', 'recorded', 'reported'",
    to:   "",
    expect: ['an observed hazard qualifies on the observation',
             'and so does a detected one'],
    suite: 'news', target: 'api' },

  /* H20: the different-locality rescue, both directions. Without it a live order for Olowalu is
     deleted; ignoring the locality resurrects an order that is no longer in effect anywhere. */
  { name: 'the different-locality rescue removed',
    from: "        if (resolution.length > 0 && !resolvedElsewhere(i, 1) && !inForceElsewhere()) continue;",
    to:   "        if (resolution.length > 0) continue;",
    expect: ['an order lifted for one place and in force for another is still in force'],
    suite: 'news', target: 'api' },

  { name: 'the in-force rescue ignores which locality it names',
    from: "      if (there && there !== here) return true;",
    to:   "      return true;",
    expect: ['an in-force phrase naming the same place as the resolution rescues nothing'],
    suite: 'news', target: 'api' },

  /* H19/H20: the assertion has to be ABOUT a hazard that sits beside it. Without the proximity
     requirement a research report and an unrelated active phrase both qualify. */
  { name: 'the hazard-evidence proximity requirement removed',
    from: "      if (!reaches(evidence, i, false)) continue;",
    to:   "",
    /* Both earlier expectations were already false for other reasons. What the proximity rule
       alone decides is a closure whose only nearby hazard is the historical one. */
    expect: ['while a closure with no hazard beside it does not qualify on the framing alone'],
    suite: 'news', target: 'api' },

  /* H20: negation reaches backwards only. Reaching forward deletes a live warning because the
     same sentence reports that nobody was hurt. */
  { name: 'negation reaches forward as well as back',
    from: "      if (reaches(negation, i, true)) continue;",
    to:   "      if (reaches(negation, i, false)) continue;",
    expect: ['a negation after the assertion does not cancel it'],
    suite: 'news', target: 'api' },



  /* H22: the fragment allowlist is CLOSED on purpose. Opened up, every clause becomes a bare
     locality fragment and unrelated local prose lends again. */
  { name: 'the locality fragment allowlist opened up',
    from: "    if (FRAGMENT_TOKENS.indexOf(tokens[i]) === -1) return false;",
    to:   "",
    expect: ['a preposition does not make a clause a continuation of the assertion'],
    suite: 'news', target: 'api' },


  /* §4: a clause break at `after` separates an active consequence from the hazard that caused
     it, and the contract names that construction as qualifying. */
  { name: 'after restored as a clause boundary',
    from: "const CLAUSE_BREAK_RE = /(?<!\\b[a-z])[.!?;:]+(?=\\s|$)|\\s(?:but|while|however|although|though|as|and|meanwhile)\\s/;",
    to:   "const CLAUSE_BREAK_RE = /(?<!\\b[a-z])[.!?;:]+(?=\\s|$)|\\s(?:but|while|however|although|though|as|and|meanwhile|after)\\s/;",
    expect: ['a road that remains closed after flooding is an active consequence'],
    suite: 'news', target: 'api' },

  /* H02: whole-token matching for the hazard and locality vocabularies now lives in
     phrasePositions, so that is where the boundary has to be proven. Loosening it to containment
     is the predecessor's defect in the place it can still happen. */
  { name: 'position matching loosened to substring containment',
    from: "        if (tokens[i + k] !== parts[k]) { hit = false; break; }",
    to:   "        if (tokens[i + k].indexOf(parts[k]) === -1) { hit = false; break; }",
    expect: ['vog still does not match inside vogue when the record asserts continuation'],
    suite: 'news', target: 'api' },

  /* H04: and the locality half of the same property. */
  { name: 'the anchor position helper bypassed',
    from: "  const anchors = hawaiiAnchorPositions(tokens);\n  if (!anchors.length) return false;",
    to:   "  const anchors = tokens.map((t, i) => i);\n  if (!anchors.length) return false;",
    expect: ['bare island does not anchor'],
    suite: 'news', target: 'api' },

  /* §4: the head test has two sides and both carry records. Dropping the subject side rejects
     a compound hazard subject; dropping the object side rejects a hazard after the verb. */
  { name: 'the observation subject side removed',
    from: "  if (i - 1 > start && coverage.indexOf(i - 1) !== -1) return true;",
    to:   "",
    expect: ['a compound hazard subject still observes'],
    suite: 'news', target: 'api' },

  { name: 'the observation object side removed',
    from: "  if (end > i + 1 && coverage.indexOf(end - 1) !== -1) return true;",
    to:   "",
    expect: ['and a compound hazard object does too',
             'an unlisted modifier does not break a physical observation'],
    suite: 'news', target: 'api' },

  /* H20: a protective subject consults its OWN locality, not only an in-force phrase. The live
     capture found this: a warning in force for Hawaii Island and cancelled for East Maui was
     being deleted whole. */
  { name: 'the protective subject ignores its own locality',
    from: "        if (resolution.length > 0 && !resolvedElsewhere(i, 1) && !inForceElsewhere()) continue;",
    to:   "        if (resolution.length > 0 && !inForceElsewhere()) continue;",
    expect: ['a warning in force for one island survives a cancellation for another'],
    suite: 'news', target: 'api' },

  /* H07: the same-hazard lender, both directions. Removing it loses the complementary-evidence
     record the capture found; ignoring WHICH hazard turns it back into any-clause-lends. */
  /* The hazard-phenomenon compounds exist only for the head test. Dropping them makes a real
     USGS detection read as a non-hazard head. */
  { name: 'the hazard-compound heads dropped',
    from: "  'earthquake swarm', 'earthquake swarms', 'quake swarm', 'quake swarms',",
    to:   "",
    expect: ['a compound hazard subject still observes',
             'and a compound hazard object does too'],
    suite: 'news', target: 'api' },

  /* H20: the present-tense resolution form the capture found. */
  { name: 'the bare expire resolution form dropped',
    from: "  'expire',",
    to:   "",
    expect: ['an expired warning is not in force'],
    suite: 'news', target: 'api' },

  /* H04/H07: the local directional words that carry a real locality fragment. */
  { name: 'the mauka and makai fragment words dropped',
    from: "  'mauka', 'makai',",
    to:   "",
    expect: ['a mauka fragment lends its locality'],
    suite: 'news', target: 'api' },

  { name: 'the fragment branch stops requiring adjacency to the assertion',
    from: "    if (qualified.some(j => Math.abs(i - j) === 1)) return true;",
    to:   "    return true;",
    expect: ['a locality fragment away from the assertion does not continue it'],
    suite: 'news', target: 'api' },

  /* H04: the vocabulary gap that the Olowalu evacuation exposed. Removing those anchors deletes
     a real evacuation order, which is the failure this whole contract exists to prevent. */
  { name: 'the Olowalu-era anchors dropped from the vocabulary',
    from: "  'olowalu', \"honoapi'ilani\", 'honoapiilani', 'kihei', 'waiawa', 'waimanalo', 'kailua',",
    to:   "",
    expect: ['true:  Evacuation order issued for Olowalu Village due t'],
    suite: 'news', target: 'api' },

  /* Found by the real capture, not the authored corpus: a possessive produced the token
     "o'ahu's", which the anchor "o'ahu" could not match. */
  { name: 'possessive suffixes break anchors again',
    from: "    .map(t => t.replace(/'s$/, ''))",
    to:   "    .map(t => t)",
    expect: ['a possessive does not break an anchor'],
    suite: 'news', target: 'api' },

  /* "Hawaiian" is not a spelling variant of "Hawaii" to a whole-token matcher. Dropping it
     deleted a hurricane-outage story from the capture. */
  { name: 'the Hawaiian anchors dropped',
    from: "  'hawaiian islands', 'hawaiian electric',",
    to:   "",
    expect: ['"the Hawaiian Islands" anchors'],
    suite: 'news', target: 'api' },

  /* Finding 2: the macron fold. Without it the punctuation pass eats the whole letter. */
  { name: 'macron folding removed',
    from: "    .replace(/[\\u0300-\\u036f]/g, '')",
    to:   "",
    expect: ['K\u012Bhei with a macron anchors'],
    suite: 'news', target: 'api' },

  /* Finding 1: each half of the compound conjunction, and the two tightened rows. */
  { name: 'compound context collapses back to a single list',
    from: "  if (g.allOf) return g.allOf.every(group => hasAny(norm, group));",
    to:   "  if (g.allOf) return g.allOf.some(group => hasAny(norm, group));",
    expect: ['a swelling fund still needs ocean context when the record is a forecast'],
    suite: 'news', target: 'api' },

  { name: 'summit restored as volcanic context',
    from: "              'hawaiian volcano observatory', 'caldera', 'fissure', 'magma'] },",
    to:   "              'hawaiian volcano observatory', 'caldera', 'fissure', 'magma', 'summit'] },",
    expect: ['erupt is not volcanic because a summit is mentioned'],
    suite: 'news', target: 'api' },

  { name: 'shelter restored as emergency context',
    from: "    context: ['declaration', 'declared', 'proclamation', 'disaster', 'evacuation', 'evacuate',\n              'evacuee', 'evacuees', 'hiema', 'civil defense'] },",
    to:   "    context: ['declaration', 'declared', 'proclamation', 'disaster', 'evacuation', 'evacuate',\n              'evacuee', 'evacuees', 'hiema', 'civil defense', 'shelter'] },",
    expect: ['an EMS story and an animal shelter do not vouch for each other'],
    suite: 'news', target: 'api' },

  /* Finding 3: bare hawaiian travels to a mainland resort. */
  { name: 'bare hawaiian restored as an anchor',
    from: "  'hawaiian islands', 'hawaiian electric',",
    to:   "  'hawaiian', 'hawaiian islands', 'hawaiian electric',",
    expect: ['a Hawaiian-themed mainland resort does not anchor'],
    suite: 'news', target: 'api' },

  /* Finding 4: the encoded anchor must survive the real path. */
  { name: 'entity decoding dropped from the feed path',
    from: "  out = decodeEntities(out);",
    to:   "",
    expect: ['and the decoded anchor reached the classifier'],
    suite: 'news', target: 'api' },

  /* H01: one producer. Bypassing the helper at the call site is the divergence to catch. */
  { name: 'the call site bypasses the classifier',
    from: "      hazard: classifyHazard(title, summary)",
    to:   "      hazard: /flood|hurricane|storm/i.test(title + ' ' + summary)",
    expect: ['the hazard items are exactly the ones a reader would pick'],
    suite: 'news', target: 'api' },

  /* ---- Q007/Q008 Stage 3 / T12: the earthquake card ---- */

  /* The defect T12 names first: a missing magnitude is the PRIMARY metric missing, so the dot
     cannot stay verified however healthy the query was. */
  { name: 'a missing magnitude earns a verified dot again',
    from: "  if (dot) dot.className = (queryVerified && magUsable) ? 's-dot ok' : 's-dot unknown';",
    to:   "  if (dot) dot.className = queryVerified ? 's-dot ok' : 's-dot unknown';",
    expect: ['and the dot is NOT verified'], suite: 'dom' },

  /* The asymmetry guard, in the opposite direction from every other card in the app: treating an
     event's age as freshness would unverify a correct answer to a query that just succeeded. */
  { name: 'event age treated as query freshness',
    from: "  if (dot) dot.className = (queryVerified && magUsable) ? 's-dot ok' : 's-dot unknown';",
    to:   "  if (dot) dot.className = (queryVerified && magUsable && (Date.now() - p.time) < 75 * MIN) ? 's-dot ok' : 's-dot unknown';",
    expect: ['a 20-day-old event still carries a verified dot'], suite: 'dom' },

  /* An unplaceable time rendered as a number is the whole reason this helper exists. */
  { name: 'unusable event times accepted again',
    from: "  if (typeof ms !== 'number' || !isFinite(ms)) return null;",
    to:   "  if (false) return null;",
    expect: ['undefined event time is not verified'], suite: 'dom' },

  /* The deceptive case: a future event rendered as "just now" is the fetch clock wearing the
     event's clothes. */
  { name: 'future event times accepted again',
    from: "  if (ms - base > OBS_SKEW_MS) return null;",
    to:   "",
    expect: ['a future event time is not verified'], suite: 'dom' },

  /* A successful empty query is information, not an absence of it. */
  { name: 'an empty query treated as unverified',
    from: "    if (dot) dot.className = observationDot(state);",
    to:   "    if (dot) dot.className = 's-dot unknown';",
    expect: ['an empty result is verified, not treated as missing data'], suite: 'dom' },

  /* N02's SERVER half, which the first review round found asserted but unmutated. The client
     validator is defense-in-depth only while api/news.js keeps emitting null or toISOString()
     output, so that invariant needs its own mutation or the assertion guarding it is untested.
     Both cases target the handler rather than the page. */
  { name: 'the handler passes upstream publication text through instead of normalising',
    from: '      published: Number.isNaN(ts) ? null : new Date(ts).toISOString(),',
    to:   '      published: pub || null,',
    expect: ['every published value is null or canonical, by round-trip not shape alone',
             'an impossible upstream day is normalised, not passed through',
             '  and its ISO-shaped raw form does not survive',
             'no upstream date text survives into the response'],
    suite: 'news', target: 'api' },

  /* A canonical-looking but non-ISO normalisation. The client accepts ONE shape, so this would
     silently strip every age in the feed while the handler still looked like it normalised. */
  { name: 'the handler normalises to a non-ISO canonical form',
    from: '      published: Number.isNaN(ts) ? null : new Date(ts).toISOString(),',
    to:   '      published: Number.isNaN(ts) ? null : new Date(ts).toUTCString(),',
    expect: ['every published value is null or canonical, by round-trip not shape alone',
             'an impossible upstream day is normalised, not passed through',
             'an offset-carrying upstream date is normalised to Z form'],
    suite: 'news', target: 'api' },

  /* ---- News publication time, N14 -------------------------------------------------------

     The shape check and the round-trip check are mutated SEPARATELY and on purpose. During the
     #35 contract review the fixtures first proposed for the shape mutation distinguished
     nothing, because round-trip equality rejects the offset and loose-date forms by itself; a
     probe showing 'rejected by shape' only revealed which check ran FIRST and short-circuited.
     Evaluation order is not load-bearingness. A fixture proving one check load-bearing has to
     survive every other check and fail only that one. */
  { name: 'the News publication-time validator bypassed entirely',
    from: "      const pubMs = newsPublishedAt(it.published);\n      const when = pubMs === null ? '' : timeAgo(pubMs);",
    to:   "      const when = it.published ? timeAgo(Date.parse(it.published)) : '';",
    expect: ['N04/N08 a malformed value shows no age AND no dangling separator',
             'N04 no NaNd ago anywhere in the feed',
             'N06 a materially future item shows no age, and keeps its HAZARD tag',
             'N06/N03/N04 exactly the four valid items carry an age'],
    suite: 'dom' },

  /* Only the four-digit-year shape test is removed. Round-trip equality still rejects offsets,
     loose dates and rolled calendar values, so the ONLY witness is a past expanded year, which
     round-trips exactly and sits before the clock so the future guard cannot mask it. */
  { name: 'only the canonical-shape check removed',
    from: "  if (typeof raw !== 'string' || !NEWS_PUB_ISO_RE.test(raw)) return null;",
    to:   "  if (typeof raw !== 'string') return null;",
    expect: ['past expanded year rejected'],
    suite: 'health' },

  /* Only round-trip equality is removed. The shape test still rejects offsets and loose dates,
     so the witnesses must be values that MATCH the canonical shape yet mean something else: an
     impossible calendar day and an ISO-legal 24:00 that rolls into the next day. */
  { name: 'only the round-trip equality check removed',
    from: "  if (new Date(ms).toISOString() !== raw) return null;",
    to:   "  if (false) return null;",
    expect: ['impossible day rejected', 'ISO-legal 24:00 rejected'],
    suite: 'health' },

  /* The finite check must stay ahead of the round-trip comparison: an impossible month matches
     the shape, parses to NaN, and new Date(NaN).toISOString() throws RangeError. */
  { name: 'the finite-parse check removed, so an impossible month throws',
    from: '  if (!isFinite(ms)) return null;',
    to:   '  if (false) return null;',
    expect: ['impossible month rejected and does not throw'],
    suite: 'health' },

  /* Exactly the allowance is INSIDE it. A > that became >= would move the boundary by one
     millisecond and no wall-clock test would notice. */
  { name: 'the skew boundary tightened from > to >=',
    from: '  if (ms - base > NEWS_PUB_SKEW_MS) return null;',
    to:   '  if (ms - base >= NEWS_PUB_SKEW_MS) return null;',
    expect: ['exactly now + the allowance is usable'],
    suite: 'health' },

  /* Each case runs ONE suite, so expectations never mix a pure label with a DOM label. The
     future guard therefore gets two cases: the boundary in the pure suite, the rendered
     consequence in the DOM suite. */
  { name: 'the future guard removed, so a future value becomes usable again',
    from: '  if (ms - base > NEWS_PUB_SKEW_MS) return null;',
    to:   '  if (false) return null;',
    expect: ['ninety minutes into the future is not'],
    suite: 'health' },

  { name: 'the future guard removed, so a future item dates itself just now again',
    from: '  if (ms - base > NEWS_PUB_SKEW_MS) return null;',
    to:   '  if (false) return null;',
    expect: ['N06 a materially future item shows no age, and keeps its HAZARD tag',
             'N06/N03/N04 exactly the four valid items carry an age'],
    suite: 'dom' },

  /* News must not silently become an observation clock by borrowing a different allowance. 90
     minutes is still rejected at 45, so the VALUE assertion is the only witness here. */
  { name: 'the News allowance widened away from five minutes',
    from: 'const NEWS_PUB_SKEW_MS = 5 * 60 * 1000;',
    to:   'const NEWS_PUB_SKEW_MS = 45 * 60 * 1000;',
    expect: ['the allowance is exactly five minutes'],
    suite: 'health' },

  /* A validator that returned the age instead of null would reinstate the invented copy. */
  { name: 'the call site falls back to the raw parse when validation fails',
    from: "      const when = pubMs === null ? '' : timeAgo(pubMs);",
    to:   "      const when = pubMs === null ? timeAgo(Date.parse(it.published)) : timeAgo(pubMs);",
    expect: ['N04 no NaNd ago anywhere in the feed',
             'N04/N08 a malformed value shows no age AND no dangling separator'],
    suite: 'dom' },

  /* The Alerts list and the card are the same data and must not disagree about it. */
  { name: 'the Alerts list dates an unplaceable event again',
    from: "    const when = quakeEventAge(p.time, now);",
    to:   "    const when = timeAgo(p.time);",
    expect: ['the Alerts list refuses it too'], suite: 'dom' },

  /* Codex's finding: the dot and copy assertions passed while "M 4.0" was still on screen beside
     an unknown-time note. The presentation matrix requires the value WITHHELD, so the mutation
     that restores the leak has to be caught. */
  { name: 'an unusable event time leaks the magnitude again',
    from: "  if (age == null) {",
    to:   "  if (false) {",
    expect: ['and the magnitude is WITHHELD, not merely un-dotted'], suite: 'dom' },

  /* The card and the Alerts list are the same data; renderQuakes() says so. Re-rendering only the
     card let them disagree at exactly the boundaries that matter. */
  { name: 'the tick re-renders only the card, leaving the Alerts list behind',
    from: "  renderQuakes(entry.data, now);",
    to:   "  renderQuakeCard(entry.data, now);",
    expect: ['and the Alerts list, which it used to leave behind'], suite: 'dom' },

  { name: 'past retention the Alerts list is left showing expired events',
    from: "  if (state === 'unavailable') { renderQuakeSurfacesUnavailable(); return; }",
    to:   "  if (state === 'unavailable') { renderQuakeCardUnavailable(); return; }",
    expect: ['and the list is withdrawn with it'], suite: 'dom' },

  /* quakeEventAge implements OBS_SKEW_MS independently of observationState, so only an explicit
     boundary case can notice the comparison drifting. */
  { name: 'the skew boundary excludes exact equality',
    from: "  if (ms - base > OBS_SKEW_MS) return null;",
    to:   "  if (ms - base >= OBS_SKEW_MS) return null;",
    expect: ['exactly +5 minutes is INSIDE the allowance'], suite: 'dom' },

  /* ---- Q007/Q008 Stage 2: the observation clock reaching the cards ---- */

  /* The defect Stage 2 exists to remove: magnitude deciding a dot that means verification. */
  { name: 'wind magnitude thresholds restored on the dot',
    from: "      if (dotWind) dotWind.className = observationDot(windState);\n    } else if (gustMph != null) {",
    to:   "      if (dotWind) dotWind.className = 's-dot ' + (windMph>35?'alert':windMph>20?'warn':'ok');\n    } else if (gustMph != null) {",
    expect: ['40 mph reads verified, not escalated'], suite: 'dom' },

  { name: 'rain magnitude thresholds restored on the dot',
    from: "      if (dotRain) dotRain.className = observationDot(rainState);",
    to:   "      if (dotRain) dotRain.className = 's-dot ' + (parseFloat(rainIn)>0.5?'alert':parseFloat(rainIn)>0?'warn':'ok');",
    expect: ['25.4 mm reads verified'], suite: 'dom' },

  /* The dot must follow the COMBINED verdict. Reverting it to the fetch clock is the exact
     defect the contract was written about: a fresh fetch of an old measurement reading as
     verified. */
  { name: 'the dot reverts to the fetch clock',
    from: "function observationDot(state) { return 's-dot ' + (observationVerified(state) ? 'ok' : 'unknown'); }",
    to:   "function observationDot(state) { return 's-dot ' + (state === 'unavailable' ? 'unknown' : 'ok'); }",
    expect: ['past it the reading is visibly stale'], suite: 'dom' },

  { name: 'tide dot reverts to the fetch clock',
    from: "  const state = combinedObservationState('noaaTides', now, ft != null && isFinite(parseFloat(ft)));",
    to:   "  const state = sourceState('noaaTides', now) === 'current' ? 'current' : 'unavailable';",
    expect: ['past it the tide reading is stale'], suite: 'dom' },

  /* T05/T06 withdrawal: a reading past measurement retention is gone, not merely undotted. */
  { name: 'expired weather observations no longer withdrawn',
    from: "  if (state === 'observation-expired' || state === 'unavailable') { renderWeatherUnavailable(); return; }",
    to:   "  if (state === 'unavailable') { renderWeatherUnavailable(); return; }",
    expect: ['the value is gone, not merely dimmed'], suite: 'dom' },

  { name: 'expired tide observations no longer withdrawn',
    from: "  if (state === 'observation-expired' || state === 'unavailable') { renderTideUnavailable(); return; }",
    to:   "  if (state === 'unavailable') { renderTideUnavailable(); return; }",
    expect: ['past 60 minutes the tide reading is withdrawn'], suite: 'dom' },

  /* T09: without this the cards freeze at whatever the last fetch decided. */
  { name: 'the age tick stops re-rendering the cards',
    from: "  renderObservationCards();\n}\nfunction startAgeTick() {",
    to:   "}\nfunction startAgeTick() {",
    expect: ['the tick re-rendered the card from cache'], suite: 'dom' },

  /* T13: one shared verdict for both cards lets a missing field unverify a good reading, or
     worse, lets a good reading verify a missing one. */
  { name: 'the missing-value note stutters again',
    from: "  const named = state === 'value-unusable' ? '' : ' · ' + obsStateText(state);",
    to:   "  const named = ' · ' + obsStateText(state);",
    expect: ['and says it once, not twice'], suite: 'dom' },

  { name: 'navigation stops re-rendering the observation cards',
    from: "  if (typeof renderObservationCards === 'function') renderObservationCards();",
    to:   "",
    expect: ['navigating re-rendered the observation cards'], suite: 'dom' },

  { name: 'an in-flight island switch reads as unavailable again',
    from: "  if (!entry) return (fetchState === 'loading' || requestPending(key)) ? 'checking' : 'unavailable';",
    to:   "  if (!entry) return fetchState === 'loading' ? 'checking' : 'unavailable';",
    expect: ['a tick mid-switch does not overwrite it with unavailable'], suite: 'dom' },

  { name: 'a future observation renders a negative age again',
    from: "  const secs = Math.max(0, Math.round(((now == null ? Date.now() : now) - ts) / 1000));",
    to:   "  const secs = Math.round(((now == null ? Date.now() : now) - ts) / 1000);",
    expect: ['and renders no negative age'], suite: 'dom' },

  /* Codex's finding: the expired-observation mutation covered only half of the withdrawal. */
  { name: 'the fetch-retention withdrawal branch removed',
    from: "  if (state === 'observation-expired' || state === 'unavailable') { renderWeatherUnavailable(); return; }",
    to:   "  if (state === 'observation-expired') { renderWeatherUnavailable(); return; }",
    expect: ['fetch retention expired, measurement still young: withdrawn'], suite: 'dom' },

  { name: 'the source row dates an undatable reading again',
    from: "      const obsAge = !measured || st === 'observation-unusable' ? ''",
    to:   "      const obsAge = !measured ? ''",
    expect: ['and Source details offers no age for it either'], suite: 'dom' },

  /* Guards the assertion Codex caught: it must fail when the clock actually moves. */
  { name: 'a failed refresh moves the measurement clock',
    from: "  h.lastAttempt = Date.now();\n  h.pendingGeneration = null;   /* settled, unsuccessfully */",
    to:   "  h.lastAttempt = Date.now();\n  h.pendingGeneration = null;\n  if (S.cache[key]) S.cache[key].observedAt = Date.now();",
    expect: ['and the measurement clock is exactly where it was'], suite: 'dom' },

  { name: 'the source row vouches for data that is not there',
    from: "      const st = combinedObservationState(k, null, observationValueUsable(k));",
    to:   "      const st = combinedObservationState(k, null, true);",
    expect: ['a reading with every value missing does not report Current'], suite: 'dom' },

  /* T08: both ages, because one has repeatedly been mistaken for the other. */
  { name: 'the verification age dropped from the card copy',
    from: "  const verified = state === 'current' ? '' : ' · verified ' + verifiedAge(key, now);",
    to:   "  const verified = '';",
    expect: ['and the copy carries the verification age as well as the observation'], suite: 'dom' },

  /* Source details must separate the clocks; a single state is what hid the problem. */
  { name: 'Source details drops the observation age',
    from: "      const obsAge = !measured || st === 'observation-unusable' ? ''",
    to:   "      const obsAge = true ? '' : !measured ? ''",
    expect: ['and the observation age separately'], suite: 'dom' },

  /* G02: the client must emit only the two canonical URLs. Restoring the parameterized request
     puts a caller-selected limit back on the wire, which was part of the unbounded key space. */
  { name: 'parameterized client request restored',
    from: "    const path = S.newsFilter === 'hazard' ? '/api/news/hazard' : '/api/news';\n    const res = await fetch(path);",
    to:   "    const q = S.newsFilter === 'hazard' ? '?limit=30&hazard=1' : '?limit=30';\n    const res = await fetch('/api/news' + q);",
    expect: ['no request carries a query string', 'every request in the whole log is one of the two canonical paths'],
    suite: 'dom' },

  /* Codex's finding 1 in concrete form: a request to an unrelated endpoint. The old filtered
     assertions could not see this at all -- the filter dropped it before anything counted --
     which is why the section now asserts against the complete log. */
  { name: 'client issues an extra request to a third endpoint',
    from: "    const path = S.newsFilter === 'hazard' ? '/api/news/hazard' : '/api/news';\n    const res = await fetch(path);",
    to:   "    const path = S.newsFilter === 'hazard' ? '/api/news/hazard' : '/api/news';\n    await fetch('/api/headlines');\n    const res = await fetch(path);",
    expect: ['four toggles issued exactly four requests in total',
             'every request in the whole log is one of the two canonical paths',
             'the whole log contains exactly two distinct shapes'],
    suite: 'dom' },

  /* G08: the per-feed abort is what stops one hung outlet from holding a Function open. */
  { name: 'per-feed abort timeout lengthened',
    from: "  const timer = setTimeout(() => ctrl.abort(), 8000);",
    to:   "  const timer = setTimeout(() => ctrl.abort(), 30000);",
    expect: ['each feed arms a timer of exactly 8000 ms'], suite: 'news', target: 'api' },

  /* G08: and the timer must be cleared, or a completed request leaves one pending. */
  { name: 'abort timer never cleared',
    from: "  } finally {\n    clearTimeout(timer);\n  }",
    to:   "  } finally {\n  }",
    expect: ['and every timer was cleared afterwards'], suite: 'news', target: 'api' },

  /* A cacheable 405 occupies a cache entry of its own, which is the shape G1 closes. */
  { name: '405 made cacheable',
    from: "    res.setHeader('Allow', 'GET, OPTIONS');\n    res.setHeader('Cache-Control', 'no-store');",
    to:   "    res.setHeader('Allow', 'GET, OPTIONS');",
    expect: ['and is not cacheable'], suite: 'news', target: 'api' },

  /* Finding 3: a bare '?' is no longer an accepted shape. */
  { name: 'bare trailing ? allowed through again',
    from: "  if (String(req.url || '').indexOf('?') !== -1) {",
    to:   "  if (String(req.url || '').indexOf('?') !== -1 && String(req.url).indexOf('?') !== String(req.url).length - 1) {",
    expect: ['refused ? with 400'], suite: 'news', target: 'api' },

  /* The refusal is deliberately opaque. Echoing the offending input hands a caller a
     reflection surface on an endpoint reachable without authentication, and the suite has
     always asserted it does not — but nothing proved that assertion could fail, which is
     how a decorative test survives review. It is load-bearing as of this case. */
  { name: 'refusal echoes the offending input back to the caller',
    from: "    res.status(400).json({ error: 'this endpoint takes no query parameters' });",
    to:   "    res.status(400).json({ error: 'this endpoint takes no query parameters', url: req.url });",
    expect: ['the refusal does not echo the offending input'],
    suite: 'news', target: 'api' }
,

  /* ---- SEO technical indexing. Subjects are committed configuration and crawler resources,
     so each case names its target role and the SEO/config suite catches it. --------------

     These exist because `vercel.json` was previously read by no test and mutated by no case:
     the rewrite, both query transforms, the CSP and all five security headers could be edited
     without failing anything. */

  /* Restoring the catch-all is the single most consequential regression this unit can suffer:
     it silently turns every unknown path back into a 200 copy of the application. */
  { name: 'the catch-all HTML rewrite is restored',
    from: '  ],\n  "headers": [',
    to:   '  ],\n  "rewrites": [\n    { "source": "/((?!api/).*)", "destination": "/index.html" }\n  ],\n  "headers": [',
    expect: ['no rewrite captures /this-page-does-not-exist'], suite: 'seo', target: 'config' },

  /* The same regression without the API exclusion, which additionally swallows the API paths.
     An assertion that only watched unknown paths would miss this. */
  { name: 'a rewrite becomes eligible to capture the API paths',
    from: '  ],\n  "headers": [',
    to:   '  ],\n  "rewrites": [\n    { "source": "/(.*)", "destination": "/index.html" }\n  ],\n  "headers": [',
    expect: ['no rewrite captures /api/news'], suite: 'seo', target: 'config' },

  /* The crawler resources must not become rewrite-eligible either, or robots.txt and
     sitemap.xml go back to serving the application shell with a 200. */
  { name: 'a rewrite becomes eligible to capture the crawler resources',
    from: '  ],\n  "headers": [',
    to:   '  ],\n  "rewrites": [\n    { "source": "/(robots.txt|sitemap.xml)", "destination": "/index.html" }\n  ],\n  "headers": [',
    expect: ['no rewrite captures /robots.txt'], suite: 'seo', target: 'config' },

  /* The two query-strip entries. The pre-existing `bare trailing ? allowed through again` and
     `405 made cacheable` cases mutate api/news.js and prove the handler guard; they never read
     this file, so without these four cases the edge transforms stay unproven. */
  { name: 'the news query-strip route is removed',
    from: '    { "src": "^/api/news$",        "continue": true, "transforms": [ { "type": "request.query", "op": "delete", "target": { "key": { "pre": "" } } } ] },\n',
    to:   '',
    expect: ['exactly one query-strip route for news'], suite: 'seo', target: 'config' },

  { name: 'the hazard query-strip transform stops deleting',
    from: '"src": "^/api/news/hazard$", "continue": true, "transforms": [ { "type": "request.query", "op": "delete"',
    to:   '"src": "^/api/news/hazard$", "continue": true, "transforms": [ { "type": "request.query", "op": "append"',
    expect: ['hazard transform deletes'], suite: 'seo', target: 'config' },

  { name: 'the news query-strip route stops continuing the request',
    from: '{ "src": "^/api/news$",        "continue": true,',
    to:   '{ "src": "^/api/news$",        "continue": false,',
    expect: ['news query-strip route continues the request'], suite: 'seo', target: 'config' },

  { name: 'the hazard query-strip transform targets a named key instead of the empty prefix',
    from: '"src": "^/api/news/hazard$", "continue": true, "transforms": [ { "type": "request.query", "op": "delete", "target": { "key": { "pre": "" } } } ] }',
    to:   '"src": "^/api/news/hazard$", "continue": true, "transforms": [ { "type": "request.query", "op": "delete", "target": { "key": { "pre": "utm_" } } } ] }',
    expect: ['hazard transform targets the empty key prefix'], suite: 'seo', target: 'config' },

  /* One security header removed and one value weakened. Both were previously unprovable. */
  { name: 'a global security header is removed',
    from: '        { "key": "X-Frame-Options",        "value": "DENY" },\n',
    to:   '',
    expect: ['the global block sets X-Frame-Options exactly once'], suite: 'seo', target: 'config' },

  { name: 'a global security header value is emptied',
    from: '{ "key": "X-Content-Type-Options", "value": "nosniff" }',
    to:   '{ "key": "X-Content-Type-Options", "value": "" }',
    expect: ['X-Content-Type-Options keeps its exact value'], suite: 'seo', target: 'config' },

  { name: 'the CSP is loosened with unsafe-eval',
    from: '"value": "default-src \'self\'; script-src \'self\' \'unsafe-inline\';',
    to:   '"value": "default-src \'self\'; script-src \'self\' \'unsafe-inline\' \'unsafe-eval\';',
    expect: ['the CSP does not allow unsafe-eval'], suite: 'seo', target: 'config' },

  { name: 'the CSP loses its frame-ancestors restriction',
    from: '; frame-ancestors \'none\'"',
    to:   '"',
    expect: ['the CSP keeps frame-ancestors unchanged'], suite: 'seo', target: 'config' },

  /* API-only noindex. Removing it leaves the duplicate API URLs indexable; moving it to the
     global block deindexes the application while an API-only check still passes, which is the
     exact failure the contract calls out. */
  { name: 'the API noindex header block is removed',
    from: '    {\n      "source": "/api/(.*)",\n      "headers": [\n        { "key": "X-Robots-Tag", "value": "noindex" }\n      ]\n    },\n',
    to:   '',
    expect: ['at least one header block sets X-Robots-Tag'], suite: 'seo', target: 'config' },

  { name: 'noindex is moved onto the global header scope',
    from: '      "source": "/api/(.*)",',
    to:   '      "source": "/(.*)",',
    expect: ['does not set X-Robots-Tag'], suite: 'seo', target: 'config' },

  { name: 'the noindex directive is weakened to an indexable value',
    from: '{ "key": "X-Robots-Tag", "value": "noindex" }',
    to:   '{ "key": "X-Robots-Tag", "value": "all" }',
    expect: ['X-Robots-Tag value directs noindex'], suite: 'seo', target: 'config' },

  /* A single-value lookup can never examine a second entry, so the conflict assertion is proved
     against each spelling of the weakening separately: a second header entry, a second directive
     inside one value, and -- below -- a directive a substring check cannot see. The first of these
     passed every assertion before the repair. */
  { name: 'a conflicting indexable X-Robots-Tag entry is appended to the API block',
    from: '        { "key": "X-Robots-Tag", "value": "noindex" }\n',
    to:   '        { "key": "X-Robots-Tag", "value": "noindex" },\n        { "key": "X-Robots-Tag", "value": "index" }\n',
    expect: ['sets X-Robots-Tag exactly once', 'weakened by a conflicting directive'], suite: 'seo', target: 'config' },

  { name: 'a conflicting indexable directive is added inside the X-Robots-Tag value',
    from: '{ "key": "X-Robots-Tag", "value": "noindex" }',
    to:   '{ "key": "X-Robots-Tag", "value": "noindex, index" }',
    expect: ['weakened by a conflicting directive'], suite: 'seo', target: 'config' },

  /* indexifembedded is the case a substring check cannot see: a regex for the standalone token
     `index` does not match inside it, so it survived until the inspection became a whole-token
     comparison. Google documents it as permitting indexing of embedded content "in spite of a
     noindex rule", which makes it a weakening that outlives the more-restrictive-rule-wins
     resolution a conflicting `index` would lose to. */
  { name: 'the noindex directive is weakened with indexifembedded',
    from: '{ "key": "X-Robots-Tag", "value": "noindex" }',
    to:   '{ "key": "X-Robots-Tag", "value": "noindex, indexifembedded" }',
    expect: ['weakened by a conflicting directive'], suite: 'seo', target: 'config' },

  { name: 'the custom hostname is introduced into vercel.json',
    from: '      "source": "/(.*)",',
    to:   '      "source": "/(.*)",\n      "has": [ { "type": "host", "value": "olapono.nechicoa.app" } ],',
    expect: ['vercel.json does not name the custom hostname'], suite: 'seo', target: 'config' },

  /* The /index.html freshness headers are preserved deliberately, so preservation must be
     load-bearing rather than incidental. */
  { name: 'the /index.html no-store cache header is weakened',
    from: '{ "key": "Cache-Control", "value": "no-cache, no-store, must-revalidate" }',
    to:   '{ "key": "Cache-Control", "value": "public, max-age=3600" }',
    expect: ['/index.html keeps Cache-Control'], suite: 'seo', target: 'config' },

  /* ---- Canonical identity and metadata in index.html ---- */

  { name: 'the canonical link is removed',
    from: '<link rel="canonical" href="https://olapono.nechicoa.app/">\n',
    to:   '',
    expect: ['index.html declares exactly one canonical link'], suite: 'seo', target: 'html' },

  { name: 'the canonical is made relative',
    from: '<link rel="canonical" href="https://olapono.nechicoa.app/">',
    to:   '<link rel="canonical" href="/">',
    expect: ['the canonical href is the exact production canonical'], suite: 'seo', target: 'html' },

  { name: 'the canonical is duplicated',
    from: '<link rel="canonical" href="https://olapono.nechicoa.app/">',
    to:   '<link rel="canonical" href="https://olapono.nechicoa.app/">\n<link rel="canonical" href="https://olapono.nechicoa.app/">',
    expect: ['index.html declares exactly one canonical link'], suite: 'seo', target: 'html' },

  { name: 'the canonical points at the generated fallback host',
    from: '<link rel="canonical" href="https://olapono.nechicoa.app/">',
    to:   '<link rel="canonical" href="https://pacific-watch.vercel.app/">',
    expect: ['the canonical is not the generated fallback host'], suite: 'seo', target: 'html' },

  { name: 'the canonical points at /index.html',
    from: '<link rel="canonical" href="https://olapono.nechicoa.app/">',
    to:   '<link rel="canonical" href="https://olapono.nechicoa.app/index.html">',
    expect: ['the canonical is the root, not /index.html'], suite: 'seo', target: 'html' },

  { name: 'the title reverts to the bare product name',
    from: '<title>OlaPono — Hawaiʻi Alerts, Weather &amp; Earthquakes</title>',
    to:   '<title>OlaPono</title>',
    expect: ['the rendered title is exactly the contract title'], suite: 'seo', target: 'html' },

  { name: 'the meta description is removed',
    from: '<meta name="description" content="Track Hawaiʻi National Weather Service alerts, weather observations, tides, earthquakes, hazard news, maps, and links to official emergency sources.">\n',
    to:   '',
    expect: ['index.html has exactly one non-empty meta description'], suite: 'seo', target: 'html' },

  { name: 'the meta description is truncated',
    from: 'content="Track Hawaiʻi National Weather Service alerts, weather observations, tides, earthquakes, hazard news, maps, and links to official emergency sources."',
    to:   'content="Hawaii weather and alerts."',
    expect: ['the decoded description is exactly the contract description'], suite: 'seo', target: 'html' },

  /* The description must not claim issuing authority. This is the copy constraint the owner and
     Codex settled, so it is asserted rather than trusted to review. */
  { name: 'the description claims to verify an all-clear',
    from: 'content="Track Hawaiʻi National Weather Service alerts',
    to:   'content="Verified safe and all clear. Track Hawaiʻi National Weather Service alerts',
    expect: ['the description makes no authority claim'], suite: 'seo', target: 'html' },

  /* ---- robots.txt ---- */

  { name: 'robots.txt disallows the API namespace',
    from: 'Allow: /',
    to:   'Allow: /\nDisallow: /api/',
    expect: ['robots.txt does not disallow the API namespace'], suite: 'seo', target: 'robots' },

  { name: 'robots.txt disallows the whole site',
    from: 'User-agent: *\nAllow: /',
    to:   'User-agent: *\nDisallow: /',
    expect: ['robots.txt does not disallow the whole site'], suite: 'seo', target: 'robots' },

  { name: 'robots.txt advertises the sitemap on the wrong host',
    from: 'Sitemap: https://olapono.nechicoa.app/sitemap.xml',
    to:   'Sitemap: https://pacific-watch.vercel.app/sitemap.xml',
    expect: ['the advertised sitemap is the custom-host sitemap'], suite: 'seo', target: 'robots' },

  { name: 'robots.txt advertises a second sitemap',
    from: 'Sitemap: https://olapono.nechicoa.app/sitemap.xml',
    to:   'Sitemap: https://olapono.nechicoa.app/sitemap.xml\nSitemap: https://olapono.nechicoa.app/sitemap-news.xml',
    expect: ['robots.txt advertises exactly one sitemap'], suite: 'seo', target: 'robots' },

  /* ---- sitemap.xml ---- */

  { name: 'the sitemap gains a second URL',
    from: '  </url>\n</urlset>',
    to:   '  </url>\n  <url>\n    <loc>https://olapono.nechicoa.app/index.html</loc>\n  </url>\n</urlset>',
    expect: ['sitemap.xml has exactly one url entry'], suite: 'seo', target: 'sitemap' },

  { name: 'the sitemap loses the canonical root',
    from: '<loc>https://olapono.nechicoa.app/</loc>',
    to:   '<loc>https://olapono.nechicoa.app/index.html</loc>',
    expect: ['the sole loc is the canonical root'], suite: 'seo', target: 'sitemap' },

  { name: 'the sitemap guesses a lastmod',
    from: '    <loc>https://olapono.nechicoa.app/</loc>\n',
    to:   '    <loc>https://olapono.nechicoa.app/</loc>\n    <lastmod>2026-11-28</lastmod>\n',
    expect: ['sitemap.xml guesses no lastmod'], suite: 'seo', target: 'sitemap' },

  /* ---- 404.html ---- */

  { name: 'the 404 page loses its root link',
    from: '<a href="/">Go to the OlaPono home page</a>',
    to:   '<span>Go to the OlaPono home page</span>',
    expect: ['404.html links to the site root'], suite: 'seo', target: 'notfound' },

  { name: 'the 404 page loads application code',
    from: '</main>',
    to:   '</main>\n<script src="/app.js"></script>',
    expect: ['404.html loads no script'], suite: 'seo', target: 'notfound' },

  { name: 'the 404 page loads an external stylesheet',
    from: '<title>Page not found — OlaPono</title>',
    to:   '<title>Page not found — OlaPono</title>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">',
    expect: ['404.html loads no external stylesheet or resource'], suite: 'seo', target: 'notfound' },

  /* The bound is the point of the file: a 404 that grows into another application payload
     defeats the transfer-cost and abuse-surface reason for committing it. */
  { name: 'the 404 page grows past its byte bound',
    from: '  <h1>Page not found</h1>',
    to:   '  <h1>Page not found</h1>\n  <p>' + 'padding '.repeat(330) + '</p>',
    expect: ['404.html is within its committed byte bound'], suite: 'seo', target: 'notfound' },

  /* A 404 is exactly where a reader is most likely to misread silence as reassurance. */
  { name: 'the 404 page claims there are no active alerts',
    from: '  <p>That address does not exist on OlaPono.</p>',
    to:   '  <p>That address does not exist on OlaPono. There are no active alerts.</p>',
    expect: ['404.html makes no emergency-state claim'], suite: 'seo', target: 'notfound' },

  { name: 'the custom hostname is introduced into 404.html',
    from: '<a href="/">Go to the OlaPono home page</a>',
    to:   '<a href="https://olapono.nechicoa.app/">Go to the OlaPono home page</a>',
    expect: ['404.html does not name the custom hostname'], suite: 'seo', target: 'notfound' },

  /* ---- package.json ---- */

  { name: 'npm test stops invoking the SEO/config suite',
    from: ' && node test/seo-config.test.js"',
    to:   '"',
    expect: ['npm test invokes this suite'], suite: 'seo', target: 'pkg' },

  { name: 'a runtime dependency is added',
    from: '  "devDependencies": {',
    to:   '  "dependencies": { "node-fetch": "^3.3.2" },\n  "devDependencies": {',
    expect: ['no runtime dependency is declared'], suite: 'seo', target: 'pkg' },

  { name: 'the custom hostname is introduced into package.json',
    from: '  "author": "Robert Martinez",',
    to:   '  "author": "Robert Martinez",\n  "homepage": "https://olapono.nechicoa.app/",',
    expect: ['package.json does not name the custom hostname'], suite: 'seo', target: 'pkg' },

  /* ---- Findings from Codex's preliminary review of #70 --------------------------------

     Each of these three mutants passed the suite as first written, so each names a property the
     suite claimed to hold and did not actually prove. */

  /* F1. Asserting selected CSP directives let any unlisted source be dropped in silence. The
     Anthropic connect source is the one the application needs least visibly and would miss
     longest. */
  { name: 'an unasserted CSP source is removed',
    from: ' https://api.anthropic.com; object-src',
    to:   '; object-src',
    expect: ['the CSP keeps connect-src unchanged'], suite: 'seo', target: 'config' },

  /* F1, the other shape: a whole directive disappearing rather than one source inside it. */
  { name: 'an unasserted CSP directive is removed',
    from: ' frame-src https://embed.ventusky.com;',
    to:   '',
    expect: ['the CSP declares exactly the expected directives'], suite: 'seo', target: 'config' },

  /* F2. The header scope is narrowed just enough to keep both canonical API paths covered while
     dropping both trailing-slash aliases, which is exactly the regression the alias list exists
     to catch. A suite that only checked the canonical paths would call this clean. */
  { name: 'the noindex scope is narrowed past the trailing-slash aliases',
    from: '      "source": "/api/(.*)",',
    to:   '      "source": "/api/(news|news/hazard)",',
    expect: ['covers /api/news/'], suite: 'seo', target: 'config' },

  /* F3. Counting opening tags and reading <loc> passed a sitemap that never closed its urlset. */
  { name: 'the sitemap loses its closing urlset tag',
    from: '  </url>\n</urlset>',
    to:   '  </url>',
    expect: ['sitemap.xml tags are balanced and properly nested'], suite: 'seo', target: 'sitemap' },

  { name: 'the sitemap carries a mismatched closing tag',
    from: '</loc>',
    to:   '</lok>',
    expect: ['sitemap.xml has no mismatched closing tag'], suite: 'seo', target: 'sitemap' },

  /* ---- Vercel Web Analytics, VA02/VA03/VA04/VA06 ---------------------------------------

     Subjects are index.html, 404.html, vercel.json, package.json and package-lock.json, so every
     case names its target.

     Two defects deliberately get no new case. VA05's 404 proof is the existing case "the 404 page
     loads application code", which already exercises "404.html loads no script"; the contract
     forbids a duplicate verdict line that merely renames existing proof. The 404 case below is a
     different invariant — an Analytics reference in a file that is not the application document —
     and names the Analytics-specific label, so it is proving a new assertion rather than renaming
     an old one. VA04 adds no assertion at all: the CSP-widening case lands on the per-directive
     assertion section 9 already generates.

     The per-role "carries no Analytics snippet" assertions are a generated family, like the
     per-directive CSP assertions, and are proved by one representative case rather than one case
     per file. ---------------------------------------------------------------------------- */

  { name: 'the Analytics queue initializer is removed',
    from: '<script>\n  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };\n</script>\n',
    to:   '',
    expect: ['declares the Analytics queue initializer exactly once'], suite: 'seo', target: 'html' },

  { name: 'the Analytics client script is removed',
    from: '<script defer src="/_vercel/insights/script.js"></script>\n',
    to:   '',
    expect: ['loads the Analytics client exactly once'], suite: 'seo', target: 'html' },

  { name: 'the Analytics pair is declared twice',
    from: '<script>\n  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };\n</script>\n<script defer src="/_vercel/insights/script.js"></script>\n',
    to:   '<script>\n  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };\n</script>\n<script defer src="/_vercel/insights/script.js"></script>\n<script>\n  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };\n</script>\n<script defer src="/_vercel/insights/script.js"></script>\n',
    expect: ['declares the Analytics queue initializer exactly once', 'loads the Analytics client exactly once'], suite: 'seo', target: 'html' },

  /* Order is load-bearing in the vendor's snippet even though the initializer is inert here: a
     client that loaded first would drain a queue that did not exist yet. */
  { name: 'the Analytics client is placed before its queue initializer',
    from: '<script>\n  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };\n</script>\n<script defer src="/_vercel/insights/script.js"></script>\n',
    to:   '<script defer src="/_vercel/insights/script.js"></script>\n<script>\n  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };\n</script>\n',
    expect: ['queue initializer precedes the Analytics client'], suite: 'seo', target: 'html' },

  { name: 'the Analytics client loses its defer attribute',
    from: '<script defer src="/_vercel/insights/script.js">',
    to:   '<script src="/_vercel/insights/script.js">',
    expect: ['the Analytics client is deferred'], suite: 'seo', target: 'html' },

  { name: 'the Analytics client points at a different same-origin path',
    from: 'src="/_vercel/insights/script.js"',
    to:   'src="/_vercel/insights/view.js"',
    expect: ['the Analytics client source is exactly the contract path'], suite: 'seo', target: 'html' },

  /* The shape that made a path-pattern selector unusable: this source contains no "insights", so
     a check that found the client by pattern would find nothing and pass vacuously. */
  { name: 'the Analytics client is loaded from the vendor CDN',
    from: 'src="/_vercel/insights/script.js"',
    to:   'src="https://va.vercel-scripts.com/v1/script.js"',
    expect: ['the Analytics client names no remote origin'], suite: 'seo', target: 'html' },

  { name: 'the Analytics queue initializer is rewritten unbounded',
    from: 'window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };',
    to:   'window.va = function () { (window.vaq = window.vaq || []).push(arguments); };',
    expect: ['queue initializer matches the contract snippet exactly'], suite: 'seo', target: 'html' },

  { name: 'application code calls the Analytics function directly',
    from: "    var t = localStorage.getItem('pw_theme');",
    to:   "    var t = localStorage.getItem('pw_theme');\n    va('event', { name: 'theme', data: { theme: t } });",
    expect: ['calls the Analytics function'], suite: 'seo', target: 'html' },

  { name: 'application code pushes onto the Analytics queue',
    from: "    var t = localStorage.getItem('pw_theme');",
    to:   "    var t = localStorage.getItem('pw_theme');\n    window.vaq.push(['event', { name: 'theme' }]);",
    expect: ['touches the Analytics queue'], suite: 'seo', target: 'html' },

  { name: 'the Analytics snippet is placed on the 404 page',
    from: '</main>',
    to:   '</main>\n<script defer src="/_vercel/insights/script.js"></script>',
    expect: ['404.html carries no Analytics snippet'], suite: 'seo', target: 'notfound' },

  { name: 'an Analytics runtime dependency is added',
    from: '  "devDependencies": {',
    to:   '  "dependencies": {\n    "@vercel/analytics": "^1.4.1"\n  },\n  "devDependencies": {',
    expect: ['no runtime dependency is declared', 'names no Analytics package'], suite: 'seo', target: 'pkg' },

  /* The dependency-free rule is about what ships. A dev dependency does not ship, which is why
     "no runtime dependency is declared" cannot catch this shape and a separate assertion must. */
  { name: 'an Analytics package is added as a dev dependency',
    from: '    "jsdom": "^24.1.3"',
    to:   '    "jsdom": "^24.1.3",\n    "@vercel/analytics": "^1.4.1"',
    expect: ['names no Analytics package'], suite: 'seo', target: 'pkg' },

  { name: 'the lockfile gains an Analytics runtime package',
    from: '      "devDependencies": {\n        "jsdom": "^24.1.3"\n      }',
    to:   '      "dependencies": {\n        "@vercel/analytics": "^1.4.1"\n      },\n      "devDependencies": {\n        "jsdom": "^24.1.3"\n      }',
    expect: ['package-lock.json declares no runtime dependency', 'package-lock.json contains no Analytics package'], suite: 'seo', target: 'lock' },

  /* VA04. The policy is widened in the direction this unit would be tempted to widen it. */
  { name: 'the CSP is widened with the vendor Analytics origin',
    from: "script-src 'self' 'unsafe-inline'",
    to:   "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com",
    expect: ['the CSP keeps script-src unchanged'], suite: 'seo', target: 'config' }
];

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-mutation-'));

/* Cases run through a BOUNDED POOL rather than one at a time.

   Each figure below belongs to a specific corpus, and conflating them is how a comment stops
   being evidence. On THIS corpus — 137 cases — the serial harness ran 698 seconds hosted. On the
   151-case corpus of the PW-101/PW-102 branch it ran 1104 seconds, 92% of C12's 20-minute ceiling,
   leaving about 96 seconds of headroom.

   The cost is driven by how many cases spawn the whole DOM suite — 81-plus of that 151 — so every
   assertion added is paid once per case that runs it, measured at roughly 6 seconds per assertion.
   That branch then needed coverage for two more review findings, which projected past the ceiling,
   and a timeout on a required check with no bypass actors blocks every merge including the PR that
   would record it. Hence a pool rather than a larger budget.

   What does NOT change: one mutant file and one node process per case, so isolation is identical;
   one aggregating verdict; one line per case; the same `N of M mutations caught` summary the
   workflow greps for. Concurrency is a scheduling change, not a semantic one.

   The bound matters. Unbounded spawning would thrash memory and make the timing meaningless, so
   the pool is capped at the core count and at 4 by default, which is what a hosted runner has.
   MUTATION_CONCURRENCY=1 restores the exact serial behaviour for debugging or bisecting. */
const CONCURRENCY = (() => {
  const raw = parseInt(process.env.MUTATION_CONCURRENCY || '', 10);
  if (Number.isFinite(raw) && raw > 0) return raw;
  const cores = (os.cpus() || []).length || 1;
  return Math.max(1, Math.min(4, cores));
})();

/* Returns the verdict for one case as DATA — the lines it would have printed, plus whether it
   counts against the gate — so the pool can finish cases in any order while output stays in case
   order. Printing from inside the worker would interleave two suites' lines and make the log
   unreadable and unstable run to run. */
function runCase(m, i) {
  const subject = SUBJECT[m.target || 'html'];
  const src = subject.src;                 /* shadows the page source for this case only */
  if (!src.includes(m.from)) {
    return Promise.resolve({ missed: true,
      lines: ['  ANCHOR LOST  ' + m.name + '\n               the code it mutates has moved; update this case'] });
  }
  /* String.replace rewrites the FIRST match. A case whose anchor appears more than once can
     silently mutate unrelated code, and then CAUGHT and MISSED both mean nothing — that
     happened here with a CSS anchor shared by .sec-head and .nws-strip. */
  if (src.indexOf(m.from) !== src.lastIndexOf(m.from)) {
    return Promise.resolve({ missed: true,
      lines: ['  AMBIGUOUS  ' + m.name + '\n             its anchor appears more than once; make it unique'] });
  }
  const file = path.join(dir, 'mutant' + i + subject.ext);
  fs.writeFileSync(file, src.replace(m.from, m.to));
  const suite = SUITES[m.suite || 'dom'];
  return new Promise(resolve => {
    /* A mutant whose code throws ends its suite early, so stderr carries the evidence and a
       nonzero exit is expected rather than exceptional — both streams are read either way.
       maxBuffer is raised because a passing DOM run alone prints hundreds of lines. */
    execFile('node', [suite, file, m.target || 'html'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
      (err, stdout, stderr) => {
        try { fs.unlinkSync(file); } catch (e) { /* the run matters, not the cleanup */ }
        const out = (stdout || '') + (stderr || '');
        const failed = out.split('\n').filter(l => l.trim().startsWith('FAIL')).map(l => l.trim());
        const caught = m.expect.filter(x => failed.some(l => l.includes(x)));
        if (caught.length === m.expect.length) {
          resolve({ missed: false,
            lines: ['  CAUGHT  ' + m.name + '  [' + (m.suite || 'dom') + ']  (' + failed.length + ' assertion(s) failed)'] });
        } else {
          const lines = ['  MISSED  ' + m.name + '\n          nothing asserted this behaviour; ' + failed.length + ' unrelated failure(s)'];
          failed.slice(0, 5).forEach(l => lines.push('          > ' + l));
          resolve({ missed: true, lines: lines });
        }
      });
  });
}

async function main() {
  const results = new Array(mutations.length);
  let next = 0, printed = 0, missed = 0;

  /* Emits every case that has completed AND whose predecessors have all completed, so the log is
     in case order no matter what order the pool finished in. */
  function flush() {
    while (printed < mutations.length && results[printed]) {
      results[printed].lines.forEach(l => console.log(l));
      if (results[printed].missed) missed++;
      printed++;
    }
  }

  async function worker() {
    for (let i = next++; i < mutations.length; i = next++) {
      results[i] = await runCase(mutations[i], i);
      flush();
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, mutations.length) }, worker));
  flush();
  fs.rmSync(dir, { recursive: true, force: true });

  /* C12 requires a COMPLETE verdict: a partial summary must never read like a pass. If any case
     failed to report, say so and fail, rather than printing a total that looks plausible. */
  if (printed !== mutations.length) {
    console.log('\nINCOMPLETE: ' + printed + ' of ' + mutations.length + ' cases reported a verdict');
    process.exit(1);
  }

  console.log('\n' + (mutations.length - missed) + ' of ' + mutations.length + ' mutations caught');
  if (missed) { console.log('An undetected mutation means an assertion is decorative.'); process.exit(1); }
}

/* An unhandled rejection must not be able to exit 0 and be read as a green gate. */
main().catch(e => {
  console.log('\nharness error: ' + (e && e.stack ? e.stack : e));
  process.exit(1);
});
