import { useEffect, useMemo, useRef, useState } from 'react'
import type { Grade, Sign } from '../engine/types'
import { Maker, shuffle, signsIn, type Step } from '../engine/session'
import { curriculum } from '../engine/plan'
import { relDay, today } from '../engine/dates'
import { answer, useProfile } from '../store'
import { areas, signs } from '../data'
import { SignVideo } from '../ui/SignVideo'
import { Spiegel } from '../ui/Spiegel'
import { vorladen } from '../ui/vorladen'
import { Murmel } from '../ui/Murmel'
import { go, Vorlesen } from '../ui/bits'

export type SessionKind = 'neu' | 'wiederholen' | 'frei'
let pending: { kind: SessionKind; ids: string[] } | null = null
export function startSession(kind: SessionKind, ids: string[]) { pending = { kind, ids }; go('/lernen') }

type Result = 'ok' | 'fast' | 'falsch'
const LOB = ['Genau!', 'Super!', 'Richtig!', 'Stark!', 'Passt!']

export function Lernen() {
  const [job] = useState(() => pending)
  useEffect(() => { pending = null; if (!job) go('/heute') }, [job])
  return job ? <Session kind={job.kind} ids={job.ids} /> : null
}

function Session({ kind, ids }: { kind: SessionKind; ids: string[] }) {
  const p = useProfile()
  const maker = useMemo(() => new Maker(signs, curriculum(p, areas), p.audience), [])
  const [steps, setSteps] = useState<Step[]>(() =>
    kind === 'neu' ? maker.lesson(ids)
    : kind === 'frei' ? shuffle(ids).flatMap(id => [maker.meaning(id, 3, ids)]).concat(shuffle(ids).map(id => ({ t: 'erinnern', sign: id })))
    : maker.reviews(ids, p.cards))
  const [i, setI] = useState(0)
  const [asking, setAsking] = useState(false)
  const marks = useRef(new Map<string, { wrong: number; fast: number }>())
  const top = useRef<HTMLDivElement>(null)
  const step = steps[i]
  useEffect(() => vorladen(steps.flatMap(s => (s.t === 'video' || s.t === 'bedeutung' ? s.options : signsIn(s)))), [])

  useEffect(() => { top.current?.focus(); window.scrollTo(0, 0) }, [i])

  const done = (result: Result) => {
    let next = steps
    if (step.t !== 'paare') {
      const m = marks.current.get(step.sign) ?? { wrong: 0, fast: 0 }
      if (result === 'falsch') {
        m.wrong++
        // Zwei Schritte Abstand, dann kommt die Gebärde noch einmal – höchstens zweimal.
        if (m.wrong <= 2) next = [...steps.slice(0, i + 1), ...steps.slice(i + 1, i + 3), ...maker.retry(step.sign), ...steps.slice(i + 3)]
      }
      if (result === 'fast') m.fast++
      marks.current.set(step.sign, m)
    }
    if (kind !== 'frei') for (const id of signsIn(step)) {
      if (next.slice(i + 1).some(s => signsIn(s).includes(id))) continue
      const m = marks.current.get(id)
      const grade: Grade = m?.wrong ? 'nochmal' : m?.fast ? 'fast' : 'gut'
      answer(id, grade)
    }
    setSteps(next)
    setI(i + 1)
  }

  if (!step) return <Fertig kind={kind} ids={ids} />
  return (
    <div className="lernen">
      <header className="lern-kopf">
        <button className="rund" onClick={() => setAsking(true)} aria-label="Beenden">✕</button>
        <div className="balken" role="progressbar" aria-label="Fortschritt" aria-valuenow={i} aria-valuemax={steps.length}>
          <span style={{ width: `${(i / steps.length) * 100}%` }} />
        </div>
      </header>
      <div className="schritt" key={i} ref={top} tabIndex={-1}>
        <StepView step={step} done={done} kid={p.audience === 'kinder'} />
      </div>
      {asking && (
        <Frage onClose={() => setAsking(false)}>
          <h2>Jetzt aufhören?</h2>
          <p>Fertig geübte Gebärden sind gespeichert. Den Rest machst du einfach später.</p>
          <button className="knopf" onClick={() => setAsking(false)}>Weiterlernen</button>
          <button className="knopf leise" onClick={() => go('/heute')}>Aufhören</button>
        </Frage>
      )}
    </div>
  )
}

export function Frage({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (d.showModal) d.showModal()
    else { d.setAttribute('open', ''); d.classList.add('alt') } // ältere Browser kennen <dialog> nicht
  }, [])
  return (
    <dialog ref={ref} className="frage" onClose={onClose} onClick={e => { if (e.target === ref.current) onClose() }}>
      <div className="frage-innen">{children}</div>
    </dialog>
  )
}

const Wort = ({ s, big = false }: { s: Sign; big?: boolean }) => (
  <span className={big ? 'wort gross' : 'wort'}>{s.emoji && <span aria-hidden="true">{s.emoji}</span>}<span>{s.word}</span></span>
)

