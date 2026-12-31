// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import type { OutsideSpender, OutsideSpending } from "../outside-spending.js";
import { CandidateOutsideSpending } from "./CandidateOutsideSpending.js";

function superPac(name: string, amountCents: number, expenditures = 1): OutsideSpender {
  return { committeeId: `C-${name}`, name, spenderType: "super-pac", amountCents, expenditures, latestDate: "2026-01-01" };
}

const none = { totalCents: 0, spenders: [] };
const source = { url: "https://www.fec.gov/data/independent-expenditures/?candidate_id=H2OH03125", retrieved: "2026-12-30" };

const spending: OutsideSpending = {
  fecCandidateId: "H2OH03125",
  support: {
    totalCents: 6500000,
    spenders: [
      superPac("BIG PAC", 2000000, 4),
      { committeeId: "C2", name: "OHIO PARTY", spenderType: "party", amountCents: 1500000, expenditures: 2, latestDate: "2026-01-01" },
      superPac("PAC A", 1000000),
      superPac("PAC B", 500000),
      superPac("PAC C", 500000),
      superPac("PAC D", 500000),
      superPac("SMALL PAC", 500),
    ],
  },
  oppose: { totalCents: 1000, spenders: [{ committeeId: "C3", name: "SOME GROUP", spenderType: "independent-expenditor", amountCents: 1000, expenditures: 1, latestDate: "2026-01-01" }] },
  source,
};

describe("CandidateOutsideSpending", () => {
  test("says there is no data when nothing was fetched for the candidate", () => {
    render(<CandidateOutsideSpending spending={undefined} />);

    expect(screen.getByText("No data")).toBeInTheDocument();
  });

  test("shows each side's total as its heading", () => {
    render(<CandidateOutsideSpending spending={spending} />);

    expect(screen.getByRole("heading", { name: "Spent for: $65,000.00" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Spent against: $10.00" })).toBeInTheDocument();
  });

  test("lists the top 5 spenders on a side, with ties for fifth place", () => {
    render(<CandidateOutsideSpending spending={spending} />);

    const [forList] = screen.getAllByRole("list"); // "Spent for" comes first
    if (!forList) throw new Error("expected a list of spenders");
    const items = within(forList).getAllByRole("listitem").map((item) => item.textContent);

    expect(items).toEqual([
      "BIG PAC (super PAC): $20,000.00 (4 expenditures)",
      "OHIO PARTY (party committee): $15,000.00 (2 expenditures)",
      "PAC A (super PAC): $10,000.00 (1 expenditure)",
      "PAC B (super PAC): $5,000.00 (1 expenditure)",
      "PAC C (super PAC): $5,000.00 (1 expenditure)",
      "PAC D (super PAC): $5,000.00 (1 expenditure)",
    ]);
  });

  test("names the spender type in plain words", () => {
    render(<CandidateOutsideSpending spending={spending} />);

    expect(screen.getByText("SOME GROUP (person or group, not a PAC): $10.00 (1 expenditure)")).toBeInTheDocument();
  });

  test("says 'None reported.' for a side with no spending", () => {
    render(<CandidateOutsideSpending spending={{ ...spending, oppose: none }} />);

    expect(screen.getByRole("heading", { name: "Spent against" })).toBeInTheDocument();
    expect(screen.getByText("None reported.")).toBeInTheDocument();
  });

  test("says notices are left out, and links to the source", () => {
    render(<CandidateOutsideSpending spending={spending} />);

    expect(screen.getByText(/24- or 48-hour notices/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "FEC independent expenditures" })).toHaveAttribute("href", source.url);
    expect(screen.getByText(/retrieved Dec 30, 2026/)).toBeInTheDocument();
  });
});
