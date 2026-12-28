import { describe, expect, test } from "vitest";
import {
  type Contributor,
  type FecReceipt,
  type FecReport,
  type CampaignFinance,
  latestVersions,
  parseCampaignFinance,
  parseCampaignFinanceFile,
  parseFecReceipt,
  parseFecReport,
  rankContributors,
  summarizeReports,
  topWithTies,
} from "./campaign-finance.js";

// One filed report; tests override the period, type, and amounts they are about.
function report(overrides: Partial<FecReport>): FecReport {
  return {
    report_type: "Q1",
    coverage_start_date: "2025-01-01T00:00:00",
    coverage_end_date: "2025-03-31T00:00:00",
    file_number: 100,
    total_receipts_period: 0,
    total_disbursements_period: 0,
    cash_on_hand_end_period: 0,
    individual_unitemized_contributions_period: "0",
    pdf_url: "https://docquery.fec.gov/pdf/report.pdf",
    ...overrides,
  };
}

// A cycle of three reports: April quarterly, pre-general, post-general.
const q1 = report({ total_receipts_period: 100, total_disbursements_period: 10, cash_on_hand_end_period: 1000, individual_unitemized_contributions_period: "1.50" });
const preGeneral = report({
  report_type: "12G", coverage_start_date: "2026-10-01T00:00:00", coverage_end_date: "2026-10-14T00:00:00",
  file_number: 200, total_receipts_period: 20, total_disbursements_period: 5, cash_on_hand_end_period: 1015,
  individual_unitemized_contributions_period: "2.25", pdf_url: "https://docquery.fec.gov/pdf/pre.pdf",
});
const postGeneral = report({
  report_type: "30G", coverage_start_date: "2026-10-15T00:00:00", coverage_end_date: "2026-11-23T00:00:00",
  file_number: 300, total_receipts_period: 7, total_disbursements_period: 50, cash_on_hand_end_period: 972,
  individual_unitemized_contributions_period: "0.25", pdf_url: "https://docquery.fec.gov/pdf/post.pdf",
});

describe("latestVersions", () => {
  test("keeps only the version of a report with the highest file number", () => {
    const amended = { ...preGeneral, file_number: 250, total_receipts_period: 99 };

    expect(latestVersions([amended, preGeneral])).toEqual([amended]);
  });

  test("keeps reports of the same type for different periods", () => {
    const q3of2025 = report({ report_type: "Q3", coverage_start_date: "2025-07-01T00:00:00" });
    const q3of2026 = report({ report_type: "Q3", coverage_start_date: "2026-07-01T00:00:00" });

    expect(latestVersions([q3of2025, q3of2026])).toHaveLength(2);
  });

  test("returns reports oldest period first", () => {
    expect(latestVersions([postGeneral, q1, preGeneral])).toEqual([q1, preGeneral, postGeneral]);
  });
});

describe("summarizeReports", () => {
  test("totals at the pre-general report count every report up to it", () => {
    const { totals } = summarizeReports([q1, preGeneral, postGeneral], "2026-12-18");

    expect(totals[0]).toEqual({
      report: "pre-general",
      periodStart: "2025-01-01",
      periodEnd: "2026-10-14",
      raisedCents: 12000,
      spentCents: 1500,
      cashOnHandCents: 101500,
      source: { url: "https://docquery.fec.gov/pdf/pre.pdf", retrieved: "2026-12-18" },
    });
  });

  test("totals at the post-general report keep counting past the pre-general one", () => {
    const { totals } = summarizeReports([q1, preGeneral, postGeneral], "2026-12-18");

    expect(totals[1]).toMatchObject({
      report: "post-general",
      periodStart: "2025-01-01",
      periodEnd: "2026-11-23",
      raisedCents: 12700,
      spentCents: 6500,
      cashOnHandCents: 97200,
    });
  });

  test("counts only the newest version of an amended report", () => {
    const original = { ...q1, file_number: 50, total_receipts_period: 5000 };

    const { totals } = summarizeReports([original, q1, preGeneral], "2026-12-18");

    expect(totals[0].raisedCents).toBe(12000);
  });

  test("gives only pre-general totals before the post-general report is filed", () => {
    const { totals } = summarizeReports([q1, preGeneral], "2026-12-18");

    expect(totals.map((t) => t.report)).toEqual(["pre-general"]);
  });

  test("gives no totals before the pre-general report is filed", () => {
    expect(summarizeReports([q1], "2026-12-18").totals).toEqual([]);
  });

  test("adds up small donors across every report, from the API's text amounts", () => {
    const { smallDonorsCents } = summarizeReports([q1, preGeneral, postGeneral], "2026-12-18");

    expect(smallDonorsCents).toBe(400);
  });

  test("adds amounts in whole cents, without floating point drift", () => {
    const a = report({ total_receipts_period: 0.1, coverage_start_date: "2025-01-01T00:00:00" });
    const b = report({ total_receipts_period: 0.2, coverage_start_date: "2025-04-01T00:00:00" });
    const pre = { ...preGeneral, total_receipts_period: 0 };

    expect(summarizeReports([a, b, pre], "2026-12-18").totals[0].raisedCents).toBe(30);
  });
});

