// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import type { Race } from "../ballot.js";
import { RaceView } from "./RaceView.js";

const race: Race = {
  office: "Representative to Congress (3rd District)",
  candidates: [
    { name: "Joyce Beatty", office: "Representative to Congress (3rd District)" },
    { name: "Cleophus Dulaney", office: "Representative to Congress (3rd District)" },
  ],
};

describe("RaceView", () => {
  test("shows the office as a heading", () => {
    render(<RaceView race={race} />);

    expect(
      screen.getByRole("heading", { name: "Representative to Congress (3rd District)" }),
    ).toBeInTheDocument();
  });

  test("lists every candidate in ballot order, each under their own heading", () => {
    render(<RaceView race={race} />);

    const names = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    expect(names).toEqual(["Joyce Beatty", "Cleophus Dulaney"]);
  });

  test("shows campaign finance under each candidate", () => {
    const withFinance: Race = {
      ...race,
      candidates: [
        race.candidates[0],
        {
          ...race.candidates[1],
          finance: {
            status: "no-reports",
            fecCandidateId: "H0OH03137",
            source: { url: "https://www.fec.gov/data/candidate/H0OH03137/", retrieved: "2026-12-18" },
          },
        },
      ],
    };

    render(<RaceView race={withFinance} />);

    const financeHeadings = screen.getAllByRole("heading", { name: "Campaign finance" });
    expect(financeHeadings).toHaveLength(2);
    // Outside spending says "No data" too, so look only inside Beatty's finance section.
    const beattyFinance = financeHeadings[0]?.closest("section");
    if (!beattyFinance) throw new Error("the finance heading should be inside a section");
    expect(within(beattyFinance).getByText("No data")).toBeInTheDocument();
    expect(screen.getByText("No campaign finance reports.")).toBeInTheDocument();
  });

  test("shows outside spending under each candidate", () => {
    render(<RaceView race={race} />);

    expect(screen.getAllByRole("heading", { name: "Outside spending" })).toHaveLength(2);
  });
});
