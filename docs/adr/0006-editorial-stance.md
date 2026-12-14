# 6. Editorial stance: facts with sources, no recommendations

Date: 2026-08-31

## Status

Accepted

## Context

The site is written by one person with their own political views. If it ranks or
recommends candidates, readers can't tell its facts apart from its author's preferences,
and the site is only useful if it's trusted. That matters most in down-ballot judicial
races, where readers have almost nothing else to compare against.

## Decision

The site presents candidates factually and evenhandedly. It records what candidates have
said, how they have voted, who has endorsed them, and who funds them.

- It does not rank, score, or recommend.
- Every substantive claim about a candidate carries a link to its source.
- Where sources conflict, the site shows the conflict rather than picking a winner.

## Consequences

- **The data model must carry sources.** A substantive field is a claim with a source URL
  attached, not a bare value. For example, endorsements can't be a plain list of strings.
- **A field can hold conflicting values** from different sources, and the types have to be
  able to represent that.
- **The UI never implies a preference.** No highlighting, "our pick," or ordering by
  anything that reads as a judgment. Candidates appear in ballot order (ADR-0005).
- **Hand entry is slower,** because every hand-entered fact needs a citation.
