import { useDeferredValue, useMemo, useState } from 'react'
import type { Sign } from '../engine/types'
import { answer, useProfile } from '../store'
import { areas, fehlt, signs, taught } from '../data'
import { relDay, today } from '../engine/dates'
import { SignVideo } from '../ui/SignVideo'
import { Frage } from './Lernen'
import { Kachel } from './Themen'

const norm = (s: string) => s.toLowerCase().replace(/ß/g, 'ss').replace(/ue/g, 'ü').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export const ANDERE = [
  { name: 'LedaSila (Uni Klagenfurt)', url: 'https://ledasila.aau.at' },
  { name: 'Spread the Sign', url: 'https://www.spreadthesign.com/de.at/search/' },
]

/** Öffnet das Wort direkt im Wörterbuch „Spread the Sign“ (ÖGS). */
const anderswo = (w: string) => `https://www.spreadthesign.com/de.at/search/?q=${encodeURIComponent(w)}`

export function SignDialog({ s, onClose }: { s: Sign; onClose: () => void }) {
  const p = useProfile()
  const c = p.cards[s.id]
  return (
    <Frage onClose={onClose}>
      <h2>{s.emoji && <span aria-hidden="true">{s.emoji} </span>}{s.word}</h2>
      <SignVideo sign={s} controls label={`Gebärde für ${s.word}`} />
      {c ? <p>Kommt wieder {relDay(c.due, today())}. {c.right}-mal gewusst.</p>
        : <button className="knopf leise" onClick={() => answer(s.id, 'gut')}>Merken und wiederholen</button>}
      <button className="knopf" autoFocus onClick={onClose}>Schließen</button>
      {s.page && <p className="quelle">Video: equalizent / HandsUp, CC BY-SA 4.0{/^https?:/.test(s.src) ? '' : ', bearbeitet'} · <a href={s.page} target="_blank" rel="noreferrer">Original</a></p>}
    </Frage>
  )
}

const Woerter = ({ ws }: { ws: string[] }) => (
  <div className="woerter">{ws.map(w => <a key={w} href={anderswo(w)} target="_blank" rel="noreferrer">{w}<span aria-hidden="true"> ↗</span></a>)}</div>
)

export function Lexikon() {
  const p = useProfile()
  const kid = p.audience === 'kinder'
  const [q, setQ] = useState('')
  const [n, setN] = useState(48)
  const [open, setOpen] = useState<Sign | null>(null)
  const dq = useDeferredValue(norm(q.trim()))
  // Kinder sehen nur Wörter aus den Kinder-Themen, nicht den ganzen Katalog.
  const pool = useMemo(() => {
    const kidIds = new Set(areas.filter(a => a.kids).flatMap(a => a.units.flatMap(u => u.signs)))
    const inPlan = new Set(taught)
    const xs = [...signs.values()].filter(s => !kid || kidIds.has(s.id))
    return xs.map(s => ({ s, k: norm(s.word), t: inPlan.has(s.id) })).sort((a, b) => a.k.localeCompare(b.k))
  }, [kid])
  const luecke = useMemo(() => kid || dq.length < 2 ? [] : fehlt.flatMap(g => g.woerter).filter(w => norm(w) === dq || (dq.length > 2 && norm(w).startsWith(dq))).slice(0, 4), [dq, kid])
  const hits = useMemo(() => {
    if (!dq) return pool.filter(x => x.t)
    const rank = (k: string) => (k === dq ? 0 : k.startsWith(dq) ? 1 : 2)
    return pool.filter(x => x.k.includes(dq)).sort((a, b) => rank(a.k) - rank(b.k) || Number(b.t) - Number(a.t))
  }, [dq, pool])
  return (
    <main className="seite">
      <h1>Wörterbuch</h1>
      <label className="feld suche"><span>{pool.length} Gebärden durchsuchen</span>
        <input type="search" value={q} placeholder="Zum Beispiel: Apfel" onChange={e => { setQ(e.target.value); setN(48) }} /></label>
      {luecke.length > 0 && <div className="fehlt"><p>Dazu gibt es hier noch kein Video. Anderes Wörterbuch öffnen:</p><Woerter ws={luecke} /></div>}
      {hits.length === 0 && luecke.length === 0 && (
        <div className="leer"><p>„{q}“ ist hier noch nicht dabei.</p>
          {!kid && <p>Schau in anderen Wörterbüchern nach: {ANDERE.map((a, i) => <span key={a.url}>{i > 0 && ' oder '}<a href={a.url} target="_blank" rel="noreferrer">{a.name}</a></span>)}.</p>}</div>
      )}
      <div className="kacheln">{hits.slice(0, n).map(x => <Kachel key={x.s.id} s={x.s} onOpen={setOpen} />)}</div>
      {hits.length > n && <button className="knopf leise" onClick={() => setN(n + 96)}>Mehr zeigen</button>}
      {!dq && !kid && <details className="fehlt"><summary>Diese Wörter fehlen noch</summary>
        <p>Für diese Wörter gibt es noch kein freies Video. Tippe auf ein Wort, dann öffnet sich ein anderes Wörterbuch mit echten Menschen.</p>
        {fehlt.map(g => <section key={g.titel}><h3>{g.titel}</h3><Woerter ws={g.woerter} /></section>)}</details>}
      {open && <SignDialog s={open} onClose={() => setOpen(null)} />}
    </main>
  )
}
