import { describe, expect, test } from "vitest";
import { formatDate, formatDollars, formatPersonName } from "./format.js";

describe("formatDollars", () => {
  test("shows cents as dollars with separators", () => {
    expect(formatDollars(145625627)).toBe("$1,456,256.27");
  });

  test("always shows two decimal places", () => {
    expect(formatDollars(1250000)).toBe("$12,500.00");
  });
});

describe("formatDate", () => {
  test("shows an ISO date as a short US date", () => {
    expect(formatDate("2026-09-30")).toBe("Sep 30, 2026");
  });

  test("shows the same day whatever the visitor's time zone", () => {
    // January 1 is where a time zone slip would be most visible: it would show the previous year.
    expect(formatDate("2025-01-01")).toBe("Jan 1, 2025");
  });
});

describe("formatPersonName", () => {
  test("turns the FEC's LAST, FIRST MIDDLE into First Middle Last", () => {
    expect(formatPersonName("CLYBURN, JAMES E")).toBe("James E Clyburn");
  });

  test("recases a surname given alone", () => {
    expect(formatPersonName("BROWN")).toBe("Brown");
  });

  test("capitalizes after a hyphen or apostrophe", () => {
    expect(formatPersonName("O'NEIL-SMITH, MARY")).toBe("Mary O'Neil-Smith");
  });
});
