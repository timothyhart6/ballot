// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import type { Cutoff } from "../ranking.js";
import { MoneySection } from "./MoneySection.js";

type Entry = { name: string; amountCents: number };

const top: Cutoff<Entry> = {
  shown: [
    { name: "SMALL DONORS", amountCents: 4715567 },
    { name: "BANKPAC", amountCents: 1250000 },
    { name: "MACHINISTS", amountCents: 1000000 },
  ],
  leftOut: { count: 26, amountCents: 1000000 },
};

function renderSection(cutoff: Cutoff<Entry> = top) {
  return render(
    <MoneySection
      label="Raised"
      totalCents={163937370}
      top={cutoff}
      donorHeading="Donor"
      verb="gave"
      donor={(entry) => entry.name}
    />,
  );
}

describe("MoneySection", () => {
  test("shows the label and total, with the entries hidden until it's opened", () => {
    renderSection();

    expect(screen.getByText("Raised").closest("summary")).toHaveTextContent("Raised $1,639,373.70");
    expect(screen.getByRole("table", { hidden: true })).not.toBeVisible();
  });

  test("opens to a table of amount, then donor, in ranked order", () => {
    renderSection();

    fireEvent.click(screen.getByText("Raised"));

    expect(screen.getByRole("table")).toBeVisible();
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    const cells = rows.map((row) => [...row.querySelectorAll("th, td")].map((cell) => cell.textContent));
    expect(cells).toEqual([
      ["Amount", "Donor"],
      ["$47,155.67", "SMALL DONORS"],
      ["$12,500.00", "BANKPAC"],
      ["$10,000.00", "MACHINISTS"],
    ]);
  });

  test("says how many tied entries the cut left out", () => {
    renderSection();

    expect(screen.getByText("and 26 others also gave $10,000.00.", { exact: false })).toBeInTheDocument();
  });

  test("says 'other' for a single tied entry left out", () => {
    renderSection({ ...top, leftOut: { count: 1, amountCents: 1000000 } });

    expect(screen.getByText(/and 1 other also gave/)).toBeInTheDocument();
  });

  test("has no tie line when nothing tied was left out", () => {
    renderSection({ ...top, leftOut: null });

    expect(screen.queryByText(/also gave/)).not.toBeInTheDocument();
  });

  test("says 'none reported', with nothing to open, when there are no entries", () => {
    renderSection({ shown: [], leftOut: null });

    expect(screen.getByText("Raised: none reported")).toBeInTheDocument();
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
    expect(screen.queryByRole("table", { hidden: true })).not.toBeInTheDocument();
  });
});
