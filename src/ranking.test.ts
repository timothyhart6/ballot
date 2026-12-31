import { describe, expect, test } from "vitest";
import type { Contributor } from "./campaign-finance.js";
import { topWithCutoff, topWithTies } from "./ranking.js";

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

describe("topWithCutoff", () => {
  type Item = { name: string; amountCents: number; date?: string };
  const item = (name: string, amountCents: number, date?: string): Item => ({ name, amountCents, date });
  const dateOf = (entry: Item) => entry.date;
  const names = (entries: Item[]) => entries.map((entry) => entry.name);

  test("shows exactly the five largest, largest first", () => {
    const list = [10, 70, 30, 60, 50, 20, 40].map((n) => item(`PAC ${n}`, n, "2026-01-01"));

    const { shown } = topWithCutoff(list, 5, dateOf);

    expect(shown.map((entry) => entry.amountCents)).toEqual([70, 60, 50, 40, 30]);
  });

  test("breaks a tie by the most recent date", () => {
    const list = [item("OLD", 50, "2025-11-01"), item("NEW", 50, "2026-09-29"), item("MIDDLE", 50, "2026-03-15")];

    expect(names(topWithCutoff(list, 2, dateOf).shown)).toEqual(["NEW", "MIDDLE"]);
  });

  test("puts an item with no date after the dated items it ties with", () => {
    const list = [item("SMALL DONORS", 50), item("PAC", 50, "2025-01-01")];

    expect(names(topWithCutoff(list, 2, dateOf).shown)).toEqual(["PAC", "SMALL DONORS"]);
  });

  test("counts the tied items the cut left out, with their amount", () => {
    const list = [item("A", 90, "2026-01-01"), ...["B", "C", "D"].map((name) => item(name, 50, "2026-01-01"))];

    expect(topWithCutoff(list, 2, dateOf).leftOut).toEqual({ count: 2, amountCents: 50 });
  });

  test("leaves out nothing tied when the cut falls between different amounts", () => {
    const list = [90, 80, 70, 60, 50, 40].map((n) => item(`PAC ${n}`, n, "2026-01-01"));

    expect(topWithCutoff(list, 5, dateOf).leftOut).toBeNull();
  });

  test("shows everyone, with nothing left out, when there are fewer than five", () => {
    const result = topWithCutoff([item("A", 5), item("B", 9)], 5, dateOf);

    expect(names(result.shown)).toEqual(["B", "A"]);
    expect(result.leftOut).toBeNull();
  });

  test("returns nothing for an empty list", () => {
    expect(topWithCutoff([], 5, dateOf)).toEqual({ shown: [], leftOut: null });
  });
});
