import { isObject } from "../parse.js";

// A small client for the FEC's API (api.open.fec.gov). The API takes the key as a URL
// parameter, so URLs are never put in error messages or logs.

// The signature of the built-in `fetch`. The client is given one, so tests can pass a fake.
export type Fetch = typeof fetch;

export type FecClient = {
  apiKey: string;
  fetch: Fetch;
};

const BASE_URL = "https://api.open.fec.gov/v1";

// Query parameters. A list is sent as the same name repeated (committee_id=A&committee_id=B),
// which is how the FEC takes several values for one filter.
export type FecParams = Record<string, string | string[]>;

// One request. Resolves to the parsed JSON body, still unchecked.
export async function fecGet(client: FecClient, path: string, params: FecParams): Promise<unknown> {
  const url = new URL(BASE_URL + path);
  for (const [name, value] of Object.entries(params)) {
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) url.searchParams.append(name, item);
  }
  url.searchParams.set("api_key", client.apiKey);

  const response = await client.fetch(url);
  if (response.status === 429) throw new Error(`FEC API rate limit reached on ${path}; wait and run again`);
  if (!response.ok) throw new Error(`FEC API ${path} returned HTTP ${response.status}`);
  return response.json();
}

type Page = {
  results: unknown[];
  count: number; // total results across all pages
  lastIndexes: Record<string, string> | null; // where the next page starts, on some endpoints
};

function isStringRecord(value: unknown): value is Record<string, string> {
  return isObject(value) && Object.values(value).every((item) => typeof item === "string");
}

function readPage(body: unknown, path: string): Page {
  if (!isObject(body) || !Array.isArray(body.results) || !isObject(body.pagination)) {
    throw new Error(`FEC API ${path} returned an unexpected response`);
  }
  const { count, last_indexes } = body.pagination;
  if (typeof count !== "number") throw new Error(`FEC API ${path} returned no result count`);
  return { results: body.results, count, lastIndexes: isStringRecord(last_indexes) ? last_indexes : null };
}

// Every result, across as many pages as it takes. The FEC pages results two ways:
// most endpoints by page number, and itemized donations by "last index" values that
// say where the next page starts. The response says which; this follows either.
export async function fecGetAll(client: FecClient, path: string, params: FecParams): Promise<unknown[]> {
  const all: unknown[] = [];
  let nextPage: Record<string, string> = {};

  for (let page = 1; ; page++) {
    const body = await fecGet(client, path, { ...params, ...nextPage });
    const { results, count, lastIndexes } = readPage(body, path);
    all.push(...results);
    if (results.length === 0 || all.length >= count) return all;
    nextPage = lastIndexes ?? { page: String(page + 1) };
  }
}
