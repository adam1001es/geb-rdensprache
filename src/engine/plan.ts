import type { Area, Card, Profile, Sign } from './types'
import { weekday } from './dates'
import { review } from './srs'

export const REVIEWS_PER_PORTION = 10
export const NEW_PER_PORTION = 4

export interface Portion { kind: 'neu' | 'wiederholen'; signs: string[]; minutes: number }

/**
 * Reihenfolge aller Gebärden für ein Profil: zuerst die Grundlagen, danach
 * reihum eine Einheit aus jedem gewählten Bereich. Abwechslung hilft beim Merken.
 */
export function curriculum(p: Profile, areas: Area[]): string[] {
  const start = areas.filter(a => a.group === 'start')
  const chosen = areas.filter(a => a.group !== 'start' && p.areas.includes(a.id))
  const out: string[] = []
  const seen = new Set<string>()
  const add = (ids: string[]) => ids.forEach(id => { if (!seen.has(id)) { seen.add(id); out.push(id) } })
  start.forEach(a => a.units.forEach(u => add(u.signs)))
  const depth = Math.max(0, ...chosen.map(a => a.units.length))
  for (let i = 0; i < depth; i++) chosen.forEach(a => a.units[i] && add(a.units[i].signs))
  return out
}

export const dueCards = (p: Profile, now: number) =>
  Object.entries(p.cards)
    .filter(([, c]) => c.due <= now)
    .sort((a, b) => a[1].box - b[1].box || a[1].due - b[1].due)
    .map(([id]) => id)

export const learnedOn = (p: Profile, day: number) =>
  Object.values(p.cards).filter(c => c.first === day).length

export const loadOf = (cards: Record<string, Card>) => {
  const m = new Map<number, number>()
  for (const c of Object.values(cards)) m.set(c.due, (m.get(c.due) ?? 0) + 1)
  return (d: number) => m.get(d) ?? 0
}

const chunk = <T,>(xs: T[], n: number) => {
  const out: T[][] = []
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n))
  // Kein mickriger Rest: eine einzelne Gebärde kommt zur vorigen Portion dazu.
  if (out.length > 1 && out[out.length - 1].length === 1) out[out.length - 2].push(...out.pop()!)
  return out
}

/** Lerntag? Wer ganz neu ist, darf an jedem Tag sofort anfangen. */
const learnsOn = (p: Profile, day: number) =>
  p.days.length === 0 || p.days.includes(weekday(day)) || Object.values(p.cards).every(c => c.first === day)

/** Was heute ansteht, zerlegt in kleine Portionen. Wiederholen kommt immer zuerst. */
export function todayPlan(p: Profile, areas: Area[], known: Map<string, Sign>, now: number): Portion[] {
  const due = dueCards(p, now).filter(id => known.has(id))
  const isLearnDay = learnsOn(p, now)
  const extra = p.extraNew.day === now ? p.extraNew.n : 0
  // Liegt viel zum Wiederholen da, gibt es vorerst nichts Neues.
  const base = isLearnDay && due.length <= p.perDay * 6 ? p.perDay : 0
  const nNew = Math.max(0, base + extra - learnedOn(p, now))
  const fresh = curriculum(p, areas).filter(id => !p.cards[id] && known.has(id)).slice(0, nNew)
  return [
    ...chunk(due, REVIEWS_PER_PORTION).map(signs => ({
      kind: 'wiederholen' as const, signs, minutes: Math.max(1, Math.round(signs.length * 0.3)),
    })),
    ...chunk(fresh, NEW_PER_PORTION).map(signs => ({
      kind: 'neu' as const, signs, minutes: Math.max(1, Math.round(signs.length * 1.1)),
    })),
  ]
}

/** Rechnet den Plan voraus (Annahme: alles klappt), für Vorschau und Zieldatum. */
export function forecast(p: Profile, areas: Area[], now: number, maxDays = 1500) {
  const cards = { ...p.cards }
  const queue = curriculum(p, areas).filter(id => !cards[id])
  const byDue = new Map<number, string[]>()
  const put = (id: string, d: number) => byDue.set(d, [...(byDue.get(d) ?? []), id])
  Object.entries(cards).forEach(([id, c]) => put(id, Math.max(now, c.due)))
  const load = (d: number) => byDue.get(d)?.length ?? 0
  const days: { day: number; fresh: number; reviews: number }[] = []
  let doneOn = queue.length ? -1 : now
  for (let day = now; day < now + maxDays; day++) {
    const due = byDue.get(day) ?? []
    byDue.delete(day)
    const learnDay = day === now ? learnsOn(p, day) : p.days.length === 0 || p.days.includes(weekday(day))
    const quota = day === now ? Math.max(0, p.perDay - learnedOn(p, now)) : p.perDay
    const n = learnDay && due.length <= p.perDay * 6 ? Math.min(quota, queue.length) : 0
    for (const id of due) { cards[id] = review(cards[id], 'gut', day, p.days, load); put(id, cards[id].due) }
    for (const id of queue.splice(0, n)) { cards[id] = review(undefined, 'gut', day, p.days, load); put(id, cards[id].due) }
    if (days.length < 60) days.push({ day, fresh: n, reviews: due.length })
    if (doneOn < 0 && queue.length === 0) doneOn = day
    if (doneOn >= 0 && days.length >= 60) break
  }
  return { days, doneOn }
}

/** Serie in Lerntagen: freie Tage unterbrechen sie nicht, heute zählt erst, wenn gelernt wurde. */
export function streak(p: Profile, now: number): number {
  let n = p.log[now] ? 1 : 0
  for (let d = now - 1; d > now - 3650; d--) {
    if (p.log[d]) n++
    else if (p.days.length === 0 || p.days.includes(weekday(d))) break
  }
  return n
}
