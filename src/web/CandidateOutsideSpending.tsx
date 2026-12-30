import type { OutsideSpending, SpenderType, SpendingSide } from "../outside-spending.js";
import { topWithTies } from "../ranking.js";
import { formatDollars } from "./format.js";
import { SourceLine } from "./SourceLine.js";

type CandidateOutsideSpendingProps = {
  spending: OutsideSpending | undefined; // undefined: no data for this candidate
};

// A Record keyed by the union, not a Map: leaving out a spender type is a type error.
const SPENDER_TYPE_NAMES: Record<SpenderType, string> = {
  "super-pac": "super PAC",
  "single-candidate": "single-candidate super PAC",
  "hybrid-pac": "hybrid PAC",
  pac: "PAC",
  party: "party committee",
  "independent-expenditor": "person or group, not a PAC",
};

export function CandidateOutsideSpending({ spending }: CandidateOutsideSpendingProps) {
  if (spending === undefined) {
    return (
      <section>
        <h4>Outside spending</h4>
        <p>No data</p>
      </section>
    );
  }

  return (
    <section>
      <h4>Outside spending</h4>
      <p>
        Independent expenditures: money spent for or against the candidate by others, not by their
        campaign. From spenders' regular FEC reports. Spending reported only in 24- or 48-hour notices,
        mostly in the final weeks before the election, is not included.
      </p>
      <Side heading="Spent for" side={spending.support} />
      <Side heading="Spent against" side={spending.oppose} />
      <SourceLine source={spending.source} label="FEC independent expenditures" />
    </section>
  );
}

function Side({ heading, side }: { heading: string; side: SpendingSide }) {
  if (side.spenders.length === 0) {
    return (
      <>
        <h5>{heading}</h5>
        <p>None reported.</p>
      </>
    );
  }

  return (
    <>
      <h5>
        {heading}: {formatDollars(side.totalCents)}
      </h5>
      <ol>
        {/* The list is never reordered, so each entry's position is a stable key. */}
        {topWithTies(side.spenders, 5).map((spender, index) => (
          <li key={index}>
            {spender.name} ({SPENDER_TYPE_NAMES[spender.spenderType]}): {formatDollars(spender.amountCents)} (
            {spender.expenditures === 1 ? "1 expenditure" : `${spender.expenditures} expenditures`})
          </li>
        ))}
      </ol>
    </>
  );
}
