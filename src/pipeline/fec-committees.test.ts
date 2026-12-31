import { describe, expect, test } from "vitest";
import type { CampaignFinance } from "../campaign-finance.js";
import type { OutsideSpending } from "../outside-spending.js";
import type { Fetch, FecClient } from "./fec-client.js";
import { committeeIdsIn, fetchCommittees } from "./fec-committees.js";

// A fake FEC that knows every committee: it answers each request with one row per ID asked
// for, except the IDs in `unknown`.
function fakeFec(unknown: string[] = []): { client: FecClient; urls: URL[] } {
  const urls: URL[] = [];
  const fakeFetch: Fetch = async (input) => {
    const url = new URL(String(input));
    urls.push(url);
    const results = url.searchParams
      .getAll("committee_id")
      .filter((id) => !unknown.includes(id))
      .map((id) => ({
        committee_id: id,
        name: `COMMITTEE ${id}`,
        affiliated_committee_name: null,
        designation: "B",
        sponsor_candidate_list: [],
      }));
    return Response.json({ results, pagination: { count: results.length } });
  };
  return { client: { apiKey: "test-key-123", fetch: fakeFetch }, urls };
}

// "C001", "C002", ... : n distinct committee IDs.
function ids(n: number): string[] {
  return Array.from({ length: n }, (_, index) => `C${String(index + 1).padStart(3, "0")}`);
}

describe("fetchCommittees", () => {
  test("asks for at most 50 committees per request", async () => {
    const { client, urls } = fakeFec();

    const file = await fetchCommittees(client, ids(120), "2026-12-31");

    expect(urls.map((url) => url.searchParams.getAll("committee_id").length)).toEqual([50, 50, 20]);
    expect(urls.every((url) => url.pathname === "/v1/committees/")).toBe(true);
    expect(file.committees).toHaveLength(120);
  });

  test("asks for each committee once, even when it's listed twice", async () => {
    const { client, urls } = fakeFec();

    const file = await fetchCommittees(client, ["C002", "C001", "C002"], "2026-12-31");

    expect(urls[0]?.searchParams.getAll("committee_id")).toEqual(["C001", "C002"]);
    expect(file.committees.map((committee) => committee.committeeId)).toEqual(["C001", "C002"]);
  });

  test("makes no requests when there are no committees", async () => {
    const { client, urls } = fakeFec();

    const file = await fetchCommittees(client, [], "2026-12-31");

    expect(urls).toHaveLength(0);
    expect(file.committees).toEqual([]);
  });

  test("puts each committee in our shape, with the FEC's committee search as the source", async () => {
    const { client } = fakeFec();

    expect(await fetchCommittees(client, ["C001"], "2026-12-31")).toEqual({
      committees: [{ committeeId: "C001", name: "COMMITTEE C001", organization: null, leadershipPacOf: null }],
      source: { url: "https://www.fec.gov/data/committees/", retrieved: "2026-12-31" },
    });
  });

  test("stops with an error naming any committee the FEC doesn't return", async () => {
    const { client } = fakeFec(["C002"]);

    await expect(fetchCommittees(client, ids(3), "2026-12-31")).rejects.toThrow("The FEC returned no committee for C002");
  });
});

describe("committeeIdsIn", () => {
  const source = { url: "https://www.fec.gov/data/", retrieved: "2026-12-31" };
  const place = { city: "WASHINGTON", state: "DC", amountCents: 100, latestDate: "2026-01-01" };
  const finance: CampaignFinance[] = [
    {
      status: "reported",
      fecCandidateId: "H1",
      totals: [],
      contributors: [
        { kind: "committee", committeeId: "C-GAVE", name: "A PAC", donations: 1, ...place },
        { kind: "committee", committeeId: null, name: "NO ID PAC", donations: 1, ...place },
        { kind: "transfer", committeeId: "C-TRANSFERRED", name: "A FUND", transfers: 1, ...place },
        { kind: "individual", name: "SMITH, JANE", city: "COLUMBUS", state: "OH", amountCents: 100, date: "2026-01-01" },
        { kind: "small-donors", amountCents: 100 },
      ],
      itemizedThrough: "2026-09-30",
      contributorsSource: source,
    },
    { status: "no-reports", fecCandidateId: "H2", source },
  ];
  const spender = { spenderType: "super-pac" as const, amountCents: 100, expenditures: 1, latestDate: "2026-01-01" };
  const outsideSpending: OutsideSpending[] = [
    {
      fecCandidateId: "H1",
      support: { totalCents: 100, spenders: [{ committeeId: "C-FOR", name: "FOR PAC", ...spender }] },
      oppose: { totalCents: 200, spenders: [{ committeeId: "C-AGAINST", name: "AGAINST PAC", ...spender }, { committeeId: "C-GAVE", name: "A PAC", ...spender }] },
      source,
    },
  ];

  test("collects every committee that gave, transferred, or spent for or against, each once", () => {
    expect([...committeeIdsIn(finance, outsideSpending)].sort()).toEqual(["C-AGAINST", "C-FOR", "C-GAVE", "C-TRANSFERRED"]);
  });

  test("finds nothing when there are no committees", () => {
    expect(committeeIdsIn([{ status: "no-reports", fecCandidateId: "H2", source }], []).size).toBe(0);
  });
});
