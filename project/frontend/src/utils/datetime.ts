export function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function todayISO(): string {
  return toISODate(new Date())
}

export function addDaysISO(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

export function prettyDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString(undefined, {
    weekday: 'short', month: 'short', day: 'numeric',
  })
}

export function prettyDateLong(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString(undefined, {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  })
}

export function prettyTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number)
  const d = new Date()
  d.setHours(h, m, 0, 0)
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

export function weekdayOf(iso: string): number {
  return new Date(iso + 'T00:00:00').getDay()
}

/** Start of the week (Monday) for a given ISO date. */
export function weekStart(iso: string): string {
  const wd = weekdayOf(iso)
  const diff = wd === 0 ? -6 : 1 - wd
  return addDaysISO(iso, diff)
}

/** Minutes since midnight for HH:MM. */
export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60) % 24
  const m = mins % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** Occurrence date for an event on/after a given date, or null if none in range [from,to]. */
export function eventOccursOn(ev: { date: string; recurrence: string }, iso: string): boolean {
  if (iso < ev.date) return false
  if (iso === ev.date) return true
  switch (ev.recurrence) {
    case 'daily':
      return true
    case 'weekly':
      return weekdayOf(iso) === weekdayOf(ev.date)
    case 'monthly': {
      return iso.slice(8) === ev.date.slice(8)
    }
    default:
      return false
  }
}
