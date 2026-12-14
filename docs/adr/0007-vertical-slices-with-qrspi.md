# 7. Vertical slices with QRSPI, replacing layer-by-layer TDD

Date: 2026-12-14

## Status

Accepted

## Context

Besides producing a voter guide, this project is how Tim is learning to develop with AI:
specifically, which methods let AI-assisted development move quickly while still
producing quality code.

Until now the project was built strictly test-first (one failing test, then the code to
pass it, one cycle per turn), and layer by layer: data model first, then React, then
layout, then deployment, then the pipeline.

Tim learned about the QRSPI approach (Questions, Research, Structure, Plan, Implement) and
expects it to be faster than strict TDD while being just as resilient: design gets
settled and reviewed before code is written, rather than emerging one test at a time.
Architecture Decision Records (ADR-0001) were adopted at the same time, for the same
reason. Vertical slices go with both: each slice is a natural unit to take through QRSPI.

This is a trial of these methods in place of TDD, not a verdict against TDD.

## Decision

- **Build in vertical slices.** Each slice is a thin piece of working functionality that
  runs end to end (data, logic, UI, and deployment), and ends working and deployed. The
  first slice is the thinnest one that works in production. Later slices add depth.
- **Take each slice through QRSPI:** Questions, Research, Structure, Plan, Implement,
  with Tim reviewing the end of each phase. Hard-to-reverse decisions get an ADR during
  Structure (ADR-0001).
- **Write tests alongside the code** instead of strictly first. After writing tests,
  Claude lists in plain text what each one checks, so Tim can change them before the
  step is committed.
- The workflow lives in the shared file `claude-config/qrspi-workflow.md`, replacing
  `tdd-workflow.md` for this project.

## Consequences

- Something is live early, and integration problems surface in the first slice instead
  of the last step.
- Each slice touches several layers at once, so more new concepts arrive together. The
  Plan phase has to keep steps small enough to explain line by line.
- Without test-first discipline, a test can be written that never fails. The plain-text
  test list is Tim's check on what's actually being tested.
- The green bar is unchanged: `npm run check` (type check and tests) must pass at every
  step.
- Because this is a trial, it should be judged after a few slices: is it faster, and is
  the code still as solid? If not, a new ADR supersedes this one.
