import { useMemo, useState } from 'react'
import { exportJson, importJson, removeProfile, switchProfile, update, useProfile, useStore } from '../store'
import { areas } from '../data'
import { curriculum, forecast } from '../engine/plan'
import { longDate, toDate, today, WD, weekday } from '../engine/dates'
import { SOLID_BOX } from '../engine/srs'
import { AreaPicker } from '../ui/bits'
import { DayPicker, TempoPicker } from './Start'

function save(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Kalender-Datei mit wöchentlicher Erinnerung an den Lerntagen. */
export function reminderIcs(days: number[], time: string, now: number): string {
  const codes = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
  let d = now
  while (!days.includes(weekday(d))) d++
  const x = toDate(d)
  const two = (n: number) => String(n).padStart(2, '0')
  const start = `${x.getFullYear()}${two(x.getMonth() + 1)}${two(x.getDate())}T${time.replace(':', '')}00`
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Handzeichen//OEGS//DE', 'BEGIN:VEVENT', `UID:handzeichen-${start}@lokal`,
    `DTSTAMP:${start}Z`, `DTSTART:${start}`, 'DURATION:PT10M', `RRULE:FREQ=WEEKLY;BYDAY=${days.map(n => codes[n]).join(',')}`,
    'SUMMARY:Gebärden üben mit Murmel', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Gebärden üben', 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n')
}

