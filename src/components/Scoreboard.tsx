import { useEffect, useMemo, useState } from 'react'
import { Crown, Trophy } from 'lucide-react'
import { CRITERIA, MAX_PER_CRITERION, MAX_TOTAL, colorHex } from '../lib/constants'
import type { Score, Team, WithId } from '../lib/types'
import { cn } from '../lib/utils'

export function totalOf(s: Partial<Score> | undefined | null): number {
  if (!s) return 0
  return CRITERIA.reduce((sum, c) => sum + (Number(s[c.key]) || 0), 0)
}

export interface Ranked {
  team: WithId<Team>
  score: WithId<Score> | undefined
  total: number
  rank: number
}

/** Competition ranking (ties share a rank). */
export function rankTeams(teams: WithId<Team>[], scores: WithId<Score>[]): Ranked[] {
  const rows = teams.map((team) => {
    const score = scores.find((s) => s.id === team.id)
    return { team, score, total: totalOf(score) }
  })
  rows.sort((a, b) => b.total - a.total || a.team.order - b.team.order)
  let rank = 0
  return rows.map((r, i) => {
    if (i === 0 || r.total !== rows[i - 1].total) rank = i + 1
    return { ...r, rank }
  })
}

export function Scoreboard({
  teams,
  scores,
  variant = 'compact',
  showCriteria = true,
}: {
  teams: WithId<Team>[]
  scores: WithId<Score>[]
  variant?: 'stage' | 'compact'
  showCriteria?: boolean
}) {
  const ranked = useMemo(() => rankTeams(teams, scores), [teams, scores])
  const stage = variant === 'stage'
  return (
    <div className={cn('space-y-3', stage && 'space-y-5')}>
      {ranked.map((r) => {
        const hex = colorHex(r.team.color)
        const pct = (r.total / MAX_TOTAL) * 100
        return (
          <div
            key={r.team.id}
            className={cn('relative overflow-hidden rounded-2xl border bg-ink-800/80', stage ? 'p-6' : 'p-4')}
            style={{ borderColor: `${hex}44` }}
          >
            <div className="absolute inset-y-0 left-0 opacity-[.12] transition-all duration-1000" style={{ width: `${pct}%`, background: hex }} />
            <div className="relative flex items-center gap-4">
              <div
                className={cn('flex shrink-0 items-center justify-center rounded-xl font-display font-bold', stage ? 'h-14 w-14 text-2xl' : 'h-10 w-10 text-lg')}
                style={{ background: `${hex}22`, color: hex }}
              >
                {r.rank === 1 && r.total > 0 ? <Crown className={stage ? 'h-7 w-7' : 'h-5 w-5'} /> : r.rank}
              </div>
              <div className="min-w-0 flex-1">
                <div className={cn('truncate font-display font-semibold', stage ? 'text-3xl' : 'text-base')} style={{ color: hex }}>
                  {r.team.name}
                </div>
                {r.team.position && <div className={cn('truncate text-ink-300', stage ? 'text-lg' : 'text-xs')}>{r.team.position}</div>}
              </div>
              <div className="text-right">
                <div className={cn('tabular font-display font-bold text-ink-50', stage ? 'text-6xl' : 'text-2xl')}>{r.total}</div>
                <div className={cn('text-ink-400', stage ? 'text-sm' : 'text-[10px]', 'uppercase tracking-wider')}>of {MAX_TOTAL}</div>
              </div>
            </div>
            {showCriteria && (
              <div className={cn('relative mt-4 grid gap-x-4 gap-y-2', stage ? 'grid-cols-5' : 'grid-cols-2 sm:grid-cols-5')}>
                {CRITERIA.map((c) => {
                  const v = Number(r.score?.[c.key]) || 0
                  return (
                    <div key={c.key}>
                      <div className={cn('mb-1 flex justify-between text-ink-300', stage ? 'text-sm' : 'text-[11px]')}>
                        <span className="truncate pr-1">{c.label}</span>
                        <span className="tabular font-semibold text-ink-100">{v}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-ink-600">
                        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(v / MAX_PER_CRITERION) * 100}%`, background: hex }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** Animated final reveal: last place first, winner last. */
export function ResultsReveal({
  teams,
  scores,
  stage = true,
}: {
  teams: WithId<Team>[]
  scores: WithId<Score>[]
  stage?: boolean
}) {
  const ranked = useMemo(() => rankTeams(teams, scores), [teams, scores])
  const order = useMemo(() => [...ranked].reverse(), [ranked])
  const [shown, setShown] = useState(0)

  useEffect(() => {
    setShown(0)
    const id = setInterval(() => setShown((s) => (s >= order.length ? s : s + 1)), 1800)
    return () => clearInterval(id)
  }, [order.length])

  const done = shown >= order.length
  const topTotal = ranked[0]?.total ?? 0
  const winners = ranked.filter((r) => r.total === topTotal && topTotal > 0)

  return (
    <div className="relative mx-auto w-full max-w-5xl">
      <div className="mb-8 text-center">
        <div className="mb-2 inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-[.3em] text-accent">
          <Trophy className="h-4 w-4" /> Final results
        </div>
        {done && (
          <h2 className={cn('animate-slide-rise font-display font-bold text-ink-50', stage ? 'text-5xl' : 'text-3xl')}>
            {winners.length === 0
              ? 'No scores yet'
              : winners.length > 1
                ? `Tie: ${winners.map((w) => w.team.name).join(' & ')}`
                : `${winners[0].team.name} wins`}
          </h2>
        )}
      </div>
      <div className="space-y-4">
        {order.map((r, i) => {
          const visible = i < shown
          const hex = colorHex(r.team.color)
          const isWinner = done && r.total === topTotal && topTotal > 0
          return (
            <div
              key={r.team.id}
              className={cn(
                'relative flex items-center gap-5 overflow-hidden rounded-2xl border bg-ink-800/90 transition-all duration-700',
                stage ? 'p-6' : 'p-4',
                visible ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0',
                isWinner && 'scale-[1.02]',
              )}
              style={{
                borderColor: isWinner ? hex : `${hex}44`,
                boxShadow: isWinner ? `0 0 60px -10px ${hex}88` : undefined,
              }}
            >
              <div className={cn('font-display font-bold tabular', stage ? 'w-16 text-5xl' : 'w-10 text-3xl')} style={{ color: hex }}>
                #{r.rank}
              </div>
              <div className="min-w-0 flex-1">
                <div className={cn('truncate font-display font-semibold text-ink-50', stage ? 'text-4xl' : 'text-xl')}>{r.team.name}</div>
                <div className={cn('truncate text-ink-300', stage ? 'text-lg' : 'text-sm')}>{r.team.position}</div>
              </div>
              <div className="text-right">
                <CountUp to={visible ? r.total : 0} className={cn('font-display font-bold text-ink-50', stage ? 'text-6xl' : 'text-3xl')} />
                <div className="text-xs uppercase tracking-wider text-ink-400">of {MAX_TOTAL}</div>
              </div>
              {isWinner && <Crown className="absolute right-4 top-3 h-6 w-6 text-amber-300" />}
            </div>
          )
        })}
      </div>
      {done && winners.length > 0 && <Confetti color={colorHex(winners[0].team.color)} />}
    </div>
  )
}

function CountUp({ to, className }: { to: number; className?: string }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (to === 0) {
      setV(0)
      return
    }
    const start = performance.now()
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 1200)
      setV(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to])
  return <div className={cn('tabular', className)}>{v}</div>
}

function Confetti({ color }: { color: string }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 44 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1.2,
        dur: 2.4 + Math.random() * 2,
        size: 6 + Math.random() * 8,
        color: i % 3 === 0 ? color : i % 3 === 1 ? '#c6f24e' : '#e7e9ee',
        rot: Math.random() * 360,
      })),
    [color],
  )
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
      <style>{`@keyframes confetti-fall{0%{transform:translateY(-10vh) rotate(0);opacity:1}100%{transform:translateY(110vh) rotate(720deg);opacity:.9}}`}</style>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="absolute top-0 block rounded-[2px]"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 0.5,
            background: p.color,
            transform: `rotate(${p.rot}deg)`,
            animation: `confetti-fall ${p.dur}s ${p.delay}s linear forwards`,
          }}
        />
      ))}
    </div>
  )
}
