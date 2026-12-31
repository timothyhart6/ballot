# Ballot

A personal voter guide for one specific ballot: Franklin County, Ohio, general election
of November 3, 2026. It exists so its author can walk into the booth informed, especially
about the down-ballot judicial races where almost no public information exists.

## Working with Tim

This matters more than the technical notes below.

Tim has five years of professional Java backend experience and is **new to TypeScript**.
He is learning the language through this project, deliberately. That shapes how to work:

- **Explain what the code does.** Not a summary after the fact — walk through the actual
  lines when introducing something new. He has said explicitly that he wants to understand
  every line, not accumulate code he can't reason about.
- **Small increments.** Add one concept at a time. Do not scaffold three files ahead
  because it seems efficient; it defeats the purpose of the exercise.
- **Ask before building something large.** Confirm the approach before generating a lot
  of code. He wants to be involved in decisions, not handed finished work.
- **Lean on the Java analogy, and flag where it breaks.** He knows types, generics, and
  data modeling. What's new is structural typing, runtime erasure, `null` vs `undefined`,
  and unions replacing inheritance.

Concepts already covered (build on these; don't re-explain from scratch):
- Basic type annotations, `tsconfig.json` options, types erased at compile time, and why
  ESM imports need a `.js` extension.
- String literal unions as enum-like types (`"Democratic" | "Republican"`), and
  `T | null` vs an optional `field?: T` — why a required `| null` forces an explicit answer.
- Structural typing, and the excess property check on object literals.
- `export` vs file-private, `import { x }`, and type-only imports (`import type`,
  `type X` inside an import) being erased.
- Top-level functions, return types after the parameter list, property shorthand
  (`{ issues }`), and returning a typed object without `new`.
- Arrow functions as lambdas; `array.map` (1:1 transform) vs the `Map` collection;
  `Set` for de-duplication and `.size` vs `.length`; nested arrays (`string[][]`);
  `array.join`; single vs double quotes (no `char` type).
- `===` for strings (compares contents, like Java's `.equals`).
- Vitest: `toEqual` (deep) vs `toBe` (`Object.is`), reading the expected/received diff,
  and why Vitest misses type errors that `tsc` catches. `toStrictEqual` for when an absent
  property and one set to `undefined` must differ. A missing export fails as `undefined`
  at call time; a missing file fails the whole suite ("Failed Suites").
- `Record<K, V>` as a plain-object lookup table (like `Map<K, V>`, but JSON-friendly), and
  its gap: a missing key is typed `V` but is `undefined` at runtime. `Object.keys` (keys
  in insertion order), `array.filter`, and `Set.has` for fast membership.
- Spread (`{ ...obj, extra }`, a shallow copy), `=> ({ ... })` to return an object from an
  arrow function, block-bodied arrows, optional chaining (`a?.b`), truthiness in a
  ternary (`x ? … : …`), and returning new objects rather than mutating inputs.
- React basics: components as functions returning JSX, typed props and destructuring them,
  `key` on list items, conditional rendering, and `Array.find` returning `T | undefined`.
  React Testing Library queries (`getBy` throws, `queryBy` returns `null`, `getAllBy`),
  and the per-file `// @vitest-environment jsdom` directive.
- Discriminated unions (a `kind`/`status` field picks the shape; narrowing on it, in code
  and JSX), exhaustive `switch`, indexed access types (`T["field"]`), `Partial<T>`, and
  `never`. `unknown` vs `any`; checking external data at runtime with type predicates
  (`value is T`) instead of casting (`src/parse.ts`). Generic functions (`readList<T>`).
- `Map` for grouping, `reduce`, `??`, template literals, array/rest destructuring, sort
  mutating in place. Money as integer cents (no `BigDecimal`); `Intl` number and date
  formatting, and the UTC trap with `Date`.
- `async`/`await` and Promises (like `CompletableFuture`), `fetch` injected for testing,
  `typeof x` as a type. Node scripts: `process.env`, `--env-file`, `import.meta.url`,
  `node:fs/promises`, top-level `await`. JSON imports with `with { type: "json" }`.
- Generic constraints (`<T extends { amountCents: number }>`), `ReadonlySet`, a type
  predicate narrowing `string` to a union, `Record<Union, V>` as an exhaustive lookup (a
  missing key is a type error), object rest (`const { a, ...rest } = obj`), function
  hoisting, JSX fragments (`<>...</>`), and why `x!` is a cast to avoid. Vitest's
  `toMatchObject`, `toContainEqual`, and `expect.objectContaining`; RTL's `within`.
- Regular expression literals (groups, `g`, `matchAll`, `replace` with a function), a
  function passed in as a parameter, `||` to chain sort comparators, `.at(-1)`, and
  generic types (`Cutoff<T>`). React: generic components, `ReactNode`, a prop that is a
  render function, `cond && <X />` (and its `0` trap), `className`, `<details>`/`<summary>`,
  a side-effect CSS import, prop drilling. Tests: `toBeVisible` vs `toBeInTheDocument`,
  `{ hidden: true }`, `fireEvent`, `rerender`, `toHaveClass`.

## Stack

- **TypeScript on Node**, ESM (`"type": "module"`), `strict: true`, `tsx` for the dev loop.
- **React + Vite** for the frontend, in `src/web/`. Tested with Vitest, jsdom, and React
  Testing Library. Built to `dist-site/` (gitignored).
- **No backend server and no database.** See the architecture note below.
- **Data pipeline:** scripts in `src/pipeline/` fetch from public APIs and write JSON to
  `src/data/fetched/` (generated; never edit by hand, ADR-0003). For now they're run
  locally and the JSON is committed; the site imports it and checks its shape at startup.
- **Hosting** ([ADR-0008](docs/adr/0008-host-on-s3-and-cloudfront.md)): a private S3 bucket
  behind CloudFront on the flat-rate Free plan, defined in Terraform in `infra/` (see
  `infra/README.md`). Live at https://d254uued53adzu.cloudfront.net.
- **CI/CD:** `.github/workflows/deploy.yml`. PRs into `main` run the checks and build; a
  merge to `main` also deploys, using GitHub OIDC to assume a deploy role (no stored AWS
  keys). The role ARN is the `AWS_DEPLOY_ROLE_ARN` repo variable.
- Developed in IntelliJ IDEA Ultimate, on more than one machine (macOS and Windows).

## Architecture

Significant decisions are recorded as ADRs in `docs/adr/` (index in its README). Read the
relevant ADR before changing anything it covers. Accepted ADRs are never edited; a new ADR
supersedes an old one. Draft new ADRs during a slice's Structure phase, for Tim to accept.

The decisions that affect day-to-day work:

- **Build-time static pipeline** ([ADR-0002](docs/adr/0002-static-build-time-pipeline.md)):
  scripts fetch to JSON, the site is built from it as static files. No Express, database,
  or API layer without discussing it first.
- **Two tiers of data** ([ADR-0003](docs/adr/0003-two-tiers-of-candidate-data.md)):
  automated and hand-curated data are stored separately; a pipeline run never overwrites
  hand-entered data.
- **ID crosswalk** ([ADR-0004](docs/adr/0004-hand-curated-candidate-id-crosswalk.md)):
  `src/data/candidate-ids.ts`, keyed by ballot name, merged by `attachIds` at build time,
  never looked up in the browser.
- **Sample ballot is the source of truth** ([ADR-0005](docs/adr/0005-sample-ballot-is-source-of-truth.md))
  for races, order, and wording.
- **Facts with sources, no recommendations** ([ADR-0006](docs/adr/0006-editorial-stance.md)):
  every substantive claim carries a source link, so the data model must carry sources.

### Data availability, by field

Uneven, and the type model needs to reflect it:

- **Campaign finance** — federal races have an official API; Ohio state races publish
  bulk downloads.
- **Voting records** — available for federal incumbents. Ohio legislature votes require
  scraping. **Challengers who have never held office have no voting record at all**, which
  is different from "not yet fetched." Model that distinction explicitly rather than
  reaching for `null` to mean both.
- **Endorsements** — manual, always.

## Data sources

Liveness checked **2026-11-30** with real requests. Re-check before relying on any of
these; civic-data APIs shut down often. API keys go in `.env.local` (gitignored), never
in code or chat.

### To get (keys to register)

| Source | Covers | Key | Status |
|---|---|---|---|
| **OpenFEC API** (api.open.fec.gov) | Federal candidates, committees, campaign finance, donors. Also lists candidates already filed for the next cycle. | api.data.gov key (free; `DEMO_KEY` for testing) | Live |
| **Congress.gov API** (api.congress.gov) | Members of Congress, office address and phone, bills, committees, some roll-call votes | Same api.data.gov key | Live |
| **Open States API** (v3.openstates.org, run by Plural Policy) | State legislators (Ohio House and Senate), contact info, bills, votes | Free Open States key, daily limit | Live, key required |
| **Google Civic Information API** (`voterInfo`) | Every contest on the ballot for an address, but only near an election. The `representatives` endpoint was shut down in 2025. | Google Cloud key (free tier) | Unconfirmed: returns 403 without a key. Optional; can wait. |

Sign-up links: api.data.gov at https://api.data.gov/signup/, and Open States at
https://open.pluralpolicy.com/accounts/signup/.

### No key needed

| Source | Covers | Status |
|---|---|---|
| **`unitedstates/congress-legislators`** (GitHub data files) | Social media accounts, office phones, websites, and a crosswalk of each member of Congress's IDs (Bioguide, FEC, Ballotpedia, VoteSmart, etc.) | Live |
| **Census Geocoder** (geocoding.geo.census.gov) | Address → congressional and state legislative districts | Live |
| **Wikidata SPARQL** (query.wikidata.org) | Social media handles and IDs for well-known politicians, looked up by Bioguide ID | Live |

### Manual download or scraping

| Source | Covers | Status |
|---|---|---|
| **Ohio Secretary of State** campaign finance | State-level campaign finance (bulk files) | Site is behind Cloudflare bot protection; scripted requests get 403. Plan on downloading by hand in a browser. |
| **Franklin County Board of Elections** | Certified candidate lists for the whole county, including judges and county offices | Not checked by script. Published as web pages/PDFs, not an API. |

### Gone (do not use)

- **OpenSecrets API**: discontinued April 15, 2025.
- **ProPublica Congress API**: no longer available.
- **Vote Smart API**: host `api.votesmart.org` no longer resolves.

### Paid (out of budget for now)

Ballotpedia, BallotReady, Cicero, Democracy Works. Strongest down-ballot coverage, priced
for organizations.

### Gaps no source covers

- **Endorsements**: no API anywhere. Always hand-entered.
- **Judges and county offices**: no API for bios, finance, or contact info. Manual entry
  or scraping.
- **Ohio campaign finance**: data exists but isn't an API (see the Ohio Secretary of State row above).

### Matching candidates across sources

Each source has its own ID for the same person (e.g. Joyce Beatty is `B001281` in
Congress.gov and Bioguide, and has a separate FEC candidate ID). A candidate record needs a
list of IDs, one per source, before any data can be merged. `congress-legislators` supplies
this for members of Congress; everyone else's IDs are maintained by hand.

## The ballot itself

The author's voting address and precinct are deliberately not recorded in this file —
see `CLAUDE.local.md`, which is gitignored.

- Franklin County — Columbus City Schools
- US House **District 3**
- Ohio Senate **District 15**
- Ohio House **District 1**

**Confirmed** against the official sample ballot from the Franklin County Board of
Elections (October 2026). The sample ballot PDF is not committed: it prints the precinct
and ballot style, which count as personal information.

22 races and 3 issues: statewide executive offices, two Ohio Supreme Court seats, a US
Senate seat, US House, both state legislative chambers, two 10th District Court of Appeals
seats, seven Common Pleas judgeships (four General, two Domestic Relations, one Probate),
two county offices, Issue 3 (a statewide constitutional amendment on voter photo ID), and
Issues 8 and 9 (competing Columbus charter amendments on City Council elections).

The sample ballot is the source of truth (ADR-0005). The Board's certified lists at
https://vote.franklincountyohio.gov/election-info/2026 are a secondary source covering the
whole county.

## Roadmap

Work proceeds in **vertical slices** (ADR-0007): each slice runs end to end, from data to
a deployed page, and each is taken through QRSPI on its own branch.

### Ground rules

- **The 2026 ballot is seed data.** The next ballot for this precinct (likely the May 2027
  primary) isn't certified yet. Build on the 2026 data; swap it out later, the logic stays.
- **Only Tim's own ballot** until there's a working prototype. Other districts, other
  voters, and the rest of the county come after that.

### Already built (before the switch to slices)

- Every race, candidate, and issue on the ballot, matching the sample ballot's order and
  wording (name and office only for candidates).
- `Candidate`, `Issue`, `groupByRace`, and `buildBallot`, tested; `CandidateIds`
  (optional per source), `attachIds`, and `unmatchedNames`, tested.
- Source IDs for Joyce Beatty and Sherrod Brown in the crosswalk.
- **Districts are deferred:** races are still keyed by office string. When districts
  arrive, model a ballot as the set of districts a voter is in, not a flat list of
  "my candidates," so the per-voter lookup below plugs in without a rewrite.

### Slices

1. **Done: the thinnest live slice.** Joyce Beatty's race (Representative to Congress,
   3rd District) as printed on the ballot, listing its candidates without party, on a
   React page hosted on S3 + CloudFront, deployed by GitHub Actions.
2. **Depth on that candidate**, one field per slice, until it feels exhausted. Each slice
   measures how much of that field has to be sourced by hand. Verify any API is live
   before relying on it.
   - **Done: campaign finance, prototype.** Totals as of the pre- and post-general
     reports, and the top 5 contributors (ties shown), for both candidates in the race,
     fetched from OpenFEC. Nothing was hand-sourced. Dulaney shows "No campaign finance
     reports" (FEC status "not yet a statutory candidate").
   - **Done: transfers as contributors.** A transfer from another committee (Schedule A
     line 12, mostly joint fundraising) is listed as one contributor per sending committee,
     at the net amount received. Only the principal committee's filings are used. The 3rd
     District race has no transfers, so its page is unchanged; the shape was checked
     against Sherrod Brown's 2026 data.
   - **Done: outside spending.** Independent expenditures (FEC Schedule E) for and against
     each candidate, separate from money raised: a total per side and the top 5 spenders
     (ties shown), each labeled by type (super PAC, PAC, party, ...; the label was dropped
     in the candidate card). Counted from regular
     reports only, primary and general combined. Fetched from OpenFEC with the campaign
     finance; nothing was hand-sourced. Beatty shows $10 for her (the Sierra Club's super
     PAC); Dulaney shows none reported, since his only spending is in a 24/48-hour notice.
   - **Done: the candidate card.** Each candidate is a card: name, then "Raised", "Spent
     for", and "Spent against", each a total that opens (`<details>`) to a two-column table
     of the top 5, amount then donor. Exactly 5: ties go to the most recent donation, and a
     line counts the tied ones left out ("and 26 others also gave $10,000.00"). A committee
     shows its short name and the organization behind it (or "leadership PAC of …"), from
     a third fetched file, `committees.json`. Sources are small print at the bottom of the
     card. A candidate with nothing to show gets one line. The site's first stylesheet.
   - **Next: donor details.** What each donor is: industry (OpenSecrets bulk data, or
     hand-entered labels), hand-curated short names, and confirmed leadership PAC sponsors.
     Researched in the candidate-card slice: the FEC has no industry codes, LittleSis and
     the Lobbying Disclosure API (lda.gov) are live, the OpenSecrets API is gone.
   - **Then: the all-contributors page.** A second page listing every contributor; needs
     client-side routing and a CloudFront change so deep URLs work, and an ADR for the
     URL scheme. The data is already in `campaign-finance.json`.
   - Then social media, voting record, endorsements.
3. **Then the next candidate**, and so on. A judge is the worst case for available data
   and a useful contrast to a federal incumbent.

Not yet sequenced: layout and readability across the whole ballot, and the pipeline that
replaces hardcoded data with government data converted to JSON at build time. Both
become slices when the hardcoded approach stops scaling.

**Later:** Tim wants other counties, and possibly other projects, to be able to use
this data, served as static JSON at predictable URLs. A database and API server only if
static files stop being enough; see ADR-0002. Revisit once the pipeline exists; do not
build ahead of it.

**Later: per-voter ballots.** The prototype covers only Tim's ballot. Serving anyone else means
determining their exact ballot, and sharing a federal district is not enough — state and
local races differ within it. The key is the **precinct**, or more precisely the
**ballot style** (the exact set of contests; a precinct split by a district line has more
than one). The polling location is *not* a key: one location often serves several
precincts with different ballots. The lookup is address → precinct / ballot style →
races → candidates. Federal and state districts are the easy part (the Census geocoder
covers them); local boundaries come from each county's Board of Elections, with no single
national source. Which public APIs cover this is unresearched — verify, don't assume.
Do the address lookup in the visitor's browser so no address is ever sent to or stored by
this project.

Frontend principle, since Tim expects to redesign the page as he learns front end: keep
data, components, and styling separate. Components take typed data as input and never
know where it came from; layout and sizing live in CSS, not component logic. All styling
is in `src/web/styles.css` (plain CSS, imported once in `main.tsx`); components only add
class names. Tailwind was considered and set aside for now; revisit with a redesign.

## To do

Smaller items deferred on purpose, kept here so they aren't forgotten:

- **Serve ballot data as JSON once the data pipeline exists.** Slice 1 imports the ballot
  data straight into the React bundle, so any data change means rebuilding the site. When
  the build-time data pipeline (ADR-0002) is implemented, have it write the ballot to a
  JSON file at a predictable URL and have the page fetch it, so data can update without
  rebuilding the app and others can reuse it. Only the data-loading code should change;
  components already take typed data and don't know its source.
- **Refresh fetched data automatically.** Slice 2 fetches campaign finance locally and
  commits the JSON. Goal: check daily or more often (e.g. a scheduled GitHub Actions run
  with the API key as a secret) so the site stays current, while staying under each
  API's rate limit (fetch only what changed since the last run where the API allows).
- **Campaign finance: simplifications to revisit** (slice 2 shipped the simplest version):
  - *Mislabeled designations.* Only donations designated `P2026`/`G2026` count. Beatty's
    data has 153 labeled `P2025` ($41.7k, March–July 2025; there was no 2025 election)
    plus single `G2025` and `P2020` entries, almost certainly 2026 primary money.
  - *Election-to-election totals.* Totals run from Jan 1, 2025 (the FEC cycle). "Since the
    last election" would add the 2024 year-end report and Nov 6–25, 2024 from the 2024
    post-general report, which spans election day; unitemized money can't be split by date.
    The campaign's own "cycle to date" column uses that definition but disagrees with the
    sum of its reports (-$51k at post-general).
  - *Oct–Nov itemized donations.* The processed data ends Sept 30, 2026. Later donations
    exist only in raw e-filings (`/schedules/schedule_a/efile/`): no PAC committee IDs,
    names with stray commas, designation in `pgo`, and every amended filing's versions
    listed side by side. Post-election donations there are designated `P2028`.
  - *Refunds.* Refunds to donors are reported as spending (Schedule B), so a committee's
    combined total may overstate what the campaign kept (some show $12,500 against a
    $10,000 primary-plus-general limit).
  - *Small-donor scope.* The small-donors entry is the whole cycle, every designation,
    while the rest of the list is 2026-designated itemized donations. Labeled, not fixed.
  - *Donors behind transfers.* A transfer from another committee (Schedule A line 12, mostly
    joint fundraising) is listed as one contributor at its net amount. The receiving
    committee also itemizes the original donors as memo rows (`memo_code` "X", linked by
    `back_reference_transaction_id`), but those amounts are each donor's share of *gross*
    receipts, before the joint committee's expenses: in Brown's 2026 data the memo rows run
    7-29% above their transfer. Showing them means reconciling gross with net (e.g. a
    "fundraising costs" line per committee) and merging a donor's direct and indirect gifts.
  - *Undesignated transfers.* A line-12 transfer without a `P2026`/`G2026` designation is
    dropped, like any other receipt, with no warning. All 32 of Brown's 2026 transfers were
    designated, but other committees may leave it blank, which could hide a large source.
  - *Joint fundraising committees' own spending.* Only the principal committee (P) is
    fetched. Money a joint fundraising committee (J) transfers to P is counted there, but J
    can also pay "fundraising costs" itself, including ads that ask for donations while
    promoting the candidate. That spending is in J's reports only. Left out: hard to
    attribute, and likely small next to P's own receipts.
  - *Outside spending: regular reports only.* Independent expenditures (Schedule E) are
    counted from spenders' regular reports (`is_notice: false`), as the FEC's own totals
    are. 24/48-hour notices are left out because the same spending is reported again in
    the next regular report, often at a different (final rather than estimated) amount, so
    the two can't be matched reliably. The cost: regular reports are processed through
    Oct 14, 2026 only, so the last weeks before the election are missing. In the 3rd
    District that drops $335 of $345 (all of Dulaney's). A fix: add notices dated after
    each spender's latest processed regular report.
  - *Outside spending: exact repeats.* Brown's 2026 Schedule E has 22 regular-report rows
    that repeat another row's spender, amount, and date. Counted as reported; check whether
    they are real duplicates (e.g. by `transaction_id`) before adding a big race.
  - *Outside spending: not counted.* Party coordinated spending (Schedule F; with the
    campaign, support only, capped by law) and electioneering communications (name a
    candidate without saying for or against). Both left out for now.
  - *Special elections.* Only `P2026`/`G2026` designations count. Brown's Senate race is a
    special election, and his Schedule E has `S2026` (and `O2026`) rows; the donor list and
    outside spending filters would drop them. Revisit before adding that race.
  - *Donor short names.* A PAC's short name is the parenthetical in its FEC name
    ("BANKPAC", "AICPA PAC"), or the full name when there isn't one, which can be long
    ("MACHINISTS NON PARTISAN POLITICAL LEAGUE OF THE INTERNATIONAL ASSOCIATION OF ...").
    Revisit with the donor-industry slice: a hand-curated table keyed by committee ID, with
    the parenthetical as the fallback.
  - *Leadership PAC sponsors.* A leadership PAC's sponsor is read from the FEC's sponsor list,
    else from the surname it writes where other committees name their organization. America
    Works Federal PAC has an empty sponsor entry, and its sponsor ID (`S6OH00379`) matches no
    FEC candidate, so it shows "BROWN": probably Sherrod Brown, but the FEC doesn't confirm it.
    Revisit with the donor-industry slice: hand-curated sponsors, confirmed from another source.
  - *Ties on the same day.* The top 5 breaks a tie by the most recent donation; when that
    date is also tied, the FEC's own order decides. In Beatty's data four $10,000 givers
    last gave on Sep 29, 2026, so a re-fetch could show a different fifth. Tim chose to
    leave it; an alphabetical last resort would make it stable.
  - *Names in capitals.* Committee short names and organizations are shown as the FEC
    writes them, in capitals ("BANKPAC", "AMERICAN BANKERS ASSOCIATION (ABA)"). Only a
    leadership PAC sponsor is recased ("James E Clyburn"). Recasing mechanically breaks
    acronyms and names like McDonald; fix with the hand-curated short names.
  - *Scaling to big races.* Fetching every itemized donation works for Beatty (1,383 rows,
    14 calls) but not Sherrod Brown (651,090 rows, ~6,500 calls). The key's rate-limit
    header says 60; api.data.gov's documented default is 1,000/hour. The top 5 only needs
    the first pages sorted by amount; a full list needs FEC bulk files or a cutoff.
- **Protect `main` with a ruleset.** In the repo, go to Settings → Rules → Rulesets. Require a pull
  request and the `Type check, test, build` status check (source: GitHub Actions), so a
  PR can't be merged until its checks pass. Tim's setting to make on GitHub; not code.
- **"Vote for not more than N" lines.** The ballot prints one under every race heading.
  Not modeled yet; adding it means checking every race against the sample ballot.
- **Write-in lines.** The ballot prints a write-in line under Governor and US Senator.
  Not modeled yet; they aren't candidates.
- **Party labels.** Left out of the model for now. When they return, use the ballot's
  wording: Greg Levy is printed as "Other-party candidate," not "Independent" as in the
  party data saved in commit `e937818`.
- **Duplicate names break name keys.** The ID crosswalk is keyed by ballot name, so two
  candidates with the same name on one ballot would both get the same IDs. Not an issue
  on this ballot, but certain at scale. The fix is our own stable person ID on each
  candidate, with the crosswalk keyed by that instead. The same ID should replace
  `candidate.name` as the React `key` in `RaceView`, which has the same flaw.
- **Separate tsconfig for the site.** The shared `tsconfig.json` includes the `DOM` lib
  for `src/web`, so Node code (the future pipeline) also type-checks browser globals like
  `document` and would crash at runtime instead. And `vite.config.ts`, outside `src/`,
  isn't type-checked by `npm run check` at all. Fix both together: a tsconfig for
  `src/web` with DOM, one for root config files, and the Node config without DOM.
  Do it before the pipeline slice.
- **Crosswalk is one-sided.** Only Brown has IDs in the US Senate race. Jon Husted is a
  current senator, so `congress-legislators` has his full set; add him (and the other
  candidates' FEC IDs) so no race shows data for one side only.

## Setting up on a new machine

1. Clone this repo and run `npm install`.
2. Clone Tim's `claude-config` repo to `~/dev/projects/claude-config`. The QRSPI workflow
   below is imported from there; without it, the workflow rules don't load.
3. Copy `CLAUDE.local.md` over by hand. It's gitignored on purpose (personal info).
4. Run `npm run check` to confirm everything passes.
5. Only to fetch data: create `.env.local` with `API_DATA_GOV_KEY=...` (one api.data.gov
   key covers OpenFEC and Congress.gov).
6. Only to change infrastructure: install Terraform and the AWS CLI, set up the `ballot`
   AWS CLI profile, then `terraform init` in `infra/`.

## Commands

```
npm run dev        # tsx src/index.ts — runs directly, NO type checking
npm run typecheck  # tsc --noEmit — the actual type check
npm run build      # tsc -p tsconfig.build.json — emits to dist/, excluding tests
npm start          # node dist/index.js
npm test           # vitest run — runs the test suite once
npm run test:watch # vitest — re-runs tests on file save
npm run check      # typecheck, then tests only if types pass
npm run dev:web    # vite — local dev server for the site, reloads on save
npm run build:web  # vite build — production build to dist-site/
npm run fetch:finance # fetch FEC campaign finance, outside spending, and the details of
                      # every committee in them for the 3rd District race, into
                      # src/data/fetched/campaign-finance.json, outside-spending.json,
                      # and committees.json (~29 API calls); commit all three
npm run preview:web # vite preview — serves dist-site/ locally, as it will be deployed
```

Infrastructure is changed with Terraform from `infra/`, always with
`$env:AWS_PROFILE = "ballot"` (never the default profile, which belongs to another
project). Show Tim the `terraform plan` and apply only on his explicit approval. The site
itself is deployed by CI on merge to `main`, not by hand.

Vitest, like tsx, strips types without checking them. A passing test run says nothing
about type errors; run `npm run typecheck` too.

**`npm run dev` does not type-check.** tsx strips types and runs the JavaScript; code with
real type errors will execute happily. Run `npm run typecheck` before believing anything
works. Do not report a change as verified on the basis of `npm run dev` alone.

## Development workflow

This project is built in vertical slices with the shared QRSPI workflow (ADR-0007),
imported here:

@~/dev/projects/claude-config/qrspi-workflow.md

In this project, "green" means both `npm test` and `npm run typecheck` pass;
`npm run check` runs both.

## Conventions

- Source in `src/`, compiled output in `dist/` (gitignored).
- ESM (`"type": "module"`) with `module`/`moduleResolution` set to `nodenext`.
- Relative imports need a `.js` extension even though the file is `.ts`. This is correct
  and expected under `nodenext`; do not "fix" it.
- Keep `strict` on. If something won't type-check, fix the model rather than reaching for
  `any` or a cast.
- `sourceMap` is on so breakpoints land in the `.ts` file rather than compiled output.