function StepView({ step, done, kid }: { step: Step; done: (r: Result) => void; kid: boolean }) {
  switch (step.t) {
    case 'schau': return <Schau s={signs.get(step.sign)!} done={done} />
    case 'mach': return <Mach s={signs.get(step.sign)!} done={done} />
    case 'stimmt': return <Stimmt s={signs.get(step.sign)!} shown={signs.get(step.shown)!} done={done} />
    case 'bedeutung': return <Bedeutung s={signs.get(step.sign)!} options={step.options.map(o => signs.get(o)!)} done={done} kid={kid} />
    case 'video': return <WelchesVideo s={signs.get(step.sign)!} options={step.options.map(o => signs.get(o)!)} done={done} />
    case 'paare': return <Paare list={step.signs.map(o => signs.get(o)!)} done={done} />
    case 'erinnern': return <Erinnern s={signs.get(step.sign)!} done={done} />
  }
}

function Schau({ s, done }: { s: Sign; done: (r: Result) => void }) {
  return <>
    <p className="auftrag">Schau genau hin</p>
    <SignVideo sign={s} controls label={`Gebärde für ${s.word}`} />
    <h1 className="zeile"><Wort s={s} big /><Vorlesen text={s.word} /></h1>
    <p className="tipp">{s.mouth ? `Die Hände machen fast dasselbe wie bei „${s.mouth}“. Schau auf den Mund!` : 'Achte auf die Hände. Und auf das Gesicht!'}</p>
    <button className="knopf unten" onClick={() => done('ok')}>Weiter</button>
  </>
}

function Mach({ s, done }: { s: Sign; done: (r: Result) => void }) {
  const [n, setN] = useState(0)
  const [cam, setCam] = useState(false)
  return <>
    <p className="auftrag">Jetzt du: Mach es dreimal nach</p>
    <div className={cam ? 'zwei-buehnen' : ''}>
      <SignVideo sign={s} controls label={`Gebärde für ${s.word}`} />
      {cam && <Spiegel onClose={() => setCam(false)} />}
    </div>
    <h1 className="zeile"><Wort s={s} big /></h1>
    <div className="zaehler" aria-live="polite" aria-label={`${n} von 3`}>
      {[1, 2, 3].map(k => <span key={k} className={k <= n ? 'voll' : ''}>{k <= n ? '✓' : k}</span>)}
    </div>
    {!cam && <button className="text-knopf" onClick={() => setCam(true)}>📷 Mit Kamera-Spiegel üben</button>}
    {n < 3
      ? <button className="knopf unten" onClick={() => setN(n + 1)}>Gemacht!</button>
      : <button className="knopf unten" onClick={() => done('ok')}>Weiter</button>}
  </>
}

function Antwort({ ok, s, next }: { ok: boolean; s: Sign; next: () => void }) {
  const [lob] = useState(() => LOB[Math.floor(Math.random() * LOB.length)])
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => ref.current?.focus(), [])
  return (
    <div className={`antwort ${ok ? 'gut' : 'schade'}`} role="status">
      <Murmel mood={ok ? 'jubelt' : 'denkt'} size={84} />
      <div><strong>{ok ? lob : 'Noch nicht ganz.'}</strong><span>{ok ? 'Das ist' : 'Richtig ist'}: <Wort s={s} /></span>
        {!ok && <span>Du siehst es gleich noch einmal.</span>}</div>
      <button ref={ref} className="knopf" onClick={next}>Weiter</button>
    </div>
  )
}

function Stimmt({ s, shown, done }: { s: Sign; shown: Sign; done: (r: Result) => void }) {
  const [a, setA] = useState<boolean | null>(null)
  const truth = s.id === shown.id
  const ok = a === truth
  return <>
    <p className="auftrag">Stimmt das?</p>
    <SignVideo sign={s} controls />
    <h1 className="zeile"><Wort s={shown} big /></h1>
    {a === null
      ? <div className="ja-nein unten">
          <button className="knopf nein" onClick={() => setA(false)}>✕ Nein</button>
          <button className="knopf" onClick={() => setA(true)}>✓ Ja</button>
        </div>
      : <Antwort ok={ok} s={s} next={() => done(ok ? 'ok' : 'falsch')} />}
  </>
}

function Bedeutung({ s, options, done, kid }: { s: Sign; options: Sign[]; done: (r: Result) => void; kid: boolean }) {
  const [a, setA] = useState<string | null>(null)
  return <>
    <h1 className="auftrag">Was bedeutet diese Gebärde?</h1>
    <SignVideo sign={s} controls />
    <div className={`auswahl${kid ? ' gross' : ''}${options.length === 3 ? ' drei' : ''}`}>
      {options.map(o => (
        <button key={o.id} disabled={a !== null} onClick={() => setA(o.id)}
          className={a === null ? '' : o.id === s.id ? 'richtig' : o.id === a ? 'daneben' : 'blass'}>
          <Wort s={o} />{a !== null && o.id === s.id && <span aria-hidden="true"> ✓</span>}
        </button>
      ))}
    </div>
    {a !== null && <Antwort ok={a === s.id} s={s} next={() => done(a === s.id ? 'ok' : 'falsch')} />}
  </>
}

