import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CalendarClock, CheckCircle2, LogOut, Plus, Radio, Swords, Trophy, Users } from 'lucide-react'
import { countRows, where } from '../../lib/db'
import { useAuth, useCollection } from '../../lib/hooks'
import type { Debate, WithId } from '../../lib/types'
import { colorHex } from '../../lib/constants'
import { fmtCode, fmtDateTime, toDate } from '../../lib/utils'
import { Badge, Button, EmptyState, Panel, SectionTitle, Spinner, Stat } from '../../components/ui'

export default function Dashboard() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const { data, loading, error } = useCollection<Debate>('debates', [where('ownerId', '==', user?.uid ?? '')], user?.uid ?? '')
  const [counts, setCounts] = useState<Record<string, number>>({})

  const debates = useMemo(
    () =>
      [...data].sort((a, b) => (toDate(b.scheduledAt ?? b.createdAt)?.getTime() ?? 0) - (toDate(a.scheduledAt ?? a.createdAt)?.getTime() ?? 0)),
    [data],
  )
  const live = debates.filter((d) => d.status === 'live')
  const upcoming = debates.filter((d) => d.status === 'upcoming').sort((a, b) => (toDate(a.scheduledAt)?.getTime() ?? Infinity) - (toDate(b.scheduledAt)?.getTime() ?? Infinity))
  const done = debates.filter((d) => d.status === 'completed')

  const idKey = debates.map((d) => d.id).join(',')
  useEffect(() => {
    let cancelled = false
    debates.forEach((d) => {
      countRows(`debates/${d.id}/members`)
        .then((n) => !cancelled && setCounts((c) => ({ ...c, [d.id]: n })))
        .catch(() => undefined)
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idKey])

  const totalStudents = Object.values(counts).reduce((a, b) => a + b, 0)

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <Link to="/teacher" className="flex items-center gap-2 font-display text-xl font-bold">
          <Swords className="h-6 w-6 text-accent" /> Debate Arena
        </Link>
        <div className="flex items-center gap-2">
          <span className="hidden text-sm text-ink-300 sm:block">{user?.email}</span>
          <Button variant="ghost" size="sm" icon={<LogOut className="h-4 w-4" />} onClick={() => void signOut().then(() => navigate('/'))}>
            Sign out
          </Button>
        </div>
      </header>

      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Dashboard</h1>
          <p className="mt-1 text-ink-300">Create debates, run them live and review how your students did.</p>
        </div>
        <Button variant="primary" size="lg" icon={<Plus className="h-5 w-5" />} onClick={() => navigate('/teacher/new')}>
          New debate
        </Button>
      </div>

      <div className="mb-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Active" value={live.length} icon={<Radio className="h-5 w-5" />} />
        <Stat label="Upcoming" value={upcoming.length} icon={<CalendarClock className="h-5 w-5" />} />
        <Stat label="Completed" value={done.length} icon={<CheckCircle2 className="h-5 w-5" />} />
        <Stat label="Students joined" value={totalStudents} icon={<Users className="h-5 w-5" />} hint="across all debates" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner className="h-7 w-7" />
        </div>
      ) : error ? (
        <EmptyState title="Could not load your debates" text={`The database says: ${error}. Check that supabase/schema.sql has been run and that your account is authorised as a teacher.`} />
      ) : debates.length === 0 ? (
        <EmptyState
          icon={<Swords className="h-10 w-10" />}
          title="No debates yet"
          text="Create your first debate: pick a motion, set up teams and share the invitation link with your students."
          action={
            <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => navigate('/teacher/new')}>
              Create a debate
            </Button>
          }
        />
      ) : (
        <div className="space-y-10">
          <Section title="Active now" items={live} counts={counts} empty="No debate is live right now." accent />
          <Section title="Upcoming" items={upcoming} counts={counts} empty="Nothing scheduled." />
          <Section title="Completed" items={done} counts={counts} empty="Finished debates will appear here." />
          {done.some((d) => d.result) && (
            <div>
              <SectionTitle title="Recent results" icon={<Trophy className="h-5 w-5" />} />
              <div className="grid gap-3 md:grid-cols-2">
                {done
                  .filter((d) => d.result)
                  .slice(0, 4)
                  .map((d) => (
                    <Link key={d.id} to={`/teacher/debate/${d.id}/reports`}>
                      <Panel className="transition hover:border-ink-400">
                        <div className="font-display font-semibold">{d.title}</div>
                        <div className="mt-1 text-sm text-ink-300">
                          Winner: <b className="text-accent">{d.result?.winnerName ?? 'Tie / not decided'}</b>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {d.result?.scores.map((s) => (
                            <span key={s.teamId} className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ background: `${colorHex(s.color)}22`, color: colorHex(s.color) }}>
                              {s.name}: {s.total}
                            </span>
                          ))}
                        </div>
                      </Panel>
                    </Link>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Section({ title, items, counts, empty, accent }: { title: string; items: WithId<Debate>[]; counts: Record<string, number>; empty: string; accent?: boolean }) {
  return (
    <section>
      <SectionTitle title={title} />
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-ink-600 px-4 py-5 text-sm text-ink-400">{empty}</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {items.map((d) => (
            <DebateCard key={d.id} d={d} count={counts[d.id]} accent={accent} />
          ))}
        </div>
      )}
    </section>
  )
}

function DebateCard({ d, count, accent }: { d: WithId<Debate>; count?: number; accent?: boolean }) {
  return (
    <Link to={`/teacher/debate/${d.id}`} className="group">
      <Panel className={`h-full transition group-hover:-translate-y-0.5 group-hover:border-ink-400 ${accent ? 'border-accent/40 shadow-glow' : ''}`}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <Badge tone={d.status === 'live' ? 'accent' : d.status === 'completed' ? 'success' : 'info'}>
            {d.status === 'live' ? '● Live' : d.status === 'completed' ? 'Completed' : 'Upcoming'}
          </Badge>
          <span className="font-mono text-xs text-ink-400">{fmtCode(d.joinCode)}</span>
        </div>
        <h3 className="font-display text-lg font-semibold leading-snug text-ink-50">{d.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-ink-300">{d.motion}</p>
        <div className="mt-4 flex items-center justify-between text-xs text-ink-300">
          <span className="inline-flex items-center gap-1.5">
            <CalendarClock className="h-3.5 w-3.5" /> {fmtDateTime(d.scheduledAt)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5" /> {count ?? '–'} · {d.teamCount} teams
          </span>
        </div>
      </Panel>
    </Link>
  )
}
