/** Tagesnummer in Ortszeit – unabhängig von Uhrzeit und Sommerzeit. */
export function dayOf(d: Date): number {
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5)
}
export const today = () => dayOf(new Date())
export const toDate = (day: number) => {
  const u = new Date(day * 864e5)
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate())
}
export const weekday = (day: number) => new Date(day * 864e5).getUTCDay()
export const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
export const longDate = (day: number) =>
  toDate(day).toLocaleDateString('de-AT', { day: 'numeric', month: 'long', year: 'numeric' })
export function relDay(day: number, now: number): string {
  const n = day - now
  if (n <= 0) return 'heute'
  if (n === 1) return 'morgen'
  if (n < 14) return `in ${n} Tagen`
  if (n < 60) return `in ${Math.round(n / 7)} Wochen`
  return `in ${Math.round(n / 30)} Monaten`
}
