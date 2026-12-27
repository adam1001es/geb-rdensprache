import { useEffect, useState } from 'react'
import type { Sign } from '../engine/types'
import { useProfile } from '../store'
import { Daumenkino } from './Daumenkino'

/** Zeigt eine Gebärde in Schleife, auf Wunsch mit „Stopp“ und „Langsam“. */
export function SignVideo({ sign, controls = false, slow: slow0 = false, small = false, label }: {
  sign: Sign; controls?: boolean; slow?: boolean; small?: boolean; label?: string
}) {
  const { leftHanded } = useProfile() ?? { leftHanded: false }
  const [slow, setSlow] = useState(slow0)
  const [paused, setPaused] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => { setFailed(false); setPaused(false); setSlow(slow0) }, [sign.id, slow0])

  if (failed || !sign.bogen) return (
    <div className={`buehne fehler${small ? ' klein' : ''}`}>
      <p>Die Gebärde lädt gerade nicht.</p>
      {!small && <button className="knopf leise" onClick={() => setFailed(false)}>Noch einmal versuchen</button>}
      {!small && sign.page && <a href={sign.page} target="_blank" rel="noreferrer">Beim Original ansehen</a>}
    </div>
  )
  return (
    <div className={`buehne${small ? ' klein' : ''}`}>
      <Daumenkino key={sign.id} sign={sign} tempo={slow ? 0.45 : 0.85} paused={paused} className={leftHanded ? 'gespiegelt' : ''}
        onError={() => setFailed(true)} label={label ?? 'Gebärde als Video'} />
      {controls && (
        <div className="video-knoepfe">
          <button onClick={() => setPaused(p => !p)}>{paused ? '▶ Weiter' : '⏸ Stopp'}</button>
          <button aria-pressed={slow} onClick={() => { setSlow(s => !s); setPaused(false) }}>🐢 Langsam</button>
        </div>
      )}
    </div>
  )
}
