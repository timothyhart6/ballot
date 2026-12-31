// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import type { CampaignFinance, Contributor } from "../campaign-finance.js";
import { CandidateFinance } from "./CandidateFinance.js";

const retrieved = "2026-12-18";

function committee(name: string, amountCents: number, donations = 1): Contributor {
  return { kind: "committee", committeeId: null, name, city: "WASHINGTON", state: "DC", amountCents, donations, latestDate: "2026-01-01" };
}

const reported: CampaignFinance = {
  status: "reported",
  fecCandidateId: "H2OH03125",
  totals: [
    {
      report: "pre-general", periodStart: "2025-01-01", periodEnd: "2026-10-14",
      raisedCents: 145625627, spentCents: 143706991, cashOnHandCents: 273175986,
      source: { url: "https://docquery.fec.gov/pdf/pre.pdf", retrieved },
    },
    {
      report: "post-general", periodStart: "2025-01-01", periodEnd: "2026-11-23",
      raisedCents: 163937370, spentCents: 177004260, cashOnHandCents: 258190460,
      source: { url: "https://docquery.fec.gov/pdf/post.pdf", retrieved },
    },
  ],
  contributors: [
    { kind: "small-donors", amountCents: 4715567 },
    committee("BANKPAC", 1250000, 5),
    { kind: "individual", name: "SMITH, JANE", city: "COLUMBUS", state: "OH", amountCents: 1100000, date: "2026-03-05" },
    committee("PAC A", 1000000),
    committee("PAC B", 1000000),
    committee("PAC C", 1000000),
    committee("SMALLER PAC", 500000),
  ],
  itemizedThrough: "2026-09-30",
  contributorsSource: { url: "https://www.fec.gov/data/receipts/?committee_id=C00507368", retrieved },
};

describe("CandidateFinance", () => {
  test("says there is no data when nothing was fetched for the candidate", () => {
    render(<CandidateFinance finance={undefined} />);

    expect(screen.getByText("No data")).toBeInTheDocument();
  });

  test("explains a candidate with no campaign finance reports, with its source", () => {
    const finance: CampaignFinance = {
      status: "no-reports",
      fecCandidateId: "H0OH03137",
      source: { url: "https://www.fec.gov/data/candidate/H0OH03137/", retrieved },
    };

    render(<CandidateFinance finance={finance} />);

    expect(screen.getByText("No campaign finance reports.")).toBeInTheDocument();
    expect(screen.getByText(/not yet a statutory candidate/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "FEC candidate record" })).toHaveAttribute(
      "href",
      "https://www.fec.gov/data/candidate/H0OH03137/",
    );
  });

  test("shows raised, spent, and cash on hand as of each report, linked to the report", () => {
    render(<CandidateFinance finance={reported} />);

    const preGeneral = screen.getByRole("row", { name: /Pre-general report/ });
    expect(within(preGeneral).getByText("$1,456,256.27")).toBeInTheDocument();
    expect(within(preGeneral).getByText("$1,437,069.91")).toBeInTheDocument();
    expect(within(preGeneral).getByText("$2,731,759.86")).toBeInTheDocument();
    expect(preGeneral).toHaveTextContent("Jan 1, 2025 – Oct 14, 2026");
    expect(within(preGeneral).getByRole("link")).toHaveAttribute("href", "https://docquery.fec.gov/pdf/pre.pdf");

    const postGeneral = screen.getByRole("row", { name: /Post-general report/ });
    expect(within(postGeneral).getByText("$1,639,373.70")).toBeInTheDocument();
  });

  test("lists the top five contributors, plus everyone tied for fifth", () => {
    render(<CandidateFinance finance={reported} />);

    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items).toHaveLength(6);
    expect(screen.queryByText(/SMALLER PAC/)).not.toBeInTheDocument();
  });

  test("describes each kind of contributor", () => {
    render(<CandidateFinance finance={reported} />);

    const items = within(screen.getByRole("list")).getAllByRole("listitem").map((item) => item.textContent);
    expect(items[0]).toBe("Small donors ($200 or less), whole 2025–26 cycle: $47,155.67");
    expect(items[1]).toBe("BANKPAC, WASHINGTON, DC: $12,500.00 (5 donations)");
    expect(items[2]).toBe("SMITH, JANE, COLUMBUS, OH: $11,000.00 on Mar 5, 2026");
    expect(items[3]).toBe("PAC A, WASHINGTON, DC: $10,000.00 (1 donation)");
  });

  test("describes a transfer from another committee, with how many transfers", () => {
    const transfer = (name: string, amountCents: number, transfers: number): Contributor => ({
      kind: "transfer", committeeId: null, name, city: "COLUMBUS", state: "OH", amountCents, transfers, latestDate: "2026-01-01",
    });
    const finance: CampaignFinance = {
      ...reported,
      contributors: [transfer("OHIO GRASSROOTS VICTORY FUND", 45000000, 3), transfer("THE LIFTOFF FUND", 1570000, 1)],
    };

    render(<CandidateFinance finance={finance} />);

    const items = within(screen.getByRole("list")).getAllByRole("listitem").map((item) => item.textContent);
    expect(items).toEqual([
      "OHIO GRASSROOTS VICTORY FUND, COLUMBUS, OH: $450,000.00 (transferred from another committee, 3 transfers)",
      "THE LIFTOFF FUND, COLUMBUS, OH: $15,700.00 (transferred from another committee, 1 transfer)",
    ]);
  });

  test("says what the contributor list covers and links its source", () => {
    render(<CandidateFinance finance={reported} />);

    expect(screen.getByText(/itemized through Sep 30, 2026/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "FEC itemized receipts" })).toHaveAttribute(
      "href",
      "https://www.fec.gov/data/receipts/?committee_id=C00507368",
    );
  });
});
