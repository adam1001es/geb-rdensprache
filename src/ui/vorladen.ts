import { signs } from '../data'
const done = new Set<string>()
/** Lädt Gebärden vollständig vor, damit eine Portion auch ohne Internet klappt. */
export function vorladen(ids: string[]) {
  for (const id of ids) {
    const s = signs.get(id)
    if (!s || done.has(id) || /^https?:/.test(s.src)) continue // nur die mitgelieferten
    done.add(id)
    fetch(s.src).then(r => r.blob()).catch(() => done.delete(id))
  }
}
