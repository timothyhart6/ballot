import { findRace, type Ballot } from "../ballot.js";
import { RaceView } from "./RaceView.js";

// Slice 1 shows a single race, chosen by its office exactly as printed on the ballot.
const OFFICE = "Representative to Congress (3rd District)";

type AppProps = {
  ballot: Ballot;
};

export function App({ ballot }: AppProps) {
  const race = findRace(ballot, OFFICE);

  return (
    <main>
      <h1>Ballot</h1>
      {race ? <RaceView race={race} /> : <p>This race isn't on the ballot.</p>}
    </main>
  );
}
