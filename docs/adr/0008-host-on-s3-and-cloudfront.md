# 8. Host on S3 and CloudFront, managed with Terraform

Date: 2026-12-14

## Status

Accepted

## Context

The site is static files (ADR-0002) and needs a public host. Requirements, in order:
cheapest, a safe worst case if traffic spikes or someone abuses the URL, and room to add a
database-backed API later. AWS is only the host here; learning AWS is not a goal.

Options considered:

- **GitHub Pages:** free for a public repo, never bills, and needs only one workflow
  file. But an API added later would live on a different origin (CORS, cross-origin
  auth), with hosting split between GitHub and AWS.
- **Cloudflare Pages:** free with unlimited bandwidth, but a third platform to manage.
- **Amplify Hosting:** free tier is time-limited; billed per GB after it.
- **S3 static website alone:** no HTTPS, and the bucket must be public.
- **S3 + CloudFront on pay-as-you-go:** likely $0, but billing above the free tier is
  uncapped.
- **S3 + CloudFront on the flat-rate Free plan:** $0 a month with no overage charges
  (traffic above about 1M requests a month is served more slowly, not billed). Includes
  WAF and DDoS protection. Confirmed available on Tim's account on 2026-12-14.

A database is plausible later (user accounts, stored data). It would sit behind an API in
AWS whichever host serves the static files, but with CloudFront the API can share the
site's origin (`/api/*`), avoiding CORS and simplifying cookie-based auth.

## Decision

- Serve the site from a **private S3 bucket** (Block Public Access on) through
  **CloudFront**, using **Origin Access Control** so only the distribution can read the
  bucket. HTTPS only, with HTTP redirected; the default `*.cloudfront.net` domain for now.
- Subscribe the distribution to the **CloudFront flat-rate Free plan**.
- Define all of it in **Terraform**, in the existing AWS account, region `us-east-1`,
  with every resource tagged `project=ballot`. State lives in an S3 bucket with native
  locking (`use_lockfile`), no DynamoDB.
- **GitHub Actions deploys** the built site on merge to `main`, authenticating with
  **OIDC**: an IAM role that only this repo's `main` branch can assume, allowed only to
  upload to the site bucket and invalidate the distribution. No long-lived AWS keys.

## Consequences

- $0 expected cost and a $0 worst case, as long as the distribution stays on the Free
  plan. Its limits (1 domain, 5 cache behaviors, 5 WAF rules) are ample for this site.
- More to build than GitHub Pages: a state bucket, Terraform, OAC, and an OIDC role.
- A future API and database can live in the same account, Terraform, and origin.
- The site URL is a `*.cloudfront.net` address until a custom domain is added; replacing
  the distribution changes it.
- Terraform must be installed (1.10 or later) wherever infrastructure is applied.
- S3 storage and requests are billed separately from the CloudFront plan, at fractions
  of a cent for a site this size.
