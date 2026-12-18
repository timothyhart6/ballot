import { describe, expect, test } from "vitest";
import { type Contributor, type FecReceipt, rankContributors, topWithTies } from "./campaign-finance.js";

// A valid 2026 PAC donation; each test overrides only the fields it is about.
function receipt(overrides: Partial<FecReceipt>): FecReceipt {
  return {
    contributor_name: "SOME PAC",
    contributor_city: "WASHINGTON",
    contributor_state: "DC",
    contributor_id: "C00000001",
    contribution_receipt_amount: 1000,
    contribution_receipt_date: "2026-05-01",
    election_type: "P2026",
    memo_code: null,
    line_number: "11C",
    ...overrides,
  };
}

function person(name: string, amount: number): FecReceipt {
  return receipt({ contributor_name: name, contributor_id: null, line_number: "11AI", contribution_receipt_amount: amount });
}

describe("rankContributors", () => {
  test("leaves out memo entries", () => {
    const ranked = rankContributors([receipt({ memo_code: "X" })], 0);

    expect(ranked).toEqual([]);
  });

  test("keeps only donations designated for the 2026 primary or general", () => {
    const ranked = rankContributors(
      [
        receipt({ contributor_id: "A", election_type: "P2026" }),
        receipt({ contributor_id: "B", election_type: "G2026" }),
        receipt({ contributor_id: "C", election_type: "P2025" }),
        receipt({ contributor_id: "D", election_type: "P2028" }),
        receipt({ contributor_id: "E", election_type: null }),
      ],
      0,
    );

    expect(ranked).toHaveLength(2);
  });

  test("leaves out receipts that are not contributions, like refunds received", () => {
    const ranked = rankContributors([receipt({ line_number: "14" }), receipt({ line_number: "15" })], 0);

    expect(ranked).toEqual([]);
  });

  test("combines a committee's donations by its committee ID", () => {
    const ranked = rankContributors(
      [
        receipt({ contributor_name: "FEDERAL EXPRESS PAC", contribution_receipt_amount: 5000 }),
        receipt({ contributor_name: "FEDEX CORPORATION PAC", contribution_receipt_amount: 2500 }),
      ],
      0,
    );

    expect(ranked).toEqual([
      { kind: "committee", name: "FEDERAL EXPRESS PAC", city: "WASHINGTON", state: "DC", amountCents: 750000, donations: 2 },
    ]);
  });

  test("combines donations from a committee with no ID by its exact name", () => {
    const local = { contributor_name: "FRIENDS OF FAVOR", contributor_id: null, line_number: "11C" };

    const ranked = rankContributors([receipt(local), receipt(local), receipt({ ...local, contributor_name: "FRIENDS OF OTHER" })], 0);

    expect(ranked.map((c) => c.amountCents)).toEqual([200000, 100000]);
  });

  test("keeps each individual donation separate, even with the same name", () => {
    const ranked = rankContributors([person("SMITH, JANE", 100), person("SMITH, JANE", 100)], 0);

    expect(ranked).toHaveLength(2);
  });

  test("does not combine individuals who gave through the same conduit", () => {
    const viaActBlue = { line_number: "11AI", contributor_id: "C00401224" };

    const ranked = rankContributors(
      [receipt({ ...viaActBlue, contributor_name: "SMITH, JANE" }), receipt({ ...viaActBlue, contributor_name: "DOE, JOHN" })],
      0,
    );

    expect(ranked.map((c) => c.kind)).toEqual(["individual", "individual"]);
  });

  test("records an individual donation with its date", () => {
    const ranked = rankContributors([person("SMITH, JANE", 250)], 0);

    expect(ranked).toEqual([
      { kind: "individual", name: "SMITH, JANE", city: "WASHINGTON", state: "DC", amountCents: 25000, date: "2026-05-01" },
    ]);
  });

  test("adds small donors as one entry, ranked by amount with everyone else", () => {
    const ranked = rankContributors([person("SMITH, JANE", 100), person("DOE, JOHN", 900)], 50000);

    expect(ranked.map((c) => c.kind)).toEqual(["individual", "small-donors", "individual"]);
  });

  test("leaves out small donors when there are none", () => {
    expect(rankContributors([], 0)).toEqual([]);
  });

  test("converts dollars to whole cents without floating point drift", () => {
    const ranked = rankContributors([person("A", 0.1), person("B", 188855.85)], 0);

    expect(ranked.map((c) => c.amountCents)).toEqual([18885585, 10]);
  });

  test("uses empty text when the city or state is missing", () => {
    const [entry] = rankContributors([receipt({ contributor_city: null, contributor_state: null })], 0);

    expect(entry).toMatchObject({ city: "", state: "" });
  });
});

function committee(name: string, amountCents: number): Contributor {
  return { kind: "committee", name, city: "COLUMBUS", state: "OH", amountCents, donations: 1 };
}

describe("topWithTies", () => {
  test("returns the largest five, largest first, when there is no tie at fifth", () => {
    const list = [10, 70, 30, 60, 50, 20, 40].map((n) => committee(`PAC ${n}`, n));

    const amounts = topWithTies(list, 5).map((c) => c.amountCents);

    expect(amounts).toEqual([70, 60, 50, 40, 30]);
  });

  test("includes everyone tied with the fifth place amount", () => {
    const list = [90, 80, 70, 60, 50, 50, 50, 40].map((n, i) => committee(`PAC ${i}`, n));

    const amounts = topWithTies(list, 5).map((c) => c.amountCents);

    expect(amounts).toEqual([90, 80, 70, 60, 50, 50, 50]);
  });

  test("adds nobody extra when the tie is above fifth place", () => {
    const list = [90, 90, 90, 60, 50, 40].map((n, i) => committee(`PAC ${i}`, n));

    expect(topWithTies(list, 5)).toHaveLength(5);
  });

  test("returns everyone when there are fewer than five", () => {
    const list = [committee("A", 5), committee("B", 9)];

    expect(topWithTies(list, 5).map((c) => c.amountCents)).toEqual([9, 5]);
  });

  test("returns an empty list for no contributors", () => {
    expect(topWithTies([], 5)).toEqual([]);
  });

  test("ranks small donors and individuals alongside committees", () => {
    const smallDonors: Contributor = { kind: "small-donors", amountCents: 500 };
    const person: Contributor = {
      kind: "individual", name: "SMITH, JANE", city: "COLUMBUS", state: "OH",
      amountCents: 300, date: "2026-03-01",
    };

    const top = topWithTies([person, committee("PAC", 100), smallDonors], 2);

    expect(top).toEqual([smallDonors, person]);
  });

  test("does not reorder the list it was given", () => {
    const list = [committee("A", 1), committee("B", 2)];

    topWithTies(list, 5);

    expect(list.map((c) => c.amountCents)).toEqual([1, 2]);
  });
});
