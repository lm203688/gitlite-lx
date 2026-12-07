# MDStudio — Screenshot Guide

Three screenshots ship in `assets/screenshots/`. They are **generated mockups**
(bundled fonts, no external assets) so the listing builds without a designer.
All on-screen text is English.

| File | Shows | Why |
|---|---|---|
| `screenshot-01-export-menu.png` | Right-click context menu with the three exports | Shows the three formats side by side |
| `screenshot-02-docx-result.png` | Editor + "DOCX saved" notification with the file path | Pro feature + local output |
| `screenshot-03-mcp-tools.png` | MCP tools list (`export_markdown`, `list_remote_images`) | The platform-AI differentiator |

## Marketplace rules

- Up to 10 screenshots, order matters: first one is the hero.
- Recommended 1280 × 720 px, PNG or JPG.
- Text must be legible at ~40% zoom — keep large UI and short strings.
- No screenshots of other people's private files: these mockups use
  generic content (`README.md`, sample tables), not real user documents.

## Regenerating

The mockups are drawn with the bundled Python/Pillow toolchain:

```
python materials/gen_screenshots.py
```

The generator is deterministic: same inputs, same pixels. Re-run it after a UI
restyle so the listing stays accurate.

## When to replace with real captures

Capture real editor screenshots once the extension is published, when:

1. The Pro price ID is real (the notification text mentions the product name).
2. The UI has been through the UX gate, so a screenshot cannot go stale.

Until then the mockups above are honest: they show the shipped UI structure,
not a live session.
