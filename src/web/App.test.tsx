// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { attachFinance, attachIds, attachOutsideSpending, buildBallot, type Ballot } from "../ballot.js";
import { parseCampaignFinanceFile } from "../campaign-finance.js";
import { idsByName } from "../data/candidate-ids.js";
import financeJson from "../data/fetched/campaign-finance.json" with { type: "json" };
import outsideSpendingJson from "../data/fetched/outside-spending.json" with { type: "json" };
import { candidates, issues } from "../data/oh/franklin/2026-11-03.js";
import { parseOutsideSpendingFile } from "../outside-spending.js";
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

  test("shows the fetched campaign finance for both candidates in the race", () => {
    const finance = parseCampaignFinanceFile(financeJson);
    const ballotWithData = buildBallot(attachFinance(attachIds(candidates, idsByName), finance), issues);

    render(<App ballot={ballotWithData} />);

    expect(screen.getAllByRole("heading", { name: "Campaign finance" })).toHaveLength(2);
    expect(screen.getByRole("row", { name: /Post-general report/ })).toBeInTheDocument();
    expect(screen.getByText("No campaign finance reports.")).toBeInTheDocument();
  });

  test("shows the fetched outside spending for both candidates in the race", () => {
    const spending = parseOutsideSpendingFile(outsideSpendingJson);
    const ballotWithData = buildBallot(attachOutsideSpending(attachIds(candidates, idsByName), spending), issues);

    render(<App ballot={ballotWithData} />);

    expect(screen.getAllByRole("heading", { name: "Outside spending" })).toHaveLength(2);
    expect(screen.getByText(/SIERRA CLUB INDEPENDENT ACTION \(super PAC\)/)).toBeInTheDocument();
  });

  test("says so when the race isn't on the ballot", () => {
    render(<App ballot={emptyBallot} />);

    expect(screen.getByText("This race isn't on the ballot.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
