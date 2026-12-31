import type { Race } from "../ballot.js";
import type { Source } from "../source.js";
import { CandidateCard } from "./CandidateCard.js";
import type { CommitteeLookup } from "./DonorCell.js";

type RaceViewProps = {
  race: Race;
  committees: CommitteeLookup;
  committeesSource: Source;
};

export function RaceView({ race, committees, committeesSource }: RaceViewProps) {
  return (
    <section>
      <h2>{race.office}</h2>
      <ul className="cards">
        {race.candidates.map((candidate) => (
          <li key={candidate.name}>
            <CandidateCard candidate={candidate} committees={committees} committeesSource={committeesSource} />
          </li>
        ))}
      </ul>
    </section>
  );
}
