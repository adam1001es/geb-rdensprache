import { useEffect, useState } from 'react'

/** Alles, was sich zwischen iPhone/iPad und Android unterscheidet. */
type InstallFrage = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

export const istIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const istAndroid = /Android/.test(navigator.userAgent)
export const alsApp = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

// Android-Browser melden sich früh, wenn man die App installieren kann. Das merken wir uns.
let frage: InstallFrage | null = null
const hoerer = new Set<() => void>()
const melden = (f: InstallFrage | null) => { frage = f; hoerer.forEach(h => h()) }
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); melden(e as InstallFrage) })
window.addEventListener('appinstalled', () => melden(null))

/** Bittet den Browser, den Lernstand nicht von selbst zu löschen. */
export const lernstandSchuetzen = () => { navigator.storage?.persist?.().catch(() => {}) }

/** Speichert eine Datei. Am iPhone öffnet sich das Teilen-Menü („In Dateien sichern“), sonst ein Download. */
export async function dateiSpeichern(name: string, type: string, text: string, teilen = false) {
  const datei = new File([text], name, { type })
  if (teilen && istIOS && navigator.canShare?.({ files: [datei] })) {
    try { await navigator.share({ files: [datei] }); return } catch (e) { if ((e as DOMException).name === 'AbortError') return }
  }
  const url = URL.createObjectURL(datei)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Anleitung „Als App aufs Handy“, passend zum Gerät. */
export function AlsApp() {
  const [, neu] = useState(0)
  useEffect(() => { const h = () => neu(n => n + 1); hoerer.add(h); return () => { hoerer.delete(h) } }, [])
  if (alsApp() || !(istIOS || istAndroid || frage)) return null
  return (
    <section id="als-app"><h2>Als App aufs Handy</h2>
      <p>Dann startet Handzeichen mit einem Tipp, im ganzen Bildschirm und auch ohne Internet.</p>
      {frage
        ? <button className="knopf" onClick={async () => { const f = frage!; await f.prompt(); await f.userChoice; melden(null) }}>App installieren</button>
        : istIOS
          ? <ol className="schritte"><li>Tippe im Browser auf <strong>Teilen</strong> (Viereck mit Pfeil nach oben).</li><li>Wähle <strong>Zum Home-Bildschirm</strong>.</li><li>Tippe auf <strong>Hinzufügen</strong>.</li></ol>
          : <ol className="schritte"><li>Tippe im Browser auf das Menü <strong>⋮</strong>.</li><li>Wähle <strong>App installieren</strong> oder <strong>Zum Startbildschirm hinzufügen</strong>.</li></ol>}
      {istIOS && <p className="tipp">Hast du hier schon geübt? Speichere zuerst unten deinen Lernstand als Datei und lade ihn dann in der neuen App. Am iPhone nimmt sie ihn nicht von selbst mit.</p>}
    </section>
  )
}

/** Kleiner Hinweis auf der Startseite, solange die App noch im Browser läuft. */
export const AppHinweis = () => alsApp() || !(istIOS || istAndroid) ? null
  : <a className="app-hinweis" href="#/ich">📲 <span>Leg dir Handzeichen als App aufs Handy</span></a>
