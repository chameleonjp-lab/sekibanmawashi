import type { Puzzle } from "./types.ts";

type ChecksumInput = Pick<
  Puzzle,
  | "schemaVersion"
  | "rulesetVersion"
  | "generatorVersion"
  | "id"
  | "difficulty"
  | "slotCount"
  | "rings"
  | "targets"
  | "initialState"
>;

export function canonicalPuzzlePayload(puzzle: ChecksumInput): string {
  return JSON.stringify({
    schemaVersion: puzzle.schemaVersion,
    rulesetVersion: puzzle.rulesetVersion,
    generatorVersion: puzzle.generatorVersion,
    id: puzzle.id,
    difficulty: puzzle.difficulty,
    slotCount: puzzle.slotCount,
    rings: puzzle.rings.map((ring) => ({
      id: ring.id,
      parts: ring.parts.map((part) => ({ kind: part.kind, slot: part.slot })),
    })),
    targets: [...puzzle.targets],
    initialState: { rotations: [...puzzle.initialState.rotations] },
  });
}

/** FNV-1a over UTF-8. The fixed-width hexadecimal result is the v2 checksum. */
export function computePuzzleChecksum(puzzle: ChecksumInput): string {
  const bytes = new TextEncoder().encode(canonicalPuzzlePayload(puzzle));
  // Multiply unsigned 32-bit halves by 0x00000100000001b3.
  // Each intermediate is below 2^42, so Number arithmetic is exact.
  let hi = 0xcbf29ce4;
  let lo = 0x84222325;
  for (const byte of bytes) {
    const x = (lo ^ byte) >>> 0;
    const product = x * 0x1b3;
    const carry = (product / 0x100000000) >>> 0;
    hi = (hi * 0x1b3 + x * 0x100 + carry) >>> 0;
    lo = product >>> 0;
  }
  return hi.toString(16).padStart(8, "0") + lo.toString(16).padStart(8, "0");
}
