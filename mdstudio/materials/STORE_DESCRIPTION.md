# MDStudio — Marketplace Listing Copy

All copy below is English-only and ready to paste into the VS Code Marketplace
editor (publisher **LxStudio**, product **MDStudio**).

---

## Short description (≤135 chars)

Turn Markdown into PDF, DOCX and EPUB right in your editor — offline, no upload. Free PDF; Pro adds DOCX + EPUB.

*(131 characters)*

## Keywords (comma separated)

```
markdown, pdf, docx, epub, export, markdown export, doc converter, offline
```

## Categories

```
Other, Programming Languages
```

## Long description

Use the repository `README.md` verbatim — it already contains the selling
points, format comparison table, install instructions, shortcuts, MCP config,
settings reference, privacy section, limitations and license notice.

---

## Pricing blurb (paste under the Pro feature row)

**Pro — $9 one-time buyout** (no subscription)

- DOCX export for Word-based workflows
- EPUB export for e-readers
- Everything is exported locally and stays local

Payments are processed by Paddle, which acts as merchant of record. See the
refund policy for the EU/UK 14-day withdrawal right.

## MCP blurb

**MCP: PDF export is free; DOCX/EPUB via MCP require your MDStudio Pro license key (one line in the MCP config).**

The MCP server reuses the same boundary as the editor: `export_markdown` with
`format: "pdf"` works without a key, while `docx` and `epub` are refused with a
`LICENSE_REQUIRED` error until `MDSTUDIO_LICENSE` is set in the MCP
configuration.

## Review checklist for the release owner

- [x] Paddle price filled in: `pri_01m95tqtnft5s6wdh0ahhbd6ye` ($9.00 one-time)
      in `mdstudio.buyoutLink` and `package.json`.
- [ ] Upload 3 screenshots (see `screenshot-guide.md`): PDF export notification,
      DOCX/EPUB export from the context menu, MCP tools list.
- [ ] Attach the legal URLs: privacy policy, terms, refund policy (hosted HTML).
- [ ] Note the PDF fallback behaviour in the listing: PDF needs a local headless
      Chromium; otherwise a print-ready HTML file is produced.
- [ ] Note EPUB export time: up to ~90 seconds on large documents, with a
      cancellable progress notification (already stated in README and changelog).
