// Fetches campaign finance and outside spending for every candidate in one race, and the
// details of every committee in them, and writes src/data/fetched/campaign-finance.json,
// outside-spending.json, and committees.json (ADR-0003: fetched data, regenerated on each run).
// Run with: npm run fetch:finance   (reads API_DATA_GOV_KEY from .env.local)
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { type CampaignFinance, parseCampaignFinanceFile } from "../campaign-finance.js";
import { parseCommitteesFile } from "../committees.js";
import { idsByName } from "../data/candidate-ids.js";
import { candidates } from "../data/oh/franklin/2026-11-03.js";
import { type OutsideSpending, parseOutsideSpendingFile } from "../outside-spending.js";
import { fetchCampaignFinance } from "./fec-campaign-finance.js";
import { committeeIdsIn, fetchCommittees } from "./fec-committees.js";
import { fetchOutsideSpending } from "./fec-outside-spending.js";

const OFFICE = "Representative to Congress (3rd District)";
const FEC_OFFICE = "H"; // FEC candidate IDs start with the office: H(ouse), S(enate), P(resident)
const OUTPUT_DIR = new URL("../data/fetched/", import.meta.url);

const apiKey = process.env.API_DATA_GOV_KEY;
if (!apiKey) throw new Error("API_DATA_GOV_KEY is not set; add it to .env.local");

const client = { apiKey, fetch };
const retrieved = new Date().toISOString().slice(0, 10);
const finance: CampaignFinance[] = [];
const outsideSpending: OutsideSpending[] = [];

for (const candidate of candidates.filter((c) => c.office === OFFICE)) {
  const fecId = idsByName[candidate.name]?.fec?.find((id) => id.startsWith(FEC_OFFICE));
  if (fecId === undefined) {
    console.log(`${candidate.name}: no FEC ID in the crosswalk, skipped`);
    continue;
  }
  console.log(`${candidate.name} (${fecId})...`);
  finance.push(await fetchCampaignFinance(client, fecId, retrieved));
  outsideSpending.push(await fetchOutsideSpending(client, fecId, retrieved));
}

const committeeIds = committeeIdsIn(finance, outsideSpending);
console.log(`${committeeIds.size} committees...`);
const committees = await fetchCommittees(client, committeeIds, retrieved);

// Never write a file the site would refuse to load. All three are checked before any is
// written, so a bad run leaves every file as it was.
parseCampaignFinanceFile(JSON.parse(JSON.stringify(finance)));
parseOutsideSpendingFile(JSON.parse(JSON.stringify(outsideSpending)));
parseCommitteesFile(JSON.parse(JSON.stringify(committees)));

await mkdir(OUTPUT_DIR, { recursive: true });
await writeJson("campaign-finance.json", finance);
await writeJson("outside-spending.json", outsideSpending);
await writeJson("committees.json", committees);

async function writeJson(name: string, data: unknown): Promise<void> {
  const file = new URL(name, OUTPUT_DIR);
  await writeFile(file, JSON.stringify(data, null, 2) + "\n");
  console.log(`Wrote ${fileURLToPath(file)}`);
}
