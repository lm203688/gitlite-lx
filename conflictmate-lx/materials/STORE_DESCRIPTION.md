# ConflictMate — Store Description

## Title
**ConflictMate — Git Conflict AI Assistant**

## Short description (marketplace summary)
Resolve Git merge conflicts faster: structured conflict view, one-click ours/theirs/both, AI suggestions with your own key, and an MCP server entry for AI agents.

## Long description

**Stop staring at conflict markers. Start resolving them.**

ConflictMate turns Git's cryptic `<<<<<<<` / `=======` / `>>>>>>>` blocks into a clear, structured view — and gives you the tools to act:

- **Detect every conflict** in your merged files, with line ranges for each block.
- **Resolve in one click** — take *ours*, *theirs*, or *both*. Works with no key, no account, no cloud.
- **AI suggestions (Pro)** — with your own API key, ConflictMate recommends a resolution strategy and explains what changed on each side.
- **MCP server** — expose `list_conflicts`, `read_conflict`, `suggest_resolution`, and `apply_resolution` so Claude Desktop, Cursor, or any MCP client can drive conflict resolution.
- **Private by design** — your code stays on your machine. The only outbound call is to the AI provider you configure.

**Conflicts, explained before you resolve them.**

## Why ConflictMate (vs. the alternatives)

| | VS Code built-in | GitLens Pro | Git Brain | **ConflictMate** |
|---|---|---|---|---|
| Structured conflict view | ⚠️ basic | ✅ | ✅ | ✅ |
| One-click ours/theirs/both | ❌ | ✅ | ⚠️ | ✅ |
| AI suggestion with **your own key** | ❌ | ❌ (Pro sub) | ❌ | ✅ |
| MCP server entry | ❌ | ❌ | ✅ | ✅ |
| AI resolution **free-tier accessible** | — | ❌ | ❌ | ✅ (view+resolve free) |
| Price | free | subscription | free/paid | **$9 one-time** |

## Three verifiable facts

1. ConflictMate parses Git conflict markers entirely locally — no file content leaves your machine.
2. The only outbound call is to the AI provider you configure (OpenAI / Anthropic / Gemini compatible), using your own API key.
3. ConflictMate exposes a local MCP server with `list_conflicts`, `read_conflict`, `suggest_resolution`, and `apply_resolution` — a first-class entry for AI agents.

## FAQ

**Q: Do I need an API key or Pro to use ConflictMate?**
A: No. Conflict detection and one-click resolution (ours / theirs / both) work with no key, no license, no account — completely free.

**Q: Is my code uploaded anywhere?**
A: No. ConflictMate runs locally. Your code and conflicts never leave your machine except to the AI provider you configure when you request an AI suggestion (Pro).

**Q: Which AI providers are supported?**
A: Any OpenAI-compatible, Anthropic Claude-compatible, or Google Gemini-compatible endpoint. You set the provider, the key, and optionally a custom base URL.

**Q: Does it work with my AI assistant (Claude / Cursor)?**
A: Yes. ConflictMate ships a local MCP server. Point Claude Desktop or Cursor at `mcp/server.js` and they can list conflicts, read a block, get an AI recommendation, and apply a resolution.

**Q: How much does Pro cost?**
A: $9 one-time (buyout). Free tier keeps conflict detection and one-click resolution forever.

## Keywords (for search)
`git conflict`, `merge conflict`, `resolve conflict`, `conflict resolver`, `git merge`, `mcp server`, `ai assistant`, `git tools`, `code review`, `conflict markers`

## Suggested tags
`SCM`, `AI`, `MCP`, `Git`, `Productivity`
