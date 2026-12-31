import { describe, expect, test } from "vitest";
import { type Fetch, type FecClient, fecGet, fecGetAll } from "./fec-client.js";

const KEY = "test-key-123";

// A stand-in for `fetch`: answers each request with the next canned response, and
// records every URL it was asked for. No network is used.
function fakeClient(responses: Response[]): { client: FecClient; urls: URL[] } {
  const urls: URL[] = [];
  const fakeFetch: Fetch = async (input) => {
    urls.push(new URL(String(input)));
    const response = responses.shift();
    if (!response) throw new Error("fake fetch: no more responses");
    return response;
  };
  return { client: { apiKey: KEY, fetch: fakeFetch }, urls };
}

function page(results: unknown[], pagination: Record<string, unknown>): Response {
  return Response.json({ results, pagination });
}

describe("fecGet", () => {
  test("requests the path with the parameters and the API key", async () => {
    const { client, urls } = fakeClient([Response.json({ ok: true })]);

    const body = await fecGet(client, "/candidate/H2OH03125/totals/", { cycle: "2026" });

    expect(body).toEqual({ ok: true });
    expect(urls[0].origin + urls[0].pathname).toBe("https://api.open.fec.gov/v1/candidate/H2OH03125/totals/");
    expect(urls[0].searchParams.get("cycle")).toBe("2026");
    expect(urls[0].searchParams.get("api_key")).toBe(KEY);
  });

  test("sends a list as the same parameter repeated, one value each", async () => {
    const { client, urls } = fakeClient([Response.json({ ok: true })]);

    await fecGet(client, "/committees/", { committee_id: ["C1", "C2", "C3"], per_page: "100" });

    expect(urls[0].searchParams.getAll("committee_id")).toEqual(["C1", "C2", "C3"]);
    expect(urls[0].searchParams.getAll("per_page")).toEqual(["100"]);
    expect(urls[0].searchParams.getAll("api_key")).toEqual([KEY]);
  });

  test("throws on an HTTP error, naming the path but never the key", async () => {
    const { client } = fakeClient([new Response("oops", { status: 500 })]);

    const error = await fecGet(client, "/candidates/", {}).catch((e: Error) => e);

    expect(error).toBeInstanceOf(Error);
    expect(String(error)).toContain("FEC API /candidates/ returned HTTP 500");
    expect(String(error)).not.toContain(KEY);
  });

  test("says so when the rate limit is reached", async () => {
    const { client } = fakeClient([new Response("", { status: 429 })]);

    await expect(fecGet(client, "/candidates/", {})).rejects.toThrow("rate limit reached on /candidates/");
  });
});

describe("fecGetAll", () => {
  test("follows page numbers until every result is fetched", async () => {
    const { client, urls } = fakeClient([
      page(["a", "b"], { count: 3, pages: 2 }),
      page(["c"], { count: 3, pages: 2 }),
    ]);

    const results = await fecGetAll(client, "/committee/C1/reports/", { cycle: "2026" });

    expect(results).toEqual(["a", "b", "c"]);
    expect(urls.map((url) => url.searchParams.get("page"))).toEqual([null, "2"]);
    expect(urls[1].searchParams.get("cycle")).toBe("2026");
  });

  test("follows the last index values when the endpoint pages that way", async () => {
    const lastIndexes = { last_index: "4080720251215632335", last_contribution_receipt_amount: "5000.00" };
    const { client, urls } = fakeClient([
      page(["a"], { count: 2, last_indexes: lastIndexes }),
      page(["b"], { count: 2, last_indexes: null }),
    ]);

    const results = await fecGetAll(client, "/schedules/schedule_a/", {});

    expect(results).toEqual(["a", "b"]);
    expect(urls[1].searchParams.get("last_index")).toBe("4080720251215632335");
    expect(urls[1].searchParams.get("last_contribution_receipt_amount")).toBe("5000.00");
  });

  test("stops at an empty page even if the count promised more", async () => {
    const { client } = fakeClient([page(["a"], { count: 5 }), page([], { count: 5 })]);

    expect(await fecGetAll(client, "/candidates/", {})).toEqual(["a"]);
  });

  test("throws when the response is not a page of results", async () => {
    const { client } = fakeClient([Response.json({ message: "something else" })]);

    await expect(fecGetAll(client, "/candidates/", {})).rejects.toThrow("/candidates/ returned an unexpected response");
  });
});
