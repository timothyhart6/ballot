import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { type OutsideSpending, parseOutsideSpendingFile } from "../../outside-spending.js";

// Checks the committed output of `npm run fetch:finance`, so a bad fetch can't reach the site.
const json: unknown = JSON.parse(readFileSync(new URL("./outside-spending.json", import.meta.url), "utf8"));

function entryFor(entries: OutsideSpending[], fecCandidateId: string): OutsideSpending | undefined {
  return entries.find((entry) => entry.fecCandidateId === fecCandidateId);
}

describe("fetched outside spending", () => {
  const entries = parseOutsideSpendingFile(json);

  test("Joyce Beatty has spending for her by the Sierra Club's super PAC", () => {
    const supporters = entryFor(entries, "H2OH03125")?.support.spenders;

    expect(supporters).toContainEqual(
      expect.objectContaining({ name: "SIERRA CLUB INDEPENDENT ACTION", spenderType: "super-pac" }),
    );
  });

  test("Cleophus Dulaney has an entry, even with no spending in regular reports", () => {
    expect(entryFor(entries, "H0OH03137")).toBeDefined();
  });

  test("every entry links to its source on the FEC's site, with the date it was fetched", () => {
    for (const { source } of entries) {
      expect(source.url).toMatch(/^https:\/\/www\.fec\.gov\//);
      expect(source.retrieved).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  test("contains no API key", () => {
    expect(JSON.stringify(json)).not.toContain("api_key");
  });
});
