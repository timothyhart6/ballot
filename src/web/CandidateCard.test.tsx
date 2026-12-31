// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import type { Candidate } from "../ballot.js";
import type { CampaignFinance, Contributor } from "../campaign-finance.js";
import type { Committee } from "../committees.js";
import type { OutsideSpending } from "../outside-spending.js";
import { CandidateCard } from "./CandidateCard.js";
import type { CommitteeLookup } from "./DonorCell.js";

const retrieved = "2026-12-31";
const office = "Representative to Congress (3rd District)";

function pac(committeeId: string, name: string, amountCents: number, latestDate: string): Contributor {
  return { kind: "committee", committeeId, name, city: "WASHINGTON", state: "DC", amountCents, donations: 1, latestDate };
}

const reported: CampaignFinance = {
  status: "reported",
  fecCandidateId: "H2OH03125",
  totals: [
    {
      report: "pre-general", periodStart: "2025-01-01", periodEnd: "2026-10-14",
      raisedCents: 145625627, spentCents: 1, cashOnHandCents: 1,
      source: { url: "https://docquery.fec.gov/pdf/pre.pdf", retrieved },
    },
    {
      report: "post-general", periodStart: "2025-01-01", periodEnd: "2026-11-23",
      raisedCents: 163937370, spentCents: 1, cashOnHandCents: 1,
      source: { url: "https://docquery.fec.gov/pdf/post.pdf", retrieved },
    },
  ],
  contributors: [
    { kind: "small-donors", amountCents: 4715567 },
    pac("C00004275", "AMERICAN BANKERS ASSOCIATION PAC (BANKPAC)", 1250000, "2026-09-29"),
    pac("C2", "PAC TWO", 1250000, "2026-07-28"),
    pac("C3", "PAC THREE", 1250000, "2026-06-29"),
    pac("C4", "OLDER TEN", 1000000, "2025-10-06"),
    pac("C5", "NEWER TEN", 1000000, "2026-09-29"),
    pac("C6", "MIDDLE TEN", 1000000, "2026-03-24"),
  ],
  itemizedThrough: "2026-09-30",
  contributorsSource: { url: "https://www.fec.gov/data/receipts/?committee_id=C00507368", retrieved },
};

const spending: OutsideSpending = {
  fecCandidateId: "H2OH03125",
  support: {
    totalCents: 1000,
    spenders: [
      { committeeId: "C00483693", name: "SIERRA CLUB INDEPENDENT ACTION", spenderType: "super-pac", amountCents: 1000, expenditures: 1, latestDate: "2026-04-07" },
    ],
  },
  oppose: { totalCents: 0, spenders: [] },
  source: { url: "https://www.fec.gov/data/independent-expenditures/?candidate_id=H2OH03125", retrieved },
};

const bankpac: Committee = {
  committeeId: "C00004275",
  name: "AMERICAN BANKERS ASSOCIATION PAC (BANKPAC)",
  organization: "AMERICAN BANKERS ASSOCIATION (ABA)",
  leadershipPacOf: null,
};
const committees: CommitteeLookup = new Map([[bankpac.committeeId, bankpac]]);
const committeesSource = { url: "https://www.fec.gov/data/committees/", retrieved };

const beatty: Candidate = { name: "Joyce Beatty", office, finance: reported, outsideSpending: spending };

function renderCard(candidate: Candidate) {
  return render(<CandidateCard candidate={candidate} committees={committees} committeesSource={committeesSource} />);
}

// The <details> whose summary starts with `label`.
function section(label: string): HTMLElement {
  const summary = screen.getByText(label).closest("summary");
  const details = summary?.closest("details");
  if (!details) throw new Error(`no expandable section labeled ${label}`);
  return details;
}

describe("CandidateCard", () => {
  test("shows the candidate's name, the total raised as of the latest report, and outside spending for and against", () => {
    renderCard(beatty);

    expect(screen.getByRole("heading", { name: "Joyce Beatty" })).toBeInTheDocument();
    expect(section("Raised").querySelector("summary")).toHaveTextContent("Raised $1,639,373.70");
    expect(section("Spent for").querySelector("summary")).toHaveTextContent("Spent for $10.00");
    expect(screen.getByText("Spent against: none reported")).toBeInTheDocument();
  });

  test("lists the top five donors, ties going to the most recent, with the rest of the tie counted", () => {
    renderCard(beatty);
    fireEvent.click(screen.getByText("Raised"));

    const donors = within(section("Raised"))
      .getAllByRole("row")
      .slice(1) // the header row
      .map((row) => row.querySelectorAll("td")[1]?.textContent);

    expect(donors).toEqual([
      "Small donors ($200 or less)",
      "BANKPACAMERICAN BANKERS ASSOCIATION (ABA)", // short name, then the organization on its own line
      "PAC TWO",
      "PAC THREE",
      "NEWER TEN",
    ]);
    expect(within(section("Raised")).getByText("and 2 others also gave $10,000.00.")).toBeInTheDocument();
  });

  test("lists the spenders for the candidate", () => {
    renderCard(beatty);
    fireEvent.click(screen.getByText("Spent for"));

    expect(within(section("Spent for")).getByText("SIERRA CLUB INDEPENDENT ACTION")).toBeVisible();
  });

  test("gives a candidate with no reports and no outside spending a single line", () => {
    const dulaney: Candidate = {
      name: "Cleophus Dulaney",
      office,
      finance: { status: "no-reports", fecCandidateId: "H0OH03137", source: { url: "https://www.fec.gov/data/candidate/H0OH03137/", retrieved } },
      outsideSpending: { ...spending, fecCandidateId: "H0OH03137", support: { totalCents: 0, spenders: [] } },
    };

    renderCard(dulaney);

    expect(screen.getByText("No campaign finance reports or outside spending reported.")).toBeInTheDocument();
    expect(screen.queryByText(/Raised|Spent/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "FEC candidate record" })).toBeInTheDocument();
  });

  test("says 'No data' when nothing was fetched for the candidate", () => {
    renderCard({ name: "Someone", office });

    expect(screen.getByText("No data")).toBeInTheDocument();
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
  });

  test("lists each source in small print, with what it covers and when it was retrieved", () => {
    const { container } = renderCard(beatty);

    const sources = [...container.querySelectorAll(".card-sources p")].map((line) => line.textContent);
    expect(sources).toEqual([
      "Raised: FEC post-general report, Jan 1, 2025 – Nov 23, 2026; retrieved Dec 31, 2026.",
      "Donors: FEC itemized receipts, for the 2026 elections, through Sep 30, 2026; small donors are the whole 2025–26 cycle; retrieved Dec 31, 2026.",
      "Outside spending: FEC independent expenditures, regular reports only (24- and 48-hour notices not included); retrieved Dec 31, 2026.",
      "Names: FEC committee registrations; retrieved Dec 31, 2026.",
    ]);
    expect(screen.getByRole("link", { name: "FEC post-general report" })).toHaveAttribute("href", "https://docquery.fec.gov/pdf/post.pdf");
  });
});
