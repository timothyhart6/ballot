// Outside spending: independent expenditures for or against a candidate, by spenders other
// than the candidate's own campaign (FEC Schedule E). See CLAUDE.md for what is left out.
import { later } from "./dates.js";
import { toCents } from "./money.js";
import {
  fail,
  readBoolean,
  readList,
  readNumber,
  readObject,
  readString,
  readStringOrNull,
  readWholeNumber,
} from "./parse.js";
import { parseSource, type Source } from "./source.js";

// What kind of spender made an independent expenditure. Qualified and nonqualified PACs (and
// parties) differ only in contribution limits, so they share one type here.
export type SpenderType =
  | "super-pac" // independent expenditure-only committee
  | "single-candidate" // single-candidate independent expenditure committee
  | "hybrid-pac" // PAC with a separate non-contribution account
  | "pac"
  | "party"
  | "independent-expenditor"; // a person or group that is not a political committee

// The FEC's committee type codes, from
// https://www.fec.gov/campaign-finance-data/committee-type-code-descriptions/
const SPENDER_TYPES = new Map<string, SpenderType>([
  ["O", "super-pac"],
  ["U", "single-candidate"],
  ["V", "hybrid-pac"], // nonqualified
  ["W", "hybrid-pac"], // qualified
  ["N", "pac"], // nonqualified
  ["Q", "pac"], // qualified
  ["X", "party"], // nonqualified
  ["Y", "party"], // qualified
  ["I", "independent-expenditor"],
]);

// The spender type for an FEC committee type code. Any other code (a candidate's own
// committee, say) is unexpected for outside spending, so it stops the fetch.
export function spenderType(code: string): SpenderType {
  const type = SPENDER_TYPES.get(code);
  if (type === undefined) throw new Error(`Unexpected FEC committee type for an outside spender: "${code}"`);
  return type;
}

// One independent expenditure from the FEC's /schedules/schedule_e/ endpoint, narrowed to
// the fields we use. Field names are the API's own, including the nested spender.
export type FecIndependentExpenditure = {
  committee_id: string; // the spender
  committee: {
    name: string;
    committee_type: string; // a code, e.g. "O" for a super PAC; see spenderType
  };
  expenditure_amount: number; // dollars
  expenditure_date: string; // "YYYY-MM-DD"
  support_oppose_indicator: string | null; // "S" supports the candidate, "O" opposes
  election_type: string | null; // e.g. "P2026" (primary) or "G2026" (general)
  is_notice: boolean; // true for a 24/48-hour notice, false for a regular report
  most_recent: boolean; // false once an amended filing has replaced this one
  memo_code: string | null; // "X" marks a note about spending that is listed separately
};

// Checks one row from the API before it's trusted as an FecIndependentExpenditure.
export function parseFecIndependentExpenditure(value: unknown, path: string): FecIndependentExpenditure {
  const object = readObject(value, path);
  const committeePath = `${path}.committee`;
  const committee = readObject(object.committee, committeePath);
  return {
    committee_id: readString(object, "committee_id", path),
    committee: {
      name: readString(committee, "name", committeePath),
      committee_type: readString(committee, "committee_type", committeePath),
    },
    expenditure_amount: readNumber(object, "expenditure_amount", path),
    expenditure_date: readString(object, "expenditure_date", path),
    support_oppose_indicator: readStringOrNull(object, "support_oppose_indicator", path),
    election_type: readStringOrNull(object, "election_type", path),
    is_notice: readBoolean(object, "is_notice", path),
    most_recent: readBoolean(object, "most_recent", path),
    memo_code: readStringOrNull(object, "memo_code", path),
  };
}

// One spender's independent expenditures on one side (for, or against), combined.
export type OutsideSpender = {
  committeeId: string; // the FEC's ID for the spender
  name: string;
  spenderType: SpenderType;
  amountCents: number;
  expenditures: number;
  latestDate: string; // the most recent of its expenditures
};

// Everything spent on one side, with every spender, largest first.
export type SpendingSide = {
  totalCents: number;
  spenders: OutsideSpender[];
};

