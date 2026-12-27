export interface Sign {
  id: string
  word: string
  emoji?: string
  /** Adresse des Bilderbogens (alle Einzelbilder der Gebärde) */
  src: string
  /** Aufbau des Bogens: Bilder, Spalten, x, y, Breite, Höhe, Bilder je Sekunde */
  bogen?: number[]
  poster?: string
  /** Seite des Originals (Quellenangabe) */
  page: string
  /** Kennungen von Gebärden, die fast gleich aussehen */
  twins?: string[]
  /** Wort mit denselben Händen, aber anderem Mundbild */
  mouth?: string
}
export interface Unit { id: string; title: string; signs: string[] }
export interface Area {
  id: string
  title: string
  hint: string
  emoji: string
  color: string
  group: 'start' | 'alltag' | 'beruf'
  /** auch im Kinder-Modus anbieten */
  kids: boolean
  units: Unit[]
}

export type Audience = 'kinder' | 'erwachsene'
export type Grade = 'gut' | 'fast' | 'nochmal'

/** Lernstand einer Gebärde. Kurze Namen, weil hunderte davon gespeichert werden. */
export interface Card {
  /** Stufe 1–7 */
  box: number
  /** fällig am (Tagesnummer) */
  due: number
  first: number
  last: number
  right: number
  wrong: number
}

export interface Profile {
  id: string
  name: string
  audience: Audience
  areas: string[]
  /** neue Gebärden pro Lerntag */
  perDay: number
  /** Lerntage, 0 = Sonntag … 6 = Samstag */
  days: number[]
  leftHanded: boolean
  cards: Record<string, Card>
  /** Tagesnummer -> Anzahl Antworten */
  log: Record<string, number>
  extraNew: { day: number; n: number }
  created: number
}
