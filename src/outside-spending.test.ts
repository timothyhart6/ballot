import { describe, expect, test } from "vitest";
import { parseFecIndependentExpenditure, spenderType } from "./outside-spending.js";

describe("parseFecIndependentExpenditure", () => {
  // Shaped like Sierra Club's real row for Beatty, which has many more fields.
  const row = {
    committee_id: "C00483693",
    committee: { committee_id: "C00483693", name: "SIERRA CLUB INDEPENDENT ACTION", committee_type: "O", state: "CA" },
    expenditure_amount: 10,
    support_oppose_indicator: "S",
    election_type: "P2026",
    is_notice: false,
    most_recent: true,
    memo_code: null,
    candidate_id: "H2OH03125",
    expenditure_description: "WEBSITE ENDORSEMENT",
    pdf_url: "https://docquery.fec.gov/x.pdf",
  };

  test("keeps the fields we use, including the nested spender, and drops the rest", () => {
    expect(parseFecIndependentExpenditure(row, "row")).toEqual({
      committee_id: "C00483693",
      committee: { name: "SIERRA CLUB INDEPENDENT ACTION", committee_type: "O" },
      expenditure_amount: 10,
      support_oppose_indicator: "S",
      election_type: "P2026",
      is_notice: false,
      most_recent: true,
      memo_code: null,
    });
  });

  test("accepts null where the API leaves a field empty", () => {
    const sparse = { ...row, support_oppose_indicator: null, election_type: null };

    expect(parseFecIndependentExpenditure(sparse, "row")).toMatchObject({ support_oppose_indicator: null, election_type: null });
  });

  test("rejects a row with no spender, naming the field", () => {
    expect(() => parseFecIndependentExpenditure({ ...row, committee: null }, "row")).toThrow("row.committee should be an object");
  });

  test("names the nested field when the spender is incomplete", () => {
    const noType = { ...row, committee: { name: "SIERRA CLUB INDEPENDENT ACTION" } };

    expect(() => parseFecIndependentExpenditure(noType, "row")).toThrow("row.committee.committee_type should be text");
  });

  test("rejects a notice flag sent as text", () => {
    expect(() => parseFecIndependentExpenditure({ ...row, is_notice: "false" }, "row")).toThrow(
      "row.is_notice should be true or false",
    );
  });
});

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
