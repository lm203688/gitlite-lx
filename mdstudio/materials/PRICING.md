# MDStudio — Pricing & Monetisation Model

> Internal work document (stage 2 deliverable). Product-facing copy is English.

## Model

**Freemium, one-time buyout. No subscription, no ads.**

| Tier | Price | Includes |
|---|---|---|
| **Free** | $0 | PDF export, editor commands, shortcuts, context menu, MCP PDF export, offline/local processing |
| **Pro** | **$9 USD one-time** | DOCX + EPUB export (extension and MCP), license activation |

The buyout is priced against a *single* conversion (Markdown → Word / e-reader
document), so $9 is a light, frictionless purchase for a developer audience that
is price-sensitive. There is no recurring charge, which is the main complaint
about competing paid exporters.

## Free / Pro boundary

- **Free = a complete, useful product.** PDF export covers the largest single use
  case (review, submission, print). Free users can run the MCP server for PDF and
  every free-tier local export path — nothing is silently broken.
- **Pro = the two formats only the incumbents lack.** DOCX and EPUB are the
  differentiating rows; gating them is gating the gap, not a core loop.
- **MCP follows the extension boundary exactly.** PDF export is free; DOCX/EPUB
  through MCP need the same Pro license key (one line in the MCP config). An AI
  client cannot bypass the wall by calling the server directly.
- **Never gate:** local/offline processing, image embedding, CJK rendering, and
  PDF export in either channel. Those are trust features and must stay free.

## Where the money goes

Paddle Billing is merchant of record:

1. `mdstudio.buyoutLink` points at the shared LxStudio checkout page with the
   MDStudio price ID.
2. On purchase, the shared license Worker's webhook mints a license key and
   stores it in KV (`plan: lifetime`, `status: active`).
3. The extension verifies the key with one `POST /verify` and stores it in VS
   Code global state (`mdstudio_pro`, `mdstudio_license`).

**Paddle product built (2026-12-07):** the buyout link now carries the real
price `pri_01m95tqtnft5s6wdh0ahhbd6ye` ($9.00 one-time) in both `mdstudio.buyoutLink`
and `package.json`. **Still to deploy:** the Worker-side `mdst` branch +
`PLAN_MDSTUDIO_LIFETIME_PRICE` env, the same way as the existing `mw` / `rg`
branches.

## Phase 2 pricing hooks (not shipped)

| Feature | Planned tier | Note |
|---|---|---|
| Template library (report / book / resume) | Pro | Pure local assets — no marginal cost |
| Batch export | Pro | CPU-only |
| AI polish / summary | Pro | **BYO-key only** — the user's own OpenAI/Claude/Gemini key, direct calls, never via an LxStudio server |

AI polish keeps the user's key: it is a zero-compliance-networking feature and
therefore not metered by us.

## Risks

- **Buyout-only** means no recurring revenue; the $9 price must be defended by
  quality, not by a price hike, since raising a buyout price hurts existing
  buyers' trust.
- Thunder Client's 2.3★ is the cautionary tale for a Pro-walled developer tool —
  the free tier here is deliberately generous.
