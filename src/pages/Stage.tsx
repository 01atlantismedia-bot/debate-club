import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Maximize2, Minimize2, Volume2, VolumeX, Swords, Users } from 'lucide-react'
import { DebateProvider, useAuth, useCollection, useDebate } from '../lib/hooks'
import { colorHex } from '../lib/constants'
import type { JuryVote, Score } from '../lib/types'
import { Countdown, TimerRing, useTimeUpBeep } from '../components/Countdown'
import { ResultsReveal, Scoreboard, totalOf } from '../components/Scoreboard'
import {
  CardView,
  ChallengeView,
  FallacyView,
  JuryResultsView,
  PollView,
  QuestionView,
  QuickfireView,
  VocabView,
} from '../components/ToolViews'
import { FullPageLoader } from '../components/ui'
import { cn, fmtCode, fmtMinSec } from '../lib/utils'
import { crossRotation } from '../lib/utils'

export default function Stage() {
  const { id } = useParams()
  if (!id) return null
  return (
    <DebateProvider id={id}>
      <StageInner />
    </DebateProvider>
  )
}

function StageInner() {
  const { user, loading: authLoading } = useAuth()
  const { id, debate, teams, members, live, loading, isOwner, error } = useDebate()
  const scores = useCollection<Score>(`debates/${id}/scores`)
  const [sound, setSound] = useState(false)
  const [full, setFull] = useState(false)

  useTimeUpBeep(live?.timer, sound)
  useTimeUpBeep(live?.pressure, sound)

  useEffect(() => {
    const onChange = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  if (authLoading || loading) return <FullPageLoader label="Loading stage…" />
  if (!user || error || !debate || !live || !isOwner) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center text-ink-300">
        The presentation stage can only be opened by the teacher who owns this debate. Sign in as the teacher in this browser, then reopen it from the control panel.
      </div>
    )
  }

  const current = teams.find((t) => t.id === live.currentTeamId)
  const glow = current ? `${colorHex(current.color)}22` : 'rgba(198,242,78,.12)'
  const round = live.roundIndex >= 0 ? debate.rounds[live.roundIndex] : null
  const showScores = live.scoresVisible
  const timerVisible = live.timer.status !== 'idle' || live.timer.durationMs > 0

  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen()
  }

  return (
    <div className="stage-bg flex min-h-screen flex-col text-ink-50" style={{ ['--stage-glow' as string]: glow }}>
      {/* Hidden-until-hover controls */}
      <div className="group fixed right-4 top-4 z-40 flex gap-2 opacity-0 transition hover:opacity-100 focus-within:opacity-100">
        <button onClick={() => setSound((s) => !s)} title="Time-up sound" className="rounded-xl border border-ink-500 bg-ink-800/90 p-2.5 text-ink-200 hover:text-white">
          {sound ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
        </button>
        <button onClick={toggleFull} title="Full screen" className="rounded-xl border border-ink-500 bg-ink-800/90 p-2.5 text-ink-200 hover:text-white">
          {full ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
        </button>
      </div>

      {/* Header */}
      <header className="flex items-start justify-between gap-8 px-10 pt-8">
        <div className="min-w-0">
          <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[.35em] text-accent">
            <Swords className="h-4 w-4" /> Debate Arena
            <span className="text-ink-400">·</span>
            <span className="text-ink-300">{debate.title}</span>
          </div>
          <div className="mt-3 text-xs font-semibold uppercase tracking-[.3em] text-ink-400">Motion</div>
          <h1 className="mt-1 max-w-5xl font-display text-3xl font-bold leading-tight sm:text-4xl xl:text-5xl">{debate.motion}</h1>
        </div>
        {round && (
          <div className="shrink-0 text-right">
            <div className="text-xs font-semibold uppercase tracking-[.3em] text-ink-400">Round {live.roundIndex + 1} of {debate.rounds.length}</div>
            <div className="mt-1 font-display text-2xl font-semibold text-accent xl:text-3xl">{round.name}</div>
          </div>
        )}
      </header>

      {/* Main */}
      <main className="relative flex flex-1 items-center justify-center px-10 py-6">
        {live.tool === 'card' && live.card && <CardView card={live.card} teams={teams} big />}
        {live.tool === 'poll' && live.pollId && <PollView debateId={id} pollId={live.pollId} big showNames />}
        {live.tool === 'question' && live.question && <QuestionView q={live.question} big />}
        {live.tool === 'challenge' && live.challenge && <ChallengeView c={live.challenge} teams={teams} big />}
        {live.tool === 'vocab' && live.vocab && <VocabView v={live.vocab} big />}
        {live.tool === 'fallacy' && live.fallacy && <FallacyView f={live.fallacy} big />}
        {live.tool === 'quickfire' && live.quickfire && (
          <div className="flex w-full flex-col items-center gap-8">
            <QuickfireView q={live.quickfire} teams={teams} big />
            <Countdown timer={live.pressure} size="xl" />
          </div>
        )}
        {live.tool === 'pressure' && (
          <div className="flex flex-col items-center gap-6 text-center">
            <div className="text-lg font-semibold uppercase tracking-[.4em] text-ink-300">{live.pressure.label || 'Speaking pressure'}</div>
            <Countdown timer={live.pressure} size="huge" accent="#c6f24e" />
          </div>
        )}
        {live.tool === 'jury' && <JuryStage />}
        {live.tool === 'scoreboard' && (
          <div className="w-full max-w-6xl">
            <div className="mb-6 text-center font-display text-sm font-semibold uppercase tracking-[.4em] text-accent">Live scoreboard</div>
            <Scoreboard teams={teams} scores={scores.data} variant="stage" />
          </div>
        )}
        {live.tool === 'results' && <ResultsReveal teams={teams} scores={scores.data} />}
        {live.tool === 'none' && <RoundView />}
        {live.tool !== 'none' && live.tool !== 'pressure' && live.tool !== 'quickfire' && timerVisible && live.timer.status === 'running' && (
          <div className="absolute bottom-4 right-10 rounded-2xl border border-ink-500 bg-ink-800/90 px-5 py-3 shadow-panel">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-ink-400">Round timer</div>
            <Countdown timer={live.timer} size="md" />
          </div>
        )}
      </main>

      {/* Teams strip */}
      {teams.length > 0 && live.tool !== 'results' && live.tool !== 'scoreboard' && (
        <footer className="grid gap-4 px-10 pb-8" style={{ gridTemplateColumns: `repeat(${teams.length}, minmax(0, 1fr))` }}>
          {teams.map((t) => {
            const hex = colorHex(t.color)
            const active = t.id === live.currentTeamId
            const sc = scores.data.find((s) => s.id === t.id)
            return (
              <div
                key={t.id}
                className={cn('rounded-2xl border bg-ink-800/70 px-5 py-4 transition', active && 'scale-[1.02]')}
                style={{ borderColor: active ? hex : `${hex}33`, boxShadow: active ? `0 0 40px -12px ${hex}aa` : undefined }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate font-display text-xl font-bold xl:text-2xl" style={{ color: hex }}>
                      {t.name}
                    </div>
                    <div className="truncate text-sm text-ink-300 xl:text-base">{t.position}</div>
                  </div>
                  {showScores && <div className="tabular font-display text-4xl font-bold text-ink-50">{totalOf(sc)}</div>}
                </div>
              </div>
            )
          })}
        </footer>
      )}
      <div className="sr-only">{members.length} participants</div>
    </div>
  )
}

function RoundView() {
  const { debate, live, teams, members } = useDebate()
  if (!debate || !live) return null

  if (live.phase === 'lobby') {
    const url = `${window.location.origin}/join/${debate.joinCode}`
    return (
      <div className="w-full max-w-5xl text-center">
        <div className="text-sm font-semibold uppercase tracking-[.4em] text-ink-300">Welcome</div>
        <h2 className="mt-3 font-display text-5xl font-bold xl:text-6xl">The debate begins shortly</h2>
        <p className="mx-auto mt-4 max-w-2xl text-xl text-ink-300">{debate.description}</p>
        <div className="mx-auto mt-10 inline-block rounded-3xl border border-accent/30 bg-ink-800/80 px-10 py-6">
          <div className="text-xs font-semibold uppercase tracking-[.3em] text-ink-300">Join with your phone or laptop</div>
          <div className="mt-2 font-mono text-6xl font-bold tracking-[.15em] text-accent xl:text-7xl">{fmtCode(debate.joinCode)}</div>
          <div className="mt-2 text-ink-300">{url}</div>
        </div>
        <div className="mt-8 flex items-center justify-center gap-3 text-xl text-ink-200">
          <Users className="h-6 w-6" /> {members.length} joined
        </div>
      </div>
    )
  }

  if (live.phase === 'finished') {
    return (
      <div className="text-center">
        <h2 className="font-display text-6xl font-bold">Debate complete</h2>
        <p className="mt-4 text-2xl text-ink-300">Thank you all — outstanding contributions.</p>
      </div>
    )
  }

  const round = debate.rounds[live.roundIndex]
  if (!round) return null
  const current = teams.find((t) => t.id === live.currentTeamId)
  const hex = current ? colorHex(current.color) : '#c6f24e'

  // Cross-examination banner
  let crossLine: { ask: string; answer: string; askHex: string; ansHex: string } | null = null
  if (round.kind === 'cross' && live.cross.phase !== 'idle') {
    const rot = crossRotation(
      teams.map((t) => t.id),
      debate.cross.cycles,
    )
    const turn = rot[live.cross.turn]
    if (turn) {
      const a = teams.find((t) => t.id === turn.ask)
      const b = teams.find((t) => t.id === turn.answer)
      crossLine = { ask: a?.name ?? '', answer: b?.name ?? '', askHex: colorHex(a?.color), ansHex: colorHex(b?.color) }
    }
  }

  return (
    <div className="grid w-full max-w-7xl items-center gap-10 lg:grid-cols-[1fr_auto]">
      <div>
        <p className="max-w-3xl text-2xl leading-relaxed text-ink-100 xl:text-3xl">{round.instructions}</p>
        <div className="mt-8 space-y-4">
          {crossLine && (
            <div className="flex flex-wrap items-center gap-4 font-display text-4xl font-bold xl:text-5xl">
              <span style={{ color: crossLine.askHex }}>{crossLine.ask}</span>
              <span className="text-lg font-semibold uppercase tracking-widest text-ink-300">{live.cross.phase === 'ask' ? 'asks' : 'answers'}</span>
              <span style={{ color: crossLine.ansHex }}>{crossLine.answer}</span>
            </div>
          )}
          {!crossLine && current && (
            <div className="inline-flex flex-wrap items-center gap-4">
              <span className="rounded-full px-5 py-2 font-display text-2xl font-bold xl:text-3xl" style={{ background: `${hex}22`, color: hex, border: `1px solid ${hex}66` }}>
                {current.name}
              </span>
              {live.currentSpeakerName && <span className="font-display text-3xl font-semibold text-ink-50 xl:text-4xl">{live.currentSpeakerName}</span>}
            </div>
          )}
          {!crossLine && current?.position && <div className="text-xl text-ink-300 xl:text-2xl">Position: {current.position}</div>}
          <div className="text-lg text-ink-400">{fmtMinSec(round.minutes * 60)} round</div>
        </div>
      </div>
      <div className="flex justify-center">
        <TimerRing timer={live.timer} accent={hex} size={380}>
          <Countdown timer={live.timer} size="xl" />
          <div className="mt-1 text-sm font-semibold uppercase tracking-[.3em] text-ink-300">{live.timer.label || round.name}</div>
        </TimerRing>
      </div>
    </div>
  )
}

function JuryStage() {
  const { id, live, teams, members } = useDebate()
  const ballots = useCollection<JuryVote>(`debates/${id}/jury`)
  const voters = useMemo(() => members.filter((m) => m.teamId), [members])
  if (!live) return null
  if (live.juryRevealed && live.juryResults) {
    return (
      <div className="w-full">
        <div className="mb-6 text-center font-display text-sm font-semibold uppercase tracking-[.4em] text-accent">Jury results</div>
        <JuryResultsView tally={live.juryResults} teams={teams} big />
      </div>
    )
  }
  return (
    <div className="text-center">
      <div className="text-sm font-semibold uppercase tracking-[.4em] text-accent">Final jury</div>
      <h2 className="mt-4 font-display text-6xl font-bold">{live.juryOpen ? 'Voting is open' : 'Voting closed'}</h2>
      <p className="mx-auto mt-5 max-w-3xl text-2xl text-ink-300">
        Vote privately on your device: most convincing argument, strongest rebuttal, best use of evidence and most intellectually honest team. You cannot vote for your own team.
      </p>
      <div className="mt-10 font-display text-7xl font-bold tabular text-accent">
        {ballots.data.length}
        <span className="text-4xl text-ink-400"> / {voters.length}</span>
      </div>
      <div className="mt-2 text-lg uppercase tracking-widest text-ink-300">ballots submitted</div>
    </div>
  )
}
