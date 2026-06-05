# PJQ REST API Reference

Base URL: `https://pjq.life/api/v1`

This documents the **public** API surface of PJQ. Administrative and internal
endpoints are not listed.

## Authentication

Authenticated endpoints use a **Bearer API key**, obtained from the **Cabinet**
section on [pjq.life](https://pjq.life):

```
Authorization: Bearer <your_api_key>
```

Unauthenticated requests to protected endpoints return `401` with
`{"detail": "missing_bearer_token"}`.

## Credits

- **Read-only** endpoints cost **0 credits**.
- A full **analysis** (`/classify`) costs **1 credit**.
- Credits are prepaid; billing is crypto-only (USDT and native assets across
  Solana, Ethereum, BNB Chain, and Polygon rails). See the Cabinet for current
  token packages.

## Endpoints

### `POST /classify`
Run a full analysis on a content URL. **Auth required. Costs 1 credit.**

```jsonc
// request
{ "url": "https://youtube.com/watch?v=..." }
```

Returns a [verdict](../spec/verdict-schema.md). Analysis is heavy (comment
sampling + per-comment classification + QA), so a single run can take a while on
content with hundreds of comments.

### `GET /stats`
Platform-wide totals. **Public, no auth.**

```jsonc
{
  "total_verdicts": 210,
  "total_videos":   169,
  "total_domains":  11,
  "avg_n_sampled":  185.6,
  "latest_at":      "2026-06-05T04:30:30"
}
```

### `GET /featured`
The public showcase: top verdicts selected **automatically** by the open ranking
formula (see [`spec/FEATURED.md`](../spec/FEATURED.md)). No manual curation, no
`is_featured` flag. Returns an array of [verdicts](../spec/verdict-schema.md).

### `GET /me`
Your account: remaining credits, plan/tier, key metadata. **Auth required.**

### `GET /me/videos`
The verdicts you have generated. **Auth required.**

### `GET /dashboard/categories`
Aggregated stance/category breakdown that powers the dashboard views.
**Auth required.**

## Privacy

Raw comment texts are **never** returned. Responses contain aggregates,
percentages, and a small set of curated exemplars only — in compliance with
PJQ's privacy policy.

## See also

- [`mcp-reference.md`](mcp-reference.md) — the same core over the Model Context
  Protocol, for AI agents.
- [`../spec/verdict-schema.md`](../spec/verdict-schema.md) — the verdict output
  shape.
