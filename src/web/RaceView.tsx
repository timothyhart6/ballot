import type { Race } from "../ballot.js";

type RaceViewProps = {
  race: Race;
};

export function RaceView({ race }: RaceViewProps) {
  return (
    <section>
      <h2>{race.office}</h2>
      <ul>
        {race.candidates.map((candidate) => (
          <li key={candidate.name}>{candidate.name}</li>
        ))}
      </ul>
    </section>
  );
}
