import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Megaphone, Printer, Save } from 'lucide-react'
import { setRow, updateRow } from '../../lib/db'
import { useCollection, useDebate } from '../../lib/hooks'
import { setLive } from '../../lib/actions'
import { FEEDBACK_AREAS, FEEDBACK_LEVELS, FEEDBACK_PHRASES, REFLECTION_QUESTIONS, colorHex } from '../../lib/constants'
import type { Feedback, Reflection, Score, TeamReport } from '../../lib/types'
import { rankTeams } from '../../components/Scoreboard'
import { Avatar, Badge, Button, Notice, Panel, SectionTitle, Tabs, Textarea, useAction } from '../../components/ui'

const EMPTY_TEAM: TeamReport = { strongestArgument: '', strongestRebuttal: '', successfulChallenge: '', weaknesses: '', overall: '' }
const TEAM_FIELDS: { key: keyof TeamReport; label: string }[] = [
  { key: 'strongestArgument', label: 'Strongest argument' },
  { key: 'strongestRebuttal', label: 'Strongest rebuttal' },
  { key: 'successfulChallenge', label: 'Most successful challenge' },
  { key: 'weaknesses', label: 'Weaknesses identified' },
  { key: 'overall', label: 'Overall performance' },
]

export default function Reports() {
  const { id, debate, live, teams, members } = useDebate()
  const run = useAction()
  const scores = useCollection<Score>(`debates/${id}/scores`)
  const reports = useCollection<TeamReport>(`debates/${id}/reports`)
  const feedback = useCollection<Feedback>(`debates/${id}/feedback`)
  const reflections = useCollection<Reflection>(`debates/${id}/reflections`)
  const [tab, setTab] = useState<'publish' | 'teams' | 'students'>('publish')
  if (!debate || !live) return null
  const ranked = rankTeams(teams, scores.data)
  const top = ranked[0]
  const tie = ranked.filter((r) => r.total === top?.total).length > 1

  const publish = (on: boolean) =>
    run(async () => {
      if (on) {
        await updateRow(`debates/${id}`, {
          status: 'completed',
          result: {
            winnerTeamId: top && top.total > 0 && !tie ? top.team.id : null,
            winnerName: top && top.total > 0 && !tie ? top.team.name : null,
            scores: ranked.map((r) => ({ teamId: r.team.id, name: r.team.name, total: r.total, color: r.team.color })),
            publishedAt: Date.now(),
          },
        })
      }
      await setLive(id, { resultsPublished: on, scoresVisible: on ? true : live.scoresVisible, tool: on ? 'results' : live.tool })
    }, on ? 'Results published' : 'Results unpublished')

  return (
    <div className="space-y-5">
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'publish', label: 'Publish & print' }, { value: 'teams', label: 'Team reports' }, { value: 'students', label: 'Student feedback' }]} />

      {tab === 'publish' && (
        <div className="grid gap-5 md:grid-cols-2">
          <Panel className="space-y-4">
            <SectionTitle title="Publish results" icon={<Megaphone className="h-5 w-5" />} subtitle="Publishing reveals scores, team reports and each student's own feedback to students, and plays the winner animation on the stage." />
            <Badge tone={live.resultsPublished ? 'success' : 'neutral'}>{live.resultsPublished ? 'Published' : 'Not published'}</Badge>
            {top && top.total > 0 && <p className="text-sm text-ink-200">{tie ? 'Currently tied at the top.' : <>Current winner: <b className="text-accent">{top.team.name}</b> ({top.total} pts)</>}</p>}
            <div className="flex gap-2">
              <Button variant="primary" onClick={() => publish(true)}>{live.resultsPublished ? 'Re-publish' : 'Publish results'}</Button>
              {live.resultsPublished && <Button variant="outline" onClick={() => publish(false)}>Unpublish</Button>}
            </div>
            <Notice tone="info">Reflections lock when you turn off “Student reflections open” on the Overview tab.</Notice>
          </Panel>
          <Panel className="space-y-3">
            <SectionTitle title="Printable reports" icon={<Printer className="h-5 w-5" />} subtitle="Opens a clean page. Use your browser's Print → Save as PDF." />
            <Link to={`/report/${id}`} target="_blank"><Button variant="primary" icon={<Printer className="h-4 w-4" />}>Full debate report</Button></Link>
            <p className="text-xs text-ink-400">Includes team results, team reports, individual feedback and reflections. Each student can print their own report after you publish.</p>
          </Panel>
        </div>
      )}

      {tab === 'teams' && teams.map((t) => {
        const r = reports.data.find((x) => x.id === t.id) ?? ({ id: t.id, ...EMPTY_TEAM })
        return <TeamForm key={t.id + (r.overall ?? '')} teamId={t.id} name={t.name} color={t.color} initial={r} />
      })}

      {tab === 'students' && (
        <div className="space-y-5">
          {members.filter((m) => m.teamId).map((m) => {
            const t = teams.find((x) => x.id === m.teamId)
            const fb = feedback.data.find((x) => x.id === m.id)
            const rf = reflections.data.find((x) => x.id === m.id)
            return <StudentForm key={m.id + JSON.stringify(fb?.areas ?? {}) + (fb?.overall ?? '')} memberId={m.id} name={m.name} color={t?.color ?? ''} teamName={t?.name ?? ''} initial={fb} reflection={rf} />
          })}
          {members.filter((m) => m.teamId).length === 0 && <Notice tone="warn">Assign students to teams first.</Notice>}
        </div>
      )}
    </div>
  )
}

