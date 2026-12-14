# 2. Build-time static pipeline, no server or database

Date: 2026-08-31

## Status

Accepted

## Context

The site shows candidate and ballot data. That data changes on the order of days and
weeks, never per request. There are no user accounts and no writes from visitors.

A conventional web app (an API server plus a database) would have to be operated,
secured, and paid for around the clock, to serve data that barely changes.

## Decision

Build the site as a pipeline that runs at build time, not as a running service:

1. Node scripts fetch from public sources and write JSON.
2. The site is built from that JSON as static files.
3. A scheduled job re-runs the pipeline and redeploys.

The output is served from static hosting. No Express (or other server framework), no
database, and no API layer are introduced without first discussing it.

## Consequences

- There is no server to operate or keep secure, and hosting is cheap.
- Data is only as fresh as the last pipeline run. That's acceptable given how slowly it
  changes.
- Anything that needs a secret (API keys) or is rate-limited has to happen at build time,
  never in the visitor's browser.
- Others can reuse the data from static JSON files at predictable URLs (for example
  `/data/oh/franklin/2026-11-03.json`), which act as a read-only API.
- A real database and API server come back on the table only if static files stop being
  enough, for example for cross-county search or data that changes faster than rebuilds.
  Revisit after the pipeline step of the roadmap, not before.
