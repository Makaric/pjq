# Verdict Schema

A **verdict** is one snapshot of how an audience received a piece of content. It
is the core output of PJQ, returned by the REST API and the MCP tools. This
document describes the public shape; field names match what the API returns.

## Shape

```jsonc
{
  "video_url":   "https://youtube.com/watch?v=...",
  "channel_name": "string",
  "domain":       "POL",            // one of the 11 domain codes (see domains.yaml)
  "source_tier":  "independent",    // official | semi_official | independent | unassigned
  "snapshot_at":  "2026-06-05T04:30:30",  // ISO-8601, when the measurement was taken
  "n_sampled":    297,              // number of comments classified in this snapshot

  // --- stance distribution, percentages over all 7 categories (sum ≈ 100) ---
  "pct_sup":  36.7,
  "pct_aga":  22.6,
  "pct_neu":  11.1,
  "pct_off":  11.4,
  "pct_thin": 17.5,
  "pct_sus":   0.3,
  "pct_agn":   0.3,

  // --- derived opinion metrics (computed from SUP/AGA/NEU only) ---
  "support_pct":  52.2,   // SUP / (SUP + AGA + NEU), as a percentage
  "mood_net":      0.201, // (SUP - AGA) / (SUP + AGA + NEU),  range -1 … +1
  "controversy":   0.452, // size of the SUP/AGA split, range 0 … 1 (1.0 = 50/50)

  // --- representative quotes (NOT raw comment dumps) ---
  "exemplars": [
    { "category": "SUP", "text": "…", "lang": "en" }
    // a small, curated set per category
  ]
}
```

## Field notes

- **Percentages** (`pct_*`) are over the full 7-category classification and sum
  to ~100. They are the raw distribution.
- **Derived metrics** (`support_pct`, `mood_net`) deliberately use only the
  organic-substantive subset **SUP + AGA + NEU** as the denominator, per the
  [rubric reporting rules](RUBRIC.md#reporting-rules). THIN / OFF / SUS / AGN
  never enter these.
- **`controversy`** is reported independently of direction: read it together
  with `mood_net`. High controversy + near-zero mood = a genuinely split
  audience, not a calm one.
- **`exemplars`** are a small set of representative quotes chosen to illustrate
  each stance. PJQ **never** returns the raw text of all sampled comments —
  only aggregates and these curated examples, per the privacy policy.
- A single piece of content can have **multiple verdicts over time** (re-runs at
  different `snapshot_at`), letting you watch reception evolve.

## Domains and tiers

- `domain` is one of the 11 content-domain codes in [`domains.yaml`](domains.yaml).
  It is assigned by **content**, not by channel.
- `source_tier` classifies the source: `official`, `semi_official`,
  `independent`, or `unassigned`.
