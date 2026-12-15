// Quick deadline typing: "28" means the next 28th, "28-12" means 28 December,
// and a full date like "2026-12-28" is kept as it is. Anything else is not a date.
// This file has no imports on purpose, so it can be tested on its own.

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function isRealDate(y: number, m: number, d: number): boolean {
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

function iso(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`
}

/** True when y-m-d is today or later. */
function onOrAfter(y: number, m: number, d: number, today: { y: number; m: number; d: number }): boolean {
  if (y !== today.y) return y > today.y
  if (m !== today.m) return m > today.m
  return d >= today.d
}

/** Returns a YYYY-MM-DD date, or null when the text is not a date. Today counts as "the next" one. */
export function parseQuickDeadline(raw: string, now: Date = new Date()): string | null {
  const s = raw.trim()
  if (!s) return null
  const today = { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() }

  const full = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s)
  if (full) {
    const [y, m, d] = [Number(full[1]), Number(full[2]), Number(full[3])]
    return isRealDate(y, m, d) ? iso(y, m, d) : null
  }

  const dayOnly = /^(\d{1,2})$/.exec(s)
  if (dayOnly) {
    const day = Number(dayOnly[1])
    if (day < 1 || day > 31) return null
    let y = today.y
    let m = today.m
    for (let i = 0; i < 24; i++) {
      if (isRealDate(y, m, day) && onOrAfter(y, m, day, today)) return iso(y, m, day)
      m += 1
      if (m > 12) {
        m = 1
        y += 1
      }
    }
    return null
  }

  const dayMonth = /^(\d{1,2})[-/.](\d{1,2})$/.exec(s)
  if (dayMonth) {
    const day = Number(dayMonth[1])
    const month = Number(dayMonth[2])
    if (day < 1 || day > 31 || month < 1 || month > 12) return null
    for (let y = today.y; y <= today.y + 8; y++) {
      if (isRealDate(y, month, day) && onOrAfter(y, month, day, today)) return iso(y, month, day)
    }
    return null
  }

  return null
}

/** "Monday 28 December 2026" for a YYYY-MM-DD date. */
export function longDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}
