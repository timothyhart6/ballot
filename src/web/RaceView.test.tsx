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

  test("lists every candidate in ballot order", () => {
    render(<RaceView race={race} />);

    const names = screen.getAllByRole("listitem").map((item) => item.textContent);
    expect(names).toEqual(["Joyce Beatty", "Cleophus Dulaney"]);
  });
});
