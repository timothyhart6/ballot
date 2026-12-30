import { type OutsideSpending, parseFecIndependentExpenditure, summarizeOutsideSpending } from "../outside-spending.js";
import { type FecClient, fecGetAll } from "./fec-client.js";

const CYCLE = "2026"; // the FEC's two-year period, Jan 1, 2025 - Dec 31, 2026

// Fetches the independent expenditures for or against one candidate and summarizes them.
// `retrieved` is today's date, recorded on the source.
export async function fetchOutsideSpending(
  client: FecClient,
  fecCandidateId: string,
  retrieved: string,
): Promise<OutsideSpending> {
  // The FEC filters out notices and replaced filings itself; summarizeOutsideSpending
  // checks both again, in case it ever stops.
  const rows = await fecGetAll(client, "/schedules/schedule_e/", {
    candidate_id: fecCandidateId,
    cycle: CYCLE,
    is_notice: "false",
    most_recent: "true",
    per_page: "100",
  });
  const expenditures = rows.map((row, index) => parseFecIndependentExpenditure(row, `expenditures[${index}]`));

  return {
    fecCandidateId,
    ...summarizeOutsideSpending(expenditures),
    source: {
      url: `https://www.fec.gov/data/independent-expenditures/?candidate_id=${fecCandidateId}&two_year_transaction_period=${CYCLE}`,
      retrieved,
    },
  };
}
