'use strict';

/**
 * MDStudio — Markdown parser (pure JS, zero dependencies).
 *
 * Turns a Markdown document into a block AST that all three exporters
 * (PDF / DOCX / EPUB) consume. Supported syntax:
 *   - ATX headings (# .. ######)
 *   - paragraphs with inline: **bold**, *italic*, `code`, [text](url), ![alt](src), <br>
 *   - fenced code blocks (```lang) and indented 4-space blocks
 *   - GFM tables (| a | b | with an alignment row)
 *   - bullet lists (- / * / +) and ordered lists (1.), single + nested level
 *   - blockquotes (>)
 *   - horizontal rules (---, ***, ___)
 *
 * Image handling: every image gets a resolved `abs` (absolute path when the
 * referenced file exists on disk) and a `remote` flag. Remote URLs are kept
 * flagged so exporters can substitute a local placeholder — MDStudio never
 * downloads remote images (offline-only constraint).
 */

const path = require('path');
const fs = require('fs');

const REMOTE_RE = /^(https?:)?\/\//i;

// ---------------------------------------------------------------------------
// Inline parsing
// ---------------------------------------------------------------------------

/**
 * Parse an inline Markdown string into a list of inline nodes.
 * Nodes: {t:'text'|'bold'|'italic'|'code'|'link'|'image'|'br', ...}
 */
function parseInline(src, mdPath) {
  const out = [];
  let i = 0;
  let buf = '';

  const flush = () => { if (buf) { out.push({ t: 'text', v: buf }); buf = ''; } };

  while (i < src.length) {
    // Inline code `...`
    if (src[i] === '`') {
      const end = src.indexOf('`', i + 1);
      if (end !== -1) { flush(); out.push({ t: 'code', v: src.slice(i + 1, end) }); i = end + 1; continue; }
    }
    // Image ![alt](src)
    if (src[i] === '!' && src[i + 1] === '[') {
      const altEnd = src.indexOf(']', i + 2);
      if (altEnd !== -1 && src[altEnd + 1] === '(') {
        const srcEnd = src.indexOf(')', altEnd + 2);
        if (srcEnd !== -1) {
          const alt = src.slice(i + 2, altEnd).trim();
          const s = src.slice(altEnd + 2, srcEnd).trim();
          const img = makeImageNode(s, alt, mdPath);
          flush(); out.push(img);
          i = srcEnd + 1; continue;
        }
      }
    }
    // Link [text](url)
    if (src[i] === '[') {
      const textEnd = src.indexOf(']', i + 1);
      if (textEnd !== -1 && src[textEnd + 1] === '(') {
        const urlEnd = src.indexOf(')', textEnd + 2);
        if (urlEnd !== -1) {
          const text = src.slice(i + 1, textEnd).trim();
          const href = src.slice(textEnd + 2, urlEnd).trim();
          flush(); out.push({ t: 'link', text, href });
          i = urlEnd + 1; continue;
        }
      }
    }
    // Bold **text** or __text__
    if ((src[i] === '*' || src[i] === '_') && src[i + 1] === src[i]) {
      const mark = src.slice(i, i + 2);
      const end = src.indexOf(mark, i + 2);
      if (end !== -1) { flush(); out.push({ t: 'bold', v: src.slice(i + 2, end) }); i = end + 2; continue; }
    }
    // Italic *text* or _text_
    if (src[i] === '*' || src[i] === '_') {
      const end = src.indexOf(src[i], i + 1);
      if (end !== -1 && end > i + 1) { flush(); out.push({ t: 'italic', v: src.slice(i + 1, end) }); i = end + 1; continue; }
    }
    // <br>
    if (src.slice(i, i + 4).toLowerCase() === '<br>') { flush(); out.push({ t: 'br' }); i += 4; continue; }

    buf += src[i]; i += 1;
  }
  flush();
  return out.length ? out : [];
}

function makeImageNode(src, alt, mdPath) {
  const node = { t: 'image', src, alt: alt || '', abs: null, exists: false, remote: false };
  if (REMOTE_RE.test(src)) { node.remote = true; return node; }
  const abs = resolveLocalImage(src, mdPath);
  if (abs) { node.abs = abs; node.exists = fs.existsSync(abs); }
  return node;
}

