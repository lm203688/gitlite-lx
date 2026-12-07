'use strict';

/**
 * MDStudio — EPUB exporter (Pro feature).
 *
 * Uses the pure-JS `epub-gen` package (MIT). Remote images are never fetched:
 * image sources are rewritten to file:// URIs so epub-gen copies them from
 * disk (its http(s) branch, which would download over the network, is never
 * reached). Documents are split into chapters on H1/H2 headings.
 *
 * API notes (verified against the installed source, not guessed):
 *   - constructor is `new EPUB(options, outputPath)`; `options.output` works too,
 *     so the path is passed both ways.
 *   - options.title and options.content are required.
 *   - generation resolves on `await epub.promise`; there is no `save()` method.
 *   - a pending promise is wrapped in a timeout so a malformed document can
 *     never hang the extension command indefinitely.
 */

const fs = require('fs');
const path = require('path');
const { parseMarkdown, docMeta } = require('./markdown');
const html = require('./html');

const TIMEOUT_MS = 120000;

function withTimeout(promise, ms, what) {
  return Promise.race([
    Promise.resolve(promise),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(what + ' timed out after ' + Math.round(ms / 1000) + 's.')), ms))
  ]);
}

function exportEpub(mdPath, outDir, cfg) {
  cfg = cfg || {};
  const EPUB = require('epub-gen');

  const mdAbs = path.resolve(mdPath);
  const blocks = parseMarkdown(fs.readFileSync(mdAbs, 'utf8'), mdAbs);
  const meta = docMeta(blocks, mdAbs);
  const outDirAbs = path.resolve(outDir || path.dirname(mdAbs));
  fs.mkdirSync(outDirAbs, { recursive: true });
  const outPath = path.join(outDirAbs, path.basename(mdAbs, path.extname(mdAbs)) + '.epub');
  const tmpDir = path.join(outDirAbs, '_mdstudio_epub_tmp');

  // epub-gen keeps a per-run UUID folder under tempDir; clear leftovers so a
  // failed run cannot make the next mkdir fail.
  fs.rmSync(tmpDir, { recursive: true, force: true });

  const epubCfg = { imageMode: 'fileUri', mdPath: mdAbs };
  const chapters = html.splitChapters(blocks, meta.title, epubCfg);
  const content = chapters.map((ch) => ({ title: ch.title, data: ch.html.join('\n') }));

  const options = {
    title: meta.title || 'MDStudio export',
    author: (cfg.author || 'MDStudio'),
    publisher: (cfg.publisher || 'LxStudio'),
    lang: (cfg.lang || 'en'),
    description: (cfg.description || meta.title || 'Exported from Markdown with MDStudio.'),
    tocTitle: 'Table Of Contents',
    tempDir: tmpDir,
    content: content
  };

  const epub = new EPUB(options, outPath);

  return withTimeout(epub.promise, TIMEOUT_MS, 'EPUB export').then(() => {
    if (!fs.existsSync(outPath) || fs.statSync(outPath).size === 0) {
      throw new Error('EPUB export produced no file. Re-run, or export as PDF while this is investigated.');
    }
    return { path: outPath, bytes: fs.statSync(outPath).size };
  });
}

module.exports = { exportEpub };
