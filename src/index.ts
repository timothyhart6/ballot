import { attachIds, buildBallot } from "./ballot.js";
import { idsByName } from "./data/candidate-ids.js";
import { candidates, issues } from "./data/oh/franklin/2026-11-03.js";

console.log(JSON.stringify(buildBallot(attachIds(candidates, idsByName), issues), null, 2));
