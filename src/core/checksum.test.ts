import assert from "node:assert/strict";
import { test } from "node:test";
import { canonicalPuzzlePayload, computePuzzleChecksum } from "./checksum.ts";
import type { Puzzle } from "./types.ts";
import { assertValidPuzzle } from "./validation.ts";

function fixture(id: string, offset = 0): Omit<Puzzle, "contentChecksum"> {
  return {
    schemaVersion: 2, rulesetVersion: "stone-rings-v2", generatorVersion: "generator-v2",
    id, difficulty: "easy", slotCount: 12,
    rings: [
      { id: "inner", parts: [{ kind: "emitter", slot: offset % 12 }] },
      { id: "middle", parts: [] },
      { id: "outer", parts: [] },
    ],
    targets: [(offset + 6) % 12],
    initialState: { rotations: [0, 0, 0] },
  };
}

function reference(payload: string): string {
  let hash = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(payload)) {
    hash = ((hash ^ BigInt(byte)) * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return hash.toString(16).padStart(16, "0");
}

test("checksum is exactly FNV-1a64 over canonical UTF-8 bytes", () => {
  assert.equal(reference(""), "cbf29ce484222325");
  assert.equal(reference("a"), "af63dc4c8601ec8c");
  assert.equal(reference("foobar"), "85944171f73967e8");
  const pool = [
    fixture(""), fixture("abc"), fixture("漢字😀\uD800x\uDFFF\u0000\r\n\"\\"),
    fixture("x".repeat(8192)),
  ];
  let seed = 12345678;
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed;
  };
  for (let i = 0; i < 3000; i += 1) {
    let id = "";
    const count = next() % 48;
    for (let j = 0; j < count; j += 1) id += String.fromCharCode(next() & 65535);
    pool.push(fixture(id, next() % 12));
  }
  let leadingZero = false;
  for (const p of pool) {
    const expected = reference(canonicalPuzzlePayload(p));
    assert.equal(computePuzzleChecksum(p), expected);
    assert.match(expected, /^[0-9a-f]{16}$/);
    leadingZero ||= expected.startsWith("0");
  }
  assert.ok(leadingZero);
});

test("checksum validation still rejects changed content", () => {
  const p = fixture("valid");
  const checked: Puzzle = { ...p, contentChecksum: computePuzzleChecksum(p) };
  assert.deepEqual(assertValidPuzzle(checked), checked);
  assert.throws(() => assertValidPuzzle({ ...checked, contentChecksum: "0000000000000000" }));
  assert.throws(() => assertValidPuzzle({ ...checked, targets: [7] }));
  assert.throws(() => assertValidPuzzle({ ...checked, initialState: { rotations: [1, 0, 0] } }));
});
