'use strict';

/**
 * MDStudio — Markdown AST to HTML.
 *
 * Shared by the PDF exporter (print-ready document with inlined images and
 * print CSS) and the EPUB exporter (chapter XHTML). Image mode:
 *   - 'dataUri'   : inline base64 (PDF / print HTML, fully offline)
 *   - 'fileUri'   : file:// URI so epub-gen copies the file locally
 *   - 'placeholder': remote / missing images become a text notice
 * Remote (http/https) images are never fetched — they always fall back to a
 * placeholder, which keeps the extension offline by design.
 */

const path = require('path');
const images = require('./images');

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** HTML for one inline list (bold / italic / code / link / image / br). */
function inlineHtml(inline, cfg) {
  let out = '';
  (inline || []).forEach((n) => {
    if (n.t === 'br') { out += '<br />'; return; }
    if (n.t === 'image') {
      out += imageHtml(n, cfg);
      return;
    }
    if (n.t === 'link') {
      const href = /^mailto:/i.test(n.href) ? n.href : (n.href || '#');
      out += '<a href="' + esc(href) + '">' + esc(n.text) + '</a>';
      return;
    }
    let v = esc(n.v != null ? n.v : '');
    if (n.t === 'bold') v = '<strong>' + v + '</strong>';
    else if (n.t === 'italic') v = '<em>' + v + '</em>';
    else if (n.t === 'code') v = '<code>' + v + '</code>';
    out += v;
  });
  return out;
}

const IMAGE_EXTS = /\.(png|jpe?g|gif|webp|bmp)$/i;

function imageHtml(node, cfg) {
  const missing = !node.abs || node.exists === false || !IMAGE_EXTS.test(node.abs || '');
  if (node.remote || missing) return '<p class="img-placeholder">' + esc(images.PLACEHOLDER_TEXT) + '</p>';
  if (cfg && cfg.imageMode === 'fileUri') {
    return '<img alt="' + esc(node.alt || 'image') + '" src="' + esc(images.fileUri(node.abs)) + '" />';
  }
  const uri = images.dataUri(node.abs);
  if (!uri) return '<p class="img-placeholder">' + esc(images.PLACEHOLDER_TEXT) + '</p>';
  return '<img alt="' + esc(node.alt || 'image') + '" src="' + esc(uri) + '" />';
}

/** HTML body fragment for a whole document. */
function astToHtml(blocks, cfg) {
  cfg = cfg || {};
  const out = [];

  (blocks || []).forEach((b) => {
    if (b.type === 'heading') {
      const lvl = Math.min(6, Math.max(1, b.level));
      out.push('<h' + lvl + '>' + inlineHtml(b.inline, cfg) + '</h' + lvl + '>');
    } else if (b.type === 'paragraph') {
      out.push('<p>' + inlineHtml(b.inline, cfg) + '</p>');
    } else if (b.type === 'image') {
      out.push(imageHtml(b.node || {}, cfg));
    } else if (b.type === 'code') {
      const lang = (b.lang || '').toLowerCase();
      out.push('<pre class="code"' + (lang ? ' data-lang="' + esc(lang) + '"' : '') + '><code>'
        + esc((b.lines || []).join('\n')) + '</code></pre>');
    } else if (b.type === 'table') {
      const alignAttr = (i) => {
        const a = (b.aligns && b.aligns[i]) || 'left';
        return a === 'left' ? '' : ' align="' + a + '"';
      };
      out.push('<table><thead><tr>');
      (b.header || []).forEach((h, i) => out.push('<th' + alignAttr(i) + '>' + inlineHtml(inlineParse(h, cfg), cfg) + '</th>'));
      out.push('</tr></thead><tbody>');
      (b.rows || []).forEach((r) => {
        out.push('<tr>');
        (b.header || []).forEach((_, i) => out.push('<td' + alignAttr(i) + '>' + inlineHtml(inlineParse(r[i] != null ? r[i] : '', cfg), cfg) + '</td>'));
        out.push('</tr>');
      });
      out.push('</tbody></table>');
    } else if (b.type === 'list') {
      const tag = b.ordered ? 'ol' : 'ul';
      out.push('<' + tag + '>');
      (b.items || []).forEach((it) => { out.push('<li>' + inlineHtml(it.inline, cfg) + '</li>'); });
      out.push('</' + tag + '>');
    } else if (b.type === 'blockquote') {
      out.push('<blockquote>' + astToHtml(b.blocks, cfg) + '</blockquote>');
    } else if (b.type === 'hr') {
      out.push('<hr />');
    }
  });
  return out.join('\n');
}

