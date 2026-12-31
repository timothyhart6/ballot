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

// Committees by committee ID, for looking up the ones a list mentions.
export function committeesById(committees: Committee[]): ReadonlyMap<string, Committee> {
  return new Map(committees.map((committee) => [committee.committeeId, committee]));
}

const LEADERSHIP_PAC = "D"; // the FEC's designation code for a leadership PAC

// One committee from the FEC's /committees/ endpoint, checked and put in our shape.
export function parseFecCommittee(value: unknown, path: string): Committee {
  const object = readObject(value, path);
  const affiliated = organization(readStringOrNull(object, "affiliated_committee_name", path));
  const base = { committeeId: readString(object, "committee_id", path), name: readString(object, "name", path) };

  if (readStringOrNull(object, "designation", path) !== LEADERSHIP_PAC) {
    return { ...base, organization: affiliated, leadershipPacOf: null };
  }

  // A leadership PAC puts its sponsor's surname where other committees name their
  // organization ("CLYBURN"), and its sponsor list can hold an entry with no name. So the
  // sponsor is the first named one, else that surname, and there is no organization.
  const sponsors = readList(object, "sponsor_candidate_list", path, (item, itemPath) =>
    readStringOrNull(readObject(item, itemPath), "sponsor_candidate_name", itemPath),
  );
  const named = sponsors.find((name) => name !== null && name.trim() !== "");
  return { ...base, organization: null, leadershipPacOf: named ?? affiliated };
}

// Committees with no organization behind them sometimes write "NONE" instead of leaving it blank.
function organization(value: string | null): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" || trimmed.toUpperCase() === "NONE" ? null : trimmed;
}

// A shorter name for display. Many official names end with their short form in parentheses,
// "AMERICAN BANKERS ASSOCIATION PAC (BANKPAC)"; some put the long form there instead,
// "SEIU COPE (SERVICE EMPLOYEES ...)". So this takes the first usable parenthetical (an
// "AKA" dropped, a former name skipped) and returns it or the rest of the name, whichever
// is shorter. With no parenthetical, the full name. A stopgap until a hand-curated list of
// short names (see CLAUDE.md).
export function shortName(officialName: string): string {
  // "(" then anything but parentheses, then ")" if there is one: the FEC cuts long names
  // off, which can leave a parenthetical unclosed.
  const PARENTHETICAL = /\(([^()]*)\)?/g;

  const outside = tidy(officialName.replace(PARENTHETICAL, " "));
  const inside = [...officialName.matchAll(PARENTHETICAL)]
    .map((match) => tidy(match[1].replace(/^(AKA|A\/K\/A)\s+/i, "")))
    .find((text) => text !== "" && !/^FORMERLY\b/i.test(text));

  if (inside === undefined) return outside === "" ? tidy(officialName) : outside;
  if (outside === "") return inside;
  return inside.length < outside.length ? inside : outside;
}

// Runs of spaces become one, with none at either end.
function tidy(text: string): string {
  return text.replace(/\s+/g, " ").trim();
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
