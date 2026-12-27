import { existsSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { build } from '../src/data/lehrplan'
import { Maker } from '../src/engine/session'
import filme from '../src/data/filme.json'
import eigene from '../src/data/eigene.json'
import katalog from '../src/data/katalog.json'

const { areas, signs, missing } = build(readFileSync('src/data/lehrplan.txt', 'utf8'), [...eigene, ...katalog], filme, '/', readFileSync('src/data/aehnlich.txt', 'utf8'))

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
it('zu jeder Gebärde liegt das Daumenkino bei', () => {
  for (const [id, s] of signs) {
    const [n, spalten, x, y, b, h, fps] = s.bogen!
    expect(existsSync(`public/gebaerden/${id}.webp`), id).toBe(true)
    // Größe steht im Kopf der WebP-Datei (VP8): So viele Bilder, wie die Liste verspricht, passen genau hinein.
    const kopf = readFileSync(`public/gebaerden/${id}-film.webp`).subarray(0, 30)
    expect([kopf.readUInt16LE(26) & 0x3fff, kopf.readUInt16LE(28) & 0x3fff], id).toEqual([spalten * b, Math.ceil(n / spalten) * h])
    expect(Math.max(spalten * b, Math.ceil(n / spalten) * h), id).toBeLessThanOrEqual(4096)
    expect(n >= 10 && fps >= 10 && x + b <= 432 && y + h <= 432, id).toBe(true)
  }
})
it('die Liste fehlender Wörter nennt nur Wörter ohne Video', () => {
  const da = new Set([...signs.values()].map(s => s.word.toLowerCase()))
  const roh = readFileSync('src/data/fehlt.txt', 'utf8').split('\n').filter(l => l && !l.startsWith('#')).flatMap(l => l.slice(l.indexOf(':') + 1).split(';').map(w => w.trim()))
  expect(roh.filter(w => da.has(w.toLowerCase()))).toEqual([])
  expect(new Set(roh).size).toBe(roh.length)
})
it('Umfang', () => {
  const n = new Set(areas.flatMap(a => a.units.flatMap(u => u.signs))).size
  console.log(areas.length, 'Bereiche', areas.flatMap(a => a.units).length, 'Einheiten', n, 'Gebärden')
  expect(n).toBeGreaterThan(1000)
  for (const s of signs.values()) expect(s.src).toMatch(/^(https:|\/gebaerden\/)/)
})