// A valid 2026 PAC donation; each test overrides only the fields it is about.
function receipt(overrides: Partial<FecReceipt>): FecReceipt {
  return {
    contributor_name: "SOME PAC",
    contributor_city: "WASHINGTON",
    contributor_state: "DC",
    contributor_id: "C00000001",
    contribution_receipt_amount: 1000,
    contribution_receipt_date: "2026-05-01",
    election_type: "P2026",
    memo_code: null,
    line_number: "11C",
    ...overrides,
  };
}

function person(name: string, amount: number): FecReceipt {
  return receipt({ contributor_name: name, contributor_id: null, line_number: "11AI", contribution_receipt_amount: amount });
}

describe("rankContributors", () => {
  test("leaves out memo entries", () => {
    const ranked = rankContributors([receipt({ memo_code: "X" })], 0);

    expect(ranked).toEqual([]);
  });

  test("keeps only donations designated for the 2026 primary or general", () => {
    const ranked = rankContributors(
      [
        receipt({ contributor_id: "A", election_type: "P2026" }),
        receipt({ contributor_id: "B", election_type: "G2026" }),
        receipt({ contributor_id: "C", election_type: "P2025" }),
        receipt({ contributor_id: "D", election_type: "P2028" }),
        receipt({ contributor_id: "E", election_type: null }),
      ],
      0,
    );

    expect(ranked).toHaveLength(2);
  });

  test("leaves out receipts that are not contributions, like refunds received", () => {
    const ranked = rankContributors([receipt({ line_number: "14" }), receipt({ line_number: "15" })], 0);

    expect(ranked).toEqual([]);
  });

  test("combines a committee's donations by its committee ID", () => {
    const ranked = rankContributors(
      [
        receipt({ contributor_name: "FEDERAL EXPRESS PAC", contribution_receipt_amount: 5000 }),
        receipt({ contributor_name: "FEDEX CORPORATION PAC", contribution_receipt_amount: 2500 }),
      ],
      0,
    );

    expect(ranked).toEqual([
      { kind: "committee", name: "FEDERAL EXPRESS PAC", city: "WASHINGTON", state: "DC", amountCents: 750000, donations: 2 },
    ]);
  });

  test("combines donations from a committee with no ID by its exact name", () => {
    const local = { contributor_name: "FRIENDS OF FAVOR", contributor_id: null, line_number: "11C" };

    const ranked = rankContributors([receipt(local), receipt(local), receipt({ ...local, contributor_name: "FRIENDS OF OTHER" })], 0);

    expect(ranked.map((c) => c.amountCents)).toEqual([200000, 100000]);
  });

  test("keeps each individual donation separate, even with the same name", () => {
    const ranked = rankContributors([person("SMITH, JANE", 100), person("SMITH, JANE", 100)], 0);

    expect(ranked).toHaveLength(2);
  });

  test("does not combine individuals who gave through the same conduit", () => {
    const viaActBlue = { line_number: "11AI", contributor_id: "C00401224" };

    const ranked = rankContributors(
      [receipt({ ...viaActBlue, contributor_name: "SMITH, JANE" }), receipt({ ...viaActBlue, contributor_name: "DOE, JOHN" })],
      0,
    );

    expect(ranked.map((c) => c.kind)).toEqual(["individual", "individual"]);
  });

  test("records an individual donation with its date", () => {
    const ranked = rankContributors([person("SMITH, JANE", 250)], 0);

    expect(ranked).toEqual([
      { kind: "individual", name: "SMITH, JANE", city: "WASHINGTON", state: "DC", amountCents: 25000, date: "2026-05-01" },
    ]);
  });

  test("adds small donors as one entry, ranked by amount with everyone else", () => {
    const ranked = rankContributors([person("SMITH, JANE", 100), person("DOE, JOHN", 900)], 50000);

    expect(ranked.map((c) => c.kind)).toEqual(["individual", "small-donors", "individual"]);
  });

  test("leaves out small donors when there are none", () => {
    expect(rankContributors([], 0)).toEqual([]);
  });

  test("converts dollars to whole cents without floating point drift", () => {
    const ranked = rankContributors([person("A", 0.1), person("B", 188855.85)], 0);

    expect(ranked.map((c) => c.amountCents)).toEqual([18885585, 10]);
  });

  test("uses empty text when the city or state is missing", () => {
    const [entry] = rankContributors([receipt({ contributor_city: null, contributor_state: null })], 0);

    expect(entry).toMatchObject({ city: "", state: "" });
  });
});

