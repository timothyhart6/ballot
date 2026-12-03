import { describe, expect, test } from "vitest";
import { unmatchedNames } from "../ballot.js";
import { idsByName } from "./candidate-ids.js";
import { candidates } from "./oh/franklin/2026-11-03.js";

// Guards against editing mistakes. A crosswalk name that doesn't exactly match
// a name on the ballot would have its IDs silently dropped by attachIds.
describe("candidate ID crosswalk", () => {
  test("every name matches a candidate on the 2026-11-03 ballot", () => {
    expect(unmatchedNames(candidates, idsByName)).toEqual([]);
  });
});
