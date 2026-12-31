import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { parseCampaignFinanceFile } from "../../campaign-finance.js";
import { parseCommitteesFile } from "../../committees.js";
import { parseOutsideSpendingFile } from "../../outside-spending.js";
import { committeeIdsIn } from "../../pipeline/fec-committees.js";

// Checks the committed output of `npm run fetch:finance`, so a bad fetch can't reach the site.
function readJson(name: string): unknown {
  return JSON.parse(readFileSync(new URL(`./${name}`, import.meta.url), "utf8"));
}

const json = readJson("committees.json");

describe("fetched committees", () => {
  const { committees, source } = parseCommitteesFile(json);

  test("has an entry for every committee in the contributor and outside spending lists", () => {
    const finance = parseCampaignFinanceFile(readJson("campaign-finance.json"));
    const outsideSpending = parseOutsideSpendingFile(readJson("outside-spending.json"));
    const fetched = new Set(committees.map((committee) => committee.committeeId));

    const missing = [...committeeIdsIn(finance, outsideSpending)].filter((id) => !fetched.has(id));

    expect(missing).toEqual([]);
  });

  test("names the American Bankers Association as the organization behind BANKPAC", () => {
    const bankpac = committees.find((committee) => committee.committeeId === "C00004275");

    expect(bankpac?.organization).toBe("AMERICAN BANKERS ASSOCIATION (ABA)");
  });

  test("links to its source on the FEC's site, with the date it was fetched", () => {
    expect(source.url).toMatch(/^https:\/\/www\.fec\.gov\//);
    expect(source.retrieved).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test("contains no API key", () => {
    expect(JSON.stringify(json)).not.toContain("api_key");
  });
});
