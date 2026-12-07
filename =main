# Changelog

All notable changes to MDStudio.

## 1.0.1 — 2026-12-07

**Packaging fixes**
- Ship `assets/screenshots/` in the VSIX and reference them from the README so the marketplace listing shows screenshots.
- Ship the runtime `node_modules` (Pro deps `docx` / `epub-gen`) so DOCX and EPUB export work straight from the marketplace install.

## 1.0.0 — 2026-12-06

Initial release.

**Export**
- Export the active Markdown file to **PDF** (Free), **DOCX** and **EPUB** (Pro) entirely locally, offline, with no upload.
- Markdown → HTML/DOCX/EPUB pipeline: headings, paragraphs, inline bold/italic/`code`/links, GFM tables, fenced code blocks, bullet + ordered lists, blockquotes, horizontal rules.
- Local images are embedded (base64 in PDF, buffers in DOCX, copied files in EPUB).
- Remote (`http`/`https`) images are **never downloaded** — they render as placeholders, and the export notification lists how many were skipped.
- CJK support: DOCX text uses `Microsoft YaHei` for CJK glyphs; EPUB output is UTF-8.

**Editor integration**
- Commands `MDStudio: Export PDF / DOCX / EPUB`, right-click context menu, shortcuts `Ctrl+Alt+P / D / E` (Markdown files only).
- Optional `mdstudio.outputFolder` export destination.

**Pro**
- One-time $9 buyout through Paddle; license verified over `POST /verify` to the LxStudio license service.
- Pro buyout uses the real Paddle price (`pri_01m95tqtnft5s6wdh0ahhbd6ye`, $9.00 one-time, built 2026-12-07).

**MCP**
- `mcp/server.js` exposes `export_markdown` and `list_remote_images` over stdio JSON-RPC 2.0, dependency-free.
- MCP path carries the same gating as the extension: PDF is free, DOCX and EPUB need a valid Pro key supplied as `MDSTUDIO_LICENSE` (or the tool's `license` argument) and verified against the license service. Without one, DOCX/EPUB are refused with a `LICENSE_REQUIRED` error and PDF still works.

**Limitations (v1.0.0)**
- Fully automatic PDF needs a local headless Chromium (`puppeteer`); otherwise a print-ready HTML file is produced instead and the UI says so.
- **EPUB export is slow by design:** assembling chapters, table of contents and embedded images can take up to ~90 seconds on large documents. The progress notification states this and is cancellable.
- TOC, footnotes and advanced page layout are planned for a later release.
