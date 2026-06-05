# Verdict Anatomy

A Seismograph verdict is not limited to a flat counter of "good and bad" comments. The final result is broken down into three global metrics and a deep-dive categorization.

## Global Indexes

Each analyzed video receives three aggregated scores:

1. **Mood.** Reflects the balance between support for the author's arguments and direct criticism. A high Mood score indicates audience solidarity with the content. A low score indicates prevailing disagreement.
2. **Controversy (Polarization).** Indicates the heat of the discussion. A polarizing video (e.g., sharp political commentary) might have high controversy when the audience splits into two irreconcilable camps actively arguing in the replies.
3. **Parasitic Load.** Represents the percentage of informational garbage in the comments. This aggregates spam, phishing, advertising, meaningless emojis, and calls to subscribe. The higher the Parasitic index, the lower the actual value of the comment section.

## Stance Distribution

The foundation of these indexes is the classification of each comment into one of **7 categories**. The algorithm determines not the sentiment of the words (words can be polite while the meaning is destructive), but the stance of the commenter.

Categories are strictly mutually exclusive: one comment = one category.

A detailed description of each of the 7 categories, along with examples, can be found in the Rubric section.

## The Mood-Net Main Index

The core metric of PJQ is **Mood-Net**, calculated exclusively from the substantive opinion pool (`SUP`, `AGA`, `NEU`). 
* **Formula:** `Mood-Net = (SUP - AGA) / (SUP + AGA + NEU)`
* The index ranges from `-1.0` (absolute rejection) to `+1.0` (absolute agreement).
* `THIN`, `OFF`, `SUS`, and `AGN` are completely excluded from this calculation. They are tracked as raw counters only. Including meaningless positivity (`THIN`) would artificially inflate the support score, corrupting the true signal.