// Lazy inline parse for table cells (avoids a circular top-level require).
let _parseInline = null;
function inlineParse(text, cfg) {
  if (!_parseInline) _parseInline = require('./markdown').parseInline;
  return _parseInline(text, cfg && cfg.mdPath ? cfg.mdPath : null);
}

/** Chapters for EPUB: one chapter per top-level H2, else a single chapter. */
function splitChapters(blocks, title, cfg) {
  const { parseInline } = require('./markdown');
  const chapters = [];
  let current = { title: title, html: [] };
  blocks.forEach((b) => {
    if (b.type === 'heading' && (b.level === 1 || b.level === 2)) {
      const t = (b.inline || []).map((n) => (n.v != null ? String(n.v) : (n.text || ''))).join('').trim();
      if (t && current.html.length) { chapters.push(current); }
      current = { title: t || current.title, html: [] };
      if (b.level === 2) current.html.push('<h2>' + inlineHtml(b.inline, cfg) + '</h2>');
      return;
    }
    current.html.push(astToHtml([b], cfg));
  });
  if (current.html.length) chapters.push(current);
  if (!chapters.length) chapters.push({ title: title, html: ['<p><em>No content.</em></p>'] });
  return chapters;
}

/** Print CSS for the PDF document (inline, no external assets). */
function printCss() {
  return `
    :root { --ink: #1f2328; --muted: #57606a; --line: #d0d7de; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body {
      font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, "Microsoft YaHei", sans-serif;
      color: var(--ink); line-height: 1.6; font-size: 11pt;
      max-width: 18.5cm; margin: 0 auto; padding: 1.2cm;
    }
    h1, h2, h3, h4, h5, h6 { line-height: 1.25; margin: 1.1em 0 0.5em; }
    h1 { font-size: 22pt; border-bottom: 1px solid var(--line); padding-bottom: 0.3em; }
    h2 { font-size: 17pt; } h3 { font-size: 13pt; }
    p { margin: 0.6em 0; }
    code {
      font-family: Consolas, "Courier New", monospace; font-size: 0.92em;
      background: #f2f2f2; padding: 0.1em 0.35em; border-radius: 3px;
    }
    pre {
      background: #f5f5f5; padding: 0.9em 1em; border-radius: 5px;
      overflow-x: auto; page-break-inside: avoid;
    }
    pre code { background: none; padding: 0; }
    blockquote {
      margin: 0.8em 0; padding: 0.2em 1em; color: var(--muted);
      border-left: 3px solid var(--line);
    }
    table { border-collapse: collapse; width: 100%; margin: 0.8em 0; page-break-inside: avoid; }
    th, td { border: 1px solid var(--line); padding: 0.4em 0.6em; text-align: left; }
    th { background: #f6f8fa; }
    img { max-width: 100%; height: auto; display: block; margin: 0.8em auto; }
    hr { border: none; border-top: 1px solid var(--line); margin: 1.4em 0; }
    a { color: #0969da; text-decoration: none; word-break: break-all; }
    ul, ol { padding-left: 1.6em; margin: 0.5em 0; }
    .img-placeholder { color: var(--muted); font-style: italic; text-align: center; border: 1px dashed var(--line); padding: 1.2em; border-radius: 4px; }
    @page { margin: 14mm; }
    @media print {
      body { padding: 0; }
      a { color: inherit; }
    }
  `;
}

/** Full standalone HTML document (used by the PDF exporter). */
function fullHtmlDoc(blocks, cfg, docTitle) {
  const title = docTitle || 'MDStudio export';
  return '<!DOCTYPE html>\n<html lang="' + esc(cfg && cfg.lang || 'en') + '">\n<head>\n<meta charset="utf-8" />\n'
    + '<meta name="viewport" content="width=device-width, initial-scale=1" />\n'
    + '<title>' + esc(title) + '</title>\n<style>' + printCss() + '</style>\n</head>\n<body>\n'
    + '<h1>' + esc(title) + '</h1>\n'
    + astToHtml(blocks, cfg) + '\n</body>\n</html>';
}

module.exports = { astToHtml, inlineHtml, fullHtmlDoc, printCss, splitChapters, esc, imageHtml };
