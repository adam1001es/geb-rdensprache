import { forwardRef, useEffect, useImperativeHandle, useRef, type VideoHTMLAttributes } from 'react'
import { istIOS } from './Geraet'

/**
 * Video ohne Player-Knöpfe. Manche iPhone-Browser blenden ihre eigene Steuerung über
 * jedem Video ein (Pause, ±10 Sekunden, Abdunkeln), auch ohne `controls`. Darum läuft das
 * Video dort unten und sein Bild wird auf eine Zeichenfläche darüber übertragen.
 * Überall sonst zeigt sich das Video selbst: Auf manchen Android-Handys bleibt die
 * Zeichenfläche stehen (bekannter Fehler, z. B. Firefox am Samsung).
 */
export const Film = forwardRef<HTMLVideoElement, VideoHTMLAttributes<HTMLVideoElement>>(
  function Film({ className = '', 'aria-label': label, poster, ...rest }, ref) {
    const video = useRef<HTMLVideoElement>(null)
    const flaeche = useRef<HTMLCanvasElement>(null)
    useImperativeHandle(ref, () => video.current!, [])

    useEffect(() => {
      const v = video.current!, c = flaeche.current, stift = c?.getContext('2d')
      if (!c || !stift) return
      let bild = 0, zuletzt = -1
      const malen = () => {
        bild = requestAnimationFrame(malen)
        if (v.readyState < 2 || !v.videoWidth || v.currentTime === zuletzt) return
        if (c.width !== v.videoWidth || c.height !== v.videoHeight) { c.width = v.videoWidth; c.height = v.videoHeight }
        stift.drawImage(v, 0, 0, c.width, c.height)
        zuletzt = v.currentTime
      }
      malen()
      return () => cancelAnimationFrame(bild)
    }, [])

    if (!istIOS) return (
      <div className={`film ${className}`}>
        <video ref={video} {...rest} poster={poster} disablePictureInPicture disableRemotePlayback tabIndex={-1} role="img" aria-label={label} />
      </div>
    )
    return (
      <div className={`film ${className}`}>
        <video ref={video} {...rest} disablePictureInPicture disableRemotePlayback tabIndex={-1} aria-hidden />
        {/* Das Vorschaubild liegt als Hintergrund auf der Fläche, bis das erste Bild gemalt ist. */}
        <canvas ref={flaeche} role="img" aria-label={label} style={poster ? { backgroundImage: `url("${poster}")` } : undefined} />
      </div>
    )
  },
)
