import katalog from './katalog.json'
import eigene from './eigene.json'
import lokal from './lokal.json'
import text from './lehrplan.txt?raw'
import aehnlich from './aehnlich.txt?raw'
import fehltText from './fehlt.txt?raw'
import { build, leseFehlt } from './lehrplan'

// Eigene Aufnahmen stehen vorne und ersetzen gleichnamige Katalog-Einträge.
export const { areas, signs } = build(text, [...eigene, ...katalog], new Set(lokal), import.meta.env.BASE_URL, aehnlich)
/** Alle Gebärden, die im Lehrplan vorkommen. */
export const taught = [...new Set(areas.flatMap(a => a.units.flatMap(u => u.signs)))]
/** Häufige Wörter ohne Video, nach Gruppen. */
export const fehlt = leseFehlt(fehltText, signs.values())
export const areaById = new Map(areas.map(a => [a.id, a]))
