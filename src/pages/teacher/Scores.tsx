import { Eye, EyeOff, Minus, Plus, Trophy } from 'lucide-react'
import { setRow } from '../../lib/db'
import { useCollection, useDebate } from '../../lib/hooks'
import { setLive } from '../../lib/actions'
import { CRITERIA, MAX_PER_CRITERION, MAX_TOTAL, colorHex } from '../../lib/constants'
import type { Score } from '../../lib/types'
import { clamp } from '../../lib/utils'
import { Scoreboard, rankTeams, totalOf } from '../../components/Scoreboard'
import { Button, Notice, Panel, TeamPill, Textarea, useAction } from '../../components/ui'

export default function Scores() {
  const { id, teams, live } = useDebate()
  const run = useAction()
  const scores = useCollection<Score>(`debates/${id}/scores`)

  const change = (teamId: string, key: (typeof CRITERIA)[number]['key'], delta: number) => {
    const cur = scores.data.find((s) => s.id === teamId)
    const next: Score = {
      teamId, argument: 0, evidence: 0, rebuttal: 0, thinking: 0, collaboration: 0, note: '',
      ...(cur ? { argument: cur.argument, evidence: cur.evidence, rebuttal: cur.rebuttal, thinking: cur.thinking, collaboration: cur.collaboration, note: cur.note } : {}),
    }
    next[key] = clamp((next[key] || 0) + delta, 0, MAX_PER_CRITERION)
    return run(() => setRow(`debates/${id}/scores/${teamId}`, next))
  }
  const saveNote = (teamId: string, note: string) => {
    const cur = scores.data.find((s) => s.id === teamId)
    return run(() => setRow(`debates/${id}/scores/${teamId}`, { teamId, argument: 0, evidence: 0, rebuttal: 0, thinking: 0, collaboration: 0, ...(cur ?? {}), note }, { merge: true }))
  }
  const ranked = rankTeams(teams, scores.data)

  return (
    <div className="space-y-6">
      <Panel className="flex flex-wrap items-center gap-3 !p-4">
        <div className="mr-auto">
          <div className="font-display font-semibold">Scoring (manual, max {MAX_TOTAL})</div>
          <div className="text-xs text-ink-400">Only you can change scores. Audience votes never affect them.</div>
        </div>
        <Button size="sm" variant={live?.scoresVisible ? 'primary' : 'outline'} icon={live?.scoresVisible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />} onClick={() => run(() => setLive(id, { scoresVisible: !live?.scoresVisible }))}>
          {live?.scoresVisible ? 'Scores visible to students' : 'Scores hidden'}
        </Button>
        <Button size="sm" variant="outline" icon={<Trophy className="h-4 w-4" />} onClick={() => run(() => setLive(id, { tool: 'results', scoresVisible: true }))}>Show final animation on stage</Button>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        {teams.map((t) => {
          const s = scores.data.find((x) => x.id === t.id)
          const hex = colorHex(t.color)
          return (
            <Panel key={t.id} style={{ borderColor: `${hex}55` }}>
              <div className="mb-4 flex items-center justify-between">
                <TeamPill name={t.name} color={t.color} />
                <div className="font-display text-3xl font-bold tabular">{totalOf(s)}<span className="text-base text-ink-400">/{MAX_TOTAL}</span></div>
              </div>
              <div className="space-y-3">
                {CRITERIA.map((c) => (
                  <div key={c.key} className="flex items-center gap-3">
                    <span className="flex-1 text-sm text-ink-100">{c.label}</span>
                    <Button size="sm" variant="outline" aria-label="Decrease" icon={<Minus className="h-3.5 w-3.5" />} onClick={() => change(t.id, c.key, -1)} />
                    <span className="w-8 text-center font-display text-xl font-bold tabular">{s?.[c.key] ?? 0}</span>
                    <Button size="sm" variant="outline" aria-label="Increase" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => change(t.id, c.key, 1)} />
                  </div>
                ))}
              </div>
              <Textarea key={s?.note} className="mt-4" rows={2} placeholder="Private scoring note (optional)" defaultValue={s?.note ?? ''} onBlur={(e) => e.target.value !== (s?.note ?? '') && saveNote(t.id, e.target.value)} />
            </Panel>
          )
        })}
      </div>

      <Panel>
        <h3 className="mb-3 font-display font-semibold">Ranking</h3>
        {ranked.every((r) => r.total === 0) ? <Notice tone="info">No points awarded yet.</Notice> : <Scoreboard teams={teams} scores={scores.data} />}
      </Panel>
    </div>
  )
}
