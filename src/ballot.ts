import type { CampaignFinance } from "./campaign-finance.js";

// Each source's ID for the same Candidate
export type CandidateIds = {
  bioguide?: string;
  //The FEC issues a new ID for each office a person runs for.
  fec?: string[];
  wikidata?: string;
};

export type Candidate = {
  name: string;
  office: string;
  ids?: CandidateIds;
  finance?: CampaignFinance; // absent means no data: not fetched, or no FEC ID
};

export function attachIds(
  candidates: Candidate[],
  idsByName: Record<string, CandidateIds>,
): Candidate[] {
  return candidates.map((candidate) => {
    const ids: CandidateIds | undefined = idsByName[candidate.name];
    return ids ? { ...candidate, ids } : candidate;
  });
}

// Gives each candidate their fetched campaign finance, matched by FEC candidate ID.
// Run after attachIds: a candidate without FEC IDs is left as is.
export function attachFinance(candidates: Candidate[], finance: CampaignFinance[]): Candidate[] {
  const byFecId = new Map(finance.map((entry) => [entry.fecCandidateId, entry]));
  return candidates.map((candidate) => {
    const fecIds = candidate.ids?.fec ?? [];
    const match = fecIds.map((id) => byFecId.get(id)).find((entry) => entry !== undefined);
    return match ? { ...candidate, finance: match } : candidate;
  });
}

export function unmatchedNames(
  candidates: Candidate[],
  idsByName: Record<string, CandidateIds>,
): string[] {
  const ballotNames = new Set(candidates.map((candidate) => candidate.name));
  return Object.keys(idsByName).filter((name) => !ballotNames.has(name));
}

export type Race = {
  office: string;
  candidates: Candidate[];
};

export function groupByRace(candidates: Candidate[]): Race[] {
  const races: Race[] = [];
  for (const candidate of candidates) {
    const race = races.find((r) => r.office === candidate.office);
    if (race) {
      race.candidates.push(candidate);
    } else {
      races.push({ office: candidate.office, candidates: [candidate] });
    }
  }
  return races;
}

export type Issue = {
  // A string, not a number: local issues are numbered like "10A".
  number: string;
  title: string;
  description: string;
};

export type Ballot = {
  races: Race[];
  issues: Issue[];
};

export function buildBallot(candidates: Candidate[], issues: Issue[]): Ballot {
  return { races: groupByRace(candidates), issues };
}

export function findRace(ballot: Ballot, office: string): Race | undefined {
  return ballot.races.find((race) => race.office === office);
}
