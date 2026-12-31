import { describe, expect, test } from "vitest";
import { type CommitteesFile, committeesById, parseCommitteesFile, parseFecCommittee, shortName } from "./committees.js";

// Rows shaped like the FEC's /committees/ results (unused fields left out).
const bankpac = {
  committee_id: "C00004275",
  name: "AMERICAN BANKERS ASSOCIATION PAC (BANKPAC)",
  affiliated_committee_name: "AMERICAN BANKERS ASSOCIATION (ABA)",
  designation: "B",
  sponsor_candidate_list: [],
};

const bridgePac = {
  committee_id: "C00399196",
  name: "BUILDING RELATIONSHIPS IN DIVERSE GEOGRAPHIC ENVIRONMENTS PAC (BRIDGE PAC)",
  affiliated_committee_name: "CLYBURN",
  designation: "D",
  sponsor_candidate_list: [{ sponsor_candidate_id: "H2SC02042", sponsor_candidate_name: "CLYBURN, JAMES E" }],
};

describe("parseFecCommittee", () => {
  test("reads a committee's official name and the organization behind it", () => {
    expect(parseFecCommittee(bankpac, "committees[0]")).toEqual({
      committeeId: "C00004275",
      name: "AMERICAN BANKERS ASSOCIATION PAC (BANKPAC)",
      organization: "AMERICAN BANKERS ASSOCIATION (ABA)",
      leadershipPacOf: null,
    });
  });

  test("treats an organization written as NONE, or left blank, as no organization", () => {
    expect(parseFecCommittee({ ...bankpac, affiliated_committee_name: "NONE" }, "c").organization).toBeNull();
    expect(parseFecCommittee({ ...bankpac, affiliated_committee_name: "  " }, "c").organization).toBeNull();
    expect(parseFecCommittee({ ...bankpac, affiliated_committee_name: null }, "c").organization).toBeNull();
  });

  test("gives a leadership PAC its sponsor's name, and no organization", () => {
    expect(parseFecCommittee(bridgePac, "c")).toMatchObject({ leadershipPacOf: "CLYBURN, JAMES E", organization: null });
  });

  test("falls back to the surname in the organization field when the sponsor has no name", () => {
    // Sherrod Brown's leadership PAC, as the FEC lists it.
    const americaWorks = {
      committee_id: "C00331694",
      name: "AMERICA WORKS FEDERAL PAC",
      affiliated_committee_name: "BROWN",
      designation: "D",
      sponsor_candidate_list: [{ sponsor_candidate_id: null, sponsor_candidate_name: null }],
    };

    expect(parseFecCommittee(americaWorks, "c")).toMatchObject({ leadershipPacOf: "BROWN", organization: null });
  });

  test("ignores a sponsor listed on a committee that isn't a leadership PAC", () => {
    expect(parseFecCommittee({ ...bridgePac, designation: "U" }, "c").leadershipPacOf).toBeNull();
  });

  test("rejects a malformed row, naming the field", () => {
    expect(() => parseFecCommittee({ ...bankpac, name: null }, "committees[3]")).toThrow(
      "committees[3].name should be text",
    );
    expect(() => parseFecCommittee({ ...bridgePac, sponsor_candidate_list: null }, "committees[3]")).toThrow(
      "committees[3].sponsor_candidate_list should be a list",
    );
  });
});

describe("parseCommitteesFile", () => {
  const file: CommitteesFile = {
    committees: [parseFecCommittee(bankpac, "a"), parseFecCommittee(bridgePac, "b")],
    source: { url: "https://www.fec.gov/data/committees/", retrieved: "2026-12-31" },
  };

  test("reads back what was written", () => {
    expect(parseCommitteesFile(JSON.parse(JSON.stringify(file)))).toEqual(file);
  });

  test("rejects a file that isn't an object, or an entry with a bad field, naming it", () => {
    expect(() => parseCommitteesFile([])).toThrow("committees.json should be an object");
    const bad = { ...file, committees: [{ ...file.committees[0], organization: 5 }] };
    expect(() => parseCommitteesFile(bad)).toThrow("committees.json.committees[0].organization should be text or null");
  });
});

describe("committeesById", () => {
  test("finds each committee by its ID", () => {
    const committees = [parseFecCommittee(bankpac, "a"), parseFecCommittee(bridgePac, "b")];

    const byId = committeesById(committees);

    expect(byId.get("C00399196")?.leadershipPacOf).toBe("CLYBURN, JAMES E");
    expect(byId.get("C00004275")?.name).toBe("AMERICAN BANKERS ASSOCIATION PAC (BANKPAC)");
    expect(byId.size).toBe(2);
  });
});

// Real committee names from Beatty's 2025-26 FEC data.
describe("shortName", () => {
  test("uses a short form given in parentheses", () => {
    expect(shortName("AMERICAN BANKERS ASSOCIATION PAC (BANKPAC)")).toBe("BANKPAC");
  });

  test("drops an AKA in the parentheses", () => {
    expect(shortName("BREAD FINANCIAL HOLDINGS, INC. PAC (AKA BREAD FINANCIAL PAC)")).toBe("BREAD FINANCIAL PAC");
  });

  test("keeps the name outside when the parentheses hold the long form", () => {
    expect(shortName("SEIU COPE (SERVICE EMPLOYEES INTERNATIONAL UNION COMMITTEE ON POLITICAL EDUCATION)")).toBe("SEIU COPE");
  });

  test("skips a former name, even one cut off with no closing parenthesis", () => {
    expect(shortName("TRUIST FINANCIAL CORPORATION FEDERAL PAC (FORMERLY SUNTRUST BANKS INC. POLITICAL ACTION CO")).toBe(
      "TRUIST FINANCIAL CORPORATION FEDERAL PAC",
    );
  });

  test("uses the full name when there are no parentheses", () => {
    expect(shortName("NISOURCE INC. PAC")).toBe("NISOURCE INC. PAC");
  });

  test("uses the first usable parenthetical when there are several", () => {
    expect(
      shortName(
        "THE AMERICAN SOCIETY OF PENSION PROFESSIONALS AND ACTUARIES POLITICAL ACTION COMMITTEE (ASPPA-NAPA PAC) A/K/A AMERICAN RETIREMENT ASSOCIATION POLITICAL ACTION COMMITTEE (ARA PAC)",
      ),
    ).toBe("ASPPA-NAPA PAC");
  });
});
