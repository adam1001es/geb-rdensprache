import { useEffect, useRef, useState } from 'react'
import type { Sign } from '../engine/types'
import { useProfile } from '../store'
import { Film } from './Film'

/**
 * Spielt eine Gebärde in Schleife. Die Clips sind sehr kurz, darum gibt es nach
 * jedem Durchlauf eine kleine Pause – sonst sieht man Anfang und Ende nicht.
 */
export function SignVideo({ sign, controls = false, slow: slow0 = false, small = false, label }: {
  sign: Sign; controls?: boolean; slow?: boolean; small?: boolean; label?: string
}) {
  const { leftHanded } = useProfile() ?? { leftHanded: false }
  const ref = useRef<HTMLVideoElement>(null)
  const timer = useRef(0)
  const [slow, setSlow] = useState(slow0)
  const [paused, setPaused] = useState(false)
  const [failed, setFailed] = useState(false)
  const rate = slow ? 0.45 : 0.85

  useEffect(() => { setFailed(false); setPaused(false); setSlow(slow0) }, [sign.id, slow0])
  useEffect(() => {
    const v = ref.current
    if (!v) return
    v.defaultPlaybackRate = rate
    v.playbackRate = rate
    const start = () => { v.play().catch(() => {}) }
    if (paused) v.pause()
    else v.play().catch((e: DOMException) => {
      // Stromsparmodus sperrt das automatische Abspielen: Knopf auf „Weiter“ stellen, beim nächsten Tippen starten.
      if (e.name !== 'NotAllowedError' || ref.current !== v) return
      if (controls) setPaused(true)
      else document.addEventListener('click', start, { once: true })
    })
    return () => { clearTimeout(timer.current); document.removeEventListener('click', start) }
  }, [rate, paused, sign.id, failed, controls])

  const again = () => {
    timer.current = window.setTimeout(() => {
      const v = ref.current
      if (v) { v.currentTime = 0; v.playbackRate = rate; v.play().catch(() => {}) }
    }, 700)
  }
  if (failed) return (
    <div className="buehne fehler">
      <p>Das Video lädt gerade nicht.</p>
      <button className="knopf leise" onClick={() => setFailed(false)}>Noch einmal versuchen</button>
      {sign.page && <a href={sign.page} target="_blank" rel="noreferrer">Beim Original ansehen</a>}
    </div>
  )
  return (
    <div className={`buehne${small ? ' klein' : ''}`}>
      <Film
        key={sign.id} ref={ref} src={sign.src} poster={sign.poster} muted playsInline autoPlay preload="auto"
        className={leftHanded ? 'gespiegelt' : ''} onEnded={again} onError={() => setFailed(true)}
        aria-label={label ?? 'Gebärde als Video'}
      />
      {controls && (
        <div className="video-knoepfe">
          <button onClick={() => setPaused(p => !p)}>{paused ? '▶ Weiter' : '⏸ Stopp'}</button>
          <button aria-pressed={slow} onClick={() => { setSlow(s => !s); setPaused(false) }}>🐢 Langsam</button>
        </div>
      )}
    </div>
  )
}
