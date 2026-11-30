import { localDay } from '@/storage'

/** "1,23 s" – German decimal comma. */
export function formatSeconds(ms: number | null): string {
  return ms === null ? '–' : `${(ms / 1000).toFixed(2).replace('.', ',')}\u00a0s`
}

/** "−12 %" / "+8 %"; with a real minus sign so it lines up with the plus. */
export function formatChange(change: number | null): string {
  if (change === null) return '–'
  const percent = Math.round(change * 100)
  if (percent === 0) return '±0 %'
  return `${percent > 0 ? '+' : '−'}${Math.abs(percent)} %`
}

export function formatPercent(share: number): string {
  return `${Math.round(share * 100)} %`
}

/** "Heute", "Gestern", "28.11." or, from another year, "28.11.2025" for a practice day "YYYY-MM-DD". */
export function formatDay(day: string, now = new Date()): string {
  if (day === localDay(now)) return 'Heute'
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (day === localDay(yesterday)) return 'Gestern'
  return shortDay(day, !day.startsWith(String(now.getFullYear())))
}

/** "28.11." for chart axes; with year on request. */
export function shortDay(day: string, withYear = false): string {
  const [year, month, date] = day.split('-')
  return `${Number(date)}.${Number(month)}.${withYear ? year : ''}`
}
