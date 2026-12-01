import type { Random } from '../types'

/**
 * Small seeded generator (mulberry32): the same seed gives the same piece, so a
 * piece can be played again and tests are reproducible.
 */
export function seededRandom(seed: number): Random {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface Weighted<T> {
  value: T
  weight: number
}

/** Picks by weight; entries with weight 0 are never chosen. Null if nothing can be chosen. */
export function pickWeighted<T>(options: readonly Weighted<T>[], random: Random): T | null {
  const total = options.reduce((sum, o) => sum + Math.max(0, o.weight), 0)
  if (total <= 0) return null
  let r = random() * total
  for (const option of options) {
    r -= Math.max(0, option.weight)
    if (r < 0) return option.value
  }
  return options.findLast((o) => o.weight > 0)!.value
}
