// Campaign finance for one candidate, as fetched from the FEC (ADR-0002, ADR-0003).
// Money is stored as whole cents: JavaScript numbers are floating point, and summing
// dollar amounts like 188855.85 drifts by fractions of a cent.

// Where a figure came from, and when it was fetched (ADR-0006).
export type Source = {
  url: string;
  retrieved: string; // ISO date, e.g. "2026-12-18"
};

// One entry in the contributor list. Each kind carries only the fields it has.
export type Contributor =
  | {
      kind: "individual"; // one donation from a person; donations are never summed
      name: string;
      city: string;
      state: string;
      amountCents: number;
      date: string;
    }
  | {
      kind: "committee"; // a PAC or party committee, all its donations combined
      name: string;
      city: string;
      state: string;
      amountCents: number;
      donations: number;
    }
  | {
      kind: "small-donors"; // everyone who gave $200 or less, which the FEC reports only as a total
      amountCents: number;
    };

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

// The `count` largest contributors, plus anyone tied with the last of them.
export function topWithTies(contributors: Contributor[], count: number): Contributor[] {
  if (count <= 0) return [];
  const sorted = [...contributors].sort((a, b) => b.amountCents - a.amountCents);
  if (sorted.length <= count) return sorted;
  const cutoff = sorted[count - 1].amountCents;
  return sorted.filter((contributor, index) => index < count || contributor.amountCents === cutoff);
}
