# 4. Hand-curated candidate ID crosswalk

Date: 2026-12-03

## Status

Accepted

## Context

Every data source has its own ID for the same person: Joyce Beatty is `B001281` in
Bioguide and Congress.gov, `H2OH03125` at the FEC, and `Q976417` in Wikidata. Before data
from different sources can be merged onto a candidate, the candidate needs a set of IDs,
one per source.

IDs outlast any one election: a candidate keeps their FEC ID across cycles. The ballot
file, by contrast, is replaced each election.

Looking IDs up live would need API keys and run into rate limits.

## Decision

- Keep a hand-curated crosswalk in `src/data/candidate-ids.ts`, separate from the
  per-election ballot file. Every ID in it is verified by hand.
- Key it by the candidate's name exactly as printed on the ballot.
- `attachIds` merges the crosswalk into candidates at build time. IDs are never looked up
  in the visitor's browser.
- A data test (`unmatchedNames`) fails if a crosswalk name matches no one on the ballot,
  which catches typos and stale entries.
- Each source's ID is optional, and is added when a slice first uses that source.

## Consequences

- IDs are trustworthy, because a person checked each one.
- Hand entry doesn't scale. Later, the pipeline should generate most IDs by matching on
  race (state + district + office) rather than name. The crosswalk then shrinks to the
  exceptions a program can't settle, and always takes precedence over generated IDs
  (ADR-0003).
- Name keys break when two candidates on one ballot share a name. The fix is a stable
  person ID of our own, with the crosswalk keyed by that. It's deferred until it's needed.
