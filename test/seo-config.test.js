/* SEO and deployment-configuration authority. Pure text and JSON/XML/HTML reading with Node
   built-ins only, so it runs in `npm test` with nothing installed.

   Why this exists: before this suite, `vercel.json` was read by no test and targeted by no
   mutation case. The CSP, all five security headers, the catch-all rewrite and both query-strip
   routes were entirely unproven — a config edit could not fail anything. The SEO contract makes
   routing, canonical identity, crawler resources and API-only noindex load-bearing, so they need
   an authority that can actually fail.

   This suite asserts SEMANTIC outcomes, not spellings. The routing requirement is that no rewrite
   turns an unknown path or either API path into the application shell; it deliberately does not
   require any particular regex, because the contract permits static-file precedence, a narrowed
   rewrite or removing the rewrite entirely.

   Mutation contract: the harness passes a mutant path as argv[2] and the subject's role name as
   argv[3]. That one logical file is read from the mutant and every other file from the repo, so a
   single case changes exactly one subject. */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CANONICAL = 'https://olapono.nechicoa.app/';
const CUSTOM_HOST = 'olapono.nechicoa.app';
const EXPECTED_TITLE = 'OlaPono — Hawaiʻi Alerts, Weather & Earthquakes';
const EXPECTED_DESCRIPTION = 'Track Hawaiʻi National Weather Service alerts, weather observations, tides, earthquakes, hazard news, maps, and links to official emergency sources.';
const NOT_FOUND_MAX_BYTES = 4096;

/* SEO16 requires the existing CSP value to remain unchanged, not merely that selected directives
   are present. Asserting a handful of directives let a source be dropped in silence — the
   Anthropic connect source, the Ventusky frame source, the font source or the image source — so
   the whole value is asserted, and compared directive by directive for a legible failure. */
const EXPECTED_CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: https://volcanoes.usgs.gov; frame-src https://embed.ventusky.com; connect-src 'self' https://api.weather.gov https://api.tidesandcurrents.noaa.gov https://earthquake.usgs.gov https://www.fema.gov https://api.anthropic.com; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/* Counting opening tags and extracting <loc> would pass a sitemap missing </urlset>. A one-URL
   sitemap is small enough to assert whole, with whitespace normalised. */
const EXPECTED_SITEMAP = '<?xml version="1.0" encoding="UTF-8"?> <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"> <url> <loc>https://olapono.nechicoa.app/</loc> </url> </urlset>';

/* VA02. Decision 3.1 of the Analytics contract fixes this pair exactly, so it is asserted as a
   bounded literal rather than by shape. The initializer is inert under decision 3.3 — nothing
   calls `va()`, and the external client emits the page view itself — but it is still asserted
   exactly, because it is retained for fidelity to the vendor's published snippet and it is the one
   element that depends on `script-src 'unsafe-inline'` rather than `'self'`. */
const EXPECTED_ANALYTICS_BOOTSTRAP = "window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };";
const EXPECTED_ANALYTICS_SRC = '/_vercel/insights/script.js';

/* The deterministic production-file denominator from the contract. Tests, mutation definitions
   and documentation are deliberately excluded: they may name the expected host in order to prove
   the boundary, and they are not public production artifacts. */
const ROLES = {
  html:     'index.html',
  apiNews:  'api/news.js',
  apiHaz:   'api/news/hazard.js',
  config:   'vercel.json',
  pkg:      'package.json',
  notfound: '404.html',
  robots:   'robots.txt',
  sitemap:  'sitemap.xml'
};

/* Subjects this suite has authority over that are NOT served production files. They stay out of
   ROLES because the hostname loop below is about public artifacts, and a lockfile naming a
   registry host is not a leak. They are still read and still mutable: VA03 requires the lockfile
   to carry no runtime Analytics package, and an assertion no case can reach is unproven. */
const AUX_ROLES = {
  lock: 'package-lock.json'
};
const ALL_ROLES = Object.assign({}, ROLES, AUX_ROLES);

/* Read every subject, then let one of them come from the mutant instead. Bytes are kept
   separately from text because the 404 bound is a byte bound on the committed file. */
