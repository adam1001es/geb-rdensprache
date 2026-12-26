import { useMemo, useState } from 'react'
import type { Audience, Profile } from '../engine/types'
import { forecast } from '../engine/plan'
import { longDate, today, WD } from '../engine/dates'
import { addProfile } from '../store'
import { areas } from '../data'
import { Murmel } from '../ui/Murmel'
import { AreaPicker, go } from '../ui/bits'

export const TEMPO = [
  { n: 3, name: 'Gemütlich', hint: '3 neue am Tag, 5 bis 8 Minuten', emoji: '🐌' },
  { n: 5, name: 'Normal', hint: '5 neue am Tag, 10 bis 15 Minuten', emoji: '🚶' },
  { n: 8, name: 'Flott', hint: '8 neue am Tag, etwa 20 Minuten', emoji: '🏃' },
]
export const WEEK = [1, 2, 3, 4, 5, 6, 0]

export function DayPicker({ days, onChange }: { days: number[]; onChange: (d: number[]) => void }) {
  return (
    <div className="tage" role="group" aria-label="Lerntage">
      {WEEK.map(d => (
        <button key={d} aria-pressed={days.includes(d)} onClick={() => {
          const next = days.includes(d) ? days.filter(x => x !== d) : [...days, d]
          if (next.length) onChange(next) // mindestens ein Lerntag
        }}>{WD[d]}</button>
      ))}
    </div>
  )
}
export function TempoPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="tempo" role="group" aria-label="Tempo">
      {TEMPO.map(t => (
        <button key={t.n} aria-pressed={value === t.n} onClick={() => onChange(t.n)}>
          <span className="wahl-bild" aria-hidden="true">{t.emoji}</span><strong>{t.name}</strong><span>{t.hint}</span>
        </button>
      ))}
    </div>
  )
}

const KIDS = ['tiere', 'farben', 'familie', 'maerchen']
const ADULT = ['familie', 'essen', 'zeit']

export function Start({ cancel }: { cancel?: () => void }) {
  const [step, setStep] = useState(0)
  const [audience, setAudience] = useState<Audience>('erwachsene')
  const [chosen, setChosen] = useState<string[]>([])
  const [perDay, setPerDay] = useState(3)
  const [days, setDays] = useState([1, 2, 3, 4, 5])
  const [leftHanded, setLeft] = useState(false)
  const [name, setName] = useState('')
  const pick = (a: Audience) => { setAudience(a); setChosen(a === 'kinder' ? KIDS : ADULT); setPerDay(a === 'kinder' ? 3 : 5); setStep(1) }
  const goal = useMemo(() => {
    if (step !== 2) return null
    const p: Profile = { id: '', name: '', audience, areas: chosen, perDay, days, leftHanded, cards: {}, log: {}, extraNew: { day: 0, n: 0 }, created: 0 }
    const n = new Set(areas.filter(a => a.group === 'start' || chosen.includes(a.id)).flatMap(a => a.units.flatMap(u => u.signs))).size
    return { n, on: forecast(p, areas, today()).doneOn }
  }, [step, audience, chosen, perDay, days, leftHanded])
  const finish = () => {
    addProfile({ name: name.trim() || (audience === 'kinder' ? 'Kind' : 'Ich'), audience, areas: chosen, perDay, days, leftHanded })
    go('/heute')
  }
  return (
    <main className="start" data-modus={audience}>
      {step > 0
        ? <button className="text-knopf zurueck" onClick={() => setStep(step - 1)}>← Zurück</button>
        : cancel && <button className="text-knopf zurueck" onClick={cancel}>← Abbrechen</button>}
      {step === 0 && <>
        <Murmel mood="winkt" size={200} />
        <h1>Servus! Ich bin Murmel.</h1>
        <p className="gross-text">Ich zeige dir die Österreichische Gebärdensprache. Schritt für Schritt, jeden Tag ein bisschen.</p>
        <h2>Wer lernt?</h2>
        <div className="wer">
          <button onClick={() => pick('kinder')}><span aria-hidden="true">🧒</span><strong>Kind</strong><span>Große Bilder, wenig Text</span></button>
          <button onClick={() => pick('erwachsene')}><span aria-hidden="true">🧑</span><strong>Erwachsen</strong><span>Alltag, Beruf, Fachgebiete</span></button>
        </div>
      </>}
      {step === 1 && <>
        <h1>Was möchtest du lernen?</h1>
        <p>Wähle, so viel du magst. Du kannst es jederzeit ändern. Mit den „Ersten Schritten“ fangen alle an.</p>
        <AreaPicker areas={audience === 'kinder' ? areas.filter(a => a.kids) : areas} chosen={chosen}
          onToggle={id => setChosen(c => (c.includes(id) ? c.filter(x => x !== id) : [...c, id]))} />
        <button className="knopf klebt" onClick={() => setStep(2)}>Weiter</button>
      </>}
      {step === 2 && goal && <>
        <h1>Wie viel Zeit hast du?</h1>
        <TempoPicker value={perDay} onChange={setPerDay} />
        <h2>An welchen Tagen?</h2>
        <DayPicker days={days} onChange={setDays} />
        <div className="ziel"><Murmel mood="schaut" size={90} /><p>Dein Plan hat <strong>{goal.n} Gebärden</strong>. In diesem Tempo hast du bis <strong>{longDate(goal.on)}</strong> alle kennengelernt. Das Wiederholen plane ich für dich ein.</p></div>
        <button className="knopf klebt" onClick={() => setStep(3)}>Weiter</button>
      </>}
      {step === 3 && <>
        <h1>Fast fertig!</h1>
        <h2>Mit welcher Hand schreibst du?</h2>
        <div className="wer">
          <button aria-pressed={!leftHanded} onClick={() => setLeft(false)}><strong>Rechts</strong><span>Videos wie im Original</span></button>
          <button aria-pressed={leftHanded} onClick={() => setLeft(true)}><strong>Links</strong><span>Videos werden gespiegelt</span></button>
        </div>
        <label className="feld"><span>Wie heißt du? (wenn du magst)</span>
          <input value={name} onChange={e => setName(e.target.value)} maxLength={24} autoComplete="off" /></label>
        <p className="tipp">Alles bleibt auf diesem Gerät. Du brauchst kein Konto.</p>
        <button className="knopf klebt" onClick={finish}>Los geht’s</button>
      </>}
    </main>
  )
}
