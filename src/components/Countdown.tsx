import { useEffect, useRef } from 'react'
import { Minus, Pause, Play, Plus, RotateCcw, Square } from 'lucide-react'
import { remainingMs, adjustTimer, endTimer, pauseTimer, resetTimer, startTimer } from '../lib/timer'
import type { TimerState } from '../lib/types'
import { useServerNow, useTick } from '../lib/hooks'
import { cn, fmtClock } from '../lib/utils'
import { Button } from './ui'

export function useRemaining(timer: TimerState | null | undefined): number {
  const running = timer?.status === 'running'
  const now = useTick(100, running)
  return remainingMs(timer, now)
}

let audioCtx: AudioContext | null = null
export function playBeep(times = 3) {
  try {
    audioCtx ??= new AudioContext()
    const ctx = audioCtx
    for (let i = 0; i < times; i++) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = 880
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.3)
      gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + i * 0.3 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.3 + 0.22)
      osc.connect(gain).connect(ctx.destination)
      osc.start(ctx.currentTime + i * 0.3)
      osc.stop(ctx.currentTime + i * 0.3 + 0.25)
    }
  } catch {
    /* sound is optional */
  }
}

/** Plays a short chime when a running timer reaches zero (stage only; needs one user click to unlock audio). */
export function useTimeUpBeep(timer: TimerState | null | undefined, enabled: boolean) {
  const rem = useRemaining(timer)
  const prev = useRef(rem)
  useEffect(() => {
    if (enabled && timer?.status === 'running' && prev.current > 0 && rem <= 0) playBeep()
    prev.current = rem
  }, [rem, enabled, timer?.status])
}

const SIZES = {
  sm: 'text-2xl',
  md: 'text-4xl',
  lg: 'text-6xl',
  xl: 'text-8xl sm:text-9xl',
  huge: 'text-[9rem] sm:text-[14rem] leading-none',
}

export function Countdown({
  timer,
  size = 'md',
  accent,
  className,
}: {
  timer: TimerState | null | undefined
  size?: keyof typeof SIZES
  accent?: string
  className?: string
}) {
  const rem = useRemaining(timer)
  const running = timer?.status === 'running'
  const low = running && rem <= 10_000 && rem > 0
  const done = timer && (timer.status === 'ended' || (running && rem <= 0))
  return (
    <span
      className={cn(
        'tabular inline-block font-display font-bold tracking-tight',
        SIZES[size],
        low && 'animate-pulse-soft text-rose-400',
        done && 'text-rose-400',
        className,
      )}
      style={!low && !done && accent ? { color: accent } : undefined}
      aria-live="off"
    >
      {fmtClock(rem)}
    </span>
  )
}

export function TimerRing({
  timer,
  accent = '#c6f24e',
  children,
  size = 320,
}: {
  timer: TimerState | null | undefined
  accent?: string
  children?: React.ReactNode
  size?: number
}) {
  const rem = useRemaining(timer)
  const total = Math.max(1, timer?.durationMs ?? 1)
  const frac = Math.min(1, Math.max(0, rem / total))
  const r = 46
  const c = 2 * Math.PI * r
  const low = timer?.status === 'running' && rem <= 10_000
  const stroke = low ? '#fb7185' : accent
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="3" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: 'stroke-dashoffset .25s linear, stroke .3s', filter: `drop-shadow(0 0 6px ${stroke}88)` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  )
}

export function StatusDot({ timer }: { timer: TimerState | null | undefined }) {
  const label =
    timer?.status === 'running' ? 'Running' : timer?.status === 'paused' ? 'Paused' : timer?.status === 'ended' ? 'Time up' : 'Ready'
  const color =
    timer?.status === 'running' ? 'bg-accent' : timer?.status === 'paused' ? 'bg-amber-400' : timer?.status === 'ended' ? 'bg-rose-400' : 'bg-ink-400'
  return (
    <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-300">
      <span className={cn('h-2 w-2 rounded-full', color, timer?.status === 'running' && 'animate-pulse-soft')} />
      {label}
    </span>
  )
}

/** Teacher-side timer transport controls. */
export function TimerControls({
  timer,
  onChange,
  presets = [15, 30, 60, 90],
  compact,
}: {
  timer: TimerState
  onChange: (t: TimerState) => void
  presets?: number[]
  compact?: boolean
}) {
  const serverNow = useServerNow()
  const running = timer.status === 'running'
  const canStart = timer.status === 'idle' || timer.status === 'paused' || timer.status === 'ended'
  const customRef = useRef<HTMLInputElement>(null)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {canStart && (
          <Button variant="primary" icon={<Play className="h-4 w-4" />} onClick={() => onChange(startTimer(timer, serverNow()))}>
            {timer.status === 'paused' ? 'Resume' : 'Start'}
          </Button>
        )}
        {running && (
          <Button variant="secondary" icon={<Pause className="h-4 w-4" />} onClick={() => onChange(pauseTimer(timer, serverNow()))}>
            Pause
          </Button>
        )}
        <Button variant="outline" icon={<RotateCcw className="h-4 w-4" />} onClick={() => onChange(resetTimer(timer))}>
          Reset
        </Button>
        <Button variant="ghost" icon={<Square className="h-4 w-4" />} onClick={() => onChange(endTimer(timer))}>
          End
        </Button>
        <div className="ml-auto flex items-center gap-1">
          <Button size="sm" variant="ghost" icon={<Minus className="h-3.5 w-3.5" />} onClick={() => onChange(adjustTimer(timer, -15_000, serverNow()))}>
            15s
          </Button>
          <Button size="sm" variant="ghost" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => onChange(adjustTimer(timer, 15_000, serverNow()))}>
            15s
          </Button>
        </div>
      </div>
      {!compact && (
        <div className="flex flex-wrap items-center gap-2">
          {presets.map((s) => (
            <Button
              key={s}
              size="sm"
              variant="outline"
              onClick={() => onChange({ ...resetTimer({ ...timer, durationMs: s * 1000, remainingMs: s * 1000 }) })}
            >
              {s}s
            </Button>
          ))}
          <form
            className="flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault()
              const v = Number(customRef.current?.value)
              if (v > 0) onChange(resetTimer({ ...timer, durationMs: v * 1000, remainingMs: v * 1000 }))
            }}
          >
            <input ref={customRef} type="number" min={1} max={3600} placeholder="sec" className="input !w-20 !py-1.5 text-xs" />
            <Button size="sm" variant="outline" type="submit">
              Set
            </Button>
          </form>
        </div>
      )}
    </div>
  )
}
