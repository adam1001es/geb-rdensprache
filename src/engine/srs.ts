import type { Card, Grade } from './types'
import { weekday } from './dates'

/** Abstand in Tagen bis zur nächsten Wiederholung, je Stufe. */
export const INTERVALS = [0, 1, 3, 7, 16, 35, 80, 180]
export const MAX_BOX = INTERVALS.length - 1
/** Ab dieser Stufe zählt eine Gebärde als „sitzt“. */
export const SOLID_BOX = 4

/**
 * Sucht rund um den Wunschtag den Lerntag mit der wenigsten Arbeit.
 * So türmt sich nie ein Berg auf: Wiederholungen werden gleichmäßig verteilt.
 */
export function spread(ideal: number, now: number, days: number[], load: (day: number) => number): number {
  const gap = ideal - now
  const slack = gap <= 1 ? 0 : Math.max(1, Math.round(gap * 0.15))
  const ok = (d: number) => d > now && (days.length === 0 || days.includes(weekday(d)))
  let best = -1
  let bestCost = Infinity
  for (let d = ideal - slack; d <= ideal + slack; d++) {
    if (!ok(d)) continue
    const cost = load(d) + Math.abs(d - ideal) * 0.5
    if (cost < bestCost) { best = d; bestCost = cost }
  }
  if (best > 0) return best
  for (let d = Math.max(ideal, now + 1); d < ideal + 8; d++) if (ok(d)) return d
  return Math.max(ideal, now + 1)
}

export function review(
  card: Card | undefined, grade: Grade, now: number, days: number[], load: (day: number) => number,
): Card {
  const old = card?.box ?? 0
  const box =
    !card ? 1
    : grade === 'gut' ? Math.min(MAX_BOX, old + 1)
    : grade === 'fast' ? Math.max(1, old)
    : Math.max(1, old - 2)
  // Bei Fehlern gleich am nächsten Lerntag wieder, egal wie hoch die Stufe war.
  const gap = grade === 'nochmal' ? 1 : INTERVALS[box]
  return {
    box,
    due: spread(now + gap, now, days, load),
    first: card?.first ?? now,
    last: now,
    right: (card?.right ?? 0) + (grade === 'nochmal' ? 0 : 1),
    wrong: (card?.wrong ?? 0) + (grade === 'nochmal' ? 1 : 0),
  }
}
