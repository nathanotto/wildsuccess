export const VD_TIMEZONE = 'America/New_York'

function zonedParts(date: Date, timeZone: string) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const parts = fmt.formatToParts(date)
  const get = (type: string) => Number(parts.find(p => p.type === type)?.value)
  return { year: get('year'), month: get('month'), day: get('day') }
}

/** Monday of the board week, as YYYY-MM-DD in the Vote Daily timezone. */
export function weekStart(date: Date, timeZone = VD_TIMEZONE): string {
  const { year, month, day } = zonedParts(date, timeZone)
  const utc = new Date(Date.UTC(year, month - 1, day))
  const dow = utc.getUTCDay()
  const delta = dow === 0 ? -6 : 1 - dow
  utc.setUTCDate(utc.getUTCDate() + delta)
  return utc.toISOString().slice(0, 10)
}

export function previousWeek(monday: string): string {
  const [y, m, d] = monday.split('-').map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d))
  utc.setUTCDate(utc.getUTCDate() - 7)
  return utc.toISOString().slice(0, 10)
}

export function isMonday(ymd: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false
  const [y, m, d] = ymd.split('-').map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d))
  if (utc.getUTCFullYear() !== y || utc.getUTCMonth() !== m - 1 || utc.getUTCDate() !== d) return false
  return utc.getUTCDay() === 1
}

export function formatWeek(monday: string): string {
  const [y, m, d] = monday.split('-').map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d))
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(utc)
}

export function formatWhen(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-US', {
    timeZone: VD_TIMEZONE,
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}
