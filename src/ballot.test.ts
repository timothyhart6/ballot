import { describe, expect, test } from "vitest";
import {
  attachFinance,
  attachIds,
  attachOutsideSpending,
  buildBallot,
  findByFecId,
  findRace,
  groupByRace,
  type Candidate,
  type CandidateIds,
  type Issue,
  unmatchedNames,
} from "./ballot.js";
import type { CampaignFinance } from "./campaign-finance.js";
import type { OutsideSpending } from "./outside-spending.js";

describe("groupByRace", () => {
  test("puts candidates running for the same office into one race", () => {
    const beatty: Candidate = { name: "Joyce Beatty", office: "US House District 3" };
    const brown: Candidate = { name: "Sherrod Brown", office: "US Senator" };
    const dulaney: Candidate = { name: "Cleophus Dulaney", office: "US House District 3" };

    const races = groupByRace([beatty, brown, dulaney]);

    expect(races).toEqual([
      { office: "US House District 3", candidates: [beatty, dulaney] },
      { office: "US Senator", candidates: [brown] },
    ]);
  });

  test("returns no races when there are no candidates", () => {
    expect(groupByRace([])).toEqual([]);
  });

  test("orders races by where their office first appears, not alphabetically", () => {
    const husted: Candidate = { name: "Jon Husted", office: "US Senator" };
    const faber: Candidate = { name: "Keith Faber", office: "Attorney General" };
    const brown: Candidate = { name: "Sherrod Brown", office: "US Senator" };

    const races = groupByRace([husted, faber, brown]);

    expect(races.map((r) => r.office)).toEqual(["US Senator", "Attorney General"]);
  });

  test("treats offices as the same race only when they match exactly", () => {
    const brown: Candidate = { name: "Sherrod Brown", office: "US Senator" };
    const husted: Candidate = { name: "Jon Husted", office: "U.S. Senator" };

    const races = groupByRace([brown, husted]);

    expect(races).toEqual([
      { office: "US Senator", candidates: [brown] },
      { office: "U.S. Senator", candidates: [husted] },
    ]);
  });
});

describe("buildBallot", () => {
  test("groups candidates into races and keeps issues alongside them", () => {
    const beatty: Candidate = { name: "Joyce Beatty", office: "US House District 3" };
    const photoId: Issue = {
      number: "3",
      title: "Proposed Constitutional Amendment",
      description: "To require voters to present photo identification in order to vote",
    };

    const ballot = buildBallot([beatty], [photoId]);

    expect(ballot).toEqual({
      races: [{ office: "US House District 3", candidates: [beatty] }],
      issues: [photoId],
    });
  });

  test("has an empty issue list when the ballot has no issues", () => {
    const beatty: Candidate = { name: "Joyce Beatty", office: "US House District 3" };

    const ballot = buildBallot([beatty], []);

    expect(ballot.issues).toEqual([]);
  });

  test("has an empty race list when the ballot has no candidates", () => {
    const photoId: Issue = {
      number: "3",
      title: "Proposed Constitutional Amendment",
      description: "To require voters to present photo identification in order to vote",
    };

    const ballot = buildBallot([], [photoId]);

    expect(ballot.races).toEqual([]);
  });
});

describe("Candidate ids", () => {
  test("keeps a candidate's source IDs when grouped into a race", () => {
    const beatty: Candidate = {
      name: "Joyce Beatty",
      office: "US House District 3",
      ids: { bioguide: "B001281", fec: ["H2OH03125"], wikidata: "Q976417" },
    };

    const races = groupByRace([beatty]);

    expect(races[0].candidates[0].ids).toEqual({
      bioguide: "B001281",
      fec: ["H2OH03125"],
      wikidata: "Q976417",
    });
  });

  test("keeps every FEC ID for a candidate who has run for more than one office", () => {
    const brown: Candidate = {
      name: "Sherrod Brown",
      office: "US Senator",
      ids: { fec: ["H2OH13033", "S6OH00163"] },
    };

    const races = groupByRace([brown]);

    expect(races[0].candidates[0].ids?.fec).toEqual(["H2OH13033", "S6OH00163"]);
  });
});

describe("attachIds", () => {
  test("gives a candidate the IDs listed under their name", () => {
    const beatty: Candidate = { name: "Joyce Beatty", office: "US House District 3" };
    const idsByName: Record<string, CandidateIds> = {
      "Joyce Beatty": { bioguide: "B001281", fec: ["H2OH03125"], wikidata: "Q976417" },
    };

    const result = attachIds([beatty], idsByName);

    expect(result).toEqual([
      {
        name: "Joyce Beatty",
        office: "US House District 3",
        ids: { bioguide: "B001281", fec: ["H2OH03125"], wikidata: "Q976417" },
      },
    ]);
  });

  test("leaves a candidate without an ids property when their name isn't listed", () => {
    const dulaney: Candidate = { name: "Cleophus Dulaney", office: "US House District 3" };
    const idsByName: Record<string, CandidateIds> = {
      "Joyce Beatty": { bioguide: "B001281", fec: ["H2OH03125"], wikidata: "Q976417" },
    };

    const result = attachIds([dulaney], idsByName);

    expect(result).toStrictEqual([{ name: "Cleophus Dulaney", office: "US House District 3" }]);
  });

  test("leaves every candidate unchanged when the crosswalk is empty", () => {
    const beatty: Candidate = { name: "Joyce Beatty", office: "US House District 3" };
    const dulaney: Candidate = { name: "Cleophus Dulaney", office: "US House District 3" };

    const result = attachIds([beatty, dulaney], {});

    expect(result).toStrictEqual([
      { name: "Joyce Beatty", office: "US House District 3" },
      { name: "Cleophus Dulaney", office: "US House District 3" },
    ]);
  });
});

