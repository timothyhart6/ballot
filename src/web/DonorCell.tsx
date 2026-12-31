import type { Contributor } from "../campaign-finance.js";
import { type Committee, shortName } from "../committees.js";
import type { OutsideSpender } from "../outside-spending.js";
import { formatPersonName } from "./format.js";

// Committee details from committees.json, by committee ID.
export type CommitteeLookup = ReadonlyMap<string, Committee>;

// The donor column for a contributor.
export function ContributorCell({ contributor, committees }: { contributor: Contributor; committees: CommitteeLookup }) {
  switch (contributor.kind) {
    case "small-donors":
      return <>Small donors ($200 or less)</>;
    case "individual":
      return <>{contributor.name}</>;
    case "committee":
    case "transfer":
      return <CommitteeName committeeId={contributor.committeeId} typedName={contributor.name} committees={committees} />;
    default: {
      // Every kind is handled above; a new kind without a case here is a type error.
      const unhandled: never = contributor;
      throw new Error(`Unknown contributor kind: ${JSON.stringify(unhandled)}`);
    }
  }
}

// The second column for an outside spender: a committee, shown the same way.
export function SpenderCell({ spender, committees }: { spender: OutsideSpender; committees: CommitteeLookup }) {
  return <CommitteeName committeeId={spender.committeeId} typedName={spender.name} committees={committees} />;
}

// A committee's short name, with the organization behind it (or its sponsor, for a leadership
// PAC) on a second line. Without its FEC details, the name as the filing gave it.
function CommitteeName({
  committeeId,
  typedName,
  committees,
}: {
  committeeId: string | null;
  typedName: string;
  committees: CommitteeLookup;
}) {
  const committee = committeeId === null ? undefined : committees.get(committeeId);
  if (committee === undefined) return <>{typedName}</>;

  const behindIt = committee.leadershipPacOf
    ? `leadership PAC of ${formatPersonName(committee.leadershipPacOf)}`
    : committee.organization;

  return (
    <>
      <span className="donor-name">{shortName(committee.name)}</span>
      {behindIt && <span className="donor-detail">{behindIt}</span>}
    </>
  );
}