function Vorschau() {
  const p = useProfile()
  const f = useMemo(() => forecast(p, areas, today()), [p])
  const days = f.days.slice(0, 28)
  const max = Math.max(5, ...days.map(d => d.fresh + d.reviews))
  const top = Math.ceil(max / 5) * 5
  const [at, setAt] = useState<number | null>(null)
  const label = (d: number) => `${WD[weekday(d)]}, ${toDate(d).toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric' })}`
  const cur = at === null ? null : days[at]
  return (
    <section>
      <h2>Deine nächsten 4 Wochen</h2>
      <p>Der Stoff wird so verteilt, dass kein Tag zu voll wird. {f.doneOn >= 0 && <>Bis <strong>{longDate(f.doneOn)}</strong> kennst du alles aus deinem Plan.</>}</p>
      <div className="legende"><span><i className="neu" />Neu</span><span><i className="wdh" />Wiederholen</span></div>
      <div className="diagramm" onMouseLeave={() => setAt(null)}>
        <span className="achse oben">{top}</span><span className="achse mitte">{top / 2}</span>
        <div className="saeulen">
          {days.map((d, i) => (
            <button key={d.day} className="saeule" onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} onClick={() => setAt(i)}
              aria-label={`${label(d.day)}: ${d.fresh} neu, ${d.reviews} wiederholen`}>
              {d.fresh > 0 && <i className="neu" style={{ height: `${(d.fresh / top) * 100}%` }} />}
              {d.reviews > 0 && <i className="wdh" style={{ height: `${(d.reviews / top) * 100}%` }} />}
            </button>
          ))}
        </div>
        <div className="tage-achse">{days.map((d, i) => <span key={d.day}>{i % 7 === 0 ? toDate(d.day).toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric' }) : ''}</span>)}</div>
      </div>
      <p className="ablesen" aria-live="polite">{cur ? <><strong>{label(cur.day)}</strong>: {cur.fresh} neu, {cur.reviews} wiederholen</> : 'Tippe auf einen Tag, um die Zahlen zu sehen.'}</p>
    </section>
  )
}

export function Ich({ onNew }: { onNew: () => void }) {
  const p = useProfile()
  const all = useStore().profiles
  const [time, setTime] = useState('18:00')
  const [msg, setMsg] = useState('')
  const [sure, setSure] = useState(false)
  const order = curriculum(p, areas)
  const cards = Object.values(p.cards)
  const solid = cards.filter(c => c.box >= SOLID_BOX).length
  const open = order.filter(id => !p.cards[id]).length
  return (
    <main className="seite">
      <h1>{p.name}</h1>
      <dl className="zahlen">
        <div><dt>sitzen fest</dt><dd>{solid}</dd></div>
        <div><dt>in Übung</dt><dd>{cards.length - solid}</dd></div>
        <div><dt>kommen noch</dt><dd>{open}</dd></div>
      </dl>
      <Vorschau />
      <section><h2>Tempo</h2><TempoPicker value={p.perDay} onChange={perDay => update({ perDay })} />
        <h3>Lerntage</h3><DayPicker days={p.days} onChange={days => update({ days })} />
        <h3>Erinnerung</h3>
        <p>Lade eine Kalender-Datei herunter. Dein Handy erinnert dich dann an jedem Lerntag.</p>
        <div className="reihe"><input type="time" value={time} onChange={e => setTime(e.target.value || '18:00')} aria-label="Uhrzeit" />
          <button className="knopf leise" onClick={() => save('gebaerden-ueben.ics', 'text/calendar', reminderIcs(p.days, time, today()))}>In den Kalender</button></div>
      </section>
      <section><h2>Meine Themen</h2>
        <AreaPicker areas={p.audience === 'kinder' ? areas.filter(a => a.kids) : areas} chosen={p.areas}
          onToggle={id => update({ areas: p.areas.includes(id) ? p.areas.filter(x => x !== id) : [...p.areas, id] })} />
      </section>
      <section><h2>Ansicht</h2>
        <div className="wer">
          <button aria-pressed={p.audience === 'kinder'} onClick={() => update({ audience: 'kinder' })}><strong>Kind</strong></button>
          <button aria-pressed={p.audience === 'erwachsene'} onClick={() => update({ audience: 'erwachsene' })}><strong>Erwachsen</strong></button>
        </div>
        <div className="wer">
          <button aria-pressed={!p.leftHanded} onClick={() => update({ leftHanded: false })}><strong>Rechtshändig</strong></button>
          <button aria-pressed={p.leftHanded} onClick={() => update({ leftHanded: true })}><strong>Linkshändig</strong></button>
        </div>
      </section>
      <section><h2>Wer lernt hier?</h2>
        <div className="personen">
          {all.map(x => <button key={x.id} aria-pressed={x.id === p.id} onClick={() => { switchProfile(x.id); setSure(false) }}><span aria-hidden="true">{x.audience === 'kinder' ? '🧒' : '🧑'}</span>{x.name}</button>)}
          <button onClick={onNew}>＋ Neue Person</button>
        </div>
        {sure
          ? <div className="reihe"><p>Lernstand von „{p.name}“ wirklich löschen?</p><button className="knopf nein" onClick={() => { removeProfile(p.id); setSure(false) }}>Ja, löschen</button><button className="knopf leise" onClick={() => setSure(false)}>Behalten</button></div>
          : <button className="text-knopf" onClick={() => setSure(true)}>„{p.name}“ löschen</button>}
      </section>
      <section><h2>Lernstand sichern</h2>
        <p>Dein Lernstand liegt nur auf diesem Gerät. Speichere ihn als Datei, wenn du das Gerät wechselst.</p>
        <div className="reihe">
          <button className="knopf leise" onClick={() => save('handzeichen-lernstand.json', 'application/json', exportJson())}>Als Datei speichern</button>
          <label className="knopf leise datei">Datei laden<input type="file" accept="application/json,.json" onChange={async e => {
            const file = e.target.files?.[0]; e.target.value = ''
            if (file) setMsg(importJson(await file.text()) ? 'Lernstand geladen.' : 'Diese Datei enthält keinen Lernstand.')
          }} /></label>
        </div>
        {msg && <p role="status">{msg}</p>}
      </section>
      <section className="quelle"><h2>Quellen</h2>
        <p>Alle Gebärdenvideos: <a href="https://handsup-web.eu" target="_blank" rel="noreferrer">equalizent ST GmbH / Ausstellung HandsUp</a>, über <a href="https://kulturpool.at/institutionen/equalizent-wien" target="_blank" rel="noreferrer">Kulturpool</a>, Lizenz <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.de" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>. Geändert: Die Videos wurden verkleinert, und die Figur trägt hier ein T-Shirt.</p></section>
    </main>
  )
}
