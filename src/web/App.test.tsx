// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { buildBallot, type Ballot } from "../ballot.js";
import { candidates, issues } from "../data/oh/franklin/2026-11-03.js";
import { App } from "./App.js";

const realBallot = buildBallot(candidates, issues);
const emptyBallot: Ballot = { races: [], issues: [] };

describe("App", () => {
  test("renders the page heading", () => {
    render(<App ballot={realBallot} />);

    expect(screen.getByRole("heading", { name: "Ballot" })).toBeInTheDocument();
  });

  test("shows the 3rd District race from the ballot data, including Joyce Beatty", () => {
    render(<App ballot={realBallot} />);

    expect(
      screen.getByRole("heading", { name: "Representative to Congress (3rd District)" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Joyce Beatty")).toBeInTheDocument();
  });

  test("says so when the race isn't on the ballot", () => {
    render(<App ballot={emptyBallot} />);

    expect(screen.getByText("This race isn't on the ballot.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
