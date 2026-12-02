import { useParams } from 'react-router-dom'
import { Printer } from 'lucide-react'
import { DebateProvider, useAuth, useCollection, useDebate, useDocument } from '../lib/hooks'
import { CRITERIA, FEEDBACK_AREAS, FEEDBACK_LEVELS, MAX_TOTAL, REFLECTION_QUESTIONS } from '../lib/constants'
import type { Feedback, Reflection, Score, TeamReport } from '../lib/types'
import { rankTeams, totalOf } from '../components/Scoreboard'
import { Button, FullPageLoader } from '../components/ui'
import { fmtDate } from '../lib/utils'

export default function ReportPage({ scope }: { scope: 'teacher' | 'student' }) {
  const { id } = useParams()
  if (!id) return null
  return (
    <DebateProvider id={id}>
      <Report scope={scope} />
    </DebateProvider>
  )
}

const TEAM_FIELDS: [keyof TeamReport, string][] = [
  ['strongestArgument', 'Strongest argument'],
  ['strongestRebuttal', 'Strongest rebuttal'],
  ['successfulChallenge', 'Most successful challenge'],
  ['weaknesses', 'Weaknesses identified'],
  ['overall', 'Overall performance'],
]

function Report({ scope }: { scope: 'teacher' | 'student' }) {
  const { id, debate, teams, members, live, loading, isOwner, me } = useDebate()
  const { user } = useAuth()
  const teacher = scope === 'teacher'
  const published = !!live?.resultsPublished
  const canScores = teacher ? isOwner : published
  const scores = useCollection<Score>(canScores ? `debates/${id}/scores` : null, [], String(canScores))
  const reports = useCollection<TeamReport>(canScores ? `debates/${id}/reports` : null, [], String(canScores))
  const feedbackAll = useCollection<Feedback>(teacher && isOwner ? `debates/${id}/feedback` : null)
  const reflAll = useCollection<Reflection>(teacher && isOwner ? `debates/${id}/reflections` : null)
  const myFb = useDocument<Feedback>(!teacher && published ? `debates/${id}/feedback/${user?.uid}` : null)
  const myRef = useDocument<Reflection>(!teacher ? `debates/${id}/reflections/${user?.uid}` : null)

  if (loading) return <FullPageLoader />
  if (!debate || (teacher && !isOwner) || (!teacher && !me)) return <div className="p-10 text-center text-ink-300">Report not available.</div>
  if (!teacher && !published) return <div className="p-10 text-center text-ink-300">Your report will be available once your teacher publishes the results.</div>

  const ranked = rankTeams(teams, scores.data)
  const students = teacher ? members.filter((m) => m.teamId) : members.filter((m) => m.id === me?.id)

  return (
    <div className="min-h-screen bg-ink-900 py-6 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-4 flex max-w-3xl justify-end px-4">
        <Button variant="primary" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Print / Save as PDF</Button>
      </div>
      <article className="paper mx-auto max-w-3xl rounded-lg p-10 font-sans text-[13px] leading-relaxed shadow-2xl">
        <header className="border-b-2 border-neutral-900 pb-4">
          <div className="text-[10px] font-bold uppercase tracking-[.3em] text-neutral-500">Debate Arena · {teacher ? 'Debate report' : 'Individual report'}</div>
          <h1 className="mt-1 font-display text-3xl font-bold">{debate.title}</h1>
          <p className="mt-1 text-base italic text-neutral-700">Motion: {debate.motion}</p>
          <p className="mt-1 text-xs text-neutral-500">{fmtDate(debate.scheduledAt)}</p>
        </header>

        <section className="avoid-break mt-6">
          <h2 className="mb-2 font-display text-lg font-bold">Final results</h2>
          {debate.result?.winnerName && <p className="mb-2 font-semibold">Winner: {debate.result.winnerName}</p>}
          <table className="w-full border-collapse text-left">
            <thead><tr className="border-b border-neutral-400 text-[11px] uppercase tracking-wider text-neutral-500"><th className="py-1">#</th><th>Team / position</th>{CRITERIA.map((c) => <th key={c.key} className="text-center">{c.label.split(' ')[0]}</th>)}<th className="text-right">Total /{MAX_TOTAL}</th></tr></thead>
            <tbody>
              {ranked.map((r) => (
                <tr key={r.team.id} className="border-b border-neutral-200">
                  <td className="py-1.5 font-bold">{r.rank}</td>
                  <td><b>{r.team.name}</b><div className="text-[11px] text-neutral-500">{r.team.position}</div></td>
                  {CRITERIA.map((c) => <td key={c.key} className="text-center">{r.score?.[c.key] ?? 0}</td>)}
                  <td className="text-right font-bold">{totalOf(r.score)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {teacher && (
          <section className="mt-6">
            <h2 className="mb-2 font-display text-lg font-bold">Team reports</h2>
            {teams.map((t) => {
              const r = reports.data.find((x) => x.id === t.id)
              return (
                <div key={t.id} className="avoid-break mb-4">
                  <h3 className="font-bold">{t.name} <span className="font-normal text-neutral-500">— {t.position}</span></h3>
                  <p className="text-[11px] text-neutral-500">Members: {members.filter((m) => m.teamId === t.id).map((m) => m.name).join(', ') || '—'}</p>
                  {TEAM_FIELDS.map(([k, label]) => r?.[k] ? <p key={k}><b>{label}:</b> {r[k]}</p> : null)}
                </div>
              )
            })}
          </section>
        )}

        {!teacher && (
          <section className="mt-6">
            {reports.data.filter((r) => r.id === me?.teamId).map((r) => (
              <div key={r.id} className="avoid-break mb-4"><h2 className="mb-1 font-display text-lg font-bold">Team report</h2>{TEAM_FIELDS.map(([k, l]) => r[k] ? <p key={k}><b>{l}:</b> {r[k]}</p> : null)}</div>
            ))}
          </section>
        )}

        <section className="mt-6">
          <h2 className="mb-2 font-display text-lg font-bold">{teacher ? 'Individual feedback' : `Feedback for ${me?.name}`}</h2>
          {students.map((m, idx) => {
            const fb = teacher ? feedbackAll.data.find((x) => x.id === m.id) : myFb.data
            const rf = teacher ? reflAll.data.find((x) => x.id === m.id) : myRef.data
            const team = teams.find((t) => t.id === m.teamId)
            return (
              <div key={m.id} className={`avoid-break mb-5 ${teacher && idx > 0 && idx % 2 === 0 ? 'page-break' : ''}`}>
                {teacher && <h3 className="border-b border-neutral-300 font-bold">{m.name} <span className="font-normal text-neutral-500">· {team?.name}</span></h3>}
                {fb ? (
                  <>
                    {FEEDBACK_AREAS.map((a) => { const v = fb.areas?.[a.key]; return v && (v.level || v.comment) ? <p key={a.key}><b>{a.label}</b>{v.level ? ` (${FEEDBACK_LEVELS[v.level]})` : ''}: {v.comment}</p> : null })}
                    {fb.overall && <p className="mt-1 italic">{fb.overall}</p>}
                  </>
                ) : <p className="text-neutral-500">No feedback recorded.</p>}
                {rf && (
                  <div className="mt-2 rounded bg-neutral-100 p-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Student reflection</div>
                    {REFLECTION_QUESTIONS.map((q, i) => <p key={q}><b>{q}</b><br />{(rf as unknown as Record<string, string>)[`q${i + 1}`] || '—'}</p>)}
                  </div>
                )}
              </div>
            )
          })}
        </section>
        <footer className="mt-8 border-t border-neutral-300 pt-2 text-[10px] text-neutral-500">Feedback written by the teacher. No automated language-band or pronunciation assessment is included.</footer>
      </article>
    </div>
  )
}
