import { useNavigate } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Circle, Copy, KeyRound, Lock, Play, RefreshCw, Trash2, Unlock } from 'lucide-react'
import { updateRow } from '../../lib/db'
import { colorHex } from '../../lib/constants'
import { useAuth, useCollection, useDebate } from '../../lib/hooks'
import { deleteDebate, regenerateJoinCode, setJoinOpen } from '../../lib/actions'
import { summarisePrep } from '../../lib/prep'
import type { DebateStatus, PrepItem } from '../../lib/types'
import { copyText, fmtCode, fmtDateTime, relativeTime, toDate } from '../../lib/utils'
import { Badge, Button, ConfirmButton, Panel, SectionTitle, Segmented, Toggle, useAction } from '../../components/ui'

export default function Overview() {
  const { id, debate, teams, members } = useDebate()
  const { user } = useAuth()
  const navigate = useNavigate()
  const run = useAction()
  const prep = useCollection<PrepItem>(`debates/${id}/prep`)
  if (!debate) return null

  const joinUrl = `${window.location.origin}/join/${debate.joinCode}`
  const unassigned = members.filter((m) => !m.teamId)
  const assigned = members.length - unassigned.length
  const prepOpensAt = toDate(debate.prepOpensAt)
  const prepIsOpen = debate.prepOpen || (prepOpensAt ? prepOpensAt.getTime() <= Date.now() : false)
  const completed = members.filter((m) => m.teamId && summarisePrep(prep.data, m.id).status === 'completed').length
  const withPositions = teams.length > 0 && teams.every((t) => t.position.trim())

  const checklist = [
    { done: members.length >= 4, label: `${members.length} student${members.length === 1 ? '' : 's'} in the room`, hint: 'Aim for 4–7 students.' },
    { done: members.length > 0 && unassigned.length === 0, label: `${assigned} of ${members.length} assigned to a team`, hint: 'Use the Teams tab to assign manually or automatically.' },
    { done: withPositions, label: 'Every team has a position', hint: 'Set positions in the Teams tab.' },
    { done: prepIsOpen, label: prepIsOpen ? 'Preparation room is open' : `Preparation room opens ${prepOpensAt ? relativeTime(prepOpensAt) : 'soon'}`, hint: 'Students get access about 48 hours before.' },
    { done: assigned > 0 && completed === assigned, label: `${completed} of ${assigned} students finished preparation`, hint: 'Each needs 1 argument, 1 counterargument and 1 question.' },
  ]

  const setStatus = (status: DebateStatus) =>
    run(() => updateRow(`debates/${id}`, { status }), 'Status updated')

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
      <div className="space-y-6">
        <Panel>
          <SectionTitle title="Invite students" icon={<KeyRound className="h-5 w-5" />} subtitle="Students join without an email — just a name." />
          <div className="rounded-2xl border border-accent/30 bg-ink-850 p-5 text-center">
            <div className="text-xs font-semibold uppercase tracking-widest text-ink-300">Invitation code</div>
            <div className="mt-1 font-mono text-4xl font-bold tracking-[.2em] text-accent sm:text-5xl">{fmtCode(debate.joinCode)}</div>
            <div className="mt-2 break-all text-xs text-ink-400">{joinUrl}</div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="primary" size="sm" icon={<Copy className="h-4 w-4" />} onClick={() => copyText(joinUrl).then(() => run(async () => undefined, 'Link copied'))}>
              Copy link
            </Button>
            <Button size="sm" variant="outline" icon={<Copy className="h-4 w-4" />} onClick={() => copyText(debate.joinCode).then(() => run(async () => undefined, 'Code copied'))}>
              Copy code
            </Button>
            <Button
              size="sm"
              variant="outline"
              icon={debate.joinOpen ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
              onClick={() => run(() => setJoinOpen(id, debate.joinCode, !debate.joinOpen), debate.joinOpen ? 'Room locked' : 'Room open for joining')}
            >
              {debate.joinOpen ? 'Lock room' : 'Unlock room'}
            </Button>
            <ConfirmButton
              size="sm"
              icon={<RefreshCw className="h-4 w-4" />}
              confirmLabel="Old link stops working — confirm"
              onConfirm={() =>
                run(
                  () =>
                    regenerateJoinCode(id, debate.joinCode, user!.uid, {
                      title: debate.title,
                      motion: debate.motion,
                      expectedNames: debate.expectedNames,
                      open: debate.joinOpen,
                    }),
                  'New code created',
                )
              }
            >
              New code
            </ConfirmButton>
          </div>
          <p className="mt-3 text-xs text-ink-400">
            The code is random and cannot be looked up or listed. Lock the room once everyone is in; regenerate the code if it leaks.
          </p>
        </Panel>

        <Panel>
          <SectionTitle title="Debate status" />
          <Segmented<DebateStatus>
            value={debate.status}
            onChange={(v) => void setStatus(v)}
            options={[
              { value: 'upcoming', label: 'Upcoming' },
              { value: 'live', label: 'Live' },
              { value: 'completed', label: 'Completed' },
            ]}
          />
          <div className="mt-4 space-y-3">
            <Toggle
              checked={debate.prepOpen}
              onChange={(v) => run(() => updateRow(`debates/${id}`, { prepOpen: v }), v ? 'Preparation room opened' : 'Preparation follows the schedule')}
              label="Open the preparation room now"
              hint={prepOpensAt ? `Otherwise it opens automatically ${fmtDateTime(prepOpensAt)}.` : undefined}
            />
            <Toggle
              checked={!debate.closed}
              onChange={(v) => run(() => updateRow(`debates/${id}`, { closed: !v }), v ? 'Reflections are open' : 'Debate closed — reflections locked')}
              label="Student reflections open"
              hint="Turn off to close the debate and lock reflections."
            />
          </div>
          <div className="mt-5">
            <Button variant="primary" icon={<Play className="h-4 w-4" />} onClick={() => navigate(`/teacher/debate/${id}/live`)}>
              Go to live control
            </Button>
          </div>
        </Panel>
      </div>

      <div className="space-y-6">
        <Panel>
          <SectionTitle title="Readiness" />
          <ul className="space-y-3">
            {checklist.map((c, i) => (
              <li key={i} className="flex items-start gap-3">
                {c.done ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" /> : <Circle className="mt-0.5 h-5 w-5 shrink-0 text-ink-500" />}
                <div>
                  <div className={c.done ? 'text-ink-100' : 'text-ink-50'}>{c.label}</div>
                  {!c.done && <div className="text-xs text-ink-400">{c.hint}</div>}
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel>
          <SectionTitle title="Roster" subtitle={`${members.length} in the room`} />
          {members.length === 0 ? (
            <p className="text-sm text-ink-300">Nobody has joined yet. Share the invitation link above.</p>
          ) : (
            <ul className="divide-y divide-ink-600/60">
              {members.map((m) => {
                const t = teams.find((x) => x.id === m.teamId)
                return (
                  <li key={m.id} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="text-ink-100">
                      {m.name} {m.manual && <Badge className="ml-1">no device</Badge>}
                    </span>
                    {t ? <span style={{ color: colorHex(t.color) }}>{t.name}</span> : <Badge tone="warn">unassigned</Badge>}
                  </li>
                )
              })}
            </ul>
          )}
          {debate.expectedNames.length > 0 && (
            <ExpectedMissing expected={debate.expectedNames} joined={members.map((m) => m.name)} />
          )}
        </Panel>

        <Panel className="border-rose-500/20">
          <SectionTitle title="Danger zone" icon={<AlertTriangle className="h-5 w-5 text-rose-300" />} />
          <p className="mb-3 text-sm text-ink-300">Deleting a debate permanently removes the roster, preparation, scores and feedback.</p>
          <ConfirmButton
            icon={<Trash2 className="h-4 w-4" />}
            confirmLabel="Permanently delete — confirm"
            onConfirm={async () => {
              const ok = await run(() => deleteDebate(id, debate.joinCode), 'Debate deleted')
              if (ok) navigate('/teacher')
            }}
          >
            Delete debate
          </ConfirmButton>
        </Panel>
      </div>
    </div>
  )
}

function ExpectedMissing({ expected, joined }: { expected: string[]; joined: string[] }) {
  const set = new Set(joined.map((n) => n.trim().toLowerCase()))
  const missing = expected.filter((n) => !set.has(n.trim().toLowerCase()))
  if (missing.length === 0) return <p className="mt-3 text-xs text-accent">Everyone on your expected list has joined.</p>
  return (
    <p className="mt-3 text-xs text-ink-400">
      Not joined yet: <span className="text-ink-200">{missing.join(', ')}</span>
    </p>
  )
}
