import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { computePuzzleChecksum } from "./checksum.ts";
import { decodeState, evaluate } from "./engine.ts";
import type { Puzzle, RingPart, LightResult } from "./types.ts";
import { STATE_SPACE } from "./types.ts";

function board(parts: [RingPart[], RingPart[], RingPart[]], targets = [11]): Puzzle {
  const draft: Omit<Puzzle, "contentChecksum"> = {
    schemaVersion: 2, rulesetVersion: "stone-rings-v2", generatorVersion: "generator-v2",
    id: "anon", difficulty: "easy", slotCount: 12,
    rings: [
      { id: "inner", parts: parts[0] }, { id: "middle", parts: parts[1] },
      { id: "outer", parts: parts[2] },
    ],
    targets, initialState: { rotations: [0, 0, 0] },
  };
  return { ...draft, contentChecksum: computePuzzleChecksum(draft) };
}

const emitter = (slot: number): RingPart => ({ kind: "emitter", slot });
const blocker = (slot: number): RingPart => ({ kind: "blocker", slot });

const boards = [
  board([[emitter(5)], [], []]),
  board([[], [], [emitter(5)]]),
  board([[blocker(11)], [], [emitter(5)]]),
  board([[], [blocker(5)], [emitter(5)]]),
  board([[emitter(0), blocker(2)], [emitter(5), blocker(0)], [emitter(9), blocker(11)]], [6, 11]),
] as const;

test("complete ray results remain identical across every rotation of five boards", () => {
  const expected = [
    "b0b0a0f53064de5831a46fadaa9be57124753b3753e287bf2597976ffda8eb28",
    "34674a62dbb47e99254ad75717267646b26f6d7fd23f393ce54b808b012b5b64",
    "6290b3f7c5c9c1f8746013d8963291ecef1d9c0a242062a3bbecb2b87377bb82",
    "c9fcfe7fdfdc7233747db9499061b0ee8df4133d85a113482a721da7755c0ed5",
    "a1895758cbfed665d5477b58b6b04587455bef5d72296ec426e6a2e18e236b6f",
  ];
  boards.forEach((p, index) => {
    const hash = createHash("sha256");
    for (let state = 0; state < STATE_SPACE; state += 1) {
      hash.update(JSON.stringify(evaluate(p, decodeState(state))) + "\n");
    }
    assert.equal(hash.digest("hex"), expected[index]);
  });
});

test("fresh occupancy remains independent of other boards and previous results", () => {
  const open = boards[1], blocked = boards[2];
  const baseline = evaluate(open, open.initialState);
  assert.equal(baseline.solved, true);
  assert.equal(evaluate(blocked, blocked.initialState).solved, false);
  const result = evaluate(open, open.initialState);
  result.litSlots.push(3);
  assert.deepEqual(evaluate(open, open.initialState), baseline);
  assert.throws(() => evaluate({ ...open, contentChecksum: "0000000000000000" }, open.initialState));
});

test("inherited numeric properties cannot change fresh occupancy cells", () => {
  const p = boards[0];
  const baseline = evaluate(p, p.initialState);
  for (const mode of ["setter", "readonly"] as const) {
    const previous = Object.getOwnPropertyDescriptor(Array.prototype, "11");
    let calls = 0;
    let result: LightResult | undefined;
    try {
      Object.defineProperty(Array.prototype, "11", mode === "setter" ? {
        configurable: true, get: () => 1, set: () => { calls += 1; },
      } : { configurable: true, value: 1, writable: false });
      result = evaluate(p, p.initialState);
    } finally {
      if (previous) Object.defineProperty(Array.prototype, "11", previous);
      else Reflect.deleteProperty(Array.prototype, "11");
    }
    assert.equal(calls, 0);
    assert.deepEqual(result, baseline);
  }
});
