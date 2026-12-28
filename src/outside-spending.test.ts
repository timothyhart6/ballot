import { describe, expect, test } from "vitest";
import { spenderType } from "./outside-spending.js";

describe("spenderType", () => {
  test("maps each FEC committee type code that makes independent expenditures", () => {
    const codes = ["O", "U", "V", "W", "N", "Q", "X", "Y", "I"];

    expect(codes.map(spenderType)).toEqual([
      "super-pac",
      "single-candidate",
      "hybrid-pac",
      "hybrid-pac",
      "pac",
      "pac",
      "party",
      "party",
      "independent-expenditor",
    ]);
  });

  test("rejects any other code, naming it", () => {
    expect(() => spenderType("H")).toThrow('Unexpected FEC committee type for an outside spender: "H"');
    expect(() => spenderType("")).toThrow('outside spender: ""');
  });

  test("rejects a name that every object has, which a plain-object lookup would accept", () => {
    expect(() => spenderType("toString")).toThrow("Unexpected FEC committee type");
  });
});
