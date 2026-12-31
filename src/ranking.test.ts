import { describe, expect, test } from "vitest";
import { topWithCutoff } from "./ranking.js";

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
