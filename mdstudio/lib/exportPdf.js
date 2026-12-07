'use strict';

/**
 * MDStudio — PDF exporter (Free feature).
 *
 * Strategy: build a self-contained, print-ready HTML document (all images
 * inlined as base64 data URIs, print CSS embedded, no external asset), then
 * hand it to a local headless Chromium via `puppeteer` when available.
 *
 * Offline note: no network is used at any step. If puppeteer / a Chromium
 * build is not present on the machine, the exporter falls back to writing the
 * print-ready HTML and opening it in the user's browser, where "Print to PDF"
 * produces the same result. This fallback is reported back to the caller so the
 * UI can say exactly what happened.
 */

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { parseMarkdown, docMeta } = require('./markdown');
const html = require('./html');

/** Try to load puppeteer; null when unavailable. */
function loadPuppeteer() {
  try { return require('puppeteer'); } catch (e) { return null; }
}

/** Render the Markdown AST to a standalone print-ready HTML file. */
function writePrintHtml(mdAbs, blocks, outDirAbs, cfg) {
  const meta = docMeta(blocks, mdAbs);
  const doc = html.fullHtmlDoc(blocks, { imageMode: 'dataUri', mdPath: mdAbs, lang: cfg.lang || 'en' }, meta.title);
  const htmlPath = path.join(outDirAbs, path.basename(mdAbs, path.extname(mdAbs)) + '.mdstudio-print.html');
  fs.mkdirSync(outDirAbs, { recursive: true });
  fs.writeFileSync(htmlPath, doc, 'utf8');
  return { htmlPath, title: meta.title };
}

/** Headless Chromium print; returns the PDF path or null. */
async function printWithChromium(htmlPath, pdfPath) {
  const puppeteer = loadPuppeteer();
  if (!puppeteer) return null;
  let browser = null;
  try {
    browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
    const page = await browser.newPage();
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load', timeout: 30000 });
    await page.pdf({
      path: pdfPath, format: 'A4', printBackground: true,
      margin: { top: '14mm', bottom: '14mm', left: '14mm', right: '14mm' }
    });
    return pdfPath;
  } catch (e) {
    return null;
  } finally {
    if (browser) { try { await browser.close(); } catch (e) { /* ignore */ } }
  }
}

/**
 * Export a Markdown file to PDF (or print-ready HTML when no headless
 * Chromium is available).
 * Returns { path, mode } where mode is 'pdf' or 'html'.
 */
async function exportPdf(mdPath, outDir, cfg) {
  cfg = cfg || {};
  const mdAbs = path.resolve(mdPath);
  const blocks = parseMarkdown(fs.readFileSync(mdAbs, 'utf8'), mdAbs);
  const outDirAbs = path.resolve(outDir || path.dirname(mdAbs));
  fs.mkdirSync(outDirAbs, { recursive: true });
  const base = path.basename(mdAbs, path.extname(mdAbs));

  const { htmlPath, title } = writePrintHtml(mdAbs, blocks, outDirAbs, cfg);
  const pdfPath = path.join(outDirAbs, base + '.pdf');

  if (cfg.pdfHeadless !== false) {
    const printed = await printWithChromium(htmlPath, pdfPath);
    if (printed && fs.existsSync(printed) && fs.statSync(printed).size > 0) {
      fs.unlinkSync(htmlPath);
      return { path: printed, mode: 'pdf', title };
    }
  }

  // Fallback: keep the print-ready HTML for "Print to PDF" in a browser.
  return { path: htmlPath, mode: 'html', title };
}

module.exports = { exportPdf, writePrintHtml, printWithChromium, loadPuppeteer };
