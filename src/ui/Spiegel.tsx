import { useEffect, useRef, useState } from 'react'
import { Film } from './Film'

/** Kamera als Spiegel. Das Bild bleibt am Gerät: Es wird weder gespeichert noch gesendet. */
export function Spiegel({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    let stream: MediaStream | undefined
    let gone = false
    if (!navigator.mediaDevices?.getUserMedia) { setErr('Dieses Gerät gibt die Kamera hier nicht frei.'); return }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }).then(s => {
      if (gone) { s.getTracks().forEach(t => t.stop()); return }
      stream = s
      if (ref.current) ref.current.srcObject = s
    }).catch(() => setErr('Keine Kamera gefunden oder nicht erlaubt. Ein echter Spiegel geht genauso gut!'))
    return () => { gone = true; stream?.getTracks().forEach(t => t.stop()) }
  }, [])
  return (
    <div className={`buehne spiegel${err ? ' ohne' : ''}`}>
      {err ? <p>{err}</p> : <Film ref={ref} autoPlay playsInline muted className="gespiegelt" aria-label="Dein Spiegelbild" />}
      <div className="video-knoepfe"><button onClick={onClose}>✕ Spiegel aus</button></div>
    </div>
  )
}
