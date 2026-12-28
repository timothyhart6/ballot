// Outside spending: independent expenditures for or against a candidate, by spenders other
// than the candidate's own campaign (FEC Schedule E). See CLAUDE.md for what is left out.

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