function TeamForm({ teamId, name, color, initial }: { teamId: string; name: string; color: string; initial: Partial<TeamReport> }) {
  const { id } = useDebate()
  const run = useAction()
  const [v, setV] = useState<TeamReport>({ ...EMPTY_TEAM, ...initial })
  return (
    <Panel style={{ borderColor: `${colorHex(color)}55` }} className="space-y-3">
      <h3 className="font-display text-lg font-semibold" style={{ color: colorHex(color) }}>{name}</h3>
      {TEAM_FIELDS.map((f) => (
        <div key={f.key}>
          <span className="label">{f.label}</span>
          <Textarea rows={2} value={v[f.key]} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} />
        </div>
      ))}
      <Button variant="primary" icon={<Save className="h-4 w-4" />} onClick={() => run(() => setRow(`debates/${id}/reports/${teamId}`, { ...v }), 'Saved')}>Save team report</Button>
    </Panel>
  )
}

function StudentForm({ memberId, name, color, teamName, initial, reflection }: { memberId: string; name: string; color: string; teamName: string; initial?: Feedback; reflection?: Reflection }) {
  const { id } = useDebate()
  const run = useAction()
  const [areas, setAreas] = useState<Feedback['areas']>(initial?.areas ?? {})
  const [overall, setOverall] = useState(initial?.overall ?? '')
  const [open, setOpen] = useState(false)
  const set = (k: string, patch: Partial<{ level: number; comment: string }>) =>
    setAreas({ ...areas, [k]: { ...{ level: 0, comment: '' }, ...(areas[k] ?? {}), ...patch } as { level: number; comment: string } })
  return (
    <Panel>
      <button className="flex w-full items-center gap-3 text-left" onClick={() => setOpen(!open)}>
        <Avatar name={name} color={color} />
        <div className="flex-1"><div className="font-medium">{name}</div><div className="text-xs" style={{ color: colorHex(color) }}>{teamName}</div></div>
        <Badge tone={initial ? 'success' : 'neutral'}>{initial ? 'Feedback saved' : 'No feedback'}</Badge>
        {reflection && <Badge tone="info">Reflection in</Badge>}
      </button>
      {open && (
        <div className="mt-5 space-y-5">
          {FEEDBACK_AREAS.map((a) => (
            <div key={a.key} className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex-1 text-sm font-semibold">{a.label}</span>
                {FEEDBACK_LEVELS.map((l, i) => (
                  <button key={l} onClick={() => set(a.key, { level: i })} className={`rounded-lg border px-2.5 py-1 text-xs ${(areas[a.key]?.level ?? 0) === i ? 'border-accent bg-accent/15 text-accent' : 'border-ink-600 text-ink-300'}`}>{l}</button>
                ))}
              </div>
              <Textarea rows={2} value={areas[a.key]?.comment ?? ''} onChange={(e) => set(a.key, { comment: e.target.value })} placeholder="Your comment…" />
              <div className="flex flex-wrap gap-1.5">
                {FEEDBACK_PHRASES[a.key]?.map((p) => (
                  <button key={p} className="rounded-full border border-ink-600 px-2.5 py-1 text-[11px] text-ink-300 hover:border-accent/50 hover:text-accent" onClick={() => set(a.key, { comment: ((areas[a.key]?.comment ?? '') + ' ' + p).trim() })}>+ {p.slice(0, 48)}…</button>
                ))}
              </div>
            </div>
          ))}
          <div><span className="label">Overall comment</span><Textarea rows={3} value={overall} onChange={(e) => setOverall(e.target.value)} /></div>
          <p className="text-xs text-ink-400">Feedback is written or chosen by you. No automatic scores or pronunciation assessment.</p>
          <Button variant="primary" icon={<Save className="h-4 w-4" />} onClick={() => run(() => setRow(`debates/${id}/feedback/${memberId}`, { areas, overall }), 'Feedback saved')}>Save feedback</Button>
          {reflection && (
            <div className="rounded-xl border border-ink-600 bg-ink-850 p-4">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-400">Student reflection</div>
              {REFLECTION_QUESTIONS.map((q, i) => (
                <div key={q} className="mb-2 text-sm"><div className="text-ink-400">{q}</div><div className="text-ink-100">{(reflection as unknown as Record<string, string>)[`q${i + 1}`] || '—'}</div></div>
              ))}
            </div>
          )}
        </div>
      )}
    </Panel>
  )
}
