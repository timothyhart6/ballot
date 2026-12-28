import {
  fail,
  readList,
  readNumber,
  readObject,
  readString,
  readStringOrNull,
  readWholeNumber,
} from "./parse.js";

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

// Money moved in from another committee, such as a joint fundraising committee, with all
// its transfers combined. The amount is net of that committee's costs, as received.
export type TransferContributor = {
  kind: "transfer";
  name: string;
  city: string;
  state: string;
  amountCents: number;
  transfers: number;
};

// Everyone who gave $200 or less, which the FEC reports only as a total.
export type SmallDonors = {
  kind: "small-donors";
  amountCents: number;
};

// One entry in the contributor list. Each kind carries only the fields it has.
export type Contributor = IndividualDonation | CommitteeContributor | TransferContributor | SmallDonors;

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

// Checks one row from the API before it's trusted as an FecReceipt.
export function parseFecReceipt(value: unknown, path: string): FecReceipt {
  const object = readObject(value, path);
  return {
    contributor_name: readString(object, "contributor_name", path),
    contributor_city: readStringOrNull(object, "contributor_city", path),
    contributor_state: readStringOrNull(object, "contributor_state", path),
    contributor_id: readStringOrNull(object, "contributor_id", path),
    contribution_receipt_amount: readNumber(object, "contribution_receipt_amount", path),
    contribution_receipt_date: readString(object, "contribution_receipt_date", path),
    election_type: readStringOrNull(object, "election_type", path),
    memo_code: readStringOrNull(object, "memo_code", path),
    line_number: readString(object, "line_number", path),
  };
}

// The FEC sends dollars; we store whole cents. Rounding removes floating point error
// (188855.85 * 100 is 18885584.999999998).
function toCents(dollars: number): number {
  return Math.round(dollars * 100);
}

const INDIVIDUAL_LINE = "11AI";
const COMMITTEE_LINES = new Set(["11B", "11C"]); // party committees; PACs and other committees
const TRANSFER_LINE = "12"; // transfers from other authorized committees, mostly joint fundraising
const ELECTIONS = new Set(["P2026", "G2026"]);

// Every contribution for the 2026 elections, largest first. Each individual donation is its
// own entry; each committee's donations are combined, and so are each committee's transfers;
// small donors are one entry.
export function rankContributors(receipts: FecReceipt[], smallDonorsCents: number): Contributor[] {
  const individuals: IndividualDonation[] = [];
  const committees = new Map<string, CommitteeContributor>();
  // Kept apart from `committees`, so a committee that both donates and transfers is two entries.
  const transfers = new Map<string, TransferContributor>();

  for (const receipt of receipts) {
    if (receipt.memo_code === "X") continue;
    if (receipt.election_type === null || !ELECTIONS.has(receipt.election_type)) continue;

    const amountCents = toCents(receipt.contribution_receipt_amount);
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
    } else if (receipt.line_number === TRANSFER_LINE) {
      // The transfer itself, at its net amount. The original donors listed under it are memo
      // entries, already skipped above, so the money is counted once.
      const key = receipt.contributor_id ?? name;
      const existing = transfers.get(key);
      if (existing) {
        existing.amountCents += amountCents;
        existing.transfers += 1;
      } else {
        transfers.set(key, { kind: "transfer", name, city, state, amountCents, transfers: 1 });
      }
    }
    // Any other line (refunds received, interest, ...) is money in, but not a contribution.
  }

  const ranked: Contributor[] = [...individuals, ...committees.values(), ...transfers.values()];
  if (smallDonorsCents > 0) ranked.push({ kind: "small-donors", amountCents: smallDonorsCents });
  return ranked.sort((a, b) => b.amountCents - a.amountCents);
}

// One report from the FEC's /committee/{id}/reports/ endpoint, narrowed to the fields we
// use. Each report covers a period; amounts are for that period only.
export type FecReport = {
  report_type: string; // "12G" pre-general, "30G" post-general, "Q1" April quarterly, ...
  coverage_start_date: string; // "2026-10-01T00:00:00"
  coverage_end_date: string;
  file_number: number;
  total_receipts_period: number;
  total_disbursements_period: number;
  cash_on_hand_end_period: number;
  individual_unitemized_contributions_period: string; // the API sends this one as text
  pdf_url: string;
};

// Checks one row from the API before it's trusted as an FecReport.
export function parseFecReport(value: unknown, path: string): FecReport {
  const object = readObject(value, path);
  return {
    report_type: readString(object, "report_type", path),
    coverage_start_date: readString(object, "coverage_start_date", path),
    coverage_end_date: readString(object, "coverage_end_date", path),
    file_number: readWholeNumber(object, "file_number", path),
    total_receipts_period: readNumber(object, "total_receipts_period", path),
    total_disbursements_period: readNumber(object, "total_disbursements_period", path),
    cash_on_hand_end_period: readNumber(object, "cash_on_hand_end_period", path),
    individual_unitemized_contributions_period: readString(object, "individual_unitemized_contributions_period", path),
    pdf_url: readString(object, "pdf_url", path),
  };
}

// An amended report is listed once per version. Keep the newest version of each report:
// the one with the highest file number, as the FEC numbers filings in the order received.
// Returned oldest period first.
export function latestVersions(reports: FecReport[]): FecReport[] {
  const newest = new Map<string, FecReport>();
  for (const report of reports) {
    const key = `${report.report_type} ${report.coverage_start_date}`;
    const current = newest.get(key);
    if (!current || report.file_number > current.file_number) newest.set(key, report);
  }
  return [...newest.values()].sort((a, b) => a.coverage_start_date.localeCompare(b.coverage_start_date));
}

