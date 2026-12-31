import { type Committee, type CommitteesFile, parseFecCommittee } from "../committees.js";
import { type FecClient, fecGetAll } from "./fec-client.js";

// How many committee IDs to ask for in one request. The FEC takes a list of IDs; 50 keeps
// the URL short and the response to a single page.
const BATCH_SIZE = 50;

// Fetches the FEC's registration details for every committee given, each ID asked for once.
// `retrieved` is today's date, recorded on the source.
export async function fetchCommittees(
  client: FecClient,
  committeeIds: Iterable<string>,
  retrieved: string,
): Promise<CommitteesFile> {
  const ids = [...new Set(committeeIds)].sort(); // sorted, so a re-fetch gives a stable file
  const committees: Committee[] = [];

  for (let start = 0; start < ids.length; start += BATCH_SIZE) {
    const batch = ids.slice(start, start + BATCH_SIZE);
    const rows = await fecGetAll(client, "/committees/", { committee_id: batch, per_page: "100" });
    committees.push(...rows.map((row, index) => parseFecCommittee(row, `committees[${committees.length + index}]`)));
  }

  // Every ID came from an FEC filing, so a committee the FEC can't find is a surprise.
  const found = new Set(committees.map((committee) => committee.committeeId));
  const missing = ids.filter((id) => !found.has(id));
  if (missing.length > 0) throw new Error(`The FEC returned no committee for ${missing.join(", ")}`);

  return {
    committees: committees.sort((a, b) => a.committeeId.localeCompare(b.committeeId)),
    source: { url: "https://www.fec.gov/data/committees/", retrieved },
  };
}
