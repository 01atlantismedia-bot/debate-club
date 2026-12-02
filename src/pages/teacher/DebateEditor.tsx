import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronDown, Save } from 'lucide-react'
import { DebateProvider, useAuth, useDebate, useDebateMaybe } from '../../lib/hooks'
import { createDebate, defaultTeamForm, saveDebate } from '../../lib/actions'
import type { DebateForm } from '../../lib/actions'
import { DEFAULT_CROSS, DEFAULT_POSITIONS, DEFAULT_ROUNDS, TEAM_COLORS } from '../../lib/constants'
import type { Debate, RoundConfig, WithId } from '../../lib/types'
import { cn, errMessage, toLocalInput } from '../../lib/utils'
import { Button, Field, FullPageLoader, Input, Notice, Panel, Segmented, Select, Textarea, Toggle, useToast } from '../../components/ui'

export default function DebateEditor() {
  const { id } = useParams()
  if (id)
    return (
      <DebateProvider id={id}>
        <EditWrapper />
      </DebateProvider>
    )
  return <EditorForm mode="create" />
}

function EditWrapper() {
  const { debate, teams, loading, isOwner } = useDebate()
  if (loading) return <FullPageLoader />
  if (!debate || !isOwner) return <div className="p-10 text-center text-ink-300">Debate not found.</div>
  const initial = toForm(debate, teams.map((t) => ({ name: t.name, position: t.position, color: t.color })))
  return <EditorForm mode="edit" initial={initial} debate={debate} />
}

function toForm(d: WithId<Debate>, teams: { name: string; position: string; color: string }[]): DebateForm {
  const base = defaultTeamForm(3)
  return {
    title: d.title,
    motion: d.motion,
    description: d.description,
    scheduledAt: toLocalInput(d.scheduledAt),
    prepOpensAt: toLocalInput(d.prepOpensAt),
    prepDeadline: toLocalInput(d.prepDeadline),
    teamCount: d.teamCount,
    durationMin: d.durationMin,
    audienceVoting: d.audienceVoting,
    challengeCards: d.challengeCards,
    rounds: d.rounds,
    cross: d.cross,
    expectedNames: d.expectedNames,
    teams: base.map((b, i) => teams[i] ?? b),
  }
}

function defaultForm(): DebateForm {
  const t = new Date()
  t.setDate(t.getDate() + 3)
  t.setHours(18, 0, 0, 0)
  return {
    title: '',
    motion: '',
    description: '',
    scheduledAt: toLocalInput(t.toISOString()),
    prepOpensAt: '',
    prepDeadline: '',
    teamCount: 2,
    durationMin: 60,
    audienceVoting: true,
    challengeCards: true,
    rounds: DEFAULT_ROUNDS,
    cross: DEFAULT_CROSS,
    expectedNames: [],
    teams: defaultTeamForm(3),
  }
}