function WelchesVideo({ s, options, done }: { s: Sign; options: Sign[]; done: (r: Result) => void }) {
  const [a, setA] = useState<string | null>(null)
  return <>
    <p className="auftrag">Tippe auf die richtige Gebärde</p>
    <h1 className="zeile"><Wort s={s} big /><Vorlesen text={s.word} /></h1>
    <div className="video-wahl">
      {options.map((o, n) => (
        <button key={o.id} disabled={a !== null} onClick={() => setA(o.id)} aria-label={`Video ${n + 1}`}
          className={a === null ? '' : o.id === s.id ? 'richtig' : o.id === a ? 'daneben' : 'blass'}>
          <SignVideo sign={o} small />
          {a !== null && <span className="unter-video">{o.id === s.id ? '✓ ' : ''}{o.word}</span>}
        </button>
      ))}
    </div>
    {a !== null && <Antwort ok={a === s.id} s={s} next={() => done(a === s.id ? 'ok' : 'falsch')} />}
  </>
}

function Paare({ list, done }: { list: Sign[]; done: (r: Result) => void }) {
  const [words] = useState(() => shuffle(list))
  const [v, setV] = useState<string | null>(null)
  const [w, setW] = useState<string | null>(null)
  const [found, setFound] = useState<string[]>([])
  const [bad, setBad] = useState(false)
  useEffect(() => {
    if (!v || !w) return
    if (v === w) { setFound(f => [...f, v]); setV(null); setW(null); return }
    setBad(true)
    const t = setTimeout(() => { setBad(false); setV(null); setW(null) }, 700)
    return () => clearTimeout(t)
  }, [v, w])
  const cls = (id: string, sel: string | null) => found.includes(id) ? 'gefunden' : id === sel ? (bad ? 'daneben' : 'gewaehlt') : ''
  const all = found.length === list.length
  return <>
    <h1 className="auftrag">Was gehört zusammen? Tippe Video und Wort an</h1>
    <div className="paare">
      <div>{list.map((s, n) => (
        <button key={s.id} disabled={bad || found.includes(s.id)} aria-pressed={v === s.id} aria-label={`Video ${n + 1}`} className={cls(s.id, v)} onClick={() => setV(s.id)}><SignVideo sign={s} small /></button>
      ))}</div>
      <div>{words.map(s => (
        <button key={s.id} disabled={bad || found.includes(s.id)} aria-pressed={w === s.id} className={cls(s.id, w)} onClick={() => setW(s.id)}><Wort s={s} /></button>
      ))}</div>
    </div>
    {all && <button className="knopf unten" autoFocus onClick={() => done('ok')}>Alles gefunden! Weiter</button>}
  </>
}

function Erinnern({ s, done }: { s: Sign; done: (r: Result) => void }) {
  const [open, setOpen] = useState(false)
  return <>
    <p className="auftrag">{open ? 'War es so?' : 'Mach die Gebärde aus dem Kopf'}</p>
    <h1 className="zeile"><Wort s={s} big /><Vorlesen text={s.word} /></h1>
    {open ? <>
      <SignVideo sign={s} controls label={`Gebärde für ${s.word}`} />
      <p className="tipp">Sei ehrlich zu dir. Dann kommt die Gebärde genau zur richtigen Zeit wieder.</p>
      <div className="selbst unten">
        <button onClick={() => done('falsch')}><span aria-hidden="true">😕</span>Wusste ich nicht</button>
        <button onClick={() => done('fast')}><span aria-hidden="true">🤔</span>Fast</button>
        <button onClick={() => done('ok')}><span aria-hidden="true">😃</span>Kann ich</button>
      </div>
    </> : <>
      <div className="denk-buehne"><Murmel mood="denkt" size={190} /><p>Lass dir Zeit. Probier es mit den Händen.</p></div>
      <button className="knopf unten" onClick={() => setOpen(true)}>Lösung zeigen</button>
    </>}
  </>
}

function Fertig({ kind, ids }: { kind: SessionKind; ids: string[] }) {
  const p = useProfile()
  const now = today()
  return (
    <div className="lernen fertig">
      <Murmel mood="jubelt" size={220} />
      <h1>Geschafft!</h1>
      <p className="gross-text">{kind === 'neu' ? `${ids.length} neue Gebärden gelernt.` : `${ids.length} Gebärden geübt.`}</p>
      <p className="tipp">Murmel macht Gebärdenapplaus: beide Hände hoch und drehen. So klatschen gehörlose Menschen. Mach mit!</p>
      {kind !== 'frei' && (
        <ul className="wieder">
          {ids.map(id => p.cards[id] && <li key={id}><Wort s={signs.get(id)!} /><span>kommt wieder {relDay(p.cards[id].due, now)}</span></li>)}
        </ul>
      )}
      <button className="knopf" autoFocus onClick={() => go('/heute')}>Fertig</button>
    </div>
  )
}