/** Resolve an image reference against the Markdown file's folder. */
function resolveLocalImage(src, mdPath) {
  if (!src) return null;
  // Unwrap <> and strip title
  const clean = src.replace(/^\s*<(.*)>\s*$/, '$1').split(/\s+/)[0];
  if (!clean) return null;
  // Drop query/anchor
  const bare = clean.split(/[?#]/)[0];
  if (/^data:/i.test(bare)) return null;
  if (/^(https?:|mailto:)/i.test(bare)) return null;
  try { return path.resolve(path.dirname(mdPath), decodeURIComponent(bare)); } catch (e) { return bare; }
}

// ---------------------------------------------------------------------------
// Block parsing
// ---------------------------------------------------------------------------

function parseMarkdown(src, mdPath) {
  const lines = String(src).replace(/\r\n/g, '\n').replace(/\t/g, '    ').split('\n');
  const blocks = [];
  let i = 0;

  const isHr = (s) => /^ {0,3}([-*_])\s*(?:\1\s*){2,}$/.test(s);
  const isTableSep = (s) => /^\s*\|?[\s:|-]+\|[\s:|-]*\|?\s*$/.test(s) && s.includes('-') && s.includes('|');

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === '') { i += 1; continue; }

    // Fenced code block
    const fence = line.match(/^ {0,3}(```+|~~~+)\s*([\w+-]*)\s*$/);
    if (fence) {
      const marker = fence[1][0];
      const lang = fence[2] || '';
      const body = [];
      i += 1;
      while (i < lines.length && !new RegExp('^ {0,3}' + marker + '{3,}\\s*$').test(lines[i])) { body.push(lines[i]); i += 1; }
      i += 1; // skip closing fence if present
      blocks.push({ type: 'code', lang, lines: body });
      continue;
    }

    // Heading
    const h = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (h) { blocks.push({ type: 'heading', level: h[1].length, inline: parseInline(h[2].replace(/\s+#+\s*$/, ''), mdPath) }); i += 1; continue; }

    // Horizontal rule
    if (isHr(trimmed)) { blocks.push({ type: 'hr' }); i += 1; continue; }

    // Table: current row + alignment row
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const parseRow = (s) => s.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim());
      const header = parseRow(trimmed);
      const aligns = parseRow(lines[i + 1]).map((c) => {
        const left = c.startsWith(':'), right = c.endsWith(':');
        return left && right ? 'center' : right ? 'right' : left ? 'left' : null;
      });
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        rows.push(parseRow(lines[i])); i += 1;
      }
      const table = { type: 'table', header, rows, aligns: aligns.map((a) => a || 'left') };
      table.inlineOf = (cells) => cells.map((c) => parseInline(c, mdPath));
      blocks.push(table);
      continue;
    }

    // Blockquote
    if (/^ {0,3}>/.test(line)) {
      const inner = [];
      while (i < lines.length && (/^ {0,3}>/.test(lines[i]) || (lines[i].trim() !== '' && inner.length && blocks.length === 0 && false))) {
        if (!/^ {0,3}>/.test(lines[i])) break;
        inner.push(lines[i].replace(/^ {0,3}> ?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', blocks: parseMarkdown(inner.join('\n'), mdPath) });
      continue;
    }

    // List
    if (/^ {0,3}([-*+]|\d+[.)])\s+/.test(line)) {
      const baseMatch = line.match(/^( {0,3})([-*+]|\d+[.)])\s+/);
      const ordered = /\d/.test(baseMatch[2]);
      const items = [];
      while (i < lines.length && /^ {0,3}([-*+]|\d+[.)])\s+/.test(lines[i])) {
        const m = lines[i].match(/^( {0,3})([-*+]|\d+[.)])\s+(.*)$/);
        const depth = Math.round(m[1].length / 2);
        items.push({ depth, inline: parseInline(m[3], mdPath), text: m[3] });
        i += 1;
      }
      blocks.push({ type: 'list', ordered, items });
      continue;
    }

    // Paragraph: gather until blank line or a block starter
    const buf = [];
    while (i < lines.length && lines[i].trim() !== ''
      && !/^ {0,3}(```+|~~~+)/.test(lines[i])
      && !/^(#{1,6})\s+/.test(lines[i].trim())
      && !isHr(lines[i].trim())
      && !/^ {0,3}([-*+]|\d+[.)])\s+/.test(lines[i])
      && !/^ {0,3}>/.test(lines[i])) {
      buf.push(lines[i].trim()); i += 1;
    }
    // Standalone image paragraph -> image block
    const joined = buf.join(' ');
    const onlyImage = joined.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (onlyImage) {
      // Split alt / src explicitly: passing the whole marker through would make
      // the "path" start with "![" and break both remote detection and the
      // local file lookup.
      const node = makeImageNode(onlyImage[2].trim(), onlyImage[1].trim(), mdPath);
      blocks.push({ type: 'image', node });
    } else {
      blocks.push({ type: 'paragraph', inline: parseInline(joined, mdPath) });
    }
  }

  return blocks;
}

/** Extract document metadata: title (first H1 or filename), word count. */
function docMeta(blocks, mdPath) {
  const title = (blocks.find((b) => b.type === 'heading' && b.level === 1) || {}).inline;
  let t = title ? inlineText(title) : '';
  if (!t) t = path.basename(mdPath || 'document', path.extname(mdPath || ''));
  return { title: t || 'Document' };
}

function inlineText(inline) {
  return (inline || []).map((n) => {
    if (n.t === 'image') return '';
    if (n.t === 'link') return n.text;
    if (n.t === 'br') return ' ';
    return n.v != null ? String(n.v) : '';
  }).join('').trim();
}

module.exports = {
  parseMarkdown, parseInline, docMeta, inlineText, resolveLocalImage, REMOTE_RE
};
