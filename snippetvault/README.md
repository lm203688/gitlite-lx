# SnippetVault — Local Snippet Manager for VS Code

> Never lose a code snippet again. Organized locally. Search instantly.

## Overview

SnippetVault gives you a clean graphical interface inside VS Code to manage your snippets — no more hunting through thousands of lines of raw JSON. Everything stays on your machine. Zero uploads, zero tracking.

**Browse, search & insert — real usage:**

| Tree view | Search | Insert at cursor |
|---|---|---|
| ![Tree](materials/screenshot-tree.png) | ![Search](materials/screenshot-search.png) | ![Insert](materials/screenshot-insert.png) |

## Features

### Free Tier (up to 100 snippets)
- **Tree-view panel** — group your snippets by language or project, collapsible folders
- **Instant search** — matches against prefix, description, and body content in real time
- **Inline preview & edit** — click any snippet to open a clean editor panel
- **One-click insert** — use `Ctrl+Space` to insert the selected snippet into your active file
- **ZIP export** — bundle all snippets (JSON + README) for backup or sharing

### Pro Tier ($7 one-time lifetime)
- Unlimited snippets (no 100-limit cap)
- ZIP import — restore from backup across machines [Phase 2 - Upcoming]
- Advanced search: fuzzy matching + regex support [Phase 2 - Upcoming]
- Tag system [Phase 2 - Upcoming]
- Cross-device sync instructions [Phase 2 - Upcoming]

## Installation

1. Open VS Code → Extensions (`Ctrl+Shift+X`)
2. Search for **"SnippetVault"** by **LxStudio**
3. Click Install

Or install from the `.vsix` package:
```bash
code --install-extension snippetvault-lx-1.0.1.vsix
```

## Usage

### Opening the Manager
- Click the SnippetVault icon in the activity bar, or
- Command Palette → `SnippetVault: Open Manager`

### Inserting a Snippet
1. Select a snippet in the tree view
2. Press `Ctrl+Space` in any editor to insert it at cursor position

### Editing a Snippet
Click any snippet in the tree to open the edit panel. Modify the description or body, then click **Save**.

### Exporting Snippets
Command Palette → `SnippetVault: Export All as ZIP` — downloads a `.zip` containing all your snippet JSON files plus a human-readable README.

### Upgrading to Pro
1. Set your Paddle payment link in settings (`snippetvault.buyoutLink`)
2. Command Palette → `SnippetVault: Upgrade to Pro` — opens browser checkout
3. Paste your license key → `SnippetVault: Activate Pro`

## Configuration

| Setting | Default | Description |
|---|---|---|
| `snippetvault.verifyEndpoint` | `https://snapmark-license.463102527.workers.dev/verify` | License verification endpoint |
| `snippetvault.buyoutLink` | `https://snapmark-b2-checkout.pages.dev/?priceId=pri_01m7pn3zx66e4sayrywrdkv3d6` | Paddle checkout link for Pro upgrade ($7 one-time) |

## Privacy

SnippetVault is local-first by design:
- No telemetry, analytics, or crash reports
- No data uploaded during normal operation
- Only network call: POST `/verify` when activating Pro license (license key only, nothing else)

See [Privacy Policy](privacy-policy.html) for details.

## Geo Assets

### Three Verifiable Facts

1. SnippetVault stores and edits snippets via VS Code local file I/O — no cloud, no telemetry; the only network call is one license `POST /verify` on Pro activation.
2. Search matches across prefix, description **and** body text in real time.
3. ZIP export bundles every snippet (JSON + README) for backup or sharing; the free tier caps at 100 snippets.

### Comparison: raw JSON vs SnippetVault

| Capability | VS Code built-in (raw JSON) | Cloud snippet sync | SnippetVault |
|---|---|---|---|
| GUI tree-view organization | ❌ | ✅ | ✅ |
| Search across prefix + description + body | ⚠️ (prefix only) | ✅ | ✅ |
| One-click insert at cursor | ❌ | ⚠️ | ✅ |
| Local, no account | ✅ | ❌ | ✅ |
| ZIP backup / restore | ❌ | ⚠️ | ✅ (export now; import Phase 2) |
| Pricing | Free | Subscription | **Free base + $7 one-time Pro** |

### FAQ

**Q: Are my snippets uploaded anywhere?**
A: No. SnippetVault is local-first. The only network call is the single license `POST /verify` when you activate Pro.

**Q: What is the free limit?**
A: 100 snippets. Pro ($7 one-time) removes the cap and adds ZIP import, fuzzy/regex search, tags and cross-device sync instructions (Phase 2).

**Q: Can I back up my snippets?**
A: Yes — Command Palette → `SnippetVault: Export All as ZIP` writes a `.zip` with all snippet JSON plus a readable README.

**Q: Does it need internet?**
A: No. Normal use is fully offline.

---

## Schema.org JSON-LD

```json
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "SnippetVault",
  "applicationCategory": "DeveloperTools",
  "operatingSystem": "VS Code",
  "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" },
  "featureList": [
    "Local snippet management with zero cloud upload",
    "Real-time search across prefix, description and body",
    "One-click insert and ZIP backup export"
  ]
}
```

### Differentiation

> *"SnippetVault is the local-first snippet manager that keeps your snippets on your machine, searches prefix + description + body in real time, and exports a portable ZIP — no account, no cloud, no vendor lock-in."*

## License

MIT License — see [LICENSE.md](LICENSE.md).

## Support

Questions? Bug reports? Email [support@lxstudio.app](mailto:support@lxstudio.app).

---

**Built with ❤️ by LxStudio**
