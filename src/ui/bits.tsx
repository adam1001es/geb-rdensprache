import type { ReactNode } from 'react'
import type { Area } from '../engine/types'

export const go = (path: string) => { location.hash = path }

export function Ring({ value, color, size = 56, children }: { value: number; color: string; size?: number; children?: ReactNode }) {
  const r = 24
  const c = 2 * Math.PI * r
  return (
    <span className="ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 56 56" aria-hidden="true">
        <circle cx="28" cy="28" r={r} className="ring-bahn" />
        {value > 0 && <circle cx="28" cy="28" r={r} className="ring-wert" stroke={color} strokeDasharray={`${c * Math.min(1, value)} ${c}`} />}
      </svg>
      <span className="ring-mitte">{children}</span>
    </span>
  )
}

export function AreaPicker({ areas, chosen, onToggle }: { areas: Area[]; chosen: string[]; onToggle: (id: string) => void }) {
  const list = (group: Area['group'], title: string) => {
    const xs = areas.filter(a => a.group === group)
    return xs.length > 0 && (
      <fieldset className="wahl-gruppe">
        <legend>{title}</legend>
        <div className="wahl-raster">
          {xs.map(a => (
            <label key={a.id} className={`wahl${chosen.includes(a.id) ? ' an' : ''}`} style={{ '--farbe': a.color } as React.CSSProperties}>
              <input type="checkbox" checked={chosen.includes(a.id)} onChange={() => onToggle(a.id)} />
              <span className="wahl-bild" aria-hidden="true">{a.emoji}</span>
              <span>{a.title}</span>
            </label>
          ))}
        </div>
      </fieldset>
    )
  }
  return <>{list('beruf', 'Beruf und Fachgebiete')}{list('alltag', 'Alltag')}</>
}

/** Liest ein Wort vor – hilft Kindern, die noch nicht lesen. */
export function vorlesen(text: string) {
  if (!('speechSynthesis' in window)) return
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'de-AT'; u.rate = 0.85
  speechSynthesis.cancel(); speechSynthesis.speak(u)
}
export const Vorlesen = ({ text }: { text: string }) => 'speechSynthesis' in window
  ? <button className="vorlesen" onClick={() => vorlesen(text)} aria-label={`„${text}“ vorlesen`}>🔊</button> : null
