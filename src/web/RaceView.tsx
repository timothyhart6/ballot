import type { Race } from "../ballot.js";
import { CandidateFinance } from "./CandidateFinance.js";

type RaceViewProps = {
  race: Race;
};

export function RaceView({ race }: RaceViewProps) {
  return (
    <section>
      <h2>{race.office}</h2>
      <ul>
        {race.candidates.map((candidate) => (
          <li key={candidate.name}>
            <h3>{candidate.name}</h3>
            <CandidateFinance finance={candidate.finance} />
          </li>
        ))}
      </ul>
    </section>
  );
}
