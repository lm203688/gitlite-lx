'use strict';

/**
 * MDStudio — image helpers for the three exporters.
 *
 * DOCX embeds images as PNG/JPEG buffers (ImageRun); PDF inlines them as
 * base64 data URIs in the print-ready HTML; EPUB rewrites sources to
 * file:// URIs so epub-gen copies them locally. Remote (http/https) images
 * are never fetched — they are replaced with a local placeholder notice.
 *
 * Sizes are read by hand from the PNG/JPEG headers so no image library is
 * required (keeps the dependency tree small).
 */

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const MAX_DIM = 640;      // px cap for DOCX/EPUB so pages stay readable
const PLACEHOLDER_TEXT = 'Image not available locally';

/** PNG or JPEG size from the header, or null. */
function imageSize(buf) {
  if (!buf || buf.length < 24) return null;
  // PNG: bytes 16..24 hold width/height (big endian)
  if (buf.readUInt32BE(0) === 0x89504e47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  // JPEG: scan for SOF markers
  let off = 2;
  while (off < buf.length - 9) {
    if (buf[off] !== 0xff) { off += 1; continue; }
    const marker = buf[off + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buf.readUInt16BE(off + 5), width: buf.readUInt16BE(off + 7) };
    }
    off += 2 + buf.readUInt16BE(off + 2);
  }
  return null;
}

function extMime(p) {
  const e = path.extname(p).toLowerCase();
  if (e === '.jpg' || e === '.jpeg') return 'image/jpeg';
  if (e === '.gif') return 'image/gif';
  if (e === '.bmp') return 'image/bmp';
  return 'image/png';
}

function extName(p) {
  const e = path.extname(p).toLowerCase().replace('.', '');
  return e === 'jpeg' ? 'jpg' : (e || 'png');
}

/**
 * Load an image for DOCX embedding.
 * Returns { data: Buffer, mime, name, type, transformation } or null.
 */
function loadForDocx(abs) {
  if (!abs || !fs.existsSync(abs)) return null;
  const buf = fs.readFileSync(abs);
  const size = imageSize(buf) || { width: 480, height: 320 };
  const scale = Math.min(1, MAX_DIM / Math.max(size.width, 1));
  const w = Math.max(24, Math.round(size.width * scale));
  const h = Math.max(24, Math.round(size.height * (w / Math.max(size.width, 1))));
  return {
    data: buf,
    type: extName(abs),
    transformation: { width: w, height: h }
  };
}

/** Base64 data URI for the print-ready HTML (PDF path). */
function dataUri(abs) {
  if (!abs || !fs.existsSync(abs)) return null;
  return 'data:' + extMime(abs) + ';base64,' + fs.readFileSync(abs).toString('base64');
}

/**
 * file:// URI so epub-gen copies the file locally (never downloads).
 *
 * Two slashes only: epub-gen strips exactly `file://` (substr(7)) before
 * touching the path, so a URL of the form `file:///C:/…` produced by
 * pathToFileURL turns into `/C:/…`, which Windows resolves as `C:\C:\…`.
 */
function fileUri(abs) {
  if (!abs) return null;
  return 'file://' + abs.split(path.sep).join('/');
}

/** Placeholder text node replacement for remote/missing images. */
function placeholderNote() {
  return { t: 'text', v: '[' + PLACEHOLDER_TEXT + ']' };
}

module.exports = {
  imageSize, extMime, extName, loadForDocx, dataUri, fileUri,
  placeholderNote, MAX_DIM, PLACEHOLDER_TEXT
};
