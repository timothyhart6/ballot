import type { CampaignFinance } from "./campaign-finance.js";
import type { OutsideSpending } from "./outside-spending.js";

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
  outsideSpending?: OutsideSpending; // absent means no data, as for finance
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

// The entry for one of the candidate's FEC IDs, trying them in order, or undefined. Works on
// any fetched data keyed by FEC candidate ID (campaign finance, outside spending, ...).
export function findByFecId<T extends { fecCandidateId: string }>(candidate: Candidate, entries: T[]): T | undefined {
  const fecIds = candidate.ids?.fec ?? [];
  return fecIds.map((id) => entries.find((entry) => entry.fecCandidateId === id)).find((entry) => entry !== undefined);
}

// Gives each candidate their fetched campaign finance, matched by FEC candidate ID.
// Run after attachIds: a candidate without FEC IDs is left as is.
export function attachFinance(candidates: Candidate[], entries: CampaignFinance[]): Candidate[] {
  return candidates.map((candidate) => {
    const finance = findByFecId(candidate, entries);
    return finance ? { ...candidate, finance } : candidate;
  });
}

// Gives each candidate their fetched outside spending, matched the same way.
export function attachOutsideSpending(candidates: Candidate[], entries: OutsideSpending[]): Candidate[] {
  return candidates.map((candidate) => {
    const outsideSpending = findByFecId(candidate, entries);
    return outsideSpending ? { ...candidate, outsideSpending } : candidate;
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
