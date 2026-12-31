import { describe, expect, test } from "vitest";
import type { Fetch, FecClient } from "./fec-client.js";
import { fetchOutsideSpending } from "./fec-outside-spending.js";

// A fake FEC that answers every request with the same rows, as one page.
function fakeFec(results: unknown[]): { client: FecClient; urls: URL[] } {
  const urls: URL[] = [];
  const fakeFetch: Fetch = async (input) => {
    urls.push(new URL(String(input)));
    return Response.json({ results, pagination: { count: results.length } });
  };
  return { client: { apiKey: "test-key-123", fetch: fakeFetch }, urls };
}

const row = {
  committee_id: "C00135368",
  committee: { name: "SIERRA CLUB INDEPENDENT ACTION", committee_type: "O" },
  expenditure_amount: 10,
  expenditure_date: "2026-04-07",
  support_oppose_indicator: "S",
  election_type: "G2026",
  is_notice: false,
  most_recent: true,
  memo_code: null,
};

describe("fetchOutsideSpending", () => {
  test("asks for one candidate's regular-report rows for the 2026 cycle", async () => {
    const { client, urls } = fakeFec([]);

    await fetchOutsideSpending(client, "H2OH03125", "2026-12-29");

    expect(urls).toHaveLength(1);
    expect(urls[0]?.pathname).toBe("/v1/schedules/schedule_e/");
    expect(Object.fromEntries(urls[0]?.searchParams ?? [])).toMatchObject({
      candidate_id: "H2OH03125",
      cycle: "2026",
      is_notice: "false",
      most_recent: "true",
    });
  });

  test("summarizes the rows for and against, with the FEC page as the source", async () => {
    const against = { ...row, committee_id: "C2", committee: { name: "SOME PAC", committee_type: "Q" }, support_oppose_indicator: "O" };
    const { client } = fakeFec([row, against]);

    expect(await fetchOutsideSpending(client, "H2OH03125", "2026-12-29")).toEqual({
      fecCandidateId: "H2OH03125",
      support: {
        totalCents: 1000,
        spenders: [
          {
            committeeId: "C00135368", name: "SIERRA CLUB INDEPENDENT ACTION", spenderType: "super-pac",
            amountCents: 1000, expenditures: 1, latestDate: "2026-04-07",
          },
        ],
      },
      oppose: {
        totalCents: 1000,
        spenders: [
          { committeeId: "C2", name: "SOME PAC", spenderType: "pac", amountCents: 1000, expenditures: 1, latestDate: "2026-04-07" },
        ],
      },
      source: {
        url: "https://www.fec.gov/data/independent-expenditures/?candidate_id=H2OH03125&two_year_transaction_period=2026",
        retrieved: "2026-12-29",
      },
    });
  });

  test("gives empty sides for a candidate with no outside spending", async () => {
    const { client } = fakeFec([]);

    const spending = await fetchOutsideSpending(client, "H0OH03137", "2026-12-29");

    expect(spending.support).toEqual({ totalCents: 0, spenders: [] });
    expect(spending.oppose).toEqual({ totalCents: 0, spenders: [] });
  });

  test("stops with an error naming a malformed row", async () => {
    const { client } = fakeFec([row, { ...row, expenditure_amount: "10" }]);

    await expect(fetchOutsideSpending(client, "H2OH03125", "2026-12-29")).rejects.toThrow(
      "expenditures[1].expenditure_amount should be a number",
    );
  });
});
