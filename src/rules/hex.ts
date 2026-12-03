/** Axial hex coordinates. Direction 0 is east, then counter-clockwise in 60 degree steps. */
export interface Hex {
  q: number;
  r: number;
}

export type Dir = 0 | 1 | 2 | 3 | 4 | 5;

export const DIRS: readonly Dir[] = [0, 1, 2, 3, 4, 5];

const DELTAS: readonly Hex[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
];

export function hexKey(h: Hex): string {
  return `${h.q},${h.r}`;
}

export function neighbor(h: Hex, dir: Dir): Hex {
  const d = DELTAS[dir]!;
  return { q: h.q + d.q, r: h.r + d.r };
}
