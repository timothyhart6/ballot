import { describe, expect, test } from "vitest";
import { fetchCampaignFinance } from "./fec-campaign-finance.js";
import type { Fetch, FecClient } from "./fec-client.js";

const KEY = "test-key-123";

// A fake FEC: answers each request with the canned results for its path, as one page.
function fakeFec(resultsByPath: Record<string, unknown[]>): { client: FecClient; urls: URL[] } {
  const urls: URL[] = [];
  const fakeFetch: Fetch = async (input) => {
    const url = new URL(String(input));
    urls.push(url);
    const path = url.pathname.replace("/v1", "");
    const results = resultsByPath[path];
    if (!results) return new Response("not found", { status: 404 });
    return Response.json({ results, pagination: { count: results.length } });
  };
  return { client: { apiKey: KEY, fetch: fakeFetch }, urls };
}

const report = {
  report_type: "12G", coverage_start_date: "2025-01-01T00:00:00", coverage_end_date: "2026-10-14T00:00:00",
  file_number: 1, total_receipts_period: 1000, total_disbursements_period: 400, cash_on_hand_end_period: 600,
  individual_unitemized_contributions_period: "50.00", pdf_url: "https://docquery.fec.gov/pdf/pre.pdf",
};

const receipt = {
  contributor_name: "SOME PAC", contributor_city: "WASHINGTON", contributor_state: "DC", contributor_id: "C9",
  contribution_receipt_amount: 500, contribution_receipt_date: "2026-09-29", election_type: "G2026",
  memo_code: null, line_number: "11C",
};

describe("fetchCampaignFinance", () => {
  test("reports 'no reports' for a candidate the FEC lists as not yet a statutory candidate", async () => {
    const { client } = fakeFec({
      "/candidate/H0OH03137/committees/": [],
      "/candidate/H0OH03137/": [{ candidate_status: "N" }],
    });

    expect(await fetchCampaignFinance(client, "H0OH03137", "2026-12-18")).toEqual({
      status: "no-reports",
      fecCandidateId: "H0OH03137",
      source: { url: "https://www.fec.gov/data/candidate/H0OH03137/", retrieved: "2026-12-18" },
    });
  });

  test("stops with an error if a candidate has no committee for any other reason", async () => {
    const { client } = fakeFec({
      "/candidate/H1/committees/": [],
      "/candidate/H1/": [{ candidate_status: "C" }],
    });

    await expect(fetchCampaignFinance(client, "H1", "2026-12-18")).rejects.toThrow(
      "H1 has FEC status C but no 2026 campaign committee",
    );
  });

  test("builds totals and ranked contributors from the principal committee's filings", async () => {
    const { client, urls } = fakeFec({
      "/candidate/H2OH03125/committees/": [
        { committee_id: "C_OTHER", designation: "J" },
        { committee_id: "C00507368", designation: "P" },
      ],
      "/committee/C00507368/reports/": [report],
      "/schedules/schedule_a/": [receipt, { ...receipt, contribution_receipt_date: "2026-08-01" }],
    });

    const finance = await fetchCampaignFinance(client, "H2OH03125", "2026-12-18");

    expect(finance).toEqual({
      status: "reported",
      fecCandidateId: "H2OH03125",
      totals: [
        {
          report: "pre-general", periodStart: "2025-01-01", periodEnd: "2026-10-14",
          raisedCents: 100000, spentCents: 40000, cashOnHandCents: 60000,
          source: { url: "https://docquery.fec.gov/pdf/pre.pdf", retrieved: "2026-12-18" },
        },
      ],
      contributors: [
        {
          kind: "committee", committeeId: "C9", name: "SOME PAC", city: "WASHINGTON", state: "DC",
          amountCents: 100000, donations: 2, latestDate: "2026-09-29",
        },
        { kind: "small-donors", amountCents: 5000 },
      ],
      itemizedThrough: "2026-09-29",
      contributorsSource: {
        url: "https://www.fec.gov/data/receipts/?committee_id=C00507368&two_year_transaction_period=2026",
        retrieved: "2026-12-18",
      },
    });
    const receiptsUrl = urls.find((url) => url.pathname.endsWith("/schedule_a/"));
    expect(receiptsUrl?.searchParams.get("committee_id")).toBe("C00507368");
    expect(receiptsUrl?.searchParams.get("two_year_transaction_period")).toBe("2026");
  });

  test("stops with an error if an FEC row is not the expected shape", async () => {
    const { client } = fakeFec({
      "/candidate/H2/committees/": [{ committee_id: "C1", designation: "P" }],
      "/committee/C1/reports/": [{ ...report, file_number: "1" }],
      "/schedules/schedule_a/": [],
    });

    await expect(fetchCampaignFinance(client, "H2", "2026-12-18")).rejects.toThrow(
      "reports[0].file_number should be a whole number",
    );
  });
});