function snapshotName(reportType: string): ReportTotals["report"] | undefined {
  if (reportType === "12G") return "pre-general";
  if (reportType === "30G") return "post-general";
  return undefined;
}

// Totals as of the pre-general and post-general reports, each counting from the start of
// the cycle, plus small donors over every report so far. Raised and spent are sums of each
// report's period; cash on hand is the balance the report itself ends with.
export function summarizeReports(
  reports: FecReport[],
  retrieved: string,
): { totals: ReportTotals[]; smallDonorsCents: number } {
  const versions = latestVersions(reports);
  const totals: ReportTotals[] = [];
  let raisedCents = 0;
  let spentCents = 0;
  let smallDonorsCents = 0;

  for (const report of versions) {
    raisedCents += toCents(report.total_receipts_period);
    spentCents += toCents(report.total_disbursements_period);
    smallDonorsCents += toCents(Number(report.individual_unitemized_contributions_period));

    const snapshot = snapshotName(report.report_type);
    if (snapshot) {
      totals.push({
        report: snapshot,
        periodStart: versions[0].coverage_start_date.slice(0, 10),
        periodEnd: report.coverage_end_date.slice(0, 10),
        raisedCents,
        spentCents,
        cashOnHandCents: toCents(report.cash_on_hand_end_period),
        source: { url: report.pdf_url, retrieved },
      });
    }
  }

  return { totals, smallDonorsCents };
}

// --- Reading the committed JSON back in ---
// A JSON import is only loosely typed (`status` is just a string), so the file is treated
// as `unknown` and checked field by field with the helpers in parse.ts. A wrong shape
// fails loudly at startup instead of rendering nonsense.

function parseSource(value: unknown, path: string): Source {
  const object = readObject(value, path);
  return { url: readString(object, "url", path), retrieved: readString(object, "retrieved", path) };
}

function parseContributor(value: unknown, path: string): Contributor {
  const object = readObject(value, path);
  switch (object.kind) {
    case "individual":
      return {
        kind: "individual",
        name: readString(object, "name", path),
        city: readString(object, "city", path),
        state: readString(object, "state", path),
        amountCents: readWholeNumber(object, "amountCents", path),
        date: readString(object, "date", path),
      };
    case "committee":
      return {
        kind: "committee",
        name: readString(object, "name", path),
        city: readString(object, "city", path),
        state: readString(object, "state", path),
        amountCents: readWholeNumber(object, "amountCents", path),
        donations: readWholeNumber(object, "donations", path),
      };
    case "transfer":
      return {
        kind: "transfer",
        name: readString(object, "name", path),
        city: readString(object, "city", path),
        state: readString(object, "state", path),
        amountCents: readWholeNumber(object, "amountCents", path),
        transfers: readWholeNumber(object, "transfers", path),
      };
    case "small-donors":
      return { kind: "small-donors", amountCents: readWholeNumber(object, "amountCents", path) };
    default:
      return fail(`${path}.kind`, `"individual", "committee", "transfer", or "small-donors"`);
  }
}

function parseReportTotals(value: unknown, path: string): ReportTotals {
  const object = readObject(value, path);
  const report = object.report;
  if (report !== "pre-general" && report !== "post-general") {
    fail(`${path}.report`, `"pre-general" or "post-general"`);
  }
  return {
    report,
    periodStart: readString(object, "periodStart", path),
    periodEnd: readString(object, "periodEnd", path),
    raisedCents: readWholeNumber(object, "raisedCents", path),
    spentCents: readWholeNumber(object, "spentCents", path),
    cashOnHandCents: readWholeNumber(object, "cashOnHandCents", path),
    source: parseSource(object.source, `${path}.source`),
  };
}

export function parseCampaignFinance(value: unknown, path: string): CampaignFinance {
  const object = readObject(value, path);
  const fecCandidateId = readString(object, "fecCandidateId", path);
  switch (object.status) {
    case "reported":
      return {
        status: "reported",
        fecCandidateId,
        totals: readList(object, "totals", path, parseReportTotals),
        contributors: readList(object, "contributors", path, parseContributor),
        itemizedThrough: readString(object, "itemizedThrough", path),
        contributorsSource: parseSource(object.contributorsSource, `${path}.contributorsSource`),
      };
    case "no-reports":
      return { status: "no-reports", fecCandidateId, source: parseSource(object.source, `${path}.source`) };
    default:
      return fail(`${path}.status`, `"reported" or "no-reports"`);
  }
}

// The whole file: a list with one entry per candidate.
export function parseCampaignFinanceFile(json: unknown): CampaignFinance[] {
  if (!Array.isArray(json)) fail("campaign-finance.json", "a list");
  return json.map((entry, index) => parseCampaignFinance(entry, `campaign-finance.json[${index}]`));
}

// The `count` largest contributors, plus anyone tied with the last of them.
export function topWithTies(contributors: Contributor[], count: number): Contributor[] {
  if (count <= 0) return [];
  const sorted = [...contributors].sort((a, b) => b.amountCents - a.amountCents);
  if (sorted.length <= count) return sorted;
  const cutoff = sorted[count - 1].amountCents;
  return sorted.filter((contributor, index) => index < count || contributor.amountCents === cutoff);
}
