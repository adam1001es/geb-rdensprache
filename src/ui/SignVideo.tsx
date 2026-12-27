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
  const [steht, setSteht] = useState(false)
  const rate = slow ? 0.45 : 0.85

  useEffect(() => { setFailed(false); setPaused(false); setSteht(false); setSlow(slow0) }, [sign.id, slow0])
  useEffect(() => {
    const v = ref.current
    if (!v) return
    v.defaultPlaybackRate = rate
    v.playbackRate = rate
    if (paused) v.pause()
    else v.play().catch((e: DOMException) => { if (e.name === 'NotAllowedError' && ref.current === v) setSteht(true) })
    return () => clearTimeout(timer.current)
  }, [rate, paused, sign.id, failed])

  // Wächter: Läuft das Video trotz allem nicht (Autoplay am Handy aus, Akku sparen …), kommt ein großer Startknopf.
  // Kleine Videos haben keinen Knopf, sie starten beim nächsten Tippen irgendwo.
  useEffect(() => {
    if (paused || failed) { setSteht(false); return }
    let zeit = -1, still = 0
    const t = setInterval(() => {
      const v = ref.current
      if (!v || document.hidden || (v.readyState < 2 && v.networkState === v.NETWORK_LOADING)) return // lädt noch
      if (v.currentTime !== zeit) { if (zeit >= 0) setSteht(false); zeit = v.currentTime; still = 0; return }
      still++
      if (still === 3) { if (v.ended) v.currentTime = 0; v.play().catch(() => {}) }
      if (still >= 5) setSteht(true)
    }, 400)
    const tippen = () => { const v = ref.current; if (v?.paused && !v.ended) v.play().catch(() => {}) }
    document.addEventListener('click', tippen)
    return () => { clearInterval(t); document.removeEventListener('click', tippen) }
  }, [paused, failed, sign.id])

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
      {controls && steht && !paused && <button className="grosser-start" onClick={() => { ref.current?.play().catch(() => {}) }}><span aria-hidden="true">▶</span>Abspielen</button>}
      {controls && (
        <div className="video-knoepfe">
          <button onClick={() => setPaused(p => !p)}>{paused ? '▶ Weiter' : '⏸ Stopp'}</button>
          <button aria-pressed={slow} onClick={() => { setSlow(s => !s); setPaused(false) }}>🐢 Langsam</button>
        </div>
      )}
    </div>
  )
}