const raw = {};
for (const role of Object.keys(ALL_ROLES)) {
  raw[role] = fs.readFileSync(path.join(ROOT, ...ALL_ROLES[role].split('/')));
}
const mutantPath = process.argv[2];
const mutantRole = process.argv[3];
if (mutantPath && mutantRole) {
  if (!Object.prototype.hasOwnProperty.call(ALL_ROLES, mutantRole)) {
    console.error('unknown mutation role: ' + mutantRole);
    process.exit(1);
  }
  raw[mutantRole] = fs.readFileSync(mutantPath);
}
/* Line endings are normalised for text assertions only. `core.autocrlf=true` with no
   `.gitattributes` means committed blobs are LF while this Windows working tree is CRLF, and
   Vercel builds on Linux, so normalising here makes every assertion read the bytes that are
   actually committed and served rather than the bytes on this machine. The one byte-count
   assertion is taken from the normalised text for that reason. */
const text = {};
for (const role of Object.keys(raw)) text[role] = raw[role].toString('utf8').replace(/\r\n/g, '\n');

let pass = 0, fail = 0;
function check(label, actual, expected) {
  if (actual === expected) { pass++; console.log('  PASS  ' + label); }
  else { fail++; console.log('  FAIL  ' + label + '  (got ' + JSON.stringify(actual) + ', expected ' + JSON.stringify(expected) + ')'); }
}

/* --- bounded, purpose-specific parsing ------------------------------------------------ */

/* Enough HTML entity decoding for a title and a meta description. */
function decodeEntities(s) {
  return s
    .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-fA-F]+);/g, (m, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/* Attributes of every tag of a given name, as lowercase-keyed maps. */
function tags(html, name) {
  const out = [];
  const re = new RegExp('<' + name + '\\b([^>]*)>', 'gi');
  for (const m of html.matchAll(re)) {
    const attrs = {};
    for (const a of m[1].matchAll(/([a-zA-Z-]+)\s*=\s*"([^"]*)"/g)) attrs[a[1].toLowerCase()] = a[2];
    out.push(attrs);
  }
  return out;
}

/* `tags` reads attributes only, which cannot express "this script's body is exactly the contract
   snippet" or "the initializer comes first". This reads each script element whole: its attributes
   including valueless ones such as `defer`, its inline text, and its position in the document.
   Scanning scripts rather than the raw file also keeps HTML comments out of the body assertions,
   which is correct — a commented-out call is not a call. */
function scripts(html) {
  const out = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    const attrs = {};
    for (const a of m[1].matchAll(/([a-zA-Z-]+)(?:\s*=\s*"([^"]*)")?/g)) {
      attrs[a[1].toLowerCase()] = a[2] === undefined ? '' : a[2];
    }
    out.push({ attrs: attrs, text: m[2], index: m.index });
  }
  return out;
}

/* Bounded well-formedness: every element that opens must close, in order. This is not a general
   XML parser and does not need to be — it exists so that a removed or mismatched closing tag fails
   instead of passing a tag-counting assertion. */
