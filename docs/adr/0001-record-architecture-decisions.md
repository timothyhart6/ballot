# 1. Record architecture decisions

Date: 2026-12-14

## Status

Accepted

## Context

Decisions about this project's architecture were recorded only as prose in `CLAUDE.md`,
mixed in with instructions, status notes, and the roadmap. That prose says what was
decided but rarely why, or what was given up, and editing it in place loses the history
when a decision changes.

The project is developed in vertical slices using the QRSPI workflow (Questions, Research,
Structure, Plan, Implement). The Structure phase is where design decisions are settled
before any code is written.

## Decision

Record each significant, hard-to-reverse decision as an Architecture Decision Record in
`docs/adr/`, in Michael Nygard's format: Title, Date, Status, Context, Decision,
Consequences.

- Files are numbered in order: `NNNN-short-title.md`.
- An accepted ADR is not edited, apart from its Status line. When a decision changes, a new
  ADR supersedes it, and the old one's status becomes "Superseded by ADR-NNNN."
- New ADRs are drafted during a slice's Structure phase and accepted by Tim before that
  slice is planned or implemented.
- `CLAUDE.md` keeps a one-line summary of each decision that affects day-to-day work and
  links to the ADR for the reasoning.

## Consequences

- The reasons behind a decision survive after the decision changes.
- Design disagreements get settled in writing before code exists, when they're cheap.
- Some overhead: a decision big enough for an ADR costs a short document and a review.
  Most slices won't need one.
- `CLAUDE.md` gets shorter, but has to stay in step with the ADRs it summarizes.
