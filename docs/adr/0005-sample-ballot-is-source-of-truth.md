# 5. The sample ballot is the source of truth for ballot content

Date: 2026-10-29

## Status

Accepted

## Context

The Franklin County Board of Elections publishes two relevant things:

- **Certified candidate lists**, covering every contest in the county.
- **Sample ballots**, one per ballot style, each showing exactly what a given voter will
  see.

Only the sample ballot shows which contests apply to one precinct, in the order they're
printed, with their exact wording. Third-party sites paraphrase office names and party
labels: one candidate shown as "Independent" elsewhere is printed as "Other-party
candidate."

The site exists so a voter can recognize what's in front of them in the booth.

## Decision

The official sample ballot is the source of truth for which races and issues are on the
ballot, their order, and their wording, including candidate names and labels. The Board's
certified lists are a secondary source, used to cover the rest of the county.

The sample ballot itself is not committed to the repository: it prints the precinct and
ballot style, which count as personal information.

## Consequences

- What the site shows matches what the voter sees in the booth.
- Names keyed off the ballot (ADR-0004) use the ballot's exact spelling.
- Each new election, or each new precinct, needs its sample ballot obtained and checked by
  hand.
- Because the PDF isn't committed, verifying the data later means fetching the sample
  ballot again.
