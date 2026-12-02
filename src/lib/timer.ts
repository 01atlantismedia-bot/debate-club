import type { TimerState } from './types'

/**
 * Timers are stored as plain data. A running timer keeps the (server-corrected) epoch time at which
 * it ends; every screen computes `endsAt - serverNow` itself, so all screens agree without
 * the teacher streaming ticks. Pausing freezes `remainingMs`; resuming sets a new `endsAt`.
 */

export const idleTimer = (ms = 0, label = ''): TimerState => ({
  status: 'idle',
  durationMs: ms,
  remainingMs: ms,
  endsAt: 0,
  label,
})

export function remainingMs(t: TimerState | null | undefined, now: number): number {
  if (!t) return 0
  if (t.status === 'running') return Math.max(0, t.endsAt - now)
  if (t.status === 'ended') return 0
  return t.remainingMs
}

export function startTimer(t: TimerState, now: number): TimerState {
  const rem = t.status === 'ended' || t.remainingMs <= 0 ? t.durationMs : t.remainingMs
  return { ...t, status: 'running', remainingMs: rem, endsAt: now + rem }
}

export function pauseTimer(t: TimerState, now: number): TimerState {
  if (t.status !== 'running') return t
  return { ...t, status: 'paused', remainingMs: Math.max(0, t.endsAt - now), endsAt: 0 }
}

export function resetTimer(t: TimerState): TimerState {
  return { ...t, status: 'idle', remainingMs: t.durationMs, endsAt: 0 }
}

export function endTimer(t: TimerState): TimerState {
  return { ...t, status: 'ended', remainingMs: 0, endsAt: 0 }
}

/** Replace the duration and restart from idle (optionally with a new label). */
export function configureTimer(ms: number, label: string): TimerState {
  return idleTimer(ms, label)
}

/** Add or remove time while preserving run state. */
export function adjustTimer(t: TimerState, deltaMs: number, now: number): TimerState {
  if (t.status === 'running') {
    const endsAt = Math.max(now, t.endsAt + deltaMs)
    return { ...t, endsAt, durationMs: Math.max(0, t.durationMs + deltaMs) }
  }
  const rem = Math.max(0, t.remainingMs + deltaMs)
  return { ...t, remainingMs: rem, durationMs: Math.max(rem, t.durationMs + deltaMs), status: t.status === 'ended' ? 'paused' : t.status }
}
