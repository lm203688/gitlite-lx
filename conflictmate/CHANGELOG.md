# Changelog

All notable changes to ConflictMate are documented here.

## [1.0.0] — 2026-12-01

### Added
- **Conflict detection**: parse Git conflict markers (`<<<<<<<` / `=======` / `>>>>>>>`) into a structured view with line ranges.
- **One-click resolution**: take ours / theirs / both for any conflict block; file updated and re-scanned instantly. Free tier.
- **AI suggestions (Pro)**: recommend a resolution strategy and explain each conflict using your own API key (OpenAI / Claude / Gemini compatible, custom base URL supported).
- **MCP server**: local stdio server exposing `list_conflicts`, `read_conflict`, `suggest_resolution`, `apply_resolution` for Claude Desktop / Cursor / any MCP client.
- **Pro license**: $9 one-time via Paddle checkout, verified through the shared LxStudio license Worker.
- **Settings**: `conflictmate.aiProvider`, `conflictmate.aiApiKey`, `conflictmate.aiBaseUrl`, `conflictmate.buyoutLink`, `conflictmate.verifyEndpoint`.

### Security
- Zero telemetry, zero accounts, zero cloud. Content only leaves the machine to the user-configured AI provider.