// A valid 2026 transfer from a joint fundraising committee, shaped like Brown's real rows.
function transfer(overrides: Partial<FecReceipt>): FecReceipt {
  return receipt({
    contributor_name: "OHIO GRASSROOTS VICTORY FUND",
    contributor_city: "COLUMBUS",
    contributor_state: "OH",
    contributor_id: "C00916296",
    line_number: "12",
    ...overrides,
  });
}

describe("rankContributors, transfers", () => {
  test("lists a transfer from another committee at its amount", () => {
    const ranked = rankContributors([transfer({ contribution_receipt_amount: 450000 })], 0);

    expect(ranked).toEqual([
      { kind: "transfer", name: "OHIO GRASSROOTS VICTORY FUND", city: "COLUMBUS", state: "OH", amountCents: 45000000, transfers: 1 },
    ]);
  });

  test("combines a committee's transfers by its committee ID, counting them", () => {
    const ranked = rankContributors(
      [transfer({ contribution_receipt_amount: 450000 }), transfer({ contribution_receipt_amount: 9067.11 })],
      0,
    );

    expect(ranked).toEqual([
      { kind: "transfer", name: "OHIO GRASSROOTS VICTORY FUND", city: "COLUMBUS", state: "OH", amountCents: 45906711, transfers: 2 },
    ]);
  });

  test("combines transfers from a committee with no ID by its exact name", () => {
    const noId = { contributor_id: null };

    const ranked = rankContributors(
      [transfer(noId), transfer(noId), transfer({ ...noId, contributor_name: "THE LIFTOFF FUND" })],
      0,
    );

    expect(ranked.map((c) => c.amountCents)).toEqual([200000, 100000]);
  });

  test("leaves out the donors listed under a transfer, so the money is counted once", () => {
    const ranked = rankContributors(
      [
        transfer({ contribution_receipt_amount: 9067.11 }),
        // Memo entries: an original donor's share, and the unitemized small donors' share.
        transfer({ memo_code: "X", contributor_name: "KALISH, GILBERT", contributor_id: null, contribution_receipt_amount: 2.5 }),
        transfer({ memo_code: "X", contributor_name: "OHIO GRASSROOTS VICTORY FUND - UNITEMIZED", contribution_receipt_amount: 9692 }),
      ],
      0,
    );

    expect(ranked).toHaveLength(1);
    expect(ranked[0]).toMatchObject({ kind: "transfer", amountCents: 906711, transfers: 1 });
  });

  test("leaves out a transfer not designated for the 2026 primary or general", () => {
    const ranked = rankContributors([transfer({ election_type: "P2028" }), transfer({ election_type: null })], 0);

    expect(ranked).toEqual([]);
  });

  test("lists a committee that both donates and transfers as two entries", () => {
    const sameCommittee = { contributor_id: "C00000001", contributor_name: "SOME PAC" };

    const ranked = rankContributors([receipt(sameCommittee), transfer(sameCommittee)], 0);

    expect(ranked.map((c) => c.kind).sort()).toEqual(["committee", "transfer"]);
  });
});

