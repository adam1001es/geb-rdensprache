import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/atkinson-hyperlegible-next'
import '@fontsource-variable/bricolage-grotesque'
import './style.css'
import { useProfile } from './store'
import { Start } from './pages/Start'
import { Heute } from './pages/Heute'
import { Thema, Themen } from './pages/Themen'
import { Lexikon } from './pages/Lexikon'
import { Wissen } from './pages/Wissen'
import { Ich } from './pages/Ich'
import { Lernen } from './pages/Lernen'
import { lernstandSchuetzen } from './ui/Geraet'

const hash = () => location.hash.replace(/^#/, '') || '/heute'
const NAV = [
  { to: '/heute', name: 'Heute', icon: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z' },
  { to: '/themen', name: 'Themen', icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' },
  { to: '/lexikon', name: 'Suchen', icon: 'M10.5 4a6.5 6.5 0 104 11.6l4.4 4.4 1.6-1.6-4.4-4.4A6.5 6.5 0 0010.5 4zm0 2.3a4.2 4.2 0 110 8.4 4.2 4.2 0 010-8.4z' },
  { to: '/wissen', name: 'Wissen', icon: 'M12 3a7 7 0 00-4 12.7V18h8v-2.3A7 7 0 0012 3zM8.500 19.500h7V21h-7z' },
  { to: '/ich', name: 'Ich', icon: 'M12 4a4 4 0 110 8 4 4 0 010-8zm0 10c5 0 8 2.500 8 6H4c0-3.500 3-6 8-6z' },
]

// Neue Version gefunden: gleich übernehmen, aber nie mitten in einer Übung.
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker
  let neu = false
  const laden = () => { if (neu && !hash().startsWith('/lernen')) location.reload() }
  if (sw.controller) sw.addEventListener('controllerchange', () => { neu = true; laden() })
  window.addEventListener('hashchange', laden)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sw.getRegistration().then(r => r?.update()).catch(() => {}) })
}

function App() {
  const p = useProfile()
  const [path, setPath] = useState(hash)
  const [adding, setAdding] = useState(false)
  useEffect(() => {
    const f = () => { setPath(hash()); setAdding(false); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  useEffect(() => { if (p) lernstandSchuetzen() }, [!p])
  if (!p || adding) return <Start cancel={p ? () => setAdding(false) : undefined} />
  const [, page, arg] = path.split('/')
  const kid = p.audience === 'kinder'
  if (page === 'lernen') return <div data-modus={p.audience}><Lernen /></div>
  return (
    <div className="app" data-modus={p.audience}>
      <nav aria-label="Hauptmenü">
        {NAV.filter(n => !kid || n.to !== '/wissen').map(n => (
          <a key={n.to} href={`#${n.to}`} aria-current={path === n.to || (n.to === '/themen' && page === 'thema') ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={n.icon} /></svg>{n.name}
          </a>
        ))}
      </nav>
      <div key={p.id + path} className="blatt">
        {page === 'themen' ? <Themen /> : page === 'thema' ? <Thema id={arg} /> : page === 'lexikon' ? <Lexikon />
          : page === 'wissen' ? <Wissen /> : page === 'ich' ? <Ich onNew={() => setAdding(true)} /> : <Heute />}
      </div>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