function xmlNesting(doc) {
  const body = String(doc).replace(/<\?[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  const stack = [];
  let mismatched = 0;
  for (const m of body.matchAll(/<(\/?)([A-Za-z_][\w:.-]*)([^>]*?)(\/?)>/g)) {
    if (m[4] === '/') continue;
    if (m[1] === '/') { if (stack.pop() !== m[2]) mismatched++; }
    else stack.push(m[2]);
  }
  return { balanced: mismatched === 0 && stack.length === 0, unclosed: stack.slice(), mismatched: mismatched };
}

/* Vercel `source` patterns are path-to-regexp. The shapes this repo uses are literal paths and
   raw regex groups, so anchoring the source and reading it as a regex is faithful for them. An
   unrecognised path-to-regexp construct is reported rather than quietly treated as non-matching,
   because silently answering "no match" would make every routing assertion vacuous. */
const UNSUPPORTED_SOURCE = /:[A-Za-z_]|\{|\}/;
function sourceMatches(source, pathname) {
  if (UNSUPPORTED_SOURCE.test(source)) {
    throw new Error('source uses path-to-regexp syntax this suite cannot evaluate: ' + source);
  }
  let re;
  try { re = new RegExp('^' + source + '$'); }
  catch (e) { throw new Error('source is not evaluable as a regex: ' + source); }
  return re.test(pathname);
}

/* Paths that must never be turned into the application shell by a rewrite. */
const API_PATHS = ['/api/news', '/api/news/hazard'];
/* The two trailing-slash aliases are live representations of the same functions, observed as 200
   JSON on both production hosts. This unit preserves that behaviour rather than ratifying it as
   permanent public API, and requires the aliases to carry the API-scoped directive so the
   duplicate URLs are not indexable. Leaving them out of this list would let the header scope be
   narrowed past them without failing anything. */
const API_ALIAS_PATHS = ['/api/news/', '/api/news/hazard/'];
const UNKNOWN_PATHS = ['/this-page-does-not-exist', '/random/deep/junk', '/index.php', '/wp-admin', '/api', '/api/does-not-exist', '/api/news/nope'];
const RESOURCE_PATHS = ['/robots.txt', '/sitemap.xml'];
const NON_API_PATHS = ['/', '/index.html'].concat(RESOURCE_PATHS, ['/this-page-does-not-exist', '/random/deep/junk', '/index.php', '/wp-admin', '/api']);

console.log('\nSEO and deployment configuration\n');

/* --- 1. One canonical search identity (SEO01, SEO03) --------------------------------- */
const links = tags(text.html, 'link');
const canonicals = links.filter(a => (a.rel || '').toLowerCase() === 'canonical');
check('index.html declares exactly one canonical link', canonicals.length, 1);
const canonicalHref = canonicals.length === 1 ? canonicals[0].href : null;
check('the canonical href is the exact production canonical', canonicalHref, CANONICAL);
check('the canonical is absolute', /^https:\/\//.test(canonicalHref || ''), true);
check('the canonical is not the generated fallback host', /vercel\.app/.test(canonicalHref || ''), false);
check('the canonical is the root, not /index.html', /index\.html/.test(canonicalHref || ''), false);

/* --- 2. Exact, non-authoritative metadata (SEO05) ------------------------------------ */
const titleMatches = text.html.match(/<title>([\s\S]*?)<\/title>/g) || [];
check('index.html has exactly one title element', titleMatches.length, 1);
const titleText = titleMatches.length === 1 ? decodeEntities(titleMatches[0].replace(/<\/?title>/g, '')) : null;
check('the rendered title is exactly the contract title', titleText, EXPECTED_TITLE);
const metas = tags(text.html, 'meta');
const descriptions = metas.filter(a => (a.name || '').toLowerCase() === 'description' && (a.content || '').trim() !== '');
check('index.html has exactly one non-empty meta description', descriptions.length, 1);
const descText = descriptions.length === 1 ? decodeEntities(descriptions[0].content) : null;
check('the decoded description is exactly the contract description', descText, EXPECTED_DESCRIPTION);
/* The copy must not present OlaPono as the issuing authority. The description attributes alerts
   to the National Weather Service; these phrases would claim otherwise. */
['all clear', 'all-clear', 'verified safe', 'official source of', 'we issue', 'issued by olapono'].forEach(phrase => {
  check('the description makes no authority claim: "' + phrase + '"', (descText || '').toLowerCase().includes(phrase), false);
});

/* --- 3. Hostname boundary across the eight-file denominator (SEO04) ------------------ */
const AUTHORIZED_HOST_ROLES = ['html', 'sitemap', 'robots'];
for (const role of Object.keys(ROLES)) {
  const occurrences = text[role].split(CUSTOM_HOST).length - 1;
  if (AUTHORIZED_HOST_ROLES.includes(role)) {
    check(ROLES[role] + ' names the custom hostname exactly once', occurrences, 1);
  } else {
    check(ROLES[role] + ' does not name the custom hostname', occurrences, 0);
  }
  check(ROLES[role] + ' names no vercel.app hostname', /[a-z0-9-]+\.vercel\.app/.test(text[role]), false);
}

/* --- 4. robots.txt is host-agnostic and keeps the API crawlable (SEO06) -------------- */
/* Comments are stripped first: a directive is what a crawler acts on, and the file documents the
   API rule in a comment that must not be mistaken for one. */
const robotsLines = text.robots.split('\n').map(l => l.replace(/#.*$/, '').trim()).filter(Boolean);
const robotsDirectives = robotsLines.map(l => {
  const i = l.indexOf(':');
  return i < 0 ? null : { field: l.slice(0, i).trim().toLowerCase(), value: l.slice(i + 1).trim() };
}).filter(Boolean);
check('every robots.txt line is a parseable directive', robotsDirectives.length, robotsLines.length);
check('robots.txt applies to all user agents', robotsDirectives.some(d => d.field === 'user-agent' && d.value === '*'), true);
const disallows = robotsDirectives.filter(d => d.field === 'disallow' && d.value !== '');
check('robots.txt has no non-empty Disallow directive', disallows.length, 0);
check('robots.txt does not disallow the API namespace', robotsDirectives.some(d => d.field === 'disallow' && d.value.startsWith('/api')), false);
check('robots.txt does not disallow the whole site', robotsDirectives.some(d => d.field === 'disallow' && d.value === '/'), false);
const sitemapDirectives = robotsDirectives.filter(d => d.field === 'sitemap');
check('robots.txt advertises exactly one sitemap', sitemapDirectives.length, 1);
check('the advertised sitemap is the custom-host sitemap', sitemapDirectives.length === 1 ? sitemapDirectives[0].value : null, CANONICAL + 'sitemap.xml');
check('robots.txt carries no Host directive', robotsDirectives.some(d => d.field === 'host'), false);

/* --- 5. The sitemap contains only the canonical root (SEO07) ------------------------- */
check('sitemap.xml declares the XML prolog', /^<\?xml version="1\.0" encoding="UTF-8"\?>/.test(text.sitemap.trim()), true);
check('sitemap.xml uses the standard sitemap namespace', text.sitemap.includes('http://www.sitemaps.org/schemas/sitemap/0.9'), true);
check('sitemap.xml has exactly one urlset', (text.sitemap.match(/<urlset\b/g) || []).length, 1);
check('sitemap.xml has exactly one url entry', (text.sitemap.match(/<url>/g) || []).length, 1);
const locs = [...text.sitemap.matchAll(/<loc>([\s\S]*?)<\/loc>/g)].map(m => m[1].trim());
check('sitemap.xml has exactly one loc', locs.length, 1);
check('the sole loc is the canonical root', locs[0] || null, CANONICAL);
check('sitemap.xml guesses no lastmod', /<lastmod>/.test(text.sitemap), false);
check('sitemap.xml lists no API URL', /\/api\//.test(text.sitemap), false);
check('sitemap.xml lists no /index.html', /index\.html/.test(text.sitemap), false);
check('sitemap.xml lists no fragment URL', /<loc>[^<]*#/.test(text.sitemap), false);
const sitemapNesting = xmlNesting(text.sitemap);
check('sitemap.xml tags are balanced and properly nested', sitemapNesting.balanced, true);
check('sitemap.xml closes every element it opens', sitemapNesting.unclosed.join(','), '');
check('sitemap.xml has no mismatched closing tag', sitemapNesting.mismatched, 0);
check('sitemap.xml has exactly the expected one-URL structure', text.sitemap.replace(/\s+/g, ' ').trim(), EXPECTED_SITEMAP);

/* --- 6. The 404 document is small, inert and self-describing (SEO11) ----------------- */
/* The bound is on the committed and served file. `core.autocrlf=true` means the Windows worktree
   is CRLF while the blob and every Linux checkout are LF, so measuring the local file would
   report 1,691 here and 1,636 in CI and in production. Normalised bytes are the contract's
   subject and are platform-independent. */
const notFoundBytes = Buffer.byteLength(text.notfound, 'utf8');
check('404.html is within its committed byte bound', notFoundBytes <= NOT_FOUND_MAX_BYTES, true);
check('404.html loads no script', /<script/i.test(text.notfound), false);
check('404.html loads no external stylesheet or resource', /<link\b/i.test(text.notfound), false);
check('404.html references no remote origin', /https?:\/\//i.test(text.notfound), false);
check('404.html links to the site root', tags(text.notfound, 'a').some(a => a.href === '/'), true);
check('404.html declares no canonical', /rel\s*=\s*"canonical"/i.test(text.notfound), false);
check('404.html says the page was not found', /not found/i.test(text.notfound), true);
check('404.html identifies OlaPono', /OlaPono/.test(text.notfound), true);
['all clear', 'all-clear', 'no active', 'no alerts', 'you are safe', 'no hazard'].forEach(phrase => {
  check('404.html makes no emergency-state claim: "' + phrase + '"', text.notfound.toLowerCase().includes(phrase), false);
});

/* --- 7. Deployment configuration parses and keeps its routing invariants ------------- */
let config = null;
try { config = JSON.parse(text.config); } catch (e) { config = null; }
check('vercel.json is valid JSON', config !== null, true);
const routes = (config && config.routes) || [];
const rewrites = (config && config.rewrites) || [];
const headerBlocks = (config && config.headers) || [];

/* 7a. The two query-strip route objects remain structurally unchanged (SEO15). The pre-existing
       mutation cases named in the contract mutate api/news.js and prove the handler guard, not
       these entries, so these assertions are the only thing standing behind them. */
[['^/api/news$', 'news'], ['^/api/news/hazard$', 'hazard']].forEach(pair => {
  const entry = routes.filter(r => r && r.src === pair[0]);
  check('exactly one query-strip route for ' + pair[1], entry.length, 1);
  const r = entry[0] || {};
  check(pair[1] + ' query-strip route continues the request', r.continue, true);
  const t = (r.transforms || [])[0] || {};
  check(pair[1] + ' query-strip route has exactly one transform', (r.transforms || []).length, 1);
  check(pair[1] + ' transform acts on the request query', t.type, 'request.query');
  check(pair[1] + ' transform deletes', t.op, 'delete');
  check(pair[1] + ' transform targets the empty key prefix', t.target && t.target.key && t.target.key.pre, '');
});

/* 7b. No rewrite may turn an API path or an unknown path into the application shell (SEO12).
       This is the semantic invariant. It does not require a negative lookahead, or any rewrite
       at all; it only forbids the outcome. */
API_PATHS.concat(API_ALIAS_PATHS, UNKNOWN_PATHS, RESOURCE_PATHS).forEach(p => {
  const captured = rewrites.filter(rw => rw && typeof rw.source === 'string' && sourceMatches(rw.source, p));
  check('no rewrite captures ' + p, captured.length, 0);
});

/* --- 8. noindex belongs only to API responses (SEO09) -------------------------------- */
function blockHeaderNames(block) {
  return ((block && block.headers) || []).map(h => String((h && h.key) || '').toLowerCase());
}
const robotBlocks = headerBlocks.filter(b => blockHeaderNames(b).includes('x-robots-tag'));
check('at least one header block sets X-Robots-Tag', robotBlocks.length >= 1, true);
robotBlocks.forEach(b => {
  API_PATHS.concat(API_ALIAS_PATHS).forEach(p => {
    check('the X-Robots-Tag block "' + b.source + '" covers ' + p, sourceMatches(b.source, p), true);
  });
  NON_API_PATHS.forEach(p => {
    check('the X-Robots-Tag block "' + b.source + '" does not cover ' + p, sourceMatches(b.source, p), false);
  });
  /* Every X-Robots-Tag entry in the block is collected, not just the first. A block whose first
     entry is noindex and whose second is index would otherwise pass, because a single-value
     lookup never examines the conflicting entry.

     Comparison is by whole directive token, not by substring. `X-Robots-Tag` is a
     comma-separated rule list, and substring matching cannot tell `index` from
     `indexifembedded` -- a regex for the standalone token `index` does not match inside
     `indexifembedded`, so a substring check silently permitted it.

     `indexifembedded` is the sharpest case and the reason the token list matters. Google
     documents it as allowing "Google ... to index the content of a page if it's embedded in
     another page through iframes or similar HTML tags, in spite of a noindex rule", and states
     that it "only has an effect if it's accompanied by noindex". It is therefore a genuine
     weakening that survives Google's own more-restrictive-rule-wins resolution, which would
     otherwise let `noindex` override a conflicting `index`. Any rule valid in a robots meta tag
     is valid in `X-Robots-Tag`, so it reaches this header.

     `index` is kept in the list even though Google's current page does not document it, because
     it is honoured historically and by other crawlers and it contradicts the configured intent
     either way. `none` is not accepted as a synonym for `noindex`: decision 6 names the literal
     directive, and this suite asserts configured values exactly, as it does for the CSP. */
  const INDEX_PERMITTING = ['index', 'all', 'indexifembedded'];
  function robotDirectives(value) {
    /* A rule may carry an argument, as in max-snippet:-1, so compare the part before the colon. */
    return String(value).split(',')
      .map(t => t.trim().toLowerCase().split(':')[0].trim())
      .filter(Boolean);
  }
  const robotValues = (b.headers || [])
    .filter(h => String((h && h.key) || '').toLowerCase() === 'x-robots-tag')
    .map(h => String((h && h.value) || ''));
  const robotRules = robotValues.map(robotDirectives);
  check('the block "' + b.source + '" sets X-Robots-Tag exactly once', robotValues.length, 1);
  check('every X-Robots-Tag value directs noindex', robotValues.length > 0 && robotRules.every(rs => rs.indexOf('noindex') !== -1), true);
  check('no X-Robots-Tag value is weakened by a conflicting directive', robotRules.some(rs => rs.some(r => INDEX_PERMITTING.indexOf(r) !== -1)), false);
});
/* Applying the directive globally would deindex the application while an API-only test still
   passed, so the global block is asserted directly. */
const globalBlocks = headerBlocks.filter(b => b && typeof b.source === 'string' && sourceMatches(b.source, '/') && sourceMatches(b.source, '/index.html'));
check('a global header block exists', globalBlocks.length >= 1, true);
globalBlocks.forEach(b => {
  check('the global block "' + b.source + '" does not set X-Robots-Tag', blockHeaderNames(b).includes('x-robots-tag'), false);
});

/* --- 9. Security headers and cache behaviour are unchanged (SEO13, SEO16) ------------ */
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), payment=(), usb=()'
};
const globalHeaderList = globalBlocks.reduce((acc, b) => acc.concat((b.headers || [])), []);
Object.keys(SECURITY_HEADERS).forEach(key => {
  const found = globalHeaderList.filter(h => String(h.key) === key);
  check('the global block sets ' + key + ' exactly once', found.length, 1);
  check(key + ' keeps its exact value', found.length === 1 ? found[0].value : null, SECURITY_HEADERS[key]);
});
const csp = (globalHeaderList.find(h => String(h.key) === 'Content-Security-Policy') || {}).value;
check('a Content-Security-Policy is set globally', typeof csp === 'string' && csp.length > 0, true);
check('the Content-Security-Policy value is unchanged', String(csp || ''), EXPECTED_CSP);
/* Directive-by-directive comparison as well, so a failure names what changed instead of printing
   two long strings side by side. */
function cspMap(value) {
  const out = {};
  String(value || '').split(';').map(s => s.trim()).filter(Boolean).forEach(d => {
    const parts = d.split(/\s+/);
    out[parts[0]] = parts.slice(1).join(' ');
  });
  return out;
}
const cspExpected = cspMap(EXPECTED_CSP);
const cspActual = cspMap(csp);
check('the CSP declares exactly the expected directives', Object.keys(cspActual).sort().join(','), Object.keys(cspExpected).sort().join(','));
Object.keys(cspExpected).forEach(directive => {
  check('the CSP keeps ' + directive + ' unchanged', cspActual[directive], cspExpected[directive]);
});
check('the CSP does not allow a wildcard default source', /default-src[^;]*\*/.test(String(csp || '')), false);
check('the CSP does not allow unsafe-eval', /unsafe-eval/.test(String(csp || '')), false);
/* /index.html keeps its configured no-store freshness. Preserving the weaker platform default on
   / is scope isolation for this unit, not a ratification of it. */
const indexBlocks = headerBlocks.filter(b => b && b.source === '/index.html');
check('exactly one /index.html header block exists', indexBlocks.length, 1);
const indexHeaders = indexBlocks.length === 1 ? (indexBlocks[0].headers || []) : [];
[['Cache-Control', 'no-cache, no-store, must-revalidate'], ['Pragma', 'no-cache'], ['Expires', '0']].forEach(pair => {
  const h = indexHeaders.find(x => String(x.key) === pair[0]);
  check('/index.html keeps ' + pair[0], h ? h.value : null, pair[1]);
});

/* --- 10. The suite runs dependency-free from npm test (SEO18, SEO26) ---------------- */
let pkg = null;
try { pkg = JSON.parse(text.pkg); } catch (e) { pkg = null; }
check('package.json is valid JSON', pkg !== null, true);
const testScript = (pkg && pkg.scripts && pkg.scripts.test) || '';
check('npm test invokes this suite', testScript.includes('node test/seo-config.test.js'), true);
check('npm test installs nothing', /npm\s+(i|install)|npx/.test(testScript), false);
check('no runtime dependency is declared', Object.keys((pkg && pkg.dependencies) || {}).length, 0);
check('jsdom stays a dev dependency only', Object.keys((pkg && pkg.devDependencies) || {}).join(','), 'jsdom');

/* --- 11. Vercel Web Analytics (VA02, VA03, VA06) ----------------------------------------

   What this section does NOT do is as important as what it does. It makes no claim that a browser
   transmitted anything or that Vercel aggregated anything: a green suite proves the document
   declares the contracted integration and nothing more. VA11-VA13's browser Network evidence and
   VA16's dashboard observation are the only things that can speak to transmission and collection,
   and they are owner-executed.

   VA04 needs nothing new here. Section 9 already asserts the complete CSP directive by directive,
   so adding `va.vercel-scripts.com` to `script-src` fails `the CSP keeps script-src unchanged`;
   the CSP-widening mutation below lands on that existing assertion rather than a new one. VA05 is
   likewise already proved: `404.html loads no script` in section 7 catches a snippet placed on the
   404 page, so the contract's reuse clause applies and no duplicate verdict line is added. */
const htmlScripts = scripts(text.html);

/* Selection has to satisfy two requirements that pull against each other.

   It cannot key on the path. A mutant that repoints the client at
   `https://va.vercel-scripts.com/...` would stop matching a path pattern, so the assertion meant
   to catch a cross-origin source would find no element and pass vacuously.

   It also must not key on the document-wide census of external scripts. VA02 requires exactly one
   ANALYTICS script; it does not authorize this unit to forbid a later, separately approved
   same-origin script for some unrelated purpose. Dependency-free means no runtime package, which
   is a different claim. Asserting "exactly one external script" would quietly convert this unit
   into a global architecture rule it was never given.

   So the bootstrap is identified exactly, and the client is whichever script element immediately
   follows it. A CDN substitution stays the element under test, and an unrelated script elsewhere
   in the document is not an Analytics-contract violation. Cardinality is then counted on the
   contracted path alone. */
const bootstraps = htmlScripts.filter(s => !s.attrs.src && /window\.va\b/.test(s.text));
check('index.html declares the Analytics queue initializer exactly once', bootstraps.length, 1);
const bootstrap = bootstraps.length === 1 ? bootstraps[0] : null;
check('the Analytics queue initializer matches the contract snippet exactly', bootstrap ? bootstrap.text.trim() : null, EXPECTED_ANALYTICS_BOOTSTRAP);

/* Cardinality on the contracted path comes FIRST, because it is the clearest single failure when
   the client is removed or duplicated and it does not depend on selection succeeding. Counted on
   the contracted path rather than on external scripts in general, so a duplicated pair fails while
   an unrelated script does not. */
const contractPathScripts = htmlScripts.filter(s => (s.attrs.src || '') === EXPECTED_ANALYTICS_SRC);
check('index.html loads the Analytics client exactly once', contractPathScripts.length, 1);

/* The candidate is the element immediately following the initializer, but it is only treated as a
   client when it is actually EXTERNAL.

   That guard is not cosmetic. Without it, a mutant that removes the client selects whatever comes
   next -- here the application's own 130 KB inline script -- and the body assertion then prints
   that entire script as its "got" value: one line of about 133,000 characters. Under CI that is
   worse than unreadable. It is a diagnostic that cannot be read, and a child process emitting it
   had its output truncated, so the harness saw three of the five failures and reported a MISSED
   against a case the suite actually catches. The lesson is general: an assertion that can print an
   unbounded value is a latent failure in the harness, not just an ugly message.

   So the body is compared BY LENGTH, and the selection failure is reported once on its own terms
   rather than cascading through every shape assertion. */
const bootstrapAt = bootstrap ? htmlScripts.indexOf(bootstrap) : -1;
const nextScript = bootstrapAt >= 0 ? htmlScripts[bootstrapAt + 1] : undefined;
const nextIsExternal = Boolean(nextScript && (nextScript.attrs.src || '') !== '');
check('an external script element immediately follows the Analytics queue initializer', nextIsExternal, true);
const client = nextIsExternal ? nextScript : { attrs: {}, text: '', index: -1 };
check('the Analytics client source is exactly the contract path', client.attrs.src || null, EXPECTED_ANALYTICS_SRC);
/* Separate from the exact-path check on purpose. Exact equality follows the constant, so if the
   constant were ever edited to a vendor CDN it would still pass; this states the same-origin
   invariant independently, and catches a protocol-relative `//host/...` as well as `https://`. */
check('the Analytics client names no remote origin', /^(?:[a-z]+:)?\/\//i.test(client.attrs.src || ''), false);
check('the Analytics client is deferred', Object.prototype.hasOwnProperty.call(client.attrs, 'defer'), true);
check('the Analytics client element carries no inline body', client.text.trim().length, 0);
/* Stated over the contracted-path element rather than the positional one, so a reversed pair fails
   this assertion directly instead of being diagnosed as a missing client. */
const pathClient = contractPathScripts.length === 1 ? contractPathScripts[0] : null;
check('the Analytics queue initializer precedes the Analytics client', Boolean(bootstrap && pathClient && bootstrap.index < pathClient.index), true);

/* VA06's source half. Whether a REQUEST carries an application datum is a Network question, not a
   source question — that belongs to VA12 and is not asserted here. What is assertable is that
   OlaPono supplies nothing to the queue: no script other than the initializer invokes `va()` or
   touches `vaq`. */
const otherScripts = htmlScripts.filter(s => s !== bootstraps[0]);
const manualCalls = otherScripts.reduce((n, s) => n + (s.text.match(/\bva\s*\(/g) || []).length, 0);
check('no script outside the initializer calls the Analytics function', manualCalls, 0);
const queueTouches = otherScripts.reduce((n, s) => n + (s.text.match(/\bvaq\b/g) || []).length, 0);
check('no script outside the initializer touches the Analytics queue', queueTouches, 0);

/* Only the application document is instrumented (decision 3.3). 404.html is covered twice: once
   by section 7's script assertion and once here, which also catches a bootstrap smuggled in
   without a script element. */
for (const role of Object.keys(ROLES)) {
  if (role === 'html') continue;
  check(ROLES[role] + ' carries no Analytics snippet', /_vercel\/insights|window\.va\b|\bvaq\b/.test(text[role]), false);
}

/* VA03's dependency half. "No runtime dependency" is already asserted above; these two are the
   Analytics-specific forms it does not cover — a package added as a DEV dependency, and a lockfile
   entry left behind after a package.json edit was reverted. */
check('package.json names no Analytics package', /@vercel\/analytics|vercel-analytics/.test(text.pkg), false);
let lock = null;
try { lock = JSON.parse(text.lock); } catch (e) { lock = null; }
check('package-lock.json is valid JSON', lock !== null, true);
const lockRoot = (lock && lock.packages && lock.packages['']) || {};
check('package-lock.json declares no runtime dependency', Object.keys(lockRoot.dependencies || {}).length, 0);
check('package-lock.json contains no Analytics package', /@vercel\/analytics|vercel-analytics/.test(text.lock), false);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
