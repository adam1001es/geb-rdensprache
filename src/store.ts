import { useSyncExternalStore } from 'react'
import type { Audience, Grade, Profile } from './engine/types'
import { review } from './engine/srs'
import { loadOf } from './engine/plan'
import { today } from './engine/dates'

interface State { v: 1; current: string | null; profiles: Profile[] }
const KEY = 'handzeichen'
const empty: State = { v: 1, current: null, profiles: [] }

export function parseState(json: string | null): State {
  try {
    const s = JSON.parse(json ?? '') as State
    if (s?.v !== 1 || !Array.isArray(s.profiles)) return empty
    const ok = s.profiles.every(p => typeof p.id === 'string' && p.cards && typeof p.cards === 'object' && Array.isArray(p.areas) && Array.isArray(p.days))
    return ok ? s : empty
  } catch { return empty }
}
const read = () => { try { return parseState(localStorage.getItem(KEY)) } catch { return empty } }
let state = read()
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())
function set(next: State) {
  state = next
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* privater Modus: läuft ohne Speichern weiter */ }
  emit()
}
// Zweiter offener Tab: Stand übernehmen, statt ihn zu überschreiben.
window.addEventListener('storage', e => { if (e.key === KEY) { state = read(); emit() } })

export const useStore = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => state)
export function useProfile(): Profile {
  const s = useStore()
  return s.profiles.find(p => p.id === s.current) ?? s.profiles[0]
}

const patch = (f: (p: Profile) => Profile) =>
  set({ ...state, profiles: state.profiles.map(p => (p.id === state.current ? f(p) : p)) })

export const update = (part: Partial<Profile>) => patch(p => ({ ...p, ...part }))
export function addProfile(p: { name: string; audience: Audience; areas: string[]; perDay: number; days: number[]; leftHanded: boolean }) {
  const id = Date.now().toString(36)
  set({ ...state, current: id, profiles: [...state.profiles, { ...p, id, cards: {}, log: {}, extraNew: { day: 0, n: 0 }, created: today() }] })
}
export const switchProfile = (id: string) => set({ ...state, current: id })
export function removeProfile(id: string) {
  const profiles = state.profiles.filter(p => p.id !== id)
  set({ ...state, profiles, current: profiles[0]?.id ?? null })
}
export function answer(sign: string, grade: Grade) {
  const now = today()
  patch(p => {
    const { [sign]: old, ...others } = p.cards
    return {
      ...p,
      cards: { ...p.cards, [sign]: review(old, grade, now, p.days, loadOf(others)) },
      log: { ...p.log, [now]: (p.log[now] ?? 0) + 1 },
    }
  })
}
export const moreToday = (n: number) => patch(p => {
  const now = today()
  return { ...p, extraNew: { day: now, n: (p.extraNew.day === now ? p.extraNew.n : 0) + n } }
})
export const exportJson = () => JSON.stringify(state)
export function importJson(json: string): boolean {
  const s = parseState(json)
  if (!s.profiles.length) return false
  set({ ...s, current: s.profiles.some(p => p.id === s.current) ? s.current : s.profiles[0].id })
  return true
}