const ELECTIONS = new Set(["P2026", "G2026"]); // the same elections the contributor list counts

// Outside spending for and against a candidate, from their Schedule E rows. Counts only
// regular reports: a 24/48-hour notice is reported again later, often at a different amount
// (see CLAUDE.md). A spender on both sides appears in both.
export function summarizeOutsideSpending(rows: FecIndependentExpenditure[]): {
  support: SpendingSide;
  oppose: SpendingSide;
} {
  const bySide = { S: new Map<string, OutsideSpender>(), O: new Map<string, OutsideSpender>() };

  for (const row of rows) {
    if (row.is_notice || !row.most_recent || row.memo_code === "X") continue;
    if (row.election_type === null || !ELECTIONS.has(row.election_type)) continue;
    const side = row.support_oppose_indicator;
    if (side !== "S" && side !== "O") continue;

    const spenders = bySide[side];
    const amountCents = toCents(row.expenditure_amount);
    const existing = spenders.get(row.committee_id);
    if (existing) {
      existing.amountCents += amountCents;
      existing.expenditures += 1;
      existing.latestDate = later(existing.latestDate, row.expenditure_date);
    } else {
      spenders.set(row.committee_id, {
        committeeId: row.committee_id,
        name: row.committee.name,
        spenderType: spenderType(row.committee.committee_type),
        amountCents,
        expenditures: 1,
        latestDate: row.expenditure_date,
      });
    }
  }

  return { support: toSide(bySide.S), oppose: toSide(bySide.O) };
}

function toSide(spenders: Map<string, OutsideSpender>): SpendingSide {
  const ranked = [...spenders.values()].sort((a, b) => b.amountCents - a.amountCents);
  const totalCents = ranked.reduce((sum, spender) => sum + spender.amountCents, 0);
  return { totalCents, spenders: ranked };
}

// Outside spending for one candidate, as written to src/data/fetched/outside-spending.json.
// Empty sides mean none was reported; there is no separate "no data" status.
export type OutsideSpending = {
  fecCandidateId: string;
  support: SpendingSide;
  oppose: SpendingSide;
  source: Source;
};

// --- Reading the committed JSON back in (see campaign-finance.ts for why) ---

// Our spender types, every one the code mapping can produce.
const SPENDER_TYPE_NAMES: ReadonlySet<string> = new Set(SPENDER_TYPES.values());

function isSpenderType(value: string): value is SpenderType {
  return SPENDER_TYPE_NAMES.has(value);
}

function parseSpender(value: unknown, path: string): OutsideSpender {
  const object = readObject(value, path);
  const type = readString(object, "spenderType", path);
  if (!isSpenderType(type)) fail(`${path}.spenderType`, `one of ${[...SPENDER_TYPE_NAMES].join(", ")}`);
  return {
    committeeId: readString(object, "committeeId", path),
    name: readString(object, "name", path),
    spenderType: type,
    amountCents: readWholeNumber(object, "amountCents", path),
    expenditures: readWholeNumber(object, "expenditures", path),
    latestDate: readString(object, "latestDate", path),
  };
}

function parseSide(value: unknown, path: string): SpendingSide {
  const object = readObject(value, path);
  return {
    totalCents: readWholeNumber(object, "totalCents", path),
    spenders: readList(object, "spenders", path, parseSpender),
  };
}

export function parseOutsideSpending(value: unknown, path: string): OutsideSpending {
  const object = readObject(value, path);
  return {
    fecCandidateId: readString(object, "fecCandidateId", path),
    support: parseSide(object.support, `${path}.support`),
    oppose: parseSide(object.oppose, `${path}.oppose`),
    source: parseSource(object.source, `${path}.source`),
  };
}

// The whole file: a list with one entry per candidate.
export function parseOutsideSpendingFile(json: unknown): OutsideSpending[] {
  if (!Array.isArray(json)) fail("outside-spending.json", "a list");
  return json.map((entry, index) => parseOutsideSpending(entry, `outside-spending.json[${index}]`));
}
