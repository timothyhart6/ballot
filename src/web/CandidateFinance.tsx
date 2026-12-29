import type { CampaignFinance, Contributor } from "../campaign-finance.js";
import type { Source } from "../source.js";
import { topWithTies } from "../ranking.js";
import { formatDate, formatDollars } from "./format.js";

type CandidateFinanceProps = {
  finance: CampaignFinance | undefined; // undefined: no data for this candidate
};

const REPORT_NAMES = { "pre-general": "Pre-general report", "post-general": "Post-general report" };

export function CandidateFinance({ finance }: CandidateFinanceProps) {
  if (finance === undefined) {
    return (
      <section>
        <h4>Campaign finance</h4>
        <p>No data</p>
      </section>
    );
  }

  if (finance.status === "no-reports") {
    return (
      <section>
        <h4>Campaign finance</h4>
        <p>
          <strong>No campaign finance reports.</strong> The FEC lists this candidate as "not yet a statutory
          candidate": they have not reported raising or spending more than $5,000, the amount at which a
          federal candidate must register and file reports.
        </p>
        <SourceLine source={finance.source} label="FEC candidate record" />
      </section>
    );
  }

  return (
    <section>
      <h4>Campaign finance</h4>
      <table>
        <thead>
          <tr>
            <th scope="col">As of</th>
            <th scope="col">Raised</th>
            <th scope="col">Spent</th>
            <th scope="col">Cash on hand</th>
          </tr>
        </thead>
        <tbody>
          {finance.totals.map((totals) => (
            <tr key={totals.report}>
              <th scope="row">
                <a href={totals.source.url}>{REPORT_NAMES[totals.report]}</a> ({formatDate(totals.periodStart)} –{" "}
                {formatDate(totals.periodEnd)})
              </th>
              <td>{formatDollars(totals.raisedCents)}</td>
              <td>{formatDollars(totals.spentCents)}</td>
              <td>{formatDollars(totals.cashOnHandCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <SourceLine source={finance.totals[0]?.source} label="FEC reports, linked above" />

      <h5>Top contributors</h5>
      <p>
        Donations for the 2026 primary and general elections, itemized through{" "}
        {formatDate(finance.itemizedThrough)}. Ties for fifth place are all shown.
      </p>
      <ol>
        {/* The list is never reordered, so each entry's position is a stable key. */}
        {topWithTies(finance.contributors, 5).map((contributor, index) => (
          <li key={index}>
            <ContributorLine contributor={contributor} />
          </li>
        ))}
      </ol>
      <SourceLine source={finance.contributorsSource} label="FEC itemized receipts" />
    </section>
  );
}

function ContributorLine({ contributor }: { contributor: Contributor }) {
  switch (contributor.kind) {
    case "small-donors":
      return <>Small donors ($200 or less), whole 2025–26 cycle: {formatDollars(contributor.amountCents)}</>;
    case "committee":
      return (
        <>
          {contributor.name}, {contributor.city}, {contributor.state}: {formatDollars(contributor.amountCents)} (
          {contributor.donations === 1 ? "1 donation" : `${contributor.donations} donations`})
        </>
      );
    case "transfer":
      return (
        <>
          {contributor.name}, {contributor.city}, {contributor.state}: {formatDollars(contributor.amountCents)}{" "}
          (transferred from another committee,{" "}
          {contributor.transfers === 1 ? "1 transfer" : `${contributor.transfers} transfers`})
        </>
      );
    case "individual":
      return (
        <>
          {contributor.name}, {contributor.city}, {contributor.state}: {formatDollars(contributor.amountCents)} on{" "}
          {formatDate(contributor.date)}
        </>
      );
    default: {
      // Every kind is handled above, so here `contributor` has type `never`. Adding a kind
      // to `Contributor` without a case for it makes this assignment a type error.
      const unhandled: never = contributor;
      throw new Error(`Unknown contributor kind: ${JSON.stringify(unhandled)}`);
    }
  }
}

function SourceLine({ source, label }: { source: Source | undefined; label: string }) {
  if (source === undefined) return null;
  return (
    <p>
      Source: <a href={source.url}>{label}</a>, retrieved {formatDate(source.retrieved)}
    </p>
  );
}