function EditorForm({ mode, initial, debate }: { mode: 'create' | 'edit'; initial?: DebateForm; debate?: WithId<Debate> }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { push } = useToast()
  const ctx = useDebateMaybe()
  const [f, setF] = useState<DebateForm>(() => initial ?? defaultForm())
  const [names, setNames] = useState(() => (initial?.expectedNames ?? []).join('\n'))
  const [showRounds, setShowRounds] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = <K extends keyof DebateForm>(k: K, v: DebateForm[K]) => setF((s) => ({ ...s, [k]: v }))
  const roundTotal = useMemo(() => f.rounds.reduce((s, r) => s + r.minutes, 0), [f.rounds])
  const studentCount = names.split('\n').filter((n) => n.trim()).length

  const setTeam = (i: number, patch: Partial<DebateForm['teams'][number]>) =>
    set('teams', f.teams.map((t, idx) => (idx === i ? { ...t, ...patch } : t)))
  const setRound = (i: number, patch: Partial<RoundConfig>) =>
    set('rounds', f.rounds.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!f.title.trim() || !f.motion.trim()) return setError('Please give the debate a title and a motion.')
    const used = f.teams.slice(0, f.teamCount).map((t) => t.position.trim().toLowerCase()).filter(Boolean)
    if (new Set(used).size !== used.length) return setError('Each team needs a distinct position.')
    const color = f.teams.slice(0, f.teamCount).map((t) => t.color)
    if (new Set(color).size !== color.length) return setError('Each team needs a different colour.')
    const payload: DebateForm = {
      ...f,
      expectedNames: Array.from(new Set(names.split('\n').map((n) => n.trim()).filter(Boolean))).slice(0, 30),
    }
    setBusy(true)
    try {
      if (mode === 'create') {
        const id = await createDebate(user!.uid, payload)
        push('Debate created')
        navigate(`/teacher/debate/${id}`)
      } else if (debate && ctx) {
        const byTeam: Record<string, string[]> = {}
        ctx.members.forEach((m) => {
          if (m.teamId) (byTeam[m.teamId] ??= []).push(m.id)
        })
        await saveDebate(debate.id, debate.joinCode, payload, ctx.teams.map((t) => t.id), byTeam)
        push('Settings saved')
        navigate(`/teacher/debate/${debate.id}`)
      }
    } catch (err) {
      setError(errMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const back = mode === 'edit' && debate ? `/teacher/debate/${debate.id}` : '/teacher'

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <Link to={back} className="mb-5 inline-flex items-center gap-2 text-sm text-ink-300 hover:text-ink-50">
        <ArrowLeft className="h-4 w-4" /> Back
      </Link>
      <h1 className="font-display text-3xl font-bold">{mode === 'create' ? 'Create a debate' : 'Debate settings'}</h1>
      <p className="mt-1 text-ink-300">Everything here can be changed later.</p>

      <form onSubmit={submit} className="mt-8 space-y-6">
        <Panel className="space-y-4">
          <h2 className="font-display text-lg font-semibold">The debate</h2>
          <Field label="Title">
            <Input value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Week 6 — Technology & Society" maxLength={90} />
          </Field>
          <Field label="Motion">
            <Textarea value={f.motion} onChange={(e) => set('motion', e.target.value)} rows={2} maxLength={240} placeholder="e.g. Should AI be integrated into education?" />
          </Field>
          <Field label="Short description" hint="Shown to students before the debate starts.">
            <Textarea value={f.description} onChange={(e) => set('description', e.target.value)} rows={2} maxLength={400} />
          </Field>
        </Panel>

        <Panel className="space-y-4">
          <h2 className="font-display text-lg font-semibold">Schedule</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Debate date and time">
              <Input type="datetime-local" value={f.scheduledAt} onChange={(e) => set('scheduledAt', e.target.value)} />
            </Field>
            <Field label="Debate duration (minutes)" hint={`Your rounds add up to ${roundTotal} min.`}>
              <Input type="number" min={10} max={240} value={f.durationMin} onChange={(e) => set('durationMin', Number(e.target.value) || 60)} />
            </Field>
            <Field label="Preparation room opens" hint="Leave empty to open 48 hours before the debate. You can also open it manually.">
              <Input type="datetime-local" value={f.prepOpensAt} onChange={(e) => set('prepOpensAt', e.target.value)} />
            </Field>
            <Field label="Preparation deadline" hint="Shown to students as a countdown. Late work is still accepted.">
              <Input type="datetime-local" value={f.prepDeadline} onChange={(e) => set('prepDeadline', e.target.value)} />
            </Field>
          </div>
        </Panel>

        <Panel className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold">Teams and positions</h2>
            <Segmented
              value={f.teamCount}
              onChange={(v) => set('teamCount', v)}
              options={[
                { value: 2, label: '2 teams' },
                { value: 3, label: '3 teams' },
              ]}
            />
          </div>
          {f.teamCount === 3 && (
            <Notice tone="info" title="With three teams, give each a distinct position — not just For and Against.">
              Example for “Should AI be integrated into education?”: Team 1 — AI should be restricted · Team 2 — AI should be regulated · Team 3 — AI should be fully integrated.
            </Notice>
          )}
          <div className="space-y-4">
            {f.teams.slice(0, f.teamCount).map((t, i) => (
              <div key={i} className="rounded-xl border border-ink-600 p-4">
                <div className="grid gap-3 sm:grid-cols-[1fr_1.4fr]">
                  <Field label={`Team ${i + 1} name`}>
                    <Input value={t.name} onChange={(e) => setTeam(i, { name: e.target.value })} maxLength={30} />
                  </Field>
                  <Field label="Position">
                    <Input value={t.position} onChange={(e) => setTeam(i, { position: e.target.value })} maxLength={90} placeholder={DEFAULT_POSITIONS[f.teamCount][i]} />
                  </Field>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="label !mb-0 mr-1">Colour</span>
                  {TEAM_COLORS.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      aria-label={c.label}
                      onClick={() => setTeam(i, { color: c.key })}
                      className={cn('h-7 w-7 rounded-full border-2 transition', t.color === c.key ? 'scale-110 border-white' : 'border-transparent opacity-70 hover:opacity-100')}
                      style={{ background: c.hex }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="space-y-3">
          <h2 className="font-display text-lg font-semibold">Student participants</h2>
          <p className="text-sm text-ink-300">
            Optional. Add expected names (one per line) so students can simply tap their name when they join. Anyone with the invitation link will see these names, so first names or initials are enough. You can also add students later and assign teams manually or automatically.
          </p>
          <Textarea value={names} onChange={(e) => setNames(e.target.value)} rows={5} placeholder={'Aigerim\nDaniyar\nMadina\nTimur'} />
          <p className="text-xs text-ink-400">
            {studentCount} name{studentCount === 1 ? '' : 's'}
            {studentCount > 0 && (studentCount < 4 || studentCount > 7) ? ' — the club works best with 4–7 students.' : ''}
          </p>
        </Panel>

        <Panel className="space-y-3">
          <h2 className="font-display text-lg font-semibold">Features</h2>
          <Toggle checked={f.audienceVoting} onChange={(v) => set('audienceVoting', v)} label="Audience voting" hint="Students can vote in live polls you launch." />
          <Toggle checked={f.challengeCards} onChange={(v) => set('challengeCards', v)} label="Challenge cards" hint="Enable the card reveal tools during The Twist." />
        </Panel>

        <Panel>
          <button type="button" className="flex w-full items-center justify-between" onClick={() => setShowRounds((s) => !s)}>
            <div className="text-left">
              <h2 className="font-display text-lg font-semibold">Rounds and timings</h2>
              <p className="text-sm text-ink-300">{f.rounds.length} rounds · {roundTotal} minutes planned</p>
            </div>
            <ChevronDown className={cn('h-5 w-5 text-ink-300 transition', showRounds && 'rotate-180')} />
          </button>
          {showRounds && (
            <div className="mt-5 space-y-4">
              {f.rounds.map((r, i) => (
                <div key={r.id} className="rounded-xl border border-ink-600 p-4">
                  <div className="grid gap-3 sm:grid-cols-[1fr_120px_160px]">
                    <Field label={`Round ${i + 1} name`}>
                      <Input value={r.name} onChange={(e) => setRound(i, { name: e.target.value })} />
                    </Field>
                    <Field label="Minutes">
                      <Input type="number" min={1} max={60} value={r.minutes} onChange={(e) => setRound(i, { minutes: Number(e.target.value) || 1 })} />
                    </Field>
                    {(r.kind === 'speeches' || r.kind === 'rebuttal') && (
                      <Field label="Seconds per team" hint="0 = automatic">
                        <Input type="number" min={0} max={1800} value={r.perTeamSec ?? 0} onChange={(e) => setRound(i, { perTeamSec: Number(e.target.value) || 0 })} />
                      </Field>
                    )}
                  </div>
                  <Field label="Instructions shown to everyone" className="mt-3">
                    <Textarea rows={2} value={r.instructions} onChange={(e) => setRound(i, { instructions: e.target.value })} />
                  </Field>
                </div>
              ))}
              <div className="rounded-xl border border-ink-600 p-4">
                <h3 className="mb-3 font-display font-semibold">Cross-examination timings</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Seconds to ask">
                    <Input type="number" min={5} max={300} value={f.cross.askSec} onChange={(e) => set('cross', { ...f.cross, askSec: Number(e.target.value) || 30 })} />
                  </Field>
                  <Field label="Seconds to respond">
                    <Input type="number" min={5} max={600} value={f.cross.answerSec} onChange={(e) => set('cross', { ...f.cross, answerSec: Number(e.target.value) || 60 })} />
                  </Field>
                  <Field label="Rotations" hint="Times each team questions">
                    <Select value={f.cross.cycles} onChange={(e) => set('cross', { ...f.cross, cycles: Number(e.target.value) })}>
                      {[1, 2, 3].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
              </div>
              <Button type="button" variant="ghost" onClick={() => set('rounds', DEFAULT_ROUNDS)}>
                Reset rounds to defaults
              </Button>
            </div>
          )}
        </Panel>

        {error && <Notice tone="danger">{error}</Notice>}
        <div className="flex justify-end gap-3 pb-10">
          <Button type="button" variant="ghost" onClick={() => navigate(back)}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="lg" loading={busy} icon={<Save className="h-4 w-4" />}>
            {mode === 'create' ? 'Create debate' : 'Save changes'}
          </Button>
        </div>
      </form>
    </div>
  )
}
