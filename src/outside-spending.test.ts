import { describe, expect, test } from "vitest";
import {
  type FecIndependentExpenditure,
  parseFecIndependentExpenditure,
  spenderType,
  summarizeOutsideSpending,
} from "./outside-spending.js";

// A counted row: a regular report, most recent version, supporting, for the 2026 general.
// Each test overrides only the fields it is about.
function expenditure(overrides: Partial<FecIndependentExpenditure>): FecIndependentExpenditure {
  return {
    committee_id: "C00483693",
    committee: { name: "SIERRA CLUB INDEPENDENT ACTION", committee_type: "O" },
    expenditure_amount: 10,
    support_oppose_indicator: "S",
    election_type: "G2026",
    is_notice: false,
    most_recent: true,
    memo_code: null,
    ...overrides,
  };
}

const slfPac = { committee_id: "C00571703", committee: { name: "SLF PAC", committee_type: "O" } };

describe("summarizeOutsideSpending", () => {
  test("puts spending for and against the candidate on separate sides", () => {
    const { support, oppose } = summarizeOutsideSpending([
      expenditure({}),
      expenditure({ ...slfPac, support_oppose_indicator: "O", expenditure_amount: 9000 }),
    ]);

    expect(support.spenders.map((s) => s.name)).toEqual(["SIERRA CLUB INDEPENDENT ACTION"]);
    expect(oppose.spenders.map((s) => s.name)).toEqual(["SLF PAC"]);
  });

  test("combines a spender's expenditures by committee ID, counting them, with its type", () => {
    const { support } = summarizeOutsideSpending([
      expenditure({ expenditure_amount: 10 }),
      expenditure({ expenditure_amount: 15.5 }),
    ]);

    expect(support.spenders).toEqual([
      { name: "SIERRA CLUB INDEPENDENT ACTION", spenderType: "super-pac", amountCents: 2550, expenditures: 2 },
    ]);
  });

  test("lists a spender on both sides in both", () => {
    const sentinel = { committee_id: "C00811166", committee: { name: "THE SENTINEL ACTION FUND", committee_type: "O" } };

    const { support, oppose } = summarizeOutsideSpending([
      expenditure({ ...sentinel, support_oppose_indicator: "S" }),
      expenditure({ ...sentinel, support_oppose_indicator: "O" }),
    ]);

    expect(support.spenders).toHaveLength(1);
    expect(oppose.spenders).toHaveLength(1);
  });

  test("leaves out notices, replaced versions, memo entries, and rows that are not for or against", () => {
    const { support, oppose } = summarizeOutsideSpending([
      expenditure({ is_notice: true }),
      expenditure({ most_recent: false }),
      expenditure({ memo_code: "X" }),
      expenditure({ support_oppose_indicator: null }),
      expenditure({ support_oppose_indicator: "N" }),
    ]);

    expect(support.spenders).toEqual([]);
    expect(oppose.spenders).toEqual([]);
  });

  test("keeps only spending for the 2026 primary or general", () => {
    const { support } = summarizeOutsideSpending([
      expenditure({ election_type: "P2026" }),
      expenditure({ election_type: "G2026" }),
      expenditure({ election_type: "S2026" }),
      expenditure({ election_type: "G2024" }),
      expenditure({ election_type: null }),
    ]);

    expect(support.spenders[0].expenditures).toBe(2);
  });

  test("totals each side in whole cents across all its spenders, largest spender first", () => {
    const { support } = summarizeOutsideSpending([
      expenditure({ expenditure_amount: 0.1 }),
      expenditure({ ...slfPac, expenditure_amount: 188855.85 }),
    ]);

    expect(support.totalCents).toBe(18885595);
    expect(support.spenders.map((s) => s.amountCents)).toEqual([18885585, 10]);
  });

  test("gives two empty sides when nothing was spent", () => {
    expect(summarizeOutsideSpending([])).toEqual({
      support: { totalCents: 0, spenders: [] },
      oppose: { totalCents: 0, spenders: [] },
    });
  });

  test("stops on an unexpected spender type in a counted row, but not in a row it leaves out", () => {
    const houseCampaign = { committee: { name: "SOME CAMPAIGN", committee_type: "H" } };

    expect(() => summarizeOutsideSpending([expenditure(houseCampaign)])).toThrow('outside spender: "H"');
    expect(() => summarizeOutsideSpending([expenditure({ ...houseCampaign, is_notice: true })])).not.toThrow();
  });
});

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
