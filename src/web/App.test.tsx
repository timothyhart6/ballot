// @vitest-environment jsdom
import { describe, expect, test } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { attachFinance, attachIds, attachOutsideSpending, buildBallot, type Ballot } from "../ballot.js";
import { parseCampaignFinanceFile } from "../campaign-finance.js";
import { committeesById, parseCommitteesFile } from "../committees.js";
import { idsByName } from "../data/candidate-ids.js";
import financeJson from "../data/fetched/campaign-finance.json" with { type: "json" };
import committeesJson from "../data/fetched/committees.json" with { type: "json" };
import outsideSpendingJson from "../data/fetched/outside-spending.json" with { type: "json" };
import { candidates, issues } from "../data/oh/franklin/2026-11-03.js";
import { parseOutsideSpendingFile } from "../outside-spending.js";
import { App } from "./App.js";

const realBallot = buildBallot(candidates, issues);
const emptyBallot: Ballot = { races: [], issues: [] };
const committees = parseCommitteesFile(committeesJson);

function renderApp(ballot: Ballot) {
  return render(<App ballot={ballot} committees={committeesById(committees.committees)} committeesSource={committees.source} />);
}

describe("App", () => {
  test("renders the page heading", () => {
    renderApp(realBallot);

    expect(screen.getByRole("heading", { name: "Ballot" })).toBeInTheDocument();
  });

  test("shows the 3rd District race from the ballot data, including Joyce Beatty", () => {
    renderApp(realBallot);

    expect(
      screen.getByRole("heading", { name: "Representative to Congress (3rd District)" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Joyce Beatty")).toBeInTheDocument();
  });

  test("shows a card for each candidate in the race, from the fetched data", () => {
    const finance = parseCampaignFinanceFile(financeJson);
    const spending = parseOutsideSpendingFile(outsideSpendingJson);
    const withData = attachOutsideSpending(attachFinance(attachIds(candidates, idsByName), finance), spending);

    renderApp(buildBallot(withData, issues));

    const [beatty, dulaney] = screen.getAllByRole("article");
    if (!beatty || !dulaney) throw new Error("expected a card for each candidate");

    // Beatty: the total raised, opening to her donors, with BANKPAC named by its short name.
    const raised = within(beatty).getByText("Raised");
    expect(raised.closest("summary")).toHaveTextContent("Raised $1,639,373.70");
    fireEvent.click(raised);
    expect(within(beatty).getByText("BANKPAC")).toBeVisible();
    expect(within(beatty).getByText("SIERRA CLUB INDEPENDENT ACTION", { exact: false }).closest("details")).not.toBeNull();

    // Dulaney: one line.
    expect(within(dulaney).getByText("No campaign finance reports or outside spending reported.")).toBeInTheDocument();
  });

  test("says so when the race isn't on the ballot", () => {
    renderApp(emptyBallot);

    expect(screen.getByText("This race isn't on the ballot.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
