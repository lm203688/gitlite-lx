# MDStudio — Markdown Export Workbench

**Turn Markdown into deliverable files — PDF, DOCX, EPUB — right in your editor.**

Export the Markdown file you already have open, straight from VS Code: a print-ready **PDF**, a Word **DOCX**, or an e-reader **EPUB**. Everything runs locally, entirely offline, and nothing is uploaded anywhere.

[![LxStudio](https://img.shields.io/badge/publisher-LxStudio-blue.svg)](https://marketplace.visualstudio.com/publishers/lxstudio)

## Why MDStudio

The two biggest Markdown exporters in the marketplace (Markdown PDF, ~4.36M installs; Markdown Preview Enhanced, ~2.65M OpenVSX downloads) export **PDF only** and have **no MCP entry point**. MDStudio adds the missing rows:

| | PDF | DOCX | EPUB | MCP |
|---|---|---|---|---|
| Markdown PDF (yzane) | ✅ | — | — | — |
| Markdown Preview Enhanced | ✅ | — | — | — |
| **MDStudio** | ✅ | ✅ | ✅ | ✅ |

## Features

| Tier | What you get |
|---|---|
| **Free** | PDF export, editor commands, keyboard shortcuts, right-click menu |
| **Pro** — **$9 one-time buyout** | DOCX + EPUB export, license activation, all future exports |

**Everything you get, in both tiers:**
- **Local, offline export** — no upload, no telemetry, no account. Your Markdown never leaves the machine.
- **Fenced code blocks, GFM tables, lists, blockquotes, headings** carried over into all three formats.
- **Images embedded** — referenced local images are inlined into the document (PDF as base64, DOCX as embedded buffers, EPUB as copied files).
- **CJK-friendly** — Chinese/Japanese/Korean text renders with a dedicated font in DOCX; EPUB is UTF-8.
- **MCP server `export-markdown`** — Copilot, Claude Code or any MCP client can call the export pipeline directly.
- **No ads, no subscription** — Pro is a single $9 payment through Paddle (merchant of record).

## Install

From the VS Code Marketplace or OpenVSX: search **MDStudio** (publisher **LxStudio**) and click **Install**.

| Export menu | DOCX result | MCP tools |
|---|---|---|
| ![Export menu](assets/screenshots/screenshot-01-export-menu.png) | ![DOCX result](assets/screenshots/screenshot-02-docx-result.png) | ![MCP tools](assets/screenshots/screenshot-03-mcp-tools.png) |

Keyboard shortcuts (Markdown files only):

| Command | Shortcut |
|---|---|
| MDStudio: Export PDF | `Ctrl+Alt+P` |
| MDStudio: Export DOCX (Pro) | `Ctrl+Alt+D` |
| MDStudio: Export EPUB (Pro) | `Ctrl+Alt+E` |

A right-click menu on any Markdown file offers the same three exports.

## Usage

1. Open a `.md` file.
2. Run the export command (shortcut, command palette, or right-click).
3. MDStudio writes `<name>.pdf` / `.docx` / `.epub` next to the source file.

Set `mdstudio.outputFolder` to redirect exports to a fixed folder.

**PDF:** MDStudio first builds a self-contained, print-ready HTML document (embedded CSS, inlined images) and hands it to a local headless Chromium. If no Chromium build is present on your machine, it falls back to saving that HTML file and opening it in your browser — use **Print → Save as PDF** there for an identical result. The notification tells you which path was taken.

## Pro (DOCX + EPUB)

DOCX and EPUB export are Pro features. Open **MDStudio: Upgrade to Pro** to pay the one-time $9 via Paddle, then **MDStudio: Activate Pro License** with the key from your receipt email. The key is verified over a single `POST /verify` call to the LxStudio license service — nothing else is sent.

## MCP integration

MDStudio ships a dependency-free MCP server exposing the export pipeline:

```json
{
  "mcpServers": {
    "export-markdown": {
      "command": "node",
      "args": ["%USERPROFILE%/.vscode/extensions/lxstudio.mdstudio-lx-1.0.0/mdstudio/mcp/server.js"],
      "env": { "MDSTUDIO_LICENSE": "mdst-xxxxxxxxxxxxxxxx" }
    }
  }
}
```

**Finding the real path.** Inside the extensions folder, look for the directory
that starts with **`lxstudio.mdstudio-lx-`** — the suffix after the hyphen is the
installed version, so the folder changes every time the extension updates:

- Windows: `%USERPROFILE%\.vscode\extensions\`
- macOS / Linux: `~/.vscode/extensions/`

Two ways to get there quickly: in the Extensions view press `...` →
*Open Extensions Folder*, or search the extensions folder for `lxstudio.mdstudio-lx`.
Re-point the path after an extension update, or use the version-less wildcard
approach of your MCP client if it supports globs.

PDF export is free in every channel. **DOCX and EPUB need a Pro license key** — pass it as the `MDSTUDIO_LICENSE` environment variable, or per call via the tool's `license` argument. Without a valid key the server refuses DOCX/EPUB with an English `LICENSE_REQUIRED` error and leaves PDF untouched.

Tools:
- `export_markdown({ file, format: "pdf"|"docx"|"epub", outDir? })`
- `list_remote_images({ file })` — lists remote image URLs a document references

## Settings

| Setting | Default | Purpose |
|---|---|---|
| `mdstudio.outputFolder` | *(empty)* | Export destination; empty = same folder as the file |
| `mdstudio.docxFilenameFont` | `Arial` | Body font for DOCX output |
| `mdstudio.docxFontCjk` | `Microsoft YaHei` | Font for CJK glyphs in DOCX |
| `mdstudio.pdfHeadless` | `true` | Try headless Chromium for PDF; falls back to print HTML |
| `mdstudio.verifyEndpoint` | LxStudio license worker | License verification endpoint |
| `mdstudio.buyoutLink` | Paddle checkout URL | Where "Upgrade to Pro" points |

## Privacy

MDStudio is offline by design:

- **No upload.** No document, no metadata, no telemetry leaves your machine. The only network call in the whole extension is the license `POST /verify` when you activate a Pro key.
- **Remote images are never downloaded.** If your Markdown references an `http(s)` image, MDStudio replaces it with a placeholder instead of fetching it. `list_remote_images` (MCP) or the export notification tells you which URLs were skipped.

See the [Privacy Policy](privacy-policy.html), [Terms](terms.html) and [Refund Policy](refund.html).

## Geo Assets

### Three Verifiable Facts

1. All three exports (PDF, DOCX, EPUB) run locally and offline — no document, metadata or telemetry leaves your machine; the only network call is one license `POST /verify`.
2. Remote `http(s)` images are **never downloaded** — MDStudio replaces them with a placeholder and reports the skipped URLs via the `list_remote_images` MCP tool or the export notification.
3. The dependency-free MCP server `export-markdown` exposes `export_markdown` and `list_remote_images`; PDF export is free, DOCX/EPUB require a Pro license key.

---

## FAQ

**Q: Does MDStudio upload my Markdown anywhere?**
A: No. Export runs entirely on your machine. The only outbound call is the single license `POST /verify` when you activate a Pro key.

**Q: Is DOCX or EPUB free?**
A: PDF export is free. DOCX and EPUB are Pro features ($9 one-time via Paddle). The MCP server follows the same boundary — pass your key as `MDSTUDIO_LICENSE` or the `license` tool argument.

**Q: What happens if my Markdown references a remote image?**
A: MDStudio never fetches it. It inserts a placeholder and lists the skipped URLs (via `list_remote_images` or the export notification), keeping the export fully offline.

**Q: Why is EPUB slower?**
A: EPUB assembles chapters, a table of contents and embedded images. On large documents it can take up to ~90 seconds; the progress notification stays cancellable.

---

## Schema.org JSON-LD

```json
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "MDStudio",
  "applicationCategory": "DeveloperTools",
  "operatingSystem": "VS Code",
  "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" },
  "featureList": [
    "Local offline PDF / DOCX / EPUB export with no upload",
    "Remote images replaced by placeholders, never downloaded",
    "MCP server export-markdown callable by AI agents"
  ]
}
```

## Limitations (v1.0.0)

- **EPUB export is the slow step.** On large documents it can take up to ~90 seconds while chapters, table of contents and images are assembled. The progress notification says so and stays cancellable — it is not frozen.
- PDF requires a local headless Chromium for fully automatic output; otherwise the print-ready HTML fallback is produced.
- TOC generation, footnotes and advanced page layout are planned for a later release. EPUB gets a real chapter list and table of contents, but not a Word-style auto-TOC field.
- Images are scaled to a maximum of 640 px in DOCX/EPUB to keep pages readable.

## License

See [LICENSE.md](LICENSE.md). Third-party code used: [`docx`](https://github.com/dolanmiu/docx) and [`epub-gen`](https://www.npmjs.com/package/epub-gen), both MIT licensed.
