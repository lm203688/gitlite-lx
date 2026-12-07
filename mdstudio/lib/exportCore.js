'use strict';

/**
 * MDStudio — unified export entry point.
 *
 * One function for the extension host and the MCP server: given a Markdown
 * path and a target format ('pdf' | 'docx' | 'epub'), produce the file
 * locally and report what happened.
 *
 * **This module does not gate Pro.** It takes no license argument and performs
 * no license check. Enforcement lives in the two callers, and only there:
 *   - `extension.js` gates `mdstudio.exportDocx` / `mdstudio.exportEpub`
 *     through `requirePro()` before dispatching here.
 *   - `mcp/server.js` gates `export_markdown` through `lib/mcpLicense.js`
 *     before dispatching here.
 * Adding a gate here would hide it from both callers; keep it upstream.
 */

const fs = require('fs');
const path = require('path');
const { parseMarkdown } = require('./markdown');
const exportPdfMod = require('./exportPdf');
const exportDocxMod = require('./exportDocx');
const exportEpubMod = require('./exportEpub');

const FORMATS = ['pdf', 'docx', 'epub'];

/** List remote image URLs found in a document (never downloaded). */
function remoteImageReport(mdPath) {
  const mdAbs = path.resolve(mdPath);
  const blocks = parseMarkdown(fs.readFileSync(mdAbs, 'utf8'), mdAbs);
  const urls = [];
  const walk = (list) => (list || []).forEach((b) => {
    if (b.type === 'image') check(b.node);
    (b.inline || []).forEach((n) => { if (n.t === 'image') check(n); });
    if (b.type === 'blockquote') walk(b.blocks);
  });
  const check = (n) => { if (n && n.remote) urls.push(n.src); };
  walk(blocks);
  return Array.from(new Set(urls));
}

/**
 * Export one file.
 * @returns {{path:string, mode:string, format:string, remoteImages:string[], note?:string}}
 */
async function exportFile(mdPath, format, outDir, cfg) {
  cfg = cfg || {};
  const fmt = String(format || 'pdf').toLowerCase();
  if (FORMATS.indexOf(fmt) === -1) throw new Error('Unsupported format "' + format + '". Use pdf, docx or epub.');

  const mdAbs = path.resolve(mdPath);
  if (!fs.existsSync(mdAbs)) throw new Error('Markdown file not found: ' + mdAbs);
  const remoteImages = remoteImageReport(mdAbs);

  let result;
  if (fmt === 'pdf') {
    result = await exportPdfMod.exportPdf(mdAbs, outDir, cfg);
  } else if (fmt === 'docx') {
    result = await exportDocxMod.exportDocx(mdAbs, outDir, cfg);
  } else {
    result = await exportEpubMod.exportEpub(mdAbs, outDir, cfg);
  }

  const note = fmt === 'pdf' && result.mode === 'html'
    ? 'No headless Chromium available; a print-ready HTML file was produced instead.'
    : (remoteImages.length
      ? remoteImages.length + ' remote image(s) were not downloaded and are shown as placeholders.'
      : undefined);

  return { path: result.path, mode: result.mode || 'file', format: fmt, remoteImages: remoteImages, note };
}

module.exports = { exportFile, remoteImageReport, FORMATS };
