// Committees that give or spend money: PACs, party committees, super PACs, and others, as
// registered with the FEC. Fetched to src/data/fetched/committees.json, keyed by committee ID,
// and shared by the contributor and outside spending lists.
import { readList, readObject, readString, readStringOrNull } from "./parse.js";
import { parseSource, type Source } from "./source.js";

export type Committee = {
  committeeId: string;
  name: string; // the official name, as registered with the FEC
  organization: string | null; // the company, union, or group behind it, if any
  leadershipPacOf: string | null; // a leadership PAC's sponsor, as the FEC writes it ("CLYBURN, JAMES E")
};

const LEADERSHIP_PAC = "D"; // the FEC's designation code for a leadership PAC

// One committee from the FEC's /committees/ endpoint, checked and put in our shape.
export function parseFecCommittee(value: unknown, path: string): Committee {
  const object = readObject(value, path);
  const sponsors = readList(object, "sponsor_candidate_list", path, (item, itemPath) =>
    readString(readObject(item, itemPath), "sponsor_candidate_name", itemPath),
  );
  return {
    committeeId: readString(object, "committee_id", path),
    name: readString(object, "name", path),
    organization: organization(readStringOrNull(object, "affiliated_committee_name", path)),
    leadershipPacOf: readStringOrNull(object, "designation", path) === LEADERSHIP_PAC ? (sponsors[0] ?? null) : null,
  };
}

// Committees with no organization behind them sometimes write "NONE" instead of leaving it blank.
function organization(value: string | null): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" || trimmed.toUpperCase() === "NONE" ? null : trimmed;
}

// --- Reading the committed JSON back in (see campaign-finance.ts for why) ---

// The whole file: every committee, with one source for all of them.
export type CommitteesFile = {
  committees: Committee[];
  source: Source;
};

function parseCommittee(value: unknown, path: string): Committee {
  const object = readObject(value, path);
  return {
    committeeId: readString(object, "committeeId", path),
    name: readString(object, "name", path),
    organization: readStringOrNull(object, "organization", path),
    leadershipPacOf: readStringOrNull(object, "leadershipPacOf", path),
  };
}

export function parseCommitteesFile(json: unknown): CommitteesFile {
  const path = "committees.json";
  const object = readObject(json, path);
  return {
    committees: readList(object, "committees", path, parseCommittee),
    source: parseSource(object.source, `${path}.source`),
  };
}
