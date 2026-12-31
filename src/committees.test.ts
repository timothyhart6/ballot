import { describe, expect, test } from "vitest";
import { type CommitteesFile, parseCommitteesFile, parseFecCommittee } from "./committees.js";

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

  test("gives a leadership PAC its sponsor's name", () => {
    expect(parseFecCommittee(bridgePac, "c").leadershipPacOf).toBe("CLYBURN, JAMES E");
  });

  test("ignores a sponsor listed on a committee that isn't a leadership PAC", () => {
    expect(parseFecCommittee({ ...bridgePac, designation: "U" }, "c").leadershipPacOf).toBeNull();
  });

  test("rejects a malformed row, naming the field", () => {
    expect(() => parseFecCommittee({ ...bankpac, name: null }, "committees[3]")).toThrow(
      "committees[3].name should be text",
    );
    expect(() => parseFecCommittee({ ...bankpac, sponsor_candidate_list: null }, "committees[3]")).toThrow(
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
