import {
  type CampaignFinance,
  parseFecReceipt,
  parseFecReport,
  rankContributors,
  summarizeReports,
} from "../campaign-finance.js";
import { readObject, readString } from "../parse.js";
import { type FecClient, fecGetAll } from "./fec-client.js";

const CYCLE = "2026"; // the FEC's two-year period, Jan 1, 2025 - Dec 31, 2026

// Fetches one candidate's campaign finance from the FEC and puts it in our shape.
// `retrieved` is today's date, recorded on every source.
export async function fetchCampaignFinance(
  client: FecClient,
  fecCandidateId: string,
  retrieved: string,
): Promise<CampaignFinance> {
  const committees = await fecGetAll(client, `/candidate/${fecCandidateId}/committees/`, { cycle: CYCLE });
  const committeeId = principalCommitteeId(committees);

  if (committeeId === undefined) {
    // No campaign committee. That is expected only for "not yet a statutory candidate"
    // (status N): someone who never reported raising or spending over $5,000.
    const [candidate] = await fecGetAll(client, `/candidate/${fecCandidateId}/`, {});
    const status = readString(readObject(candidate, "candidate"), "candidate_status", "candidate");
    if (status !== "N") {
      throw new Error(`${fecCandidateId} has FEC status ${status} but no ${CYCLE} campaign committee`);
    }
    return {
      status: "no-reports",
      fecCandidateId,
      source: { url: `https://www.fec.gov/data/candidate/${fecCandidateId}/`, retrieved },
    };
  }

  const reportRows = await fecGetAll(client, `/committee/${committeeId}/reports/`, { cycle: CYCLE, per_page: "100" });
  const reports = reportRows.map((row, index) => parseFecReport(row, `reports[${index}]`));

  const receiptRows = await fecGetAll(client, "/schedules/schedule_a/", {
    committee_id: committeeId,
    two_year_transaction_period: CYCLE,
    per_page: "100",
    sort: "-contribution_receipt_amount",
  });
  const receipts = receiptRows.map((row, index) => parseFecReceipt(row, `receipts[${index}]`));

  const { totals, smallDonorsCents } = summarizeReports(reports, retrieved);
  const latestReceipt = receipts.reduce((latest, receipt) => {
    const date = receipt.contribution_receipt_date;
    return date > latest ? date : latest;
  }, "");

  return {
    status: "reported",
    fecCandidateId,
    totals,
    contributors: rankContributors(receipts, smallDonorsCents),
    itemizedThrough: latestReceipt,
    contributorsSource: {
      url: `https://www.fec.gov/data/receipts/?committee_id=${committeeId}&two_year_transaction_period=${CYCLE}`,
      retrieved,
    },
  };
}

// The candidate's principal campaign committee (designation "P"), if they have one.
function principalCommitteeId(committees: unknown[]): string | undefined {
  for (const [index, row] of committees.entries()) {
    const committee = readObject(row, `committees[${index}]`);
    if (committee.designation === "P") return readString(committee, "committee_id", `committees[${index}]`);
  }
  return undefined;
}
