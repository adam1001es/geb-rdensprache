import { describe, expect, it } from 'vitest'
import type { Area, Card, Profile, Sign } from '../src/engine/types'
import { curriculum, forecast, loadOf, streak, todayPlan } from '../src/engine/plan'
import { INTERVALS, review, spread } from '../src/engine/srs'
import { dayOf, toDate, weekday } from '../src/engine/dates'
import { Maker, signsIn } from '../src/engine/session'

const ids = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i}`)
const area = (id: string, group: Area['group'], units: string[][]): Area => ({
  id, group, title: id, hint: '', emoji: '', color: '', kids: true,
  units: units.map((signs, i) => ({ id: `${id}-${i}`, title: '', signs })),
})
const areas = [
  area('start', 'start', [ids('s', 6)]),
  area('med', 'beruf', [ids('m', 5), ids('n', 5)]),
  area('tech', 'beruf', [ids('t', 5), ids('u', 5)]),
]
const all = areas.flatMap(a => a.units.flatMap(u => u.signs))
const signs = new Map<string, Sign>(all.map(id => [id, { id, word: id, src: id + '-film.webp', page: '' }]))
const profile = (o: Partial<Profile> = {}): Profile => ({
  id: 'x', name: 'x', audience: 'erwachsene', areas: ['med', 'tech'], perDay: 4, days: [], leftHanded: false,
  cards: {}, log: {}, extraNew: { day: 0, n: 0 }, created: 0, ...o,
})
const NOW = 20000
const none = () => 0

describe('Wiederholungsplan', () => {
  it('Abstände wachsen mit jeder richtigen Antwort', () => {
    let c: Card | undefined
    let now = NOW
    const gaps: number[] = []
    for (let i = 0; i < 7; i++) { c = review(c, 'gut', now, [], none); gaps.push(c.due - now); now = c.due }
    expect(gaps).toEqual(INTERVALS.slice(1))
  })
  it('nach einem Fehler kommt die Gebärde morgen wieder', () => {
    const c = review({ box: 5, due: NOW, first: 1, last: 1, right: 5, wrong: 0 }, 'nochmal', NOW, [], none)
    expect(c.due).toBe(NOW + 1); expect(c.box).toBe(3); expect(c.wrong).toBe(1)
  })
  it('landet immer auf einem Lerntag', () => {
    for (let g = 1; g < 100; g++) for (const days of [[1], [1, 3, 5], [0, 6]])
      expect(days).toContain(weekday(spread(NOW + g, NOW, days, none)))
  })
  it('weicht vollen Tagen aus', () => {
    expect(spread(NOW + 16, NOW, [], d => (d === NOW + 16 ? 20 : 0))).not.toBe(NOW + 16)
  })
})

describe('Tagesplan', () => {
  it('beginnt mit Grundlagen und mischt dann die Bereiche', () => {
    const c = curriculum(profile(), areas)
    expect(c.slice(0, 6)).toEqual(ids('s', 6))
    expect(c.slice(6, 16)).toEqual([...ids('m', 5), ...ids('t', 5)])
    expect(new Set(c).size).toBe(c.length)
  })
  it('nicht gewählte Bereiche fehlen', () => {
    expect(curriculum(profile({ areas: ['med'] }), areas).some(x => x.startsWith('t'))).toBe(false)
  })
  it('gibt nach dem Tagespensum nichts Neues mehr', () => {
    const cards = Object.fromEntries(ids('s', 4).map(id => [id, review(undefined, 'gut', NOW, [], none)]))
    expect(todayPlan(profile({ cards }), areas, signs, NOW)).toEqual([])
    expect(todayPlan(profile({ cards, extraNew: { day: NOW, n: 4 } }), areas, signs, NOW)[0].signs).toHaveLength(4)
  })
  it('stoppt Neues, wenn sich viel angestaut hat', () => {
    const cards = Object.fromEntries(all.slice(0, 26).map(id => [id, { box: 1, due: NOW - 3, first: 1, last: 1, right: 0, wrong: 0 }]))
    expect(todayPlan(profile({ cards }), areas, signs, NOW).every(p => p.kind === 'wiederholen')).toBe(true)
  })
  it('Vorschau kommt ans Ziel und respektiert Lerntage', () => {
    const f = forecast(profile({ days: [1, 4] }), areas, NOW)
    expect(f.doneOn).toBeGreaterThan(NOW)
    f.days.slice(1).forEach(d => { if (d.fresh || d.reviews) expect([1, 4]).toContain(weekday(d.day)) })
    expect(f.days.reduce((n, d) => n + d.fresh, 0)).toBe(26)
  })
  it('Neulinge dürfen auch an einem freien Tag anfangen', () => {
    const free = [0, 1, 2, 3, 4, 5, 6].filter(d => d !== weekday(NOW))
    expect(todayPlan(profile({ days: free }), areas, signs, NOW)[0].kind).toBe('neu')
    const cards = { s0: { box: 1, due: NOW + 1, first: NOW - 2, last: NOW - 2, right: 1, wrong: 0 } }
    expect(todayPlan(profile({ days: free, cards }), areas, signs, NOW)).toEqual([])
  })
  it('Serie: freie Tage unterbrechen nicht', () => {
    const mon = NOW + ((1 - weekday(NOW) + 7) % 7)
    expect(streak(profile({ days: [1, 4], log: { [mon]: 1, [mon - 4]: 1, [mon - 7]: 1 } }), mon)).toBe(3)
    expect(streak(profile({ log: { [NOW - 1]: 1, [NOW - 3]: 1 } }), NOW)).toBe(1)
  })
  it('Tagesnummern überleben die Zeitumstellung', () => {
    for (let d = NOW; d < NOW + 800; d++) expect(dayOf(toDate(d))).toBe(d)
  })
  it('zählt Last pro Tag', () => {
    expect(loadOf({ a: { box: 1, due: 5, first: 1, last: 1, right: 0, wrong: 0 } })(5)).toBe(1)
  })
})

describe('Lektion', () => {
  const m = new Maker(signs, all, 'erwachsene')
  it('zeigt jede Gebärde, bevor sie abgefragt wird', () => {
    for (let run = 0; run < 50; run++) {
      const seen = new Set<string>()
      for (const s of m.lesson(ids('s', 4))) {
        if (s.t === 'schau') seen.add(s.sign)
        else signsIn(s).forEach(id => expect(seen.has(id)).toBe(true))
      }
      expect(seen.size).toBe(4)
    }
  })
  it('die richtige Antwort ist immer dabei, nie doppelt', () => {
    for (let run = 0; run < 50; run++) for (const s of m.lesson(ids('s', 5)))
      if (s.t === 'bedeutung' || s.t === 'video') {
        expect(s.options).toContain(s.sign)
        expect(new Set(s.options).size).toBe(s.options.length)
      }
  })
  it('gleiche Wörter sind nie zusammen als Antwort dabei', () => {
    const twin = new Map(signs).set('zz', { id: 'zz', word: 'S0', src: 'zz', page: '' })
    expect(new Maker(twin, ['zz'], 'kinder').others('s0', 3)).toEqual([])
  })
})
