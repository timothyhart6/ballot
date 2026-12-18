// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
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

    expect(screen.getAllByRole("heading", { name: "Campaign finance" })).toHaveLength(2);
    expect(screen.getByText("No data")).toBeInTheDocument();
    expect(screen.getByText("No campaign finance reports.")).toBeInTheDocument();
  });
});
