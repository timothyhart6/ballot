# 3. Two tiers of candidate data

Date: 2026-08-31

## Status

Accepted

## Context

Some candidate data can be fetched from public sources: campaign finance, and voting
records for incumbents. Other data can't be: endorsements come from press releases, union
sites, and newspaper editorials, and no API publishes them anywhere. They have to be
entered by hand.

A pipeline that rebuilds candidate records from fetched data would silently destroy
anything entered by hand.

## Decision

Store candidate data in two separate tiers and merge them at build time:

- **Automated:** fetched from public sources, and safe to regenerate on every run.
- **Hand-curated:** entered and verified by hand.

A pipeline run must never overwrite hand-curated data. Where both tiers cover the same
field, the hand-curated value takes precedence.

## Consequences

- Hand-entered work is safe from pipeline runs.
- Every field needs a known home in one tier or the other, and merges have to be designed
  rather than improvised.
- A merge step sits between the sources and the site, and it needs tests.
- The candidate ID crosswalk (ADR-0004) is one application of this split.
