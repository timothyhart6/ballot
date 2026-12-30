import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { attachFinance, attachIds } from "../../ballot.js";
import { type CampaignFinance, parseCampaignFinanceFile } from "../../campaign-finance.js";
import type { Source } from "../../source.js";
import { idsByName } from "../candidate-ids.js";
import { candidates } from "../oh/franklin/2026-11-03.js";

// Checks the committed output of `npm run fetch:finance`, so a bad fetch can't reach the site.
const json: unknown = JSON.parse(readFileSync(new URL("./campaign-finance.json", import.meta.url), "utf8"));

function entryFor(entries: CampaignFinance[], fecCandidateId: string): CampaignFinance | undefined {
  return entries.find((entry) => entry.fecCandidateId === fecCandidateId);
}

function sourcesOf(entry: CampaignFinance): Source[] {
  if (entry.status === "no-reports") return [entry.source];
  return [...entry.totals.map((totals) => totals.source), entry.contributorsSource];
}

describe("fetched campaign finance", () => {
  const entries = parseCampaignFinanceFile(json);

  test("Joyce Beatty has reports, with totals as of the pre-general and post-general reports", () => {
    const beatty = entryFor(entries, "H2OH03125");

    expect(beatty?.status).toBe("reported");
    if (beatty?.status !== "reported") return;
    expect(beatty.totals.map((totals) => totals.report)).toEqual(["pre-general", "post-general"]);
    expect(beatty.contributors.length).toBeGreaterThan(0);
  });

  test("Cleophus Dulaney has no campaign finance reports", () => {
    expect(entryFor(entries, "H0OH03137")?.status).toBe("no-reports");
  });

  test("every figure links to its source on the FEC's site, with the date it was fetched", () => {
    for (const source of entries.flatMap(sourcesOf)) {
      expect(source.url).toMatch(/^https:\/\/(www|docquery)\.fec\.gov\//);
      expect(source.retrieved).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  test("contains no API key", () => {
    expect(JSON.stringify(json)).not.toContain("api_key");
  });
});

describe("fetched campaign finance on the ballot", () => {
  test("every entry reaches a candidate on the ballot through the ID crosswalk", () => {
    const entries = parseCampaignFinanceFile(json);
    const withData = attachFinance(attachIds(candidates, idsByName), entries);

    const matched = withData.flatMap((candidate) => (candidate.finance ? [candidate.finance.fecCandidateId] : []));

    expect(matched.sort()).toEqual(entries.map((entry) => entry.fecCandidateId).sort());
  });
});
