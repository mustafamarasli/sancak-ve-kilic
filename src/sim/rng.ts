export interface RandomState {
  rng: number;
}

export function nextUint32(state: RandomState): number {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let n = state.rng;
  n = Math.imul(n ^ (n >>> 15), n | 1);
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return (n ^ (n >>> 14)) >>> 0;
}

export function randomBelow(state: RandomState, limit: number): number {
  return nextUint32(state) % limit;
}
