// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import type { Contributor } from "../campaign-finance.js";
import type { Committee } from "../committees.js";
import type { OutsideSpender } from "../outside-spending.js";
import { type CommitteeLookup, ContributorCell, SpenderCell } from "./DonorCell.js";

const bankpac: Committee = {
  committeeId: "C00004275",
  name: "AMERICAN BANKERS ASSOCIATION PAC (BANKPAC)",
  organization: "AMERICAN BANKERS ASSOCIATION (ABA)",
  leadershipPacOf: null,
};
const bridgePac: Committee = {
  committeeId: "C00399196",
  name: "BUILDING RELATIONSHIPS IN DIVERSE GEOGRAPHIC ENVIRONMENTS PAC (BRIDGE PAC)",
  organization: null,
  leadershipPacOf: "CLYBURN, JAMES E",
};
const sierraClub: Committee = { committeeId: "C00483693", name: "SIERRA CLUB INDEPENDENT ACTION", organization: null, leadershipPacOf: null };
const committees: CommitteeLookup = new Map([bankpac, bridgePac, sierraClub].map((committee) => [committee.committeeId, committee]));

function committee(committeeId: string | null, name: string): Contributor {
  return { kind: "committee", committeeId, name, city: "WASHINGTON", state: "DC", amountCents: 1250000, donations: 5, latestDate: "2026-09-29" };
}

function renderContributor(contributor: Contributor) {
  return render(<ContributorCell contributor={contributor} committees={committees} />);
}

describe("ContributorCell", () => {
  test("shows a committee's short name, with the organization behind it", () => {
    renderContributor(committee("C00004275", "AMERICAN BANKERS ASSOCIATION PAC (BANKPAC)"));

    expect(screen.getByText("BANKPAC")).toBeInTheDocument();
    expect(screen.getByText("AMERICAN BANKERS ASSOCIATION (ABA)")).toHaveClass("donor-detail");
  });

  test("names a leadership PAC's sponsor", () => {
    renderContributor(committee("C00399196", "BRIDGE PAC"));

    expect(screen.getByText("BRIDGE PAC")).toBeInTheDocument();
    expect(screen.getByText("leadership PAC of James E Clyburn")).toBeInTheDocument();
  });

  test("shows only the short name when there is no organization", () => {
    const { container } = renderContributor(committee("C00483693", "SIERRA CLUB"));

    expect(container).toHaveTextContent(/^SIERRA CLUB INDEPENDENT ACTION$/);
  });

  test("falls back to the name the filing gave, for a committee with no ID or no details", () => {
    const { container, rerender } = renderContributor(committee(null, "FRIENDS OF FAVOR"));
    expect(container).toHaveTextContent(/^FRIENDS OF FAVOR$/);

    rerender(<ContributorCell contributor={committee("C99999999", "UNKNOWN PAC")} committees={committees} />);
    expect(container).toHaveTextContent(/^UNKNOWN PAC$/);
  });

  test("shows a transfer like a committee", () => {
    renderContributor({
      kind: "transfer", committeeId: "C00004275", name: "TYPED NAME", city: "COLUMBUS", state: "OH",
      amountCents: 100, transfers: 1, latestDate: "2026-01-01",
    });

    expect(screen.getByText("BANKPAC")).toBeInTheDocument();
  });

  test("shows an individual by name only", () => {
    const { container } = renderContributor({
      kind: "individual", name: "SMITH, JANE", city: "COLUMBUS", state: "OH", amountCents: 330000, date: "2026-03-05",
    });

    expect(container).toHaveTextContent(/^SMITH, JANE$/);
  });

  test("labels small donors", () => {
    renderContributor({ kind: "small-donors", amountCents: 4715567 });

    expect(screen.getByText("Small donors ($200 or less)")).toBeInTheDocument();
  });
});

describe("SpenderCell", () => {
  test("shows an outside spender like a committee", () => {
    const spender: OutsideSpender = {
      committeeId: "C00004275", name: "TYPED NAME", spenderType: "pac", amountCents: 100, expenditures: 1, latestDate: "2026-01-01",
    };

    render(<SpenderCell spender={spender} committees={committees} />);

    expect(screen.getByText("BANKPAC")).toBeInTheDocument();
    expect(screen.getByText("AMERICAN BANKERS ASSOCIATION (ABA)")).toBeInTheDocument();
  });
});
