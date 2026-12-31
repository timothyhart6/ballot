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

function renderRace() {
  render(<RaceView race={race} committees={new Map()} committeesSource={{ url: "https://www.fec.gov/data/committees/", retrieved: "2026-12-31" }} />);
}

describe("RaceView", () => {
  test("shows the office as a heading", () => {
    renderRace();

    expect(screen.getByRole("heading", { name: "Representative to Congress (3rd District)" })).toBeInTheDocument();
  });

  test("lists every candidate in ballot order, each under their own heading", () => {
    renderRace();

    const names = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    expect(names).toEqual(["Joyce Beatty", "Cleophus Dulaney"]);
  });

  test("gives each candidate a card", () => {
    renderRace();

    expect(screen.getAllByRole("article")).toHaveLength(2);
  });
});
