# Changelog

All notable changes to RegexForge are documented here.

## [1.0.0] — 2026-12-01

### Added
- **Zero-key playground**: real-time regex test with match highlighting, positions, capture groups, named groups, and replacement preview. Works offline, no key required.
- **Error detection**: invalid regex messages + catastrophic backtracking heuristics (nested quantifiers, wildcard chains).
- **Flavor conversion**: JS → Python / Go / Rust (named groups and flags mapped).
- **AI explain / generate (Pro)**: explain a regex or generate one from a description using your own API key (OpenAI / Claude / Gemini compatible, custom base URL supported).
- **MCP server**: local stdio server exposing `test_regex`, `match_regex`, `explain_regex`, `generate_regex` for Claude Desktop / Cursor / any MCP client.
- **Pro license**: $9 one-time via Paddle checkout, verified through the shared LxStudio license Worker (`rg-` prefix).
- **Settings**: `regexforge.aiProvider`, `regexforge.aiApiKey`, `regexforge.aiBaseUrl`, `regexforge.buyoutLink`, `regexforge.verifyEndpoint`.

### Security
- Zero telemetry, zero accounts, zero cloud. Regex and test text only leave the machine to the user-configured AI provider.