describe("unmatchedNames", () => {
  test("lists crosswalk names that match no candidate", () => {
    const beatty: Candidate = { name: "Joyce Beatty", office: "US House District 3" };
    const brown: Candidate = { name: "Sherrod Brown", office: "US Senator" };
    const idsByName: Record<string, CandidateIds> = {
      "Joyce Beatty": { bioguide: "B001281" },
      "Sherrod C. Brown": { bioguide: "B000944" },
    };

    expect(unmatchedNames([beatty, brown], idsByName)).toEqual(["Sherrod C. Brown"]);
  });

  test("lists every crosswalk name when there are no candidates", () => {
    const idsByName: Record<string, CandidateIds> = {
      "Joyce Beatty": { bioguide: "B001281" },
      "Sherrod Brown": { bioguide: "B000944" },
    };

    expect(unmatchedNames([], idsByName)).toEqual(["Joyce Beatty", "Sherrod Brown"]);
  });
});

describe("findRace", () => {
  const beatty: Candidate = { name: "Joyce Beatty", office: "US House District 3" };
  const brown: Candidate = { name: "Sherrod Brown", office: "US Senator" };
  const ballot = buildBallot([beatty, brown], []);

  test("returns the race whose office matches", () => {
    expect(findRace(ballot, "US Senator")).toEqual({ office: "US Senator", candidates: [brown] });
  });

  test("returns undefined when no race has that office", () => {
    expect(findRace(ballot, "Governor")).toBeUndefined();
  });
});

describe("findByFecId", () => {
  // Any data keyed by FEC candidate ID will do; this one is not campaign finance.
  const entries = [
    { fecCandidateId: "H2OH13033", note: "House run" },
    { fecCandidateId: "S6OH00163", note: "Senate run" },
  ];

  test("finds the entry for a candidate's FEC ID, returning it unchanged", () => {
    const candidate: Candidate = { name: "Sherrod Brown", office: "US Senator", ids: { fec: ["S6OH00163"] } };

    expect(findByFecId(candidate, entries)).toBe(entries[1]);
  });

  test("tries the candidate's FEC IDs in their order, not the entries' order", () => {
    const candidate: Candidate = { name: "Sherrod Brown", office: "US Senator", ids: { fec: ["S6OH00163", "H2OH13033"] } };

    expect(findByFecId(candidate, entries)?.note).toBe("Senate run");
  });

  test("returns undefined for a candidate with no matching or no FEC IDs", () => {
    expect(findByFecId({ name: "A", office: "X", ids: { fec: ["H9XX00000"] } }, entries)).toBeUndefined();
    expect(findByFecId({ name: "B", office: "X" }, entries)).toBeUndefined();
  });
});

describe("attachFinance", () => {
  const source = { url: "https://www.fec.gov/data/candidate/H0OH03137/", retrieved: "2026-12-18" };
  const dulaneyFinance: CampaignFinance = { status: "no-reports", fecCandidateId: "H0OH03137", source };
  const dulaney: Candidate = {
    name: "Cleophus Dulaney",
    office: "US House District 3",
    ids: { fec: ["H0OH03137"] },
  };

  test("gives a candidate the entry with their FEC ID", () => {
    expect(attachFinance([dulaney], [dulaneyFinance])).toEqual([{ ...dulaney, finance: dulaneyFinance }]);
  });

  test("matches any of a candidate's FEC IDs, since the FEC issues one per office", () => {
    const brown: Candidate = { name: "Sherrod Brown", office: "US Senator", ids: { fec: ["H2OH13033", "S6OH00163"] } };
    const brownFinance: CampaignFinance = { status: "no-reports", fecCandidateId: "S6OH00163", source };

    expect(attachFinance([brown], [brownFinance])[0].finance).toBe(brownFinance);
  });

  test("leaves a candidate untouched when no entry matches", () => {
    const [result] = attachFinance([{ ...dulaney, ids: { fec: ["H9XX00000"] } }], [dulaneyFinance]);

    expect(result).toStrictEqual({ ...dulaney, ids: { fec: ["H9XX00000"] } });
  });

  test("leaves a candidate without FEC IDs untouched", () => {
    const noIds: Candidate = { name: "Someone", office: "US House District 3" };

    expect(attachFinance([noIds], [dulaneyFinance])[0]).toStrictEqual(noIds);
  });
});

describe("attachOutsideSpending", () => {
  const none = { totalCents: 0, spenders: [] };
  const dulaneySpending: OutsideSpending = {
    fecCandidateId: "H0OH03137",
    support: none,
    oppose: none,
    source: { url: "https://www.fec.gov/data/independent-expenditures/?candidate_id=H0OH03137", retrieved: "2026-12-30" },
  };
  const dulaney: Candidate = { name: "Cleophus Dulaney", office: "US House District 3", ids: { fec: ["H0OH03137"] } };

  test("gives a candidate the entry with their FEC ID", () => {
    expect(attachOutsideSpending([dulaney], [dulaneySpending])).toEqual([{ ...dulaney, outsideSpending: dulaneySpending }]);
  });

  test("leaves a candidate untouched when no entry matches", () => {
    const other: Candidate = { ...dulaney, ids: { fec: ["H9XX00000"] } };

    expect(attachOutsideSpending([other], [dulaneySpending])[0]).toStrictEqual(other);
  });
});
