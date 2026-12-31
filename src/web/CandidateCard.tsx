import type { Candidate } from "../ballot.js";
import type { Contributor } from "../campaign-finance.js";
import type { OutsideSpender, OutsideSpending } from "../outside-spending.js";
import { topWithCutoff } from "../ranking.js";
import type { Source } from "../source.js";
import { type CommitteeLookup, ContributorCell, SpenderCell } from "./DonorCell.js";
import { formatDate } from "./format.js";
import { MoneySection } from "./MoneySection.js";

type CandidateCardProps = {
  candidate: Candidate;
  committees: CommitteeLookup;
  committeesSource: Source; // where the committee names came from, for the small print
};

const TOP = 5;
const REPORT_NAMES = { "pre-general": "pre-general report", "post-general": "post-general report" };

// When each entry last gave or spent. Used only to break ties in the ranking, never shown.
function contributorDate(contributor: Contributor): string | undefined {
  if (contributor.kind === "individual") return contributor.date;
  if (contributor.kind === "small-donors") return undefined;
  return contributor.latestDate;
}
const spenderDate = (spender: OutsideSpender) => spender.latestDate;

// One candidate: money raised, and outside spending for and against them, each a total that
// opens to its top five, with the sources in small print.
export function CandidateCard({ candidate, committees, committeesSource }: CandidateCardProps) {
  const { finance, outsideSpending } = candidate;

  if (finance === undefined && outsideSpending === undefined) {
    return (
      <article className="card">
        <h3>{candidate.name}</h3>
        <p>No data</p>
      </article>
    );
  }

  const reported = finance?.status === "reported" ? finance : undefined;
  const latestReport = reported?.totals.at(-1); // totals run oldest first
  const noReports = finance?.status === "no-reports" ? finance : undefined;

  return (
    <article className="card">
      <h3>{candidate.name}</h3>

      {noReports && isEmpty(outsideSpending) ? (
        <p>No campaign finance reports or outside spending reported.</p>
      ) : (
        <>
          {reported && latestReport && (
            <MoneySection
              label="Raised"
              totalCents={latestReport.raisedCents}
              top={topWithCutoff(reported.contributors, TOP, contributorDate)}
              donorHeading="Donor"
              verb="gave"
              donor={(contributor) => <ContributorCell contributor={contributor} committees={committees} />}
            />
          )}
          {noReports && <p>No campaign finance reports.</p>}
          {finance === undefined && <p>Raised: no data</p>}

          {outsideSpending ? (
            <>
              <SpendingSection label="Spent for" side={outsideSpending.support} committees={committees} />
              <SpendingSection label="Spent against" side={outsideSpending.oppose} committees={committees} />
            </>
          ) : (
            <p>Outside spending: no data</p>
          )}
        </>
      )}

      <footer className="card-sources">
        {reported && latestReport && (
          <SmallPrint
            label="Raised"
            link={`FEC ${REPORT_NAMES[latestReport.report]}`}
            detail={`${formatDate(latestReport.periodStart)} – ${formatDate(latestReport.periodEnd)}`}
            source={latestReport.source}
          />
        )}
        {reported && (
          <SmallPrint
            label="Donors"
            link="FEC itemized receipts"
            detail={`for the 2026 elections, through ${formatDate(reported.itemizedThrough)}; small donors are the whole 2025–26 cycle`}
            source={reported.contributorsSource}
          />
        )}
        {noReports && <SmallPrint label="Campaign finance" link="FEC candidate record" source={noReports.source} />}
        {outsideSpending && (
          <SmallPrint
            label="Outside spending"
            link="FEC independent expenditures"
            detail="regular reports only (24- and 48-hour notices not included)"
            source={outsideSpending.source}
          />
        )}
        {(reported || !isEmpty(outsideSpending)) && (
          <SmallPrint label="Names" link="FEC committee registrations" source={committeesSource} />
        )}
      </footer>
    </article>
  );
}

// True when there is no outside spending to show: none fetched, or nothing on either side.
function isEmpty(spending: OutsideSpending | undefined): boolean {
  return spending === undefined || (spending.support.spenders.length === 0 && spending.oppose.spenders.length === 0);
}

function SpendingSection({ label, side, committees }: { label: string; side: OutsideSpending["support"]; committees: CommitteeLookup }) {
  return (
    <MoneySection
      label={label}
      totalCents={side.totalCents}
      top={topWithCutoff(side.spenders, TOP, spenderDate)}
      donorHeading="Spender"
      verb="spent"
      donor={(spender) => <SpenderCell spender={spender} committees={committees} />}
    />
  );
}

// "Raised: FEC post-general report, Jan 1, 2025 – Nov 23, 2026; retrieved Dec 31, 2026."
function SmallPrint({ label, link, detail, source }: { label: string; link: string; detail?: string; source: Source }) {
  return (
    <p>
      {label}: <a href={source.url}>{link}</a>
      {detail ? `, ${detail}` : ""}; retrieved {formatDate(source.retrieved)}.
    </p>
  );
}
