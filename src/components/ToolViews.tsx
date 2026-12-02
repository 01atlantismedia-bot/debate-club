import { useMemo } from 'react'
import { BarChart3, EyeOff, HelpCircle, Lightbulb, MessageSquareQuote, Swords, Zap } from 'lucide-react'
import { JURY_CATEGORIES, colorHex } from '../lib/constants'
import { useCollection, useDocument } from '../lib/hooks'
import type {
  JuryTally,
  Poll,
  ShownCard,
  ShownChallenge,
  ShownFallacy,
  ShownQuestion,
  ShownQuickfire,
  ShownVocab,
  Team,
  Vote,
  WithId,
} from '../lib/types'
import { cn } from '../lib/utils'
import { Badge } from './ui'

const teamHex = (teams: WithId<Team>[], id: string | null | undefined) => colorHex(teams.find((t) => t.id === id)?.color)

/* ---------- Challenge card ---------- */

export function CardView({ card, teams, big }: { card: ShownCard; teams: WithId<Team>[]; big?: boolean }) {
  const hex = card.teamId ? teamHex(teams, card.teamId) : '#c6f24e'
  const team = teams.find((t) => t.id === card.teamId)
  return (
    <div className="flex w-full flex-col items-center">
      <div className={cn('mb-5 text-xs font-semibold uppercase tracking-[.35em] text-ink-300', big && 'text-base')}>Challenge card</div>
      <div
        key={card.key}
        className={cn(
          'relative w-full animate-card-flip overflow-hidden rounded-[28px] border-2 bg-gradient-to-br from-ink-700 via-ink-800 to-ink-900 text-center',
          big ? 'max-w-4xl px-12 py-16' : 'max-w-xl px-6 py-9',
        )}
        style={{ borderColor: hex, boxShadow: `0 0 80px -20px ${hex}aa, inset 0 0 60px -30px ${hex}66` }}
      >
        <div className="absolute inset-0 opacity-[.07]" style={{ background: `radial-gradient(circle at 50% 0%, ${hex}, transparent 60%)` }} />
        <div className="relative">
          <Badge tone="neutral" className={cn(big && '!px-4 !py-1.5 !text-base')}>
            {card.category}
          </Badge>
          <h2 className={cn('mt-5 font-display font-bold text-ink-50', big ? 'text-7xl' : 'text-4xl')} style={{ textShadow: `0 0 40px ${hex}55` }}>
            {card.title}
          </h2>
          <p className={cn('mx-auto mt-6 max-w-2xl text-ink-100', big ? 'text-3xl leading-snug' : 'text-lg')}>{card.text}</p>
          {team && (
            <div className={cn('mt-8 inline-flex items-center gap-3 rounded-full px-5 py-2 font-display font-semibold', big ? 'text-2xl' : 'text-sm')} style={{ background: `${hex}22`, color: hex, border: `1px solid ${hex}66` }}>
              <Swords className={big ? 'h-6 w-6' : 'h-4 w-4'} />
              For {team.name}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/* ---------- Poll ---------- */

export function PollView({ debateId, pollId, big, showNames }: { debateId: string; pollId: string; big?: boolean; showNames?: boolean }) {
  const { data: poll } = useDocument<Poll>(`debates/${debateId}/polls/${pollId}`)
  const wantNames = !!showNames && !!poll && !poll.anonymous
  const votes = useCollection<Vote>(wantNames ? `debates/${debateId}/polls/${pollId}/votes` : null)
  if (!poll) return null
  const total = poll.total || 0
  return (
    <div className={cn('mx-auto w-full', big ? 'max-w-5xl' : 'max-w-xl')}>
      <div className="mb-3 flex items-center justify-center gap-3">
        <Badge tone={poll.status === 'open' ? 'accent' : 'neutral'} className={cn(big && '!text-base !px-4 !py-1')}>
          <BarChart3 className="h-3.5 w-3.5" /> {poll.status === 'open' ? 'Voting open' : 'Voting closed'}
        </Badge>
        <span className={cn('text-ink-300', big ? 'text-xl' : 'text-sm')}>
          {total} vote{total === 1 ? '' : 's'}
        </span>
      </div>
      <h2 className={cn('text-center font-display font-bold text-ink-50', big ? 'mb-10 text-5xl leading-tight' : 'mb-5 text-2xl')}>{poll.question}</h2>
      {poll.showResults ? (
        <div className={cn('space-y-3', big && 'space-y-5')}>
          {poll.options.map((opt, i) => {
            const c = poll.counts?.[i] ?? 0
            const pct = total ? Math.round((c / total) * 100) : 0
            const leading = total > 0 && c === Math.max(...(poll.counts ?? [0]))
            const names = wantNames ? votes.data.filter((v) => v.optionIndex === i).map((v) => v.name ?? 'Anonymous') : []
            return (
              <div key={i} className={cn('relative overflow-hidden rounded-2xl border border-ink-600 bg-ink-800/80', big ? 'p-6' : 'p-3.5')}>
                <div className={cn('absolute inset-y-0 left-0 transition-all duration-700', leading ? 'bg-accent/25' : 'bg-ink-500/30')} style={{ width: `${pct}%` }} />
                <div className="relative flex items-center justify-between gap-4">
                  <span className={cn('font-semibold text-ink-50', big ? 'text-3xl' : 'text-base')}>{opt}</span>
                  <span className={cn('tabular font-display font-bold text-ink-50', big ? 'text-4xl' : 'text-lg')}>
                    {pct}% <span className={cn('font-sans font-medium text-ink-300', big ? 'text-xl' : 'text-xs')}>({c})</span>
                  </span>
                </div>
                {names.length > 0 && <div className={cn('relative mt-2 text-ink-300', big ? 'text-lg' : 'text-xs')}>{names.join(', ')}</div>}
              </div>
            )
          })}
        </div>
      ) : (
        <div className={cn('flex flex-col items-center gap-2 rounded-2xl border border-dashed border-ink-500 py-10 text-ink-300', big && 'py-16 text-2xl')}>
          <EyeOff className={big ? 'h-10 w-10' : 'h-6 w-6'} />
          Results are hidden until voting closes
        </div>
      )}
    </div>
  )
}

/* ---------- Audience question ---------- */

export function QuestionView({ q, big }: { q: ShownQuestion; big?: boolean }) {
  return (
    <div key={q.key} className={cn('mx-auto w-full animate-slide-rise text-center', big ? 'max-w-5xl' : 'max-w-xl')}>
      <div className={cn('mb-5 inline-flex items-center gap-2 font-semibold uppercase tracking-[.3em] text-sky-300', big ? 'text-base' : 'text-xs')}>
        <HelpCircle className={big ? 'h-5 w-5' : 'h-4 w-4'} /> Audience question
      </div>
      <p className={cn('font-display font-bold leading-tight text-ink-50', big ? 'text-6xl' : 'text-2xl')}>“{q.text}”</p>
      <p className={cn('mt-6 text-ink-300', big ? 'text-2xl' : 'text-sm')}>— {q.authorName}</p>
    </div>
  )
}

/* ---------- Round 2 challenge ---------- */

export function ChallengeView({ c, teams, big }: { c: ShownChallenge; teams: WithId<Team>[]; big?: boolean }) {
  const from = teams.find((t) => t.id === c.fromTeamId)
  const to = teams.find((t) => t.id === c.targetTeamId)
  const fh = colorHex(from?.color)
  const th = colorHex(to?.color)
  return (
    <div key={c.key} className={cn('mx-auto w-full animate-slide-rise text-center', big ? 'max-w-5xl' : 'max-w-xl')}>
      <div className={cn('mb-6 flex items-center justify-center gap-4 font-display font-bold', big ? 'text-4xl' : 'text-lg')}>
        <span style={{ color: fh }}>{from?.name}</span>
        <Swords className={cn('text-ink-300', big ? 'h-10 w-10' : 'h-5 w-5')} />
        <span style={{ color: th }}>{to?.name}</span>
      </div>
      <Badge tone="warn" className={cn(big && '!px-5 !py-1.5 !text-xl')}>
        {c.kindLabel}
      </Badge>
      <p className={cn('mt-6 font-display font-semibold leading-snug text-ink-50', big ? 'text-5xl' : 'text-xl')}>“{c.text}”</p>
      <p className={cn('mt-5 text-ink-300', big ? 'text-2xl' : 'text-sm')}>Challenge raised by {c.authorName}</p>
    </div>
  )
}

/* ---------- Vocabulary challenge ---------- */

export function VocabView({ v, big }: { v: ShownVocab; big?: boolean }) {
  return (
    <div key={v.key} className={cn('mx-auto w-full animate-slide-rise text-center', big ? 'max-w-5xl' : 'max-w-xl')}>
      <div className={cn('mb-5 inline-flex items-center gap-2 font-semibold uppercase tracking-[.3em] text-accent', big ? 'text-base' : 'text-xs')}>
        <Lightbulb className={big ? 'h-5 w-5' : 'h-4 w-4'} /> Vocabulary challenge
      </div>
      <h2 className={cn('font-display font-bold leading-tight text-ink-50', big ? 'text-6xl' : 'text-3xl')}>{v.expression}</h2>
      {v.meaning && <p className={cn('mt-6 text-ink-100', big ? 'text-3xl' : 'text-base')}>{v.meaning}</p>}
      {v.example && (
        <p className={cn('mx-auto mt-5 max-w-3xl rounded-2xl border border-ink-600 bg-ink-800/70 px-6 py-4 italic text-ink-200', big ? 'text-2xl' : 'text-sm')}>
          “{v.example}”
        </p>
      )}
      {v.challenge && (
        <p className={cn('mt-6 font-semibold text-accent', big ? 'text-3xl' : 'text-base')}>
          <Zap className={cn('mr-2 inline', big ? 'h-7 w-7' : 'h-4 w-4')} />
          {v.challenge}
        </p>
      )}
    </div>
  )
}

/* ---------- Spot the fallacy ---------- */

export function FallacyView({ f, big }: { f: ShownFallacy; big?: boolean }) {
  return (
    <div key={f.key} className={cn('mx-auto w-full animate-slide-rise text-center', big ? 'max-w-5xl' : 'max-w-xl')}>
      <div className={cn('mb-5 inline-flex items-center gap-2 font-semibold uppercase tracking-[.3em] text-amber-300', big ? 'text-base' : 'text-xs')}>
        <MessageSquareQuote className={big ? 'h-5 w-5' : 'h-4 w-4'} /> Spot the fallacy
      </div>
      <p className={cn('font-display font-bold leading-snug text-ink-50', big ? 'text-5xl' : 'text-xl')}>“{f.argument}”</p>
      {!f.reveal ? (
        <p className={cn('mt-8 text-ink-300', big ? 'text-3xl' : 'text-sm')}>What is wrong with this argument? Name the fallacy and explain why.</p>
      ) : (
        <div className={cn('mx-auto mt-8 max-w-3xl rounded-2xl border border-amber-400/40 bg-amber-400/10 text-left', big ? 'p-8' : 'p-4')}>
          <div className={cn('font-display font-bold text-amber-300', big ? 'text-4xl' : 'text-lg')}>{f.reveal.name}</div>
          <p className={cn('mt-2 text-ink-100', big ? 'text-2xl' : 'text-sm')}>{f.reveal.explanation}</p>
        </div>
      )}
    </div>
  )
}

/* ---------- Quick-fire ---------- */

export function QuickfireView({ q, teams, big }: { q: ShownQuickfire; teams: WithId<Team>[]; big?: boolean }) {
  const hex = teamHex(teams, q.teamId)
  return (
    <div key={q.key} className={cn('mx-auto w-full animate-slide-rise text-center', big ? 'max-w-5xl' : 'max-w-xl')}>
      <div className={cn('mb-5 inline-flex items-center gap-2 font-semibold uppercase tracking-[.3em] text-accent', big ? 'text-base' : 'text-xs')}>
        <Zap className={big ? 'h-5 w-5' : 'h-4 w-4'} /> Quick-fire
      </div>
      <p className={cn('font-display font-bold leading-tight text-ink-50', big ? 'text-6xl' : 'text-2xl')}>{q.question}</p>
      {q.studentName && (
        <div className={cn('mt-8 inline-flex items-center gap-3 rounded-full px-6 py-2 font-display font-semibold', big ? 'text-4xl' : 'text-lg')} style={{ background: `${hex}22`, color: hex, border: `1px solid ${hex}66` }}>
          {q.studentName}
        </div>
      )}
    </div>
  )
}

/* ---------- Jury results ---------- */

export function JuryResultsView({ tally, teams, big }: { tally: JuryTally; teams: WithId<Team>[]; big?: boolean }) {
  const rows = useMemo(
    () =>
      JURY_CATEGORIES.map((cat) => {
        const counts = tally[cat.key] ?? {}
        const total = teams.reduce((s, t) => s + (counts[t.id] ?? 0), 0)
        const max = Math.max(0, ...teams.map((t) => counts[t.id] ?? 0))
        return { cat, counts, total, max }
      }),
    [tally, teams],
  )
  return (
    <div className={cn('mx-auto grid w-full gap-5', big ? 'max-w-6xl grid-cols-2' : 'max-w-xl grid-cols-1')}>
      {rows.map(({ cat, counts, total, max }) => (
        <div key={cat.key} className={cn('rounded-2xl border border-ink-600 bg-ink-800/80', big ? 'p-7' : 'p-4')}>
          <div className={cn('mb-4 font-display font-semibold text-ink-50', big ? 'text-3xl' : 'text-base')}>{cat.label}</div>
          <div className="space-y-3">
            {teams.map((t) => {
              const c = counts[t.id] ?? 0
              const hex = colorHex(t.color)
              const win = max > 0 && c === max
              return (
                <div key={t.id}>
                  <div className={cn('mb-1 flex justify-between', big ? 'text-xl' : 'text-sm')}>
                    <span className="font-semibold" style={{ color: hex }}>
                      {t.name}
                      {win && ' ★'}
                    </span>
                    <span className="tabular text-ink-200">{c}</span>
                  </div>
                  <div className={cn('overflow-hidden rounded-full bg-ink-600', big ? 'h-3' : 'h-2')}>
                    <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${total ? (c / total) * 100 : 0}%`, background: hex, opacity: win ? 1 : 0.55 }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
