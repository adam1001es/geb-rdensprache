import { existsSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { build } from '../src/data/lehrplan'
import { Maker } from '../src/engine/session'
import lokal from '../src/data/lokal.json'
import eigene from '../src/data/eigene.json'
import katalog from '../src/data/katalog.json'

const { areas, signs, missing } = build(readFileSync('src/data/lehrplan.txt', 'utf8'), [...eigene, ...katalog], new Set(lokal), '/', readFileSync('src/data/aehnlich.txt', 'utf8'))

it('jedes Wort im Lehrplan hat ein echtes Video', () => expect(missing).toEqual([]))
it('jede Einheit bleibt klein (3 bis 5 Gebärden, keine doppelt)', () => {
  for (const u of areas.flatMap(a => a.units)) {
    expect(u.signs.length, u.id).toBeGreaterThanOrEqual(3)
    expect(u.signs.length, u.id).toBeLessThanOrEqual(5)
    expect(new Set(u.signs).size).toBe(u.signs.length)
  }
})
it('Bereichs-Kennungen sind eindeutig', () => expect(new Set(areas.map(a => a.id)).size).toBe(areas.length))
it('fast gleiche Gebärden treten im Quiz nie gegeneinander an', () => {
  const pool = [...new Set(areas.flatMap(a => a.units.flatMap(u => u.signs)))]
  const m = new Maker(signs, pool, 'erwachsene')
  const pairs = pool.filter(id => signs.get(id)!.twins)
  expect(pairs.length).toBeGreaterThan(20)
  for (const id of pairs) {
    const all = m.others(id, 9999)
    for (const t of signs.get(id)!.twins!) expect(all).not.toContain(t)
  }
})
it('zu jedem Lehrplan-Wort liegt das Video bei', () => {
  for (const id of new Set(areas.flatMap(a => a.units.flatMap(u => u.signs)))) {
    expect(lokal).toContain(id)
    expect(existsSync(`public/gebaerden/${id}.mp4`) && existsSync(`public/gebaerden/${id}.webp`), id).toBe(true)
  }
})
it('Umfang', () => {
  const n = new Set(areas.flatMap(a => a.units.flatMap(u => u.signs))).size
  console.log(areas.length, 'Bereiche', areas.flatMap(a => a.units).length, 'Einheiten', n, 'Gebärden')
  expect(n).toBeGreaterThan(300)
  for (const s of signs.values()) expect(s.src).toMatch(/^(https:|\/gebaerden\/)/)
})
