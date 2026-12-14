import type { CandidateIds } from "../ballot.js";

// Hand-curated: each source's ID for a candidate, keyed by their name exactly as
// printed on the ballot. Verified by hand, so the pipeline must never overwrite it.
// Source: unitedstates/congress-legislators, cross-checked against OpenFEC.
export const idsByName: Record<string, CandidateIds> = {
  "Joyce Beatty": {
    bioguide: "B001281",
    fec: ["H2OH03125"],
    wikidata: "Q976417"
  },
  "Sherrod Brown": {
    bioguide: "B000944",
    fec: ["H2OH13033", "S6OH00163"],
    wikidata: "Q381880",
  },
};
