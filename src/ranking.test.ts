import { describe, expect, test } from "vitest";
import type { Contributor } from "./campaign-finance.js";
import { topWithTies } from "./ranking.js";

function committee(name: string, amountCents: number): Contributor {
  return { kind: "committee", committeeId: null, name, city: "COLUMBUS", state: "OH", amountCents, donations: 1, latestDate: "2026-01-01" };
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

  test("works on any items with an amount in cents, returning them unchanged", () => {
    const spenders = [
      { name: "SMALL FUND", amountCents: 10 },
      { name: "BIG FUND", amountCents: 900 },
    ];

    const top = topWithTies(spenders, 1);

    expect(top).toEqual([{ name: "BIG FUND", amountCents: 900 }]);
    expect(top[0]).toBe(spenders[1]);
  });
});
