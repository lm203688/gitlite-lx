'use strict';

/**
 * MDStudio — DOCX exporter (Pro feature).
 *
 * Uses the pure-JS `docx` package (MIT) to build a .docx from the Markdown
 * AST: headings, paragraphs, inline bold/italic/code/link, GFM tables,
 * fenced code blocks, bullet + ordered lists, blockquotes, horizontal rules
 * and images (embedded as buffers — never downloaded).
 *
 * CJK handling: runs containing CJK glyphs get the CJK font
 * (`mdstudio.docxFontCjk`, default Microsoft YaHei) so Chinese/Japanese
 * output renders; everything else uses the body font.
 */

const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, ImageRun,
  Table, TableRow, TableCell, WidthType,
  HeadingLevel, AlignmentType, BorderStyle, ShadingType, TableLayoutType, LevelFormat
} = require('docx');
const { parseInline } = require('./markdown');
const images = require('./images');

const CJK_RE = /[\u2e80-\u2fff\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uff00-\uffef]/;

function isCjk(s) { return CJK_RE.test(String(s || '')); }

function fonts(cjk, cfg) {
  const body = (cfg && cfg.docxFilenameFont) || 'Arial';
  const cjkFont = (cfg && cfg.docxFontCjk) || 'Microsoft YaHei';
  return { ascii: body, eastAsia: cjk ? cjkFont : body, hAnsi: body, cs: body };
}

/** Build TextRun children from an inline node list. */
function runsFromInline(inline, cfg, opts) {
  opts = opts || {};
  const out = [];
  (inline || []).forEach((n) => {
    if (n.t === 'br') { out.push(new TextRun({ text: '', break: 1 })); return; }
    if (n.t === 'image') {
      if (n.remote || !n.abs) { out.push(new TextRun({ text: images.PLACEHOLDER_TEXT, italics: true, font: fonts(false, cfg) })); return; }
      const loaded = images.loadForDocx(n.abs);
      if (loaded) {
        out.push(new ImageRun({ data: loaded.data, type: loaded.type, transformation: loaded.transformation }));
        if (n.alt) out.push(new TextRun({ text: n.alt, italics: true, size: 18, font: fonts(isCjk(n.alt), cfg) }));
      } else {
        out.push(new TextRun({ text: images.PLACEHOLDER_TEXT, italics: true, font: fonts(false, cfg) }));
      }
      return;
    }
    if (n.t === 'link') {
      out.push(new TextRun({ text: n.text, underline: {}, style: 'Hyperlink', font: fonts(isCjk(n.text), cfg) }));
      if (n.href && !/^mailto:/i.test(n.href)) out.push(new TextRun({ text: ' (' + n.href + ')', size: 18, font: fonts(false, cfg) }));
      return;
    }
    if (n.t === 'code') {
      out.push(new TextRun({
        text: String(n.v != null ? n.v : ''), font: 'Consolas', size: opts.size || 20,
        shading: { type: ShadingType.CLEAR, fill: 'F2F2F2' }, bold: !!opts.bold, italics: !!opts.italics
      }));
      return;
    }
    out.push(new TextRun({
      text: String(n.v != null ? n.v : ''),
      bold: n.t === 'bold' || !!opts.bold,
      italics: n.t === 'italic' || !!opts.italics,
      font: fonts(isCjk(n.v), cfg)
    }));
  });
  return out;
}

function headingLevel(level) {
  return [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6][Math.max(0, level - 1)];
}

function tableBorders() {
  const b = { style: BorderStyle.SINGLE, size: 4 };
  return { top: b, bottom: b, left: b, right: b };
}

function tableFrom(block, cfg, mdPath) {
  const cols = Math.max(block.header.length, 1);
  const widths = block.header.map(() => Math.floor(100 / cols));
  const cell = (text, i) => new TableCell({
    width: { size: widths[i], type: WidthType.PERCENTAGE },
    children: [new Paragraph({ children: runsFromInline(parseInline(text, mdPath), cfg, { bold: true }) })],
    borders: tableBorders()
  });
  const rows = [new TableRow({ tableHeader: true, children: block.header.map((h, i) => cell(h, i)) })];
  (block.rows || []).forEach((r) => rows.push(new TableRow({ children: block.header.map((_, i) => cell(r[i] != null ? r[i] : '', i)) })));
  return new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE }, layout: TableLayoutType.FIXED });
}

