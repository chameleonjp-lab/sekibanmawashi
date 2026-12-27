import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { computePuzzleChecksum } from "../core/checksum.ts";
import type { Puzzle } from "../core/types.ts";
import { contentIdSuffix, generatePuzzles } from "./generator.ts";

function makePuzzle(id: string, offset: number): Puzzle {
  const rings = [
    { id: "inner" as const, parts: [{ kind: "emitter" as const, slot: offset % 12 }, { kind: "blocker" as const, slot: (offset + 2) % 12 }] },
    { id: "middle" as const, parts: [{ kind: "emitter" as const, slot: (offset + 4) % 12 }] },
    { id: "outer" as const, parts: [{ kind: "blocker" as const, slot: (offset + 7) % 12 }] },
  ] as Puzzle["rings"];
  const draft = {
    schemaVersion: 2 as const,
    rulesetVersion: "stone-rings-v2" as const,
    generatorVersion: "generator-v2",
    id,
    difficulty: "easy" as const,
    slotCount: 12 as const,
    rings,
    targets: [(offset + 6) % 12, (offset + 9) % 12].sort((left, right) => left - right),
    initialState: { rotations: [0, 0, 0] as [number, number, number] },
  };
  return { ...draft, contentChecksum: computePuzzleChecksum(draft) };
}

test("content ID suffix changes when raw content is globally rotated", () => {
  const left = makePuzzle("left", 0);
  const right = makePuzzle("right", 1);
  assert.notEqual(contentIdSuffix(left), contentIdSuffix(right));
});


// Golden digests recorded from the pre-cache generator: cover each difficulty,
// rejected attempts, deterministic IDs/checksums, first acceptance and exhaustion.
test("seeded generation preserves the complete deterministic result", () => {
  const cases = [
    [{ seed: 1, candidatesPerDifficulty: 1, adoptedPerDifficulty: 1, maxAttemptsPerDifficulty: 2 }, "394093e574e646c397e672db09ad1c28d5e763b0a20a8b30031a62933d3ea014"],
    [{ seed: 961, candidatesPerDifficulty: 2, adoptedPerDifficulty: 1, maxAttemptsPerDifficulty: 3 }, "d1e76e86c65723e31ed4f3170c9e9755f9351c5c24a76448d1cf042ffca20ea1"],
    [{ seed: 20260919, candidatesPerDifficulty: 3, adoptedPerDifficulty: 1, maxAttemptsPerDifficulty: 6 }, "beeba6b3589916a331a747162d8a26bdbef9635f30f23f18e9eae8b9cb40e956"],
    [{ seed: 37, candidatesPerDifficulty: 2, adoptedPerDifficulty: 1, maxAttemptsPerDifficulty: 1 }, "19fd19cae57ee0f908b02f8fe1ba37af3e9e3265fb7df0a38bae868dd4cbcdbd"],
    [{ seed: 42, candidatesPerDifficulty: 0, adoptedPerDifficulty: 0, maxAttemptsPerDifficulty: 1 }, "97902602c787f6af22179ac674ea1d9128ff371f762af41b4cafcc6adfbc83ee"],
  ] as const;
  for (const [options, expected] of cases) {
    const result = generatePuzzles(options);
    assert.equal(createHash("sha256").update(JSON.stringify(result)).digest("hex"), expected);
  }
});
