import { useState } from 'react'
import type { Area, Sign } from '../engine/types'
import { useProfile, update } from '../store'
import { areaById, areas, signs } from '../data'
import { SOLID_BOX } from '../engine/srs'
import { go, Ring } from '../ui/bits'
import { startSession } from './Lernen'
import { SignDialog } from './Lexikon'

const ids = (a: Area) => [...new Set(a.units.flatMap(u => u.signs))]

export function Themen() {
  const p = useProfile()
  const list = (group: Area['group'], title: string) => {
    const xs = areas.filter(a => a.group === group && (p.audience === 'erwachsene' || a.kids))
    return xs.length > 0 && <section>
      <h2>{title}</h2>
      <div className="themen">
        {xs.map(a => {
          const all = ids(a)
          const known = all.filter(id => p.cards[id]).length
          return (
            <a key={a.id} href={`#/thema/${a.id}`} className="thema" style={{ '--farbe': a.color } as React.CSSProperties}>
              <Ring value={known / all.length} color={a.color} size={68}><span aria-hidden="true">{a.emoji}</span></Ring>
              <span><strong>{a.title}</strong><span className="tipp">{a.hint}</span>
                <span className="tipp">{known} von {all.length}{(a.group === 'start' || p.areas.includes(a.id)) && ' · in deinem Plan'}</span></span>
            </a>
          )
        })}
      </div>
    </section>
  }
  return <main className="seite"><h1>Themen</h1>
    {list('start', 'Grundlagen')}{list('beruf', p.audience === 'kinder' ? 'Schule und Hilfe' : 'Beruf und Fachgebiete')}{list('alltag', 'Alltag')}
  </main>
}

export function Thema({ id }: { id: string }) {
  const p = useProfile()
  const a = areaById.get(id)
  const [open, setOpen] = useState<Sign | null>(null)
  if (!a) return <main className="seite"><h1>Dieses Thema gibt es nicht.</h1><a href="#/themen">Zu den Themen</a></main>
  const inPlan = a.group === 'start' || p.areas.includes(a.id)
  return (
    <main className="seite" style={{ '--farbe': a.color } as React.CSSProperties}>
      <button className="text-knopf zurueck" onClick={() => go('/themen')}>← Themen</button>
      <h1><span aria-hidden="true">{a.emoji} </span>{a.title}</h1>
      <p className="gross-text">{a.hint}</p>
      {a.group !== 'start' && <button className={`knopf${inPlan ? ' leise' : ''}`} onClick={() => update({ areas: inPlan ? p.areas.filter(x => x !== a.id) : [...p.areas, a.id] })}>
        {inPlan ? 'Aus dem Plan nehmen' : 'In meinen Plan aufnehmen'}</button>}
      <ol className="einheiten">
        {a.units.map(u => {
          const fresh = u.signs.filter(x => !p.cards[x])
          return (
            <li key={u.id}>
              <div className="einheit-kopf"><h2>{u.title}</h2>
                {fresh.length > 0
                  ? <button className="knopf klein" onClick={() => startSession('neu', fresh)}>{fresh.length < u.signs.length ? 'Weiter lernen' : 'Jetzt lernen'}</button>
                  : <button className="knopf klein leise" onClick={() => startSession('frei', u.signs)}>Frei üben</button>}
              </div>
              <div className="kacheln">{u.signs.map(x => <Kachel key={x} s={signs.get(x)!} onOpen={setOpen} />)}</div>
            </li>
          )
        })}
      </ol>
      {open && <SignDialog s={open} onClose={() => setOpen(null)} />}
    </main>
  )
}

export function Kachel({ s, onOpen }: { s: Sign; onOpen: (s: Sign) => void }) {
  const p = useProfile()
  const c = p.cards[s.id]
  return (
    <button className="kachel" onClick={() => onOpen(s)}>
      <span className="kachel-bild">{s.poster ? <img src={s.poster} alt="" loading="lazy" className={p.leftHanded ? 'gespiegelt' : ''} /> : <span aria-hidden="true">▶</span>}</span>
      <span className="kachel-wort">{s.word}</span>
      {c && <span className={`stufe${c.box >= SOLID_BOX ? ' fest' : ''}`}>{c.box >= SOLID_BOX ? 'sitzt' : 'gelernt'}</span>}
    </button>
  )
}
