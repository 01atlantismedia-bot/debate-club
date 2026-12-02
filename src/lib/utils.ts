export const cn = (...parts: (string | false | null | undefined)[]): string =>
  parts.filter(Boolean).join(' ')

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

/** Cryptographically random invitation code (8 chars, ~39 bits). */
export function genCode(len = 8): string {
  const bytes = new Uint32Array(len)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('')
}

export const fmtCode = (c: string): string => (c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c)
export const normCode = (s: string): string => s.toUpperCase().replace(/[^A-Z0-9]/g, '')

export function rid(len = 10): string {
  const bytes = new Uint8Array(len)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => (b % 36).toString(36)).join('')
}

export function fmtClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function fmtMinSec(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  if (m === 0) return `${s}s`
  return s === 0 ? `${m} min` : `${m}m ${s}s`
}

export function toDate(v: string | Date | number | null | undefined): Date | null {
  if (v === null || v === undefined || v === '') return null
  const d = v instanceof Date ? v : new Date(v)
  return isNaN(d.getTime()) ? null : d
}

export function toLocalInput(v: string | null | undefined): string {
  const d = toDate(v)
  if (!d) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** `<input type="datetime-local">` value -> ISO string (or null when empty/invalid). */
export function fromLocalInput(s: string): string | null {
  if (!s) return null
  const d = new Date(s)
  return isNaN(d.getTime()) ? null : d.toISOString()
}

export function fmtDateTime(v: string | Date | number | null | undefined): string {
  const d = toDate(v)
  if (!d) return 'Not scheduled'
  return d.toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function fmtDate(v: string | Date | number | null | undefined): string {
  const d = toDate(v)
  if (!d) return ''
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
}

export function relativeTime(target: Date, now = new Date()): string {
  const diff = target.getTime() - now.getTime()
  const abs = Math.abs(diff)
  const mins = Math.round(abs / 60000)
  const hrs = Math.round(abs / 3600000)
  const days = Math.round(abs / 86400000)
  const txt = abs < 3600000 ? `${mins} min` : abs < 86400000 ? `${hrs} h` : `${days} day${days === 1 ? '' : 's'}`
  return diff >= 0 ? `in ${txt}` : `${txt} ago`
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || '?'
  )
}

/** Even split with the larger groups first, e.g. 7 students / 3 teams -> [3,2,2]. */
export function teamSizes(students: number, teams: number): number[] {
  const base = Math.floor(students / teams)
  const extra = students % teams
  return Array.from({ length: teams }, (_, i) => base + (i < extra ? 1 : 0))
}

/** Shuffle students and deal them into the given teams as evenly as possible. */
export function distribute(memberIds: string[], teamIds: string[]): Record<string, string> {
  const sizes = teamSizes(memberIds.length, teamIds.length)
  const shuffled = shuffle(memberIds)
  const out: Record<string, string> = {}
  let idx = 0
  teamIds.forEach((tid, i) => {
    for (let k = 0; k < sizes[i]; k++) {
      const m = shuffled[idx++]
      if (m) out[m] = tid
    }
  })
  return out
}

export function crossRotation(teamIds: string[], cycles: number): { ask: string; answer: string }[] {
  if (teamIds.length < 2) return []
  const turns: { ask: string; answer: string }[] = []
  for (let c = 0; c < Math.max(1, cycles); c++) {
    if (teamIds.length === 2) {
      turns.push({ ask: teamIds[0], answer: teamIds[1] })
      turns.push({ ask: teamIds[1], answer: teamIds[0] })
    } else {
      teamIds.forEach((t, i) => turns.push({ ask: t, answer: teamIds[(i + 1) % teamIds.length] }))
    }
  }
  return turns
}

export function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n))
}

export function copyText(text: string): Promise<void> {
  return navigator.clipboard.writeText(text)
}

/** Turns Supabase / network errors into short messages a teacher or student can act on. */
export function errMessage(e: unknown): string {
  if (e && typeof e === 'object') {
    const code = 'code' in e ? String((e as { code: unknown }).code) : ''
    const message = 'message' in e ? String((e as { message: unknown }).message) : ''
    const map: Record<string, string> = {
      '42501': 'Not allowed. Check that you are signed in and the debate is open.',
      'not-updated': 'Nothing was changed: the item is missing or you are not allowed to edit it.',
      invalid_credentials: 'Incorrect email or password.',
      email_not_confirmed: 'Please confirm your email first (check your inbox), then sign in.',
      over_request_rate_limit: 'Too many attempts. Please wait a moment and try again.',
      over_email_send_rate_limit: 'Too many emails sent. Please wait a few minutes and try again.',
      user_already_exists: 'An account with that email already exists.',
      email_exists: 'An account with that email already exists.',
      weak_password: 'Password must be at least 6 characters.',
      validation_failed: 'That email address is not valid.',
      email_address_invalid: 'That email address is not valid.',
      signup_disabled: 'Sign-ups are disabled. Create the teacher account in the Supabase dashboard (see the README).',
      anonymous_provider_disabled:
        'Anonymous sign-in is switched off. In Supabase: Authentication > Sign In / Providers > turn on "Allow anonymous sign-ins".',
    }
    if (map[code]) return map[code]
    // Messages written on purpose inside the database functions (join_debate, ...).
    if (code === 'P0001' || code === 'P0002' || code === '22023') return message
    if (/failed to fetch|networkerror|load failed/i.test(message)) return 'Cannot reach the server. Check your internet connection.'
    if (message) return message
  }
  return e instanceof Error ? e.message : 'Something went wrong.'
}
