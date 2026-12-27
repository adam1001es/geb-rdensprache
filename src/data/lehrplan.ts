import type { Area, Sign } from '../engine/types'

interface Entry { id: string; word: string; src: string; poster?: string; page: string }

/** Liest lehrplan.txt und verknüpft jedes Wort mit dem Video aus dem Katalog. */
export function build(text: string, katalog: Entry[], filme: Record<string, number[]>, base: string, aehnlich = '') {
  const local = (e: Entry): Sign => filme[e.id]
    ? { ...e, bogen: filme[e.id], src: `${base}gebaerden/${e.id}-film.webp`, poster: `${base}gebaerden/${e.id}.webp` }
    : { ...e }
  const signs = new Map<string, Sign>(katalog.map(e => [e.id, local(e)]))
  const byTitle = new Map<string, Entry>()
  for (const e of katalog) if (!byTitle.has(e.word)) byTitle.set(e.word, e)

  const areas: Area[] = []
  const missing: string[] = []
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    if (line.startsWith('==')) {
      const [id, title, hint, emoji, color, group, kids] = line.slice(2).split('|').map(s => s.trim())
      areas.push({ id, title, hint, emoji, color, group: group as Area['group'], kids: kids === 'ja', units: [] })
      continue
    }
    const cut = line.indexOf(':')
    const area = areas[areas.length - 1]
    const ids: string[] = []
    for (const part of line.slice(cut + 1).split(';')) {
      const m = part.trim().match(/^(\S+)\s+([^=]+)(?:=(.+))?$/)
      if (!m) { missing.push(part.trim()); continue }
      const [, emoji, title, label] = m
      const e = byTitle.get(title.trim())
      if (!e) { missing.push(`${area.id}: ${title}`); continue }
      const s = signs.get(e.id)!
      // Beim ersten Vorkommen festlegen, damit ein Wort überall gleich aussieht.
      if (!s.emoji) { s.emoji = emoji; s.word = (label ?? title).trim() }
      ids.push(e.id)
    }
    area.units.push({ id: `${area.id}-${area.units.length + 1}`, title: line.slice(0, cut), signs: ids })
  }
  for (const raw of aehnlich.split('\n')) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const [a, b] = line.replace(/^\*/, '').split(',').map(t => signs.get(byTitle.get(t.trim())?.id ?? ''))
    if (!a || !b) { missing.push(`ähnlich: ${line}`); continue }
    ;(a.twins ??= []).push(b.id); (b.twins ??= []).push(a.id)
    if (line.startsWith('*')) { a.mouth = [a.mouth, b.word].filter(Boolean).join('“ und „'); b.mouth = [b.mouth, a.word].filter(Boolean).join('“ und „') }
  }
  return { areas, signs, missing }
}

/** Häufige Wörter ohne Video. Was inzwischen ein Video hat, fällt heraus. */
export function leseFehlt(text: string, signs: Iterable<Sign>): { titel: string; woerter: string[] }[] {
  const da = new Set([...signs].map(s => s.word.toLowerCase()))
  return text.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => {
    const cut = l.indexOf(':')
    return { titel: l.slice(0, cut), woerter: l.slice(cut + 1).split(';').map(w => w.trim()).filter(w => !da.has(w.toLowerCase())) }
  }).filter(g => g.woerter.length)
}
