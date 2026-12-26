import type { Audience, Card, Sign } from './types'

export type Step =
  | { t: 'schau'; sign: string }
  | { t: 'mach'; sign: string }
  | { t: 'stimmt'; sign: string; shown: string }
  | { t: 'bedeutung'; sign: string; options: string[] }
  | { t: 'video'; sign: string; options: string[] }
  | { t: 'paare'; signs: string[] }
  | { t: 'erinnern'; sign: string }

export const signsIn = (s: Step) => (s.t === 'paare' ? s.signs : [s.sign])

type Rng = () => number
export function shuffle<T>(xs: T[], rng: Rng = Math.random): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export class Maker {
  constructor(
    private signs: Map<string, Sign>,
    private pool: string[],
    private audience: Audience,
    private rng: Rng = Math.random,
  ) {}

  /** n falsche Antworten – nie dasselbe Wort oder dasselbe Video wie die richtige. */
  others(id: string, n: number, prefer: string[] = []): string[] {
    const me = this.signs.get(id)!
    const out: string[] = []
    const words = new Set([me.word.toLowerCase()])
    const srcs = new Set([me.src])
    for (const c of [...shuffle(prefer, this.rng), ...shuffle(this.pool, this.rng)]) {
      if (out.length >= n) break
      const s = this.signs.get(c)
      if (!s || words.has(s.word.toLowerCase()) || srcs.has(s.src) || me.twins?.includes(c)) continue
      words.add(s.word.toLowerCase()); srcs.add(s.src); out.push(c)
    }
    return out
  }
  meaning(id: string, n: number, prefer?: string[]): Step {
    return { t: 'bedeutung', sign: id, options: shuffle([id, ...this.others(id, n - 1, prefer)], this.rng) }
  }
  video(id: string, n: number, prefer?: string[]): Step {
    return { t: 'video', sign: id, options: shuffle([id, ...this.others(id, n - 1, prefer)], this.rng) }
  }
  truth(id: string, prefer?: string[]): Step {
    const wrong = this.others(id, 1, prefer)[0]
    return { t: 'stimmt', sign: id, shown: wrong && this.rng() < 0.5 ? wrong : id }
  }

  /**
   * Neue Gebärden: immer zwei auf einmal zeigen, gleich üben, dann steigern:
   * anschauen → nachmachen → stimmt das? → 2 Antworten → mehr Antworten → aus dem Kopf.
   */
  lesson(ids: string[]): Step[] {
    const kid = this.audience === 'kinder'
    const steps: Step[] = []
    for (let i = 0; i < ids.length; i += 2) {
      const pair = ids.slice(i, i + 2)
      const soFar = ids.slice(0, i + 2)
      for (const id of pair) steps.push({ t: 'schau', sign: id }, { t: 'mach', sign: id })
      for (const id of shuffle(pair, this.rng)) steps.push(this.truth(id, soFar))
      for (const id of shuffle(pair, this.rng)) steps.push(this.meaning(id, 2, soFar))
    }
    for (const id of shuffle(ids, this.rng)) steps.push(this.video(id, 2, ids))
    const distinct: string[] = []
    for (const id of shuffle(ids, this.rng))
      if (!distinct.some(d => this.signs.get(d)!.twins?.includes(id))) distinct.push(id)
    if (distinct.length >= 3) steps.push({ t: 'paare', signs: distinct.slice(0, 3) })
    for (const id of shuffle(ids, this.rng)) steps.push(this.meaning(id, kid ? 3 : 4, ids))
    for (const id of shuffle(ids, this.rng)) steps.push({ t: 'erinnern', sign: id })
    return steps
  }

  /** Wiederholen: je besser eine Gebärde sitzt, desto weniger Hilfe gibt es. */
  repeat(id: string, box: number): Step {
    const kid = this.audience === 'kinder'
    if (box <= 1) return this.meaning(id, 3)
    if (box === 2) return this.video(id, kid ? 2 : 4)
    if (box === 3) return { t: 'erinnern', sign: id }
    return this.rng() < 0.35 ? this.meaning(id, kid ? 3 : 4) : { t: 'erinnern', sign: id }
  }
  reviews(ids: string[], cards: Record<string, Card>): Step[] {
    return shuffle(ids, this.rng).map(id => this.repeat(id, cards[id]?.box ?? 1))
  }

  /** Nach einem Fehler: noch einmal zeigen und etwas später leichter abfragen. */
  retry(id: string): Step[] {
    return [{ t: 'schau', sign: id }, this.meaning(id, 2)]
  }
}