function committee(name: string, amountCents: number): Contributor {
  return { kind: "committee", name, city: "COLUMBUS", state: "OH", amountCents, donations: 1 };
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
});

describe("parseCampaignFinance", () => {
  const source = { url: "https://www.fec.gov/data/", retrieved: "2026-12-18" };
  const reported: CampaignFinance = {
    status: "reported",
    fecCandidateId: "H2OH03125",
    totals: [
      {
        report: "pre-general", periodStart: "2025-01-01", periodEnd: "2026-10-14",
        raisedCents: 100, spentCents: 50, cashOnHandCents: 900, source,
      },
    ],
    contributors: [
      { kind: "small-donors", amountCents: 500 },
      { kind: "committee", name: "SOME PAC", city: "WASHINGTON", state: "DC", amountCents: 400, donations: 2 },
      { kind: "transfer", name: "SOME VICTORY FUND", city: "COLUMBUS", state: "OH", amountCents: 350, transfers: 3 },
      { kind: "individual", name: "SMITH, JANE", city: "COLUMBUS", state: "OH", amountCents: 300, date: "2026-05-01" },
    ],
    itemizedThrough: "2026-09-30",
    contributorsSource: source,
  };
  const noReports: CampaignFinance = { status: "no-reports", fecCandidateId: "H0OH03137", source };

  // What reading the JSON file gives back: plain data the type system knows nothing about.
  function asJson(value: unknown): unknown {
    return JSON.parse(JSON.stringify(value));
  }

  test("accepts a candidate with reports, including every kind of contributor", () => {
    expect(parseCampaignFinance(asJson(reported), "[0]")).toEqual(reported);
  });

  test("accepts a candidate with no reports", () => {
    expect(parseCampaignFinance(asJson(noReports), "[0]")).toEqual(noReports);
  });

  test("rejects an unknown status, naming the field and the allowed values", () => {
    const bad = asJson({ ...noReports, status: "pending" });

    expect(() => parseCampaignFinance(bad, "[0]")).toThrow(
      '[0].status should be "reported" or "no-reports"',
    );
  });

  test("rejects a missing field", () => {
    const bad = asJson({ status: "no-reports", source });

    expect(() => parseCampaignFinance(bad, "[0]")).toThrow("[0].fecCandidateId should be text");
  });

  test("rejects an amount sent as text", () => {
    const bad = asJson({ ...reported, totals: [{ ...reported.totals[0], raisedCents: "100" }] });

    expect(() => parseCampaignFinance(bad, "[0]")).toThrow("[0].totals[0].raisedCents should be a whole number");
  });

  test("rejects an amount that is not whole cents", () => {
    const bad = asJson({ ...reported, contributors: [{ kind: "small-donors", amountCents: 12.5 }] });

    expect(() => parseCampaignFinance(bad, "[0]")).toThrow("[0].contributors[0].amountCents should be a whole number");
  });

  test("rejects an unknown kind of contributor", () => {
    const bad = asJson({ ...reported, contributors: [{ kind: "corporation", amountCents: 1 }] });

    expect(() => parseCampaignFinance(bad, "[0]")).toThrow(
      '[0].contributors[0].kind should be "individual", "committee", "transfer", or "small-donors"',
    );
  });

  test("rejects a transfer without a count of transfers", () => {
    const transfer = { kind: "transfer", name: "SOME VICTORY FUND", city: "COLUMBUS", state: "OH", amountCents: 350 };
    const bad = asJson({ ...reported, contributors: [transfer] });

    expect(() => parseCampaignFinance(bad, "[0]")).toThrow("[0].contributors[0].transfers should be a whole number");
  });

  test("rejects a report other than pre-general or post-general", () => {
    const bad = asJson({ ...reported, totals: [{ ...reported.totals[0], report: "Q3" }] });

    expect(() => parseCampaignFinance(bad, "[0]")).toThrow("[0].totals[0].report should be");
  });

  test("rejects an entry that is not an object", () => {
    expect(() => parseCampaignFinance(null, "[0]")).toThrow("[0] should be an object");
  });

  test("reads a whole file, naming each entry by its position", () => {
    expect(parseCampaignFinanceFile(asJson([reported, noReports]))).toEqual([reported, noReports]);
    expect(() => parseCampaignFinanceFile(asJson([reported, { status: "x" }]))).toThrow("campaign-finance.json[1].fecCandidateId should be text");
  });

  test("rejects a file that is not a list", () => {
    expect(() => parseCampaignFinanceFile({})).toThrow("campaign-finance.json should be a list");
  });
});

