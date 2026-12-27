// Holt das Verzeichnis aller ÖGS-Gebärden von equalizent (HandsUp) über die
// offene Kulturpool-Schnittstelle und schreibt es nach src/data/katalog.json.
// Aufruf: npm run gebaerden
import { writeFileSync } from 'node:fs'
const API = 'https://api.kulturpool.at/v2/search'
const get = async page => {
  const u = new URL(API)
  u.search = new URLSearchParams({ q: '*', filter_by: 'dataProvider:=`equalizent ST GmbH`', sort_by: 'titleKey:asc', facet_by: '', per_page: '250', page: String(page) })
  const r = await fetch(u)
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`)
  return r.json()
}
const first = await get(1)
const pages = Math.ceil(first.found / (first.hits.length || 1))
const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => get(i + 2)))
const docs = [first, ...rest].flatMap(r => r.hits.map(h => h.document))
// Beim Anbieter kaputt (nur 2 Bilder): „Hoch“ und „Ziege“
const KAPUTT = ['19147', '19668']
const out = docs
  .filter(d => /by-sa\/4\.0/.test(d.edmRights) && d.isShownBy)
  .map(d => ({ id: [d.identifier].flat()[0].replace('handsup-oegs-video-', ''), word: [d.title].flat()[0].trim(), src: d.isShownBy, poster: d.object, page: d.isShownAt }))
  .filter(e => !KAPUTT.includes(e.id))
  .sort((a, b) => a.word.localeCompare(b.word, 'de') || a.id.localeCompare(b.id))
writeFileSync(new URL('../src/data/katalog.json', import.meta.url), '[\n' + out.map(o => JSON.stringify(o)).join(',\n') + '\n]\n')
console.log(`${out.length} von ${first.found} Einträgen gespeichert`)
