# RegexForge — Store Description

## Title
**RegexForge — Regex Workbench**

## Short description (marketplace summary)
A local, key-free regex playground with live highlighting, group view, replacement preview, flavor conversion, AI explain/generate with your own key, and an MCP server entry for AI agents.

## Long description

**Stop fighting regex in browser tabs. Forge it in your editor.**

RegexForge is a regex workbench that lives where you code:

- **Zero-key playground** — test any regex against any text instantly. Matches highlight live with positions, capture groups, and named groups. Replacement preview included. Works offline, no key, no account.
- **Error detection** — invalid regex gets a clear message; catastrophic backtracking patterns are flagged before they freeze your CPU.
- **Flavor conversion** — convert a JS regex to Python / Go / Rust in one click.
- **AI explain / generate (Pro)** — with your own API key, explain what a regex does, or generate one from a plain-language description.
- **MCP server** — expose `test_regex`, `match_regex`, `explain_regex`, `generate_regex` so Claude Desktop, Cursor, or any MCP client can test and generate regex.
- **Private by design** — your regex and test text stay on your machine. The only outbound call is to the AI provider you configure.

**Your AI agent now speaks regex.**

## Why RegexForge (vs. the alternatives)

| | regex101 (browser) | AI Regex Whisperer | **RegexForge** |
|---|---|---|---|
| In-editor, key-free playground | ❌ | ❌ | ✅ |
| Local (no upload of test text) | ❌ | ❌ | ✅ |
| MCP entry for AI agents | ❌ | ❌ | ✅ |
| AI provider | — | single gateway (OpenRouter) | **your own (OpenAI/Claude/Gemini)** |
| Flavor conversion | ⚠️ | ❌ | ✅ |
| Price | free | token-based | **$9 one-time (Pro AI)** |

## Three verifiable facts

1. The RegexForge playground is completely local — no API key, no internet connection required.
2. RegexForge is the only regex tool that exposes an MCP server entry (`test_regex` / `match_regex` / `explain_regex` / `generate_regex`) so AI agents can drive it.
3. AI explain/generate supports OpenAI, Claude, and Gemini — choose your own provider, not a single gateway.

## FAQ

**Q: Do I need an API key or Pro to use RegexForge?**
A: No. The playground (test, highlight, groups, replacement, flavor conversion) works with no key, no license, no account — completely free and offline.

**Q: Which regex flavors are supported?**
A: JavaScript by default. Convert any pattern to Python, Go, or Rust with one click (named groups and flags are mapped).

**Q: How does it work with Copilot / Claude / Cursor?**
A: RegexForge ships a local MCP server. Point Claude Desktop or Cursor at `mcp/server.js` and they can test regex (`test_regex`), get matches (`match_regex`), explain a pattern (`explain_regex`), or generate one (`generate_regex`).

**Q: Which AI providers can I use?**
A: Any OpenAI-compatible, Anthropic Claude-compatible, or Google Gemini-compatible endpoint. You set the provider, the key, and optionally a custom base URL.

**Q: How much does Pro cost?**
A: $9 one-time (buyout). Free tier keeps the full playground forever; Pro unlocks AI explain/generate.

## Keywords (for search)
`regex`, `regular expression`, `regex playground`, `regex tester`, `regex generator`, `ai regex`, `mcp server`, `regex flavor`, `dev productivity`

## Suggested tags
`Programming`, `AI`, `MCP`, `Productivity`
