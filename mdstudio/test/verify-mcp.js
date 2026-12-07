#!/usr/bin/env node
'use strict';
/**
 * MDStudio — MCP Pro gating test (B1 regression).
 *
 *   node test/verify-mcp.js
 *
 * Spins up a local mock of the license Worker on 127.0.0.1, then drives the
 * MCP server in-process through `handle()`:
 *   - DOCX/EPUB with no key        -> refused, English LICENSE_REQUIRED error
 *   - PDF with no key             -> allowed (Free)
 *   - DOCX with a valid mock key  -> exported, key verified exactly once
 *   - DOCX with an invalid key    -> refused
 *   - DOCX via the `license` argument -> allowed (per-call override)
 *
 * The sandbox refuses spawning child processes with piped stdio, so this
 * drives the server module directly instead of a real stdio child.
 */

const fs = require('fs');
const http = require('http');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'out', 'mcp');
const FIXTURE = path.join(__dirname, 'fixtures', 'sample.md');

let failures = 0;
function report(ok, label, extra) {
  console.log(`  [${ok ? 'ok  ' : 'FAIL'}] ${label}${extra ? ' — ' + extra : ''}`);
  if (!ok) failures += 1;
}

function call(name, args) {
  const { handle } = require(path.join(ROOT, 'mcp', 'server.js'));
  return handle({
    jsonrpc: '2.0', id: Date.now(), method: 'tools/call',
    params: { name: name, arguments: args || {} }
  });
}

function parse(res) {
  const text = (res.content || []).map((c) => c.text || '').join('');
  return { isError: !!res.isError, body: JSON.parse(text) };
}

async function main() {
  // ── mock license Worker ────────────────────────────────────────────────
  const hits = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const key = (JSON.parse(body || '{}')).license || '';
      hits.push(key);
      const valid = key.indexOf('mdst-good') === 0;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(valid
        ? { valid: true, plan: 'lifetime', billing: 'paddle' }
        : { valid: false, error: 'Invalid license key.' }));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const endpoint = 'http://127.0.0.1:' + server.address().port + '/verify';

  const mcpLicense = require(path.join(ROOT, 'lib', 'mcpLicense.js'));

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  delete process.env.MDSTUDIO_LICENSE;
  process.env.MDSTUDIO_VERIFY_ENDPOINT = endpoint;

  console.log('MCP Pro gating test (mock license Worker: ' + endpoint + ')');

  // A — DOCX with no key is refused
  let res = parse(await call('export_markdown', { file: FIXTURE, format: 'docx', outDir: OUT }));
  report(res.isError && res.body.error === 'LICENSE_REQUIRED',
    'DOCX without a key is refused', 'reason=' + res.body.reason + ' code=' + res.body.error);
  report(/^DOCX\/EPUB export requires/.test(res.body.message || ''),
    'error message is English and actionable', (res.body.message || '').slice(0, 60) + '…');
  report(!fs.existsSync(path.join(OUT, 'sample.docx')), 'no DOCX file was written');

  // B — EPUB with no key is refused too
  res = parse(await call('export_markdown', { file: FIXTURE, format: 'epub', outDir: OUT }));
  report(res.isError && res.body.error === 'LICENSE_REQUIRED', 'EPUB without a key is refused');

  // C — PDF with no key is free
  res = parse(await call('export_markdown', { file: FIXTURE, format: 'pdf', outDir: OUT }));
  report(!res.isError && res.body.ok, 'PDF without a key still works (Free)');

  // D — valid key through the environment, verified once and then cached
  process.env.MDSTUDIO_LICENSE = 'mdst-good-test-key-0001';
  mcpLicense.reset();
  res = parse(await call('export_markdown', { file: FIXTURE, format: 'docx', outDir: OUT }));
  const verifiedOnce = hits.length;
  report(!res.isError && res.body.ok, 'DOCX with a valid key exports',
    res.body.path ? path.basename(res.body.path) + ' ' + fs.statSync(res.body.path).size + 'B' : 'no path');
  await call('export_markdown', { file: FIXTURE, format: 'epub', outDir: OUT });
  report(hits.length === verifiedOnce, 'license verified once, then cached',
    'verify calls=' + hits.length);
  report(hits[0] === 'mdst-good-test-key-0001', 'the typed key is what gets verified', hits[0]);

  // E — invalid key is refused
  process.env.MDSTUDIO_LICENSE = 'mdst-bad-key';
  mcpLicense.reset();
  res = parse(await call('export_markdown', { file: FIXTURE, format: 'docx', outDir: OUT }));
  report(res.isError && res.body.error === 'LICENSE_REQUIRED', 'invalid key is refused',
    'reason=' + res.body.reason);

  // F — per-call `license` argument overrides the environment
  delete process.env.MDSTUDIO_LICENSE;
  mcpLicense.reset();
  res = parse(await call('export_markdown', {
    file: FIXTURE, format: 'docx', outDir: OUT, license: 'mdst-good-test-key-0002'
  }));
  report(!res.isError && res.body.ok, 'DOCX via the `license` argument works');

  // G — list_remote_images stays free
  res = parse(await call('list_remote_images', { file: FIXTURE }));
  report(!res.isError && Array.isArray(res.body.remoteImages), 'list_remote_images needs no key',
    'count=' + res.body.count);

  server.close();
  console.log(`\nverify-mcp.js: ${failures === 0 ? 'ALL CHECKS PASS' : failures + ' FAILURE(S)'}`);
  // No process.exit(): calling it right after server.close() trips a libuv
  // assertion on Windows. Let the event loop drain and just set the code.
  process.exitCode = failures === 0 ? 0 : 1;
}

main().catch((e) => { console.error('verify-mcp crashed:', e); process.exit(2); });
