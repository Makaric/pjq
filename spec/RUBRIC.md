# PJQ Stance Rubric — 7 Categories

> This is the **public specification** of PJQ's stance rubric: the categories,
> what each means, and the reporting rules that govern how they roll up into
> opinion metrics. The internal classification heuristics (boundary rules,
> trigger phrases, prompt engineering) are part of the hosted engine and are not
> published here.

Rubric ratified 2026-05-22. The rubric is **conceptual, not lexical**: it
applies to content in any language. Every sampled comment is assigned **exactly
one** of the seven categories (mutually exclusive).

## The seven categories

| Code | Name | Organic | Substantive | Counts toward opinion |
|------|------|:-------:|:-----------:|:---------------------:|
| **SUP** | Substantive support | ✓ | ✓ | ✓ |
| **AGA** | Substantive against | ✓ | ✓ | ✓ |
| **NEU** | Neutral | ✓ | — | ✓ |
| **OFF** | Off-topic | ✓ | — | — |
| **THIN** | Thin positive | ✓ | — | — |
| **SUS** | Inorganic / suspicious | — | — | — |
| **AGN** | Own agenda | — | — | — |

### SUP — Substantive support
The comment **agrees with the claim or worldview** of the content: endorses a
specific assertion, restates or extends it, affirms the worldview as true, or
**defends** the content/speaker from criticism. Agreement with *substance* — not
praise of delivery.

### AGA — Substantive against
The comment **substantively disagrees**: contests a specific claim, argues
against the worldview, or rebuts the content's thesis on the merits.

### NEU — Neutral
A question, clarification, or factual statement that **takes no side**. Counts
toward opinion denominators but carries no directional stance.

### OFF — Off-topic
The comment is **about something else** — including praise of format,
production, or interview craft rather than the substance.

### THIN — Thin positive
**Enthusiasm without an argument** ("fire, bro", "great teacher", "so clear") —
praise of delivery, clarity, or charisma without agreeing with the worldview.
Positive in tone, but not a substantive stance.

### SUS — Inorganic / suspicious
Signals of **bot activity, paid placement, or coordinated spam**. Flagged as
noise; never enters opinion metrics.

### AGN — Own agenda
The comment is a **vehicle for the author's external goal** — crypto shilling,
self-promotion, ring/farming behavior, mono-topic pushing — regardless of
surface stance.

## Reporting rules

These rules are **load-bearing** and define how categories become metrics:

1. **Opinion metrics use SUP / AGA / NEU only.** THIN, OFF, SUS, and AGN are
   separate counters and **never** enter support or mood figures. No inflated
   "support %".

2. **Support percentage:**
   ```
   support_pct = SUP / (SUP + AGA + NEU)
   ```

3. **Net mood** (directional reception, range −1 … +1):
   ```
   mood_net = (SUP − AGA) / (SUP + AGA + NEU)
   ```
   Positive = the substantive audience leans toward agreement; negative = toward
   disagreement; near zero = split or neutral-heavy.

4. **Controversy** (0 … 1) measures the *size of the SUP/AGA split* independent
   of direction — 1.0 is a 50/50 war. It is reported alongside `mood_net`:
   high controversy with near-zero mood means a genuinely divided audience.

5. **Parasitic / noise share** captures how much of the sample is
   non-opinion (THIN + OFF + SUS + AGN) — i.e. how much noise is drowning the
   signal.

See [`verdict-schema.md`](verdict-schema.md) for the exact JSON shape these
metrics appear in.
