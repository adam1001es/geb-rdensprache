import { useEffect, useRef, useState } from 'react'
import type { Sign } from '../engine/types'

const GROSS = 432      // Kantenlänge eines Bildes, siehe scripts/daumenkino.py
const PAUSE = 0.7      // Sekunden Ruhe nach jedem Durchlauf – sonst sieht man Anfang und Ende nicht

/**
 * Zeigt eine Gebärde als Daumenkino aus normalen Bildern statt als Video. Video-Player
 * verhalten sich auf jedem Handy anders (Autoplay-Sperre, Stromsparen, eingeblendete Knöpfe,
 * stehende Bilder). Bilder kann jeder Browser.
 */
export function Daumenkino({ sign, tempo, paused, className = '', label, onError }: {
  sign: Sign; tempo: number; paused: boolean; className?: string; label: string; onError: () => void
}) {
  const flaeche = useRef<HTMLCanvasElement>(null)
  const zeit = useRef(0)                                  // Sekunden im Film, bleibt bei „Stopp“ und „Langsam“ erhalten
  const [bogen, setBogen] = useState<HTMLImageElement | null>(null)

  useEffect(() => {
    const img = new Image()
    let weg = false
    img.onload = () => { if (!weg) setBogen(img) }
    img.onerror = () => { if (!weg) onError() }
    img.src = sign.src
    return () => { weg = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sign.src])

  useEffect(() => {
    const stift = flaeche.current?.getContext('2d')
    if (!bogen || !stift || paused) return
    const [n, spalten, x, y, b, h, fps] = sign.bogen!
    const dauer = n / fps + PAUSE * tempo                 // die Pause ist bei jedem Tempo gleich lang
    const rand = y ? 3 : 0                                // dort scheint das Nachbarbild ganz schwach durch
    let ruf = 0, vorher = 0, gemalt = -1
    const malen = (jetzt: number) => {
      ruf = requestAnimationFrame(malen)
      if (vorher) zeit.current += Math.min(jetzt - vorher, 250) / 1000 * tempo
      vorher = jetzt
      if (zeit.current >= dauer) zeit.current = 0
      const i = Math.min(Math.floor(zeit.current * fps), n - 1)
      if (i === gemalt) return
      gemalt = i
      stift.fillStyle = '#c0c0c0'
      stift.fillRect(0, 0, GROSS, GROSS)
      stift.drawImage(bogen, i % spalten * b, Math.floor(i / spalten) * h + rand, b, h - rand, x, y + rand, b, h - rand)
    }
    ruf = requestAnimationFrame(malen)
    return () => cancelAnimationFrame(ruf)
  }, [bogen, paused, tempo, sign])

  return (
    <div className={`film ${className}`}>
      {/* Das Vorschaubild liegt als Hintergrund auf der Fläche, bis das erste Bild gemalt ist. */}
      <canvas ref={flaeche} width={GROSS} height={GROSS} role="img" aria-label={label} data-laeuft={bogen && !paused ? '' : undefined}
        style={sign.poster ? { backgroundImage: `url("${sign.poster}")` } : undefined} />
    </div>
  )
}