describe("parseFecReceipt", () => {
  // Shaped like a real row from /schedules/schedule_a/, which has many more fields.
  const row = {
    contributor_name: "PNC PAC", contributor_city: "WASHINGTON", contributor_state: "DC",
    contributor_id: "C00035519", contribution_receipt_amount: 5000, contribution_receipt_date: "2025-09-11",
    election_type: "P2026", memo_code: null, line_number: "11C",
    sub_id: "4080720251215632335", contributor_employer: null, pdf_url: "https://docquery.fec.gov/x.pdf",
  };

  test("keeps the fields we use and drops the rest", () => {
    expect(parseFecReceipt(row, "row")).toEqual({
      contributor_name: "PNC PAC", contributor_city: "WASHINGTON", contributor_state: "DC",
      contributor_id: "C00035519", contribution_receipt_amount: 5000, contribution_receipt_date: "2025-09-11",
      election_type: "P2026", memo_code: null, line_number: "11C",
    });
  });

  test("accepts null where the API leaves a field empty", () => {
    const sparse = { ...row, contributor_city: null, contributor_state: null, contributor_id: null, election_type: null };

    expect(parseFecReceipt(sparse, "row")).toMatchObject({ contributor_city: null, election_type: null });
  });

  test("rejects an amount sent as text", () => {
    expect(() => parseFecReceipt({ ...row, contribution_receipt_amount: "5000" }, "row")).toThrow(
      "row.contribution_receipt_amount should be a number",
    );
  });

  test("rejects a row with no date", () => {
    expect(() => parseFecReceipt({ ...row, contribution_receipt_date: null }, "row")).toThrow(
      "row.contribution_receipt_date should be text",
    );
  });
});

describe("parseFecReport", () => {
  // Shaped like a real row from /committee/{id}/reports/.
  const row = {
    report_type: "30G", coverage_start_date: "2026-10-15T00:00:00", coverage_end_date: "2026-11-23T00:00:00",
    file_number: 2051925, total_receipts_period: 183117.43, total_disbursements_period: 332972.69,
    cash_on_hand_end_period: 2581904.6, individual_unitemized_contributions_period: "9362.43",
    pdf_url: "https://docquery.fec.gov/pdf/203/202612019945630203/202612019945630203.pdf",
    most_recent: true, total_receipts_ytd: "1587889.89",
  };

  test("keeps the fields we use, including the unitemized amount the API sends as text", () => {
    const { most_recent, total_receipts_ytd, ...expected } = row;

    expect(parseFecReport(row, "report")).toEqual(expected);
  });

  test("rejects a file number that is not a whole number", () => {
    expect(() => parseFecReport({ ...row, file_number: "2051925" }, "report")).toThrow(
      "report.file_number should be a whole number",
    );
  });

  test("rejects a report with no PDF link", () => {
    expect(() => parseFecReport({ ...row, pdf_url: null }, "report")).toThrow("report.pdf_url should be text");
  });
});
