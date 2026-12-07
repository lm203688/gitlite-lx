#!/usr/bin/env node
/**
 * MDStudio smoke test — run the three exporters end to end against fixtures.
 *
 *   node test/smoke-export.js
 *
 * Exits non-zero if any exporter fails. Verifies: files exist, are non-empty,
 * DOCX/EPUB carry the right magic bytes, remote images are reported (and never
 * downloaded), and the CJK fixture converts.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FIXTURES = path.join(__dirname, 'fixtures');
const OUT = path.join(__dirname, 'out');

const { exportFile, remoteImageReport } = require(path.join(ROOT, 'lib', 'exportCore.js'));

function fresh() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
}

function check(name, cond, extra) {
  const mark = cond ? 'ok  ' : 'FAIL';
  console.log(`  [${mark}] ${name}${extra ? ' — ' + extra : ''}`);
  if (!cond) process.exitCode = 1;
}

function size(p) {
  return fs.existsSync(p) ? fs.statSync(p).size : 0;
}

function magic(buf) {
  return buf.slice(0, 4).toString('latin1');
}

async function runCase(fixture, label) {
  console.log(`\n== ${label}: ${path.basename(fixture)} ==`);
  const mdPath = path.join(FIXTURES, fixture);
  const cfg = { pdfHeadless: false, lang: 'en' };

  // Remote-image report (never downloaded)
  const remotes = remoteImageReport(mdPath);
  console.log(`  remote images reported: ${remotes.length}`);

  // PDF (no headless Chromium in this environment -> print-ready HTML)
  const pdf = await exportFile(mdPath, 'pdf', OUT, cfg);
  check('pdf: file produced', fs.existsSync(pdf.path), `${path.basename(pdf.path)} ${size(pdf.path)}B mode=${pdf.mode}`);

  // DOCX — ZIP magic "PK\x03\x04"
  const docx = await exportFile(mdPath, 'docx', OUT, cfg);
  const dBuf = fs.existsSync(docx.path) ? fs.readFileSync(docx.path) : Buffer.alloc(0);
  check('docx: non-empty', size(docx.path) > 2000, `${size(docx.path)}B`);
  check('docx: zip signature', dBuf.length > 3 && dBuf[0] === 0x50 && dBuf[1] === 0x4b, magic(dBuf));

  // EPUB — ZIP with a leading stored "mimetype" entry
  let epub;
  try {
    epub = await exportFile(mdPath, 'epub', OUT, cfg);
  } catch (e) {
    check('epub: non-empty', false, 'threw: ' + (e && e.message));
    check('epub: zip signature', false, 'skipped');
    check('remotes: consistent', pdf.remoteImages.length === remotes.length, `${pdf.remoteImages.length}`);
    return { pdf, docx };
  }
  const eBuf = fs.existsSync(epub.path) ? fs.readFileSync(epub.path) : Buffer.alloc(0);
  check('epub: non-empty', size(epub.path) > 1500, `${size(epub.path)}B`);
  check('epub: zip signature', eBuf.length > 3 && eBuf[0] === 0x50 && eBuf[1] === 0x4b, magic(eBuf));

  // Reported remotes must match what the pipeline refused to fetch
  check('remotes: consistent', pdf.remoteImages.length === remotes.length, `${pdf.remoteImages.length}`);
  return { pdf, docx, epub };
}

async function main() {
  // Global safety net: an exporter promise that never settles must not hang CI.
  const bail = setTimeout(() => {
    console.log('\nRESULT: TIMEOUT — an exporter promise never settled');
    process.exitCode = 1;
    process.exit(1);
  }, 90000);

  fresh();
  console.log('MDStudio smoke export — formats: pdf, docx, epub');

  await runCase('sample.md', 'English fixture');
  await runCase('cjk-sample.md', 'CJK fixture');

  // Unsupported format must throw
  let threw = false;
  try {
    await exportFile(path.join(FIXTURES, 'sample.md'), 'rtf', OUT, {});
  } catch (e) { threw = true; }
  check('rejects unsupported format', threw);

  const produced = fs.readdirSync(OUT).sort().map((f) => `${f} (${size(path.join(OUT, f))}B)`);
  console.log('\nProduced:');
  produced.forEach((f) => console.log('  ' + f));
  console.log(`\nResult: ${process.exitCode === 1 ? 'FAILURES' : 'ALL PASS'} — ${produced.length} file(s) in ${OUT}`);
  clearTimeout(bail);
}

main().catch((e) => { console.error('smoke export crashed:', e); process.exit(2); });
