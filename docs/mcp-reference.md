# PJQ MCP Reference

PJQ speaks the [Model Context Protocol](https://modelcontextprotocol.io), so an
AI agent (Claude Desktop, or any MCP-capable client) can request analyses and
read verdicts directly inside a conversation.

**Availability:** The hosted PJQ service is offline while it is being reworked.
The endpoint below is not available for live connections right now.

**Endpoint:** `https://pjq.life/mcp/` (Streamable HTTP, as declared in
[`server.json`](../server.json))

The MCP transport shares the [REST API](api-reference.md) credit model:
read-only tools cost no credits; a fresh analysis costs one credit.

## Connecting after the service returns

Configure a Streamable HTTP MCP client with the endpoint above. The manifest
requires the `Authorization: Bearer <your_api_key>` header. Obtain your key
from the PJQ Cabinet once it is available again. The client starts with the
standard MCP `initialize` handshake.

## Tools

### `videos_list`
List the videos in the canon. No parameters.
Returns: `id`, `external_id`, `title`, `channel_name`, `domain`,
`source_tier`, `first_seen`.

### `video_verdict`
Latest verdict snapshot for a YouTube video.

| param | type | notes |
|-------|------|-------|
| `video_id` | string | the 11-char YouTube video id |

Returns the verdict row: `n_sampled`, per-category counts and percentages,
`mood_net` (−1…+1), `support_pct`, QA stats, `classifier_model`,
`rubric_version`. See [`../spec/verdict-schema.md`](../spec/verdict-schema.md).

### `video_history`
All snapshots for a video over time (oldest → newest). Useful for tracking how
reception (`mood`) evolves.

| param | type | notes |
|-------|------|-------|
| `video_id` | string | 11-char YouTube video id |

### `video_exemplars`
Representative quotes from the latest snapshot. This is the **only** place where
comment text is exposed — and only as a curated, illustrative set.

| param | type | notes |
|-------|------|-------|
| `video_id` | string | 11-char YouTube video id |
| `stance` | string \| null | optional filter: `SUP` `AGA` `NEU` `OFF` `THIN` `SUS` `AGN` |

### `mood_matrix`
Aggregate mood view with optional filters; returns the most recent snapshots
with computed `mood_net` and `support_pct`.

| param | type | default | notes |
|-------|------|---------|-------|
| `domain` | string \| null | `null` | one of: `POL ECON BIZ TECH EDU ENV SOC MED TRV ENT LIFE unassigned` |
| `tier` | string \| null | `null` | `official` `semi_official` `independent` `unassigned` |
| `limit` | integer | `50` | number of snapshots |

### `controversial_videos`
The most controversial videos — high SUP/AGA split (0…1). Distinct from
`mood_net` (direction): controversy measures the *size* of the split, where 1.0
is a 50/50 war.

| param | type | default | notes |
|-------|------|---------|-------|
| `limit` | integer | `5` | 1…20 |
| `days` | integer | `30` | max verdict age in days |

### `video_classify`
Run the full pipeline on a URL → a fresh verdict. **Costs 1 credit.**

| param | type | default | notes |
|-------|------|---------|-------|
| `url` | string | — | content URL |
| `qa` | boolean | `true` | set `false` to skip QA escalation (faster, no QA metrics) |

This is a heavy, long-running operation. On the public server, synchronous
classify over MCP may be disabled for capacity reasons (a job-queue worker is
the supported path for fresh runs).

## Privacy

Aside from `video_exemplars` (curated quotes), no tool returns raw comment text.
Everything else is aggregates and percentages, per PJQ's privacy policy.
