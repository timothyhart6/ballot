// Campaign finance for one candidate, as fetched from the FEC (ADR-0002, ADR-0003).
// Money is stored as whole cents: JavaScript numbers are floating point, and summing
// dollar amounts like 188855.85 drifts by fractions of a cent.

// Where a figure came from, and when it was fetched (ADR-0006).
export type Source = {
  url: string;
  retrieved: string; // ISO date, e.g. "2026-12-18"
};

// One donation from a person. A person's donations are never summed: names aren't IDs.
export type IndividualDonation = {
  kind: "individual";
  name: string;
  city: string;
  state: string;
  amountCents: number;
  date: string;
};

// A PAC, party, or other committee, with all its donations combined.
export type CommitteeContributor = {
  kind: "committee";
  name: string;
  city: string;
  state: string;
  amountCents: number;
  donations: number;
};

// Everyone who gave $200 or less, which the FEC reports only as a total.
export type SmallDonors = {
  kind: "small-donors";
  amountCents: number;
};

// One entry in the contributor list. Each kind carries only the fields it has.
export type Contributor = IndividualDonation | CommitteeContributor | SmallDonors;

// Raised, spent, and cash on hand as of one FEC report.
export type ReportTotals = {
  report: "pre-general" | "post-general";
  periodStart: string;
  periodEnd: string;
  raisedCents: number;
  spentCents: number;
  cashOnHandCents: number;
  source: Source;
};

export type CampaignFinance =
  | {
      status: "reported";
      fecCandidateId: string;
      totals: ReportTotals[];
      contributors: Contributor[];
      itemizedThrough: string; // last date covered by the itemized donations
      contributorsSource: Source;
    }
  | {
      // The FEC lists the candidate as "not yet a statutory candidate": no committee and
      // no reports, because they never reported raising or spending over $5,000.
      status: "no-reports";
      fecCandidateId: string;
      source: Source;
    };

// One itemized receipt from the FEC's /schedules/schedule_a/ endpoint, narrowed to the
// fields we use. Field names are the API's own.
export type FecReceipt = {
  contributor_name: string;
  contributor_city: string | null;
  contributor_state: string | null;
  contributor_id: string | null; // the giving committee; for individuals, a conduit like ActBlue
  contribution_receipt_amount: number; // dollars
  contribution_receipt_date: string;
  election_type: string | null; // e.g. "P2026" (primary) or "G2026" (general)
  memo_code: string | null; // "X" marks a note about a donation that is listed separately
  line_number: string; // the line of the FEC form the receipt is reported on
};

const INDIVIDUAL_LINE = "11AI";
const COMMITTEE_LINES = new Set(["11B", "11C"]); // party committees; PACs and other committees
const ELECTIONS = new Set(["P2026", "G2026"]);

// Every contribution for the 2026 elections, largest first. Each individual donation is its
// own entry; each committee's donations are combined; small donors are one entry.
export function rankContributors(receipts: FecReceipt[], smallDonorsCents: number): Contributor[] {
  const individuals: IndividualDonation[] = [];
  const committees = new Map<string, CommitteeContributor>();

  for (const receipt of receipts) {
    if (receipt.memo_code === "X") continue;
    if (receipt.election_type === null || !ELECTIONS.has(receipt.election_type)) continue;

    const amountCents = Math.round(receipt.contribution_receipt_amount * 100);
    const name = receipt.contributor_name;
    const city = receipt.contributor_city ?? "";
    const state = receipt.contributor_state ?? "";

    if (receipt.line_number === INDIVIDUAL_LINE) {
      individuals.push({ kind: "individual", name, city, state, amountCents, date: receipt.contribution_receipt_date });
    } else if (COMMITTEE_LINES.has(receipt.line_number)) {
      const key = receipt.contributor_id ?? name;
      const existing = committees.get(key);
      if (existing) {
        existing.amountCents += amountCents;
        existing.donations += 1;
      } else {
        committees.set(key, { kind: "committee", name, city, state, amountCents, donations: 1 });
      }
    }
    // Any other line (refunds received, interest, ...) is money in, but not a contribution.
  }

  const ranked: Contributor[] = [...individuals, ...committees.values()];
  if (smallDonorsCents > 0) ranked.push({ kind: "small-donors", amountCents: smallDonorsCents });
  return ranked.sort((a, b) => b.amountCents - a.amountCents);
}

// The `count` largest contributors, plus anyone tied with the last of them.
export function topWithTies(contributors: Contributor[], count: number): Contributor[] {
  if (count <= 0) return [];
  const sorted = [...contributors].sort((a, b) => b.amountCents - a.amountCents);
  if (sorted.length <= count) return sorted;
  const cutoff = sorted[count - 1].amountCents;
  return sorted.filter((contributor, index) => index < count || contributor.amountCents === cutoff);
}
