import { useState } from 'react'
import { ChevronLeft, ChevronRight, Flag, MonitorPlay, Play, Square, Users, Eye, EyeOff, Trophy, BarChart3 } from 'lucide-react'
import { updateRow } from '../../lib/db'
import { useCollection, useDebate, useServerNow } from '../../lib/hooks'
import { defaultLive, setLive } from '../../lib/actions'
import { perTeamSeconds, colorHex } from '../../lib/constants'
import { configureTimer, idleTimer, startTimer } from '../../lib/timer'
import type { PrepItem, TimerState } from '../../lib/types'
import { crossRotation, fmtMinSec } from '../../lib/utils'
import { Countdown, StatusDot, TimerControls, TimerRing } from '../../components/Countdown'
import { Badge, Button, Notice, Panel, Select, Tabs, TeamPill, useAction } from '../../components/ui'
import LiveTools from './LiveTools'

export default function LiveControl() {
  const { id, debate, live, teams, members } = useDebate()
  const serverNow = useServerNow()
  const run = useAction()
  const prep = useCollection<PrepItem>(`debates/${id}/prep`)
  const [view, setView] = useState<'round' | 'tools'>('round')
  if (!debate || !live) return null

  const round = live.roundIndex >= 0 ? debate.rounds[live.roundIndex] : null
  const teamIds = teams.map((t) => t.id)
  const rotation = crossRotation(teamIds, debate.cross.cycles)

  const setDebateStatus = (status: 'upcoming' | 'live' | 'completed') =>
    updateRow(`debates/${id}`, { status })

  async function goRound(i: number) {
    if (!debate) return
    const r = debate.rounds[i]
    if (!r) return
    await setLive(id, {
      phase: 'round',
      roundIndex: i,
      timer: configureTimer(r.minutes * 60_000, r.name),
      currentTeamId: null,
      currentSpeakerId: null,
      currentSpeakerName: null,
      cross: { turn: 0, phase: 'idle' },
      tool: r.kind === 'jury' ? 'jury' : 'none',
    })
    if (debate.status !== 'live') await setDebateStatus('live')
  }

  async function startTurn(teamId: string) {
    if (!debate || !round) return
    const secs = perTeamSeconds(round, teams.length)
    const t = teams.find((x) => x.id === teamId)
    await setLive(id, {
      currentTeamId: teamId,
      currentSpeakerId: null,
      currentSpeakerName: null,
      timer: startTimer(configureTimer(secs * 1000, t?.name ?? ''), serverNow()),
      tool: 'none',
    })
  }

  async function setSpeaker(memberId: string) {
    const m = members.find((x) => x.id === memberId)
    await setLive(id, { currentSpeakerId: m?.id ?? null, currentSpeakerName: m?.name ?? null })
  }

  async function crossStep(turn: number, phase: 'ask' | 'answer') {
    if (!debate) return
    const t = rotation[turn]
    if (!t) return
    const secs = phase === 'ask' ? debate.cross.askSec : debate.cross.answerSec
    const team = phase === 'ask' ? t.ask : t.answer
    const name = teams.find((x) => x.id === team)?.name ?? ''
    await setLive(id, {
      cross: { turn, phase },
      currentTeamId: team,
      currentSpeakerId: null,
      currentSpeakerName: null,
      timer: startTimer(configureTimer(secs * 1000, `${name} ${phase === 'ask' ? 'asks' : 'answers'}`), serverNow()),
      tool: 'none',
    })
  }

  const saveTimer = (t: TimerState) => run(() => setLive(id, { timer: t }))
  const current = teams.find((t) => t.id === live.currentTeamId)
  const hex = current ? colorHex(current.color) : '#c6f24e'
  const speakers = members.filter((m) => m.teamId === live.currentTeamId)
  const turn = rotation[live.cross.turn]
  const askTeam = teams.find((t) => t.id === turn?.ask)
  const suggestedQs = prep.data.filter((p) => p.type === 'question' && p.teamId === turn?.ask && p.fields.text)

  return (
    <div className="space-y-5">
      <Panel className="!p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={live.phase === 'round' ? 'accent' : 'neutral'}>
            {live.phase === 'lobby' ? 'Lobby' : live.phase === 'finished' ? 'Finished' : `Round ${live.roundIndex + 1} / ${debate.rounds.length}`}
          </Badge>
          <span className="font-display text-lg font-semibold">{round?.name ?? (live.phase === 'lobby' ? 'Waiting to start' : 'Debate finished')}</span>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button size="sm" variant="outline" icon={<MonitorPlay className="h-4 w-4" />} onClick={() => window.open(`/stage/${id}`, 'debate-stage')}>
              Open stage
            </Button>
            <Button
              size="sm"
              variant="outline"
              icon={<ChevronLeft className="h-4 w-4" />}
              disabled={live.roundIndex <= 0}
              onClick={() => run(() => goRound(live.roundIndex - 1))}
            >
              Previous
            </Button>
            {live.phase === 'lobby' || live.phase === 'finished' ? (
              <Button size="sm" variant="primary" icon={<Play className="h-4 w-4" />} onClick={() => run(() => goRound(0), 'Debate started')}>
                Start round 1
              </Button>
            ) : live.roundIndex < debate.rounds.length - 1 ? (
              <Button size="sm" variant="primary" icon={<ChevronRight className="h-4 w-4" />} onClick={() => run(() => goRound(live.roundIndex + 1))}>
                Next round
              </Button>
            ) : (
              <Button
                size="sm"
                variant="primary"
                icon={<Flag className="h-4 w-4" />}
                onClick={() =>
                  run(async () => {
                    await setLive(id, { phase: 'finished', tool: 'none', timer: idleTimer(0, '') })
                    await setDebateStatus('completed')
                  }, 'Debate finished')
                }
              >
                Finish debate
              </Button>
            )}
            {live.phase !== 'lobby' && (
              <Button size="sm" variant="ghost" onClick={() => run(() => setLive(id, { ...defaultLive(), scoresVisible: live.scoresVisible, resultsPublished: live.resultsPublished }), 'Back to lobby')}>
                Reset to lobby
              </Button>
            )}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {debate.rounds.map((r, i) => (
            <button
              key={r.id}
              onClick={() => run(() => goRound(i))}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${i === live.roundIndex ? 'border-accent bg-accent/15 text-accent' : 'border-ink-600 text-ink-300 hover:border-ink-400 hover:text-ink-50'}`}
            >
              {i + 1}. {r.name}
            </button>
          ))}
        </div>
      </Panel>

      <Tabs
        value={view}
        onChange={setView}
        tabs={[
          { value: 'round', label: 'Round control' },
          { value: 'tools', label: 'Interactive tools' },
        ]}
      />

      {view === 'round' && (
        <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
          <Panel>
            {!round ? (
              <Notice tone="info">Start round 1 to begin. Students see the round change instantly on their devices.</Notice>
            ) : (
              <div className="space-y-5">
                <p className="text-sm text-ink-200">{round.instructions}</p>
                <div className="flex flex-wrap items-center gap-6">
                  <TimerRing timer={live.timer} accent={hex} size={190}>
                    <Countdown timer={live.timer} size="lg" />
                    <StatusDot timer={live.timer} />
                  </TimerRing>
                  <div className="min-w-[240px] flex-1 space-y-3">
                    <div className="text-xs font-semibold uppercase tracking-wider text-ink-400">Timer · {live.timer.label || round.name}</div>
                    <TimerControls timer={live.timer} onChange={saveTimer} presets={[30, 60, 90, 120]} />
                  </div>
                </div>

                {round.kind === 'cross' ? (
                  <div className="space-y-3 rounded-xl border border-ink-600 p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display font-semibold">Questioning rotation</h3>
                      <span className="text-xs text-ink-400">
                        {debate.cross.askSec}s to ask · {debate.cross.answerSec}s to answer
                      </span>
                    </div>
                    <ol className="space-y-2">
                      {rotation.map((t, i) => {
                        const a = teams.find((x) => x.id === t.ask)
                        const b = teams.find((x) => x.id === t.answer)
                        const active = live.cross.phase !== 'idle' && live.cross.turn === i
                        return (
                          <li key={i} className={`flex flex-wrap items-center gap-2 rounded-xl border p-2.5 ${active ? 'border-accent/50 bg-accent/5' : 'border-ink-600'}`}>
                            <span className="w-5 text-xs text-ink-400">{i + 1}</span>
                            {a && <TeamPill size="sm" name={a.name} color={a.color} />}
                            <span className="text-xs text-ink-400">questions</span>
                            {b && <TeamPill size="sm" name={b.name} color={b.color} />}
                            <div className="ml-auto flex gap-1.5">
                              <Button size="sm" variant={active && live.cross.phase === 'ask' ? 'primary' : 'outline'} onClick={() => run(() => crossStep(i, 'ask'))}>
                                Ask
                              </Button>
                              <Button size="sm" variant={active && live.cross.phase === 'answer' ? 'primary' : 'outline'} onClick={() => run(() => crossStep(i, 'answer'))}>
                                Answer
                              </Button>
                            </div>
                          </li>
                        )
                      })}
                    </ol>
                    {live.cross.phase !== 'idle' && suggestedQs.length > 0 && (
                      <div className="rounded-xl bg-ink-850 p-3">
                        <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-ink-400">Prepared by {askTeam?.name}</div>
                        <ul className="space-y-1.5 text-sm text-ink-100">
                          {suggestedQs.map((q) => (
                            <li key={q.id}>
                              • {q.fields.text} <span className="text-xs text-ink-400">— {q.authorName}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  (round.kind === 'speeches' || round.kind === 'rebuttal' || round.kind === 'exchange' || round.kind === 'twist') && (
                    <div className="space-y-3 rounded-xl border border-ink-600 p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display font-semibold">Speaking turn</h3>
                        {(round.kind === 'speeches' || round.kind === 'rebuttal') && (
                          <span className="text-xs text-ink-400">{fmtMinSec(perTeamSeconds(round, teams.length))} per team</span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {teams.map((t) => (
                          <button
                            key={t.id}
                            onClick={() => run(() => (round.kind === 'speeches' || round.kind === 'rebuttal' ? startTurn(t.id) : setLive(id, { currentTeamId: t.id, currentSpeakerId: null, currentSpeakerName: null })))}
                            className="rounded-xl border px-4 py-2 text-sm font-semibold transition hover:brightness-125"
                            style={{
                              borderColor: live.currentTeamId === t.id ? colorHex(t.color) : `${colorHex(t.color)}44`,
                              background: live.currentTeamId === t.id ? `${colorHex(t.color)}22` : 'transparent',
                              color: colorHex(t.color),
                            }}
                          >
                            {t.name}
                          </button>
                        ))}
                        {live.currentTeamId && (
                          <Button size="sm" variant="ghost" icon={<Square className="h-3.5 w-3.5" />} onClick={() => run(() => setLive(id, { currentTeamId: null, currentSpeakerId: null, currentSpeakerName: null }))}>
                            Clear
                          </Button>
                        )}
                      </div>
                      {current && (
                        <div className="flex items-center gap-2">
                          <Users className="h-4 w-4 text-ink-400" />
                          <Select className="!w-56" value={live.currentSpeakerId ?? ''} onChange={(e) => run(() => setSpeaker(e.target.value))}>
                            <option value="">Choose current speaker…</option>
                            {speakers.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name}
                              </option>
                            ))}
                          </Select>
                        </div>
                      )}
                    </div>
                  )
                )}
                {round.kind === 'jury' && <Notice tone="info">Open the Final Jury from the “Interactive tools” tab to collect private ballots and reveal results.</Notice>}
              </div>
            )}
          </Panel>

          <Panel>
            <h3 className="mb-3 font-display font-semibold">On the stage</h3>
            <div className="space-y-2 text-sm text-ink-200">
              <Row label="Showing" value={live.tool === 'none' ? 'Round view' : live.tool} />
              <Row label="Team" value={current?.name ?? '—'} />
              <Row label="Speaker" value={live.currentSpeakerName ?? '—'} />
              <Row label="Scores" value={live.scoresVisible ? 'Visible to students' : 'Hidden'} />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => run(() => setLive(id, { tool: 'none' }))}>
                Show round
              </Button>
              <Button size="sm" variant="outline" icon={<BarChart3 className="h-4 w-4" />} onClick={() => run(() => setLive(id, { tool: 'scoreboard', scoresVisible: true }))}>
                Show scoreboard
              </Button>
              <Button size="sm" variant="outline" icon={live.scoresVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} onClick={() => run(() => setLive(id, { scoresVisible: !live.scoresVisible }))}>
                {live.scoresVisible ? 'Hide scores' : 'Reveal scores'}
              </Button>
              <Button size="sm" variant="outline" icon={<Trophy className="h-4 w-4" />} onClick={() => run(() => setLive(id, { tool: 'results' }))}>
                Final results
              </Button>
            </div>
          </Panel>
        </div>
      )}

      {view === 'tools' && <LiveTools />}
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-ink-600/50 pb-2 last:border-0">
      <span className="text-ink-400">{label}</span>
      <span className="text-right font-medium text-ink-50">{value}</span>
    </div>
  )
}
