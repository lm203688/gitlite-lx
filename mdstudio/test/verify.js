#!/usr/bin/env node
'use strict';
/**
 * MDStudio pre-delivery self-check (run before compliance / UX review).
 *
 *   node test/verify.js
 *
 * Checks: package.json parses; every registerCommand id is contributed;
 * settings keys read by code are declared; no CJK in user-visible text files;
 * no eval / new Function / <all_urls> / hardcoded secrets; the real Paddle
 * priceId is wired up (placeholder gone); and no Phase-2 feature is advertised
 * as shipped.
 *
 * `node --check` is run separately (see the delivery notes) because it needs
 * one process per file.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
// Directories never shipped to users and never user-visible.
const SKIP_DIRS = new Set(['node_modules', '.git', '.vscode', 'out', '__pycache__']);
// File names skipped wherever they appear.
// cjk-sample.md is a deliberate CJK rendering fixture (test input, never
// shown to users), so it is exempt rather than "fixed".
const EXCLUDE = [/\.(png|jpe?g|gif|ico|vsix|docx|epub|zip|lock)$/i, /cjk-sample\.md$/];

let failures = 0;
function report(ok, label, extra) {
  console.log(`  [${ok ? 'ok  ' : 'FAIL'}] ${label}${extra ? ' — ' + extra : ''}`);
  if (!ok) failures += 1;
}
function walk(dir, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
    if (SKIP_DIRS.has(e.name)) return;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walk(p, out);
    if (e.isFile() && !EXCLUDE.some((r) => r.test(e.name))) out.push(p);
  });
  return out;
}

// 1 — package.json parses
const pkgRaw = fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8');
let pkg = null;
try { pkg = JSON.parse(pkgRaw); report(true, 'package.json parses'); }
catch (e) { report(false, 'package.json parses', String(e.message)); }
if (pkg) {
  report(!!pkg.main && !!pkg.engines && !!pkg.publisher && !!pkg.icon,
    'package.json has main/engines/publisher/icon', `publisher=${pkg.publisher} main=${pkg.main}`);

  // 2 — every registerCommand id is contributed in package.json
  const extSrc = fs.readFileSync(path.join(ROOT, 'extension.js'), 'utf8');
  const registered = (extSrc.match(/registerCommand\(\s*'([^']+)'/g) || []).map((m) => m.match(/'([^']+)'/)[1]);
  const contributed = (pkg.contributes && pkg.contributes.commands || []).map((c) => c.command);
  const missing = registered.filter((c) => contributed.indexOf(c) === -1);
  report(registered.length > 0 && missing.length === 0,
    'every registerCommand id is contributed',
    registered.length ? registered.join(', ') : 'none found' + (missing.length ? ' missing: ' + missing.join(',') : ''));

  // 3 — every settings key read by code is declared
  const declared = Object.keys((pkg.contributes && pkg.contributes.configuration && pkg.contributes.configuration.properties) || {});
  const readKeys = (extSrc.match(/read\(\s*'([^']+)'/g) || []).map((m) => 'mdstudio.' + m.match(/'([^']+)'/)[1]);
  const unknown = Array.from(new Set(readKeys)).filter((k) => declared.indexOf(k) === -1);
  report(unknown.length === 0, 'settings keys used by code are declared', unknown.length ? unknown.join(',') : `${declared.length} declared`);
}

// 4 — CJK scan of user-visible text files
const files = walk(ROOT, []);
const cjk = /[\u3000-\u303f\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/;
const hits = [];
files.forEach((p) => {
  const txt = fs.readFileSync(p, 'utf8');
  if (cjk.test(txt)) hits.push(path.relative(ROOT, p));
});
report(hits.length === 0, 'no CJK in text files (screenshots/icon excluded)', hits.join(', ') || `${files.length} files scanned`);

// 5 — dangerous patterns / hardcoded secrets
const BAD = [
  ['eval(', /(^|[^A-Za-z_])eval\s*\(/],
  ['new Function(', /new\s+Function\s*\(/],
  ['<all_urls>', /<all_urls>/],
  ['private key block', /BEGIN [A-Z ]*PRIVATE KEY/],
  ['OpenAI-style secret', /\bsk-[A-Za-z0-9]{20,}\b/],
  ['generic API key literal', /api[_-]?key['"]?\s*[:=]\s*['"][A-Za-z0-9]{16,}['"]/i]
];
const flagged = [];
files.forEach((p) => {
  const rel = path.relative(ROOT, p);
  if (rel.startsWith('test') && (rel.includes('verify') || rel.includes('debug'))) return;
  const txt = fs.readFileSync(p, 'utf8');
  BAD.forEach(([name, re]) => { if (re.test(txt)) flagged.push(`${name} in ${rel}`); });
});
report(flagged.length === 0, 'no eval / new Function / <all_urls> / hardcoded secrets', flagged.join('; ') || 'clean');

// 6 — the real Paddle price is wired up; the placeholder must be gone
const realPrice = 'pri_01m95tqtnft5s6wdh0ahhbd6ye';
const placeholder = 'pri_placeholder_' + 'mdstudio';
const phResidual = files.filter((p) => fs.readFileSync(p, 'utf8').indexOf(placeholder) !== -1)
  .map((p) => path.relative(ROOT, p));
const realIn = ['package.json', 'lib/license.js'].every((f) =>
  fs.readFileSync(path.join(ROOT, f), 'utf8').indexOf(realPrice) !== -1);
report(realIn && phResidual.length === 0, 'real Paddle priceId wired up, no placeholder remains',
  realIn ? (phResidual.length ? 'placeholder still in: ' + phResidual.join(', ') : 'clean (' + realPrice + ')')
         : 'missing in package.json or lib/license.js');

// 7 — no Phase-2 feature advertised as shipped
const upcomingWords = ['[Phase 2 - Upcoming]', '[upcoming]', 'planned for a later release', 'not yet available'];
const docs = ['README.md', 'materials/STORE_DESCRIPTION.md', 'CHANGELOG.md'].map((f) => path.join(ROOT, f));
const advertised = [];
docs.forEach((p) => {
  if (!fs.existsSync(p)) return;
  const txt = fs.readFileSync(p, 'utf8');
  ['template library', 'batch export', 'ai polish', 'bulk export'].forEach((w) => {
    if (txt.toLowerCase().indexOf(w) !== -1 && upcomingWords.every((u) => txt.indexOf(u) === -1)) advertised.push(`${path.relative(ROOT, p)}: "${w}"`);
  });
});
report(advertised.length === 0, 'no Phase-2 feature advertised without an Upcoming marker', advertised.join('; ') || 'clear');

// 8 — MCP gating copy must say the same thing everywhere
const CANON = 'DOCX/EPUB via MCP require your MDStudio Pro license key';
const mcpDocs = {
  'README.md': ['PDF export is free in every channel', 'MDSTUDIO_LICENSE'],
  'materials/STORE_DESCRIPTION.md': [CANON],
  'materials/PRICING.md': ['MCP follows the extension boundary exactly']
};
const stale = ['MCP access must stay free', 'MCP access. These are trust features'];
const mcpBad = [];
Object.keys(mcpDocs).forEach((f) => {
  const p = path.join(ROOT, f);
  if (!fs.existsSync(p)) { mcpBad.push(f + ' missing'); return; }
  const txt = fs.readFileSync(p, 'utf8');
  mcpDocs[f].forEach((needle) => { if (txt.indexOf(needle) === -1) mcpBad.push(`${f}: missing "${needle}"`); });
  stale.forEach((s) => { if (txt.indexOf(s) !== -1) mcpBad.push(`${f}: stale copy "${s}"`); });
});
report(mcpBad.length === 0, 'MCP gating copy agrees across README / store copy / pricing', mcpBad.join('; ') || 'consistent');

// 9 — the slow EPUB step is called out in user-facing docs
const slowDocs = ['README.md', 'CHANGELOG.md', 'materials/STORE_DESCRIPTION.md'];
const slowMissing = slowDocs.filter((f) => {
  const p = path.join(ROOT, f);
  return !fs.existsSync(p) || fs.readFileSync(p, 'utf8').indexOf('90 seconds') === -1;
});
report(slowMissing.length === 0, 'EPUB run-time expectation stated in README / changelog / store copy',
  slowMissing.length ? slowMissing.join(', ') : 'all three mention ~90 seconds');

console.log(`\nverify.js: ${failures === 0 ? 'ALL CHECKS PASS' : failures + ' FAILURE(S)'} over ${files.length} text files`);
process.exit(failures === 0 ? 0 : 1);