/** Convert the AST to a .docx buffer. */
async function toDocx(blocks, cfg, mdPath) {
  cfg = cfg || {};
  const children = [];
  const numbering = [];

  blocks.forEach((b, idx) => {
    const ref = 'md_list_' + idx;

    if (b.type === 'heading') {
      children.push(new Paragraph({ heading: headingLevel(b.level), children: runsFromInline(b.inline, cfg) }));
    } else if (b.type === 'paragraph') {
      children.push(new Paragraph({ spacing: { after: 160 }, children: runsFromInline(b.inline, cfg) }));
    } else if (b.type === 'image') {
      const n = b.node || {};
      const loaded = (!n.remote && n.abs) ? images.loadForDocx(n.abs) : null;
      children.push(new Paragraph({
        alignment: AlignmentType.CENTER, spacing: { before: 120, after: 120 },
        children: [loaded
          ? new ImageRun({ data: loaded.data, type: loaded.type, transformation: loaded.transformation })
          : new TextRun({ text: images.PLACEHOLDER_TEXT, italics: true })]
      }));
    } else if (b.type === 'code') {
      const text = (b.lines && b.lines.length ? b.lines.join('\n') : '') || ' ';
      children.push(new Paragraph({
        spacing: { before: 120, after: 120 },
        shading: { type: ShadingType.CLEAR, fill: 'F5F5F5' },
        children: [new TextRun({ text, font: 'Consolas', size: 18 })]
      }));
    } else if (b.type === 'table') {
      children.push(tableFrom(b, cfg, mdPath));
      children.push(new Paragraph({ children: [] }));
    } else if (b.type === 'list') {
      numbering.push({
        reference: ref,
        levels: [
          { level: 0, format: b.ordered ? LevelFormat.DECIMAL : LevelFormat.BULLET, text: b.ordered ? '%1.' : '\u2022',
            alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 480, hanging: 240 } } } },
          { level: 1, format: b.ordered ? LevelFormat.DECIMAL : LevelFormat.BULLET, text: b.ordered ? '%2.' : '\u25E6',
            alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 960, hanging: 240 } } } },
          { level: 2, format: b.ordered ? LevelFormat.DECIMAL : LevelFormat.BULLET, text: b.ordered ? '%3.' : '\u25AA',
            alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1440, hanging: 240 } } } }
        ]
      });
      (b.items || []).forEach((it) => {
        children.push(new Paragraph({
          numbering: { level: Math.min(it.depth || 0, 2), reference: ref },
          spacing: { after: 60 },
          children: runsFromInline(it.inline, cfg)
        }));
      });
    } else if (b.type === 'blockquote') {
      (b.blocks || []).forEach((inner) => {
        if (inner.type === 'paragraph') children.push(new Paragraph({
          indent: { left: 480 }, spacing: { after: 120 },
          children: runsFromInline(inner.inline, cfg, { italics: true })
        }));
      });
    } else if (b.type === 'hr') {
      children.push(new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, space: 1 } }, children: [] }));
    }
  });

  const doc = new Document({
    styles: { default: { document: { run: { font: fonts(false, cfg), size: 21 } } } },
    numbering: numbering.length ? { config: numbering } : undefined,
    sections: [{
      properties: { page: { margin: { top: 1000, bottom: 1000, left: 1000, right: 1000 } } },
      children
    }]
  });

  return Packer.toBuffer(doc);
}

/** Export a Markdown file to DOCX. Returns the output path. */
function exportDocx(mdPath, outDir, cfg) {
  const { parseMarkdown } = require('./markdown');
  const mdAbs = path.resolve(mdPath);
  const blocks = parseMarkdown(fs.readFileSync(mdAbs, 'utf8'), mdAbs);
  const outDirAbs = path.resolve(outDir || path.dirname(mdAbs));
  fs.mkdirSync(outDirAbs, { recursive: true });
  const outPath = path.join(outDirAbs, path.basename(mdAbs, path.extname(mdAbs)) + '.docx');
  return toDocx(blocks, cfg, mdAbs).then((buf) => {
    fs.writeFileSync(outPath, buf);
    return { path: outPath, bytes: buf.length };
  });
}

module.exports = { toDocx, exportDocx, fonts, isCjk };
