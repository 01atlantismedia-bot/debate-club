import { useMemo, useState } from 'react'
import { CheckCircle2, CircleDashed, Circle, ExternalLink, MessageSquarePlus } from 'lucide-react'
import { addRow, orderBy } from '../../lib/db'
import { useAuth, useCollection, useDebate } from '../../lib/hooks'
import { PREP_TYPES, colorHex } from '../../lib/constants'
import { PREP_STATUS_LABEL, summarisePrep } from '../../lib/prep'
import type { PrepComment, PrepItem, PrepType } from '../../lib/types'
import { Avatar, Badge, Button, EmptyState, Input, Panel, SectionTitle, Tabs, TeamPill, useAction } from '../../components/ui'
import { cn, fmtDateTime } from '../../lib/utils'

const STATUS_ICON = {
  'not-started': <Circle className="h-4 w-4 text-ink-500" />,
  'in-progress': <CircleDashed className="h-4 w-4 text-amber-300" />,
  completed: <CheckCircle2 className="h-4 w-4 text-accent" />,
}

export default function PrepOverview() {
  const { id, teams, members } = useDebate()
  const prep = useCollection<PrepItem>(`debates/${id}/prep`, [orderBy('createdAt', 'asc')])
  const comments = useCollection<PrepComment>(`debates/${id}/prepComments`, [orderBy('createdAt', 'asc')])
  const [teamId, setTeamId] = useState<string | 'all'>('all')
  const [type, setType] = useState<PrepType>('argument')
  const visibleTeams = teamId === 'all' ? teams : teams.filter((t) => t.id === teamId)

  const summaries = useMemo(
    () => Object.fromEntries(members.map((m) => [m.id, summarisePrep(prep.data, m.id)])),
    [members, prep.data],
  )

  const assigned = members.filter((m) => m.teamId)
  const done = assigned.filter((m) => summaries[m.id]?.status === 'completed').length

  return (
    <div className="space-y-6">
      <Panel>
        <SectionTitle
          title="Individual accountability"
          subtitle="Each student must submit at least one original argument, one counterargument and one question under their own name."
          action={
            <Badge tone={assigned.length > 0 && done === assigned.length ? 'success' : 'neutral'}>
              {done} / {assigned.length} completed
            </Badge>
          }
        />
        {assigned.length === 0 ? (
          <p className="text-sm text-ink-400">Assign students to teams first (Teams tab).</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wider text-ink-400">
                  <th className="pb-2 font-semibold">Student</th>
                  <th className="pb-2 text-center font-semibold">Argument</th>
                  <th className="pb-2 text-center font-semibold">Counter</th>
                  <th className="pb-2 text-center font-semibold">Question</th>
                  <th className="pb-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-600/50">
                {teams.flatMap((t) =>
                  assigned
                    .filter((m) => m.teamId === t.id)
                    .map((m) => {
                      const s = summaries[m.id]
                      const cell = (n: number) => (n > 0 ? <CheckCircle2 className="mx-auto h-4 w-4 text-accent" /> : <Circle className="mx-auto h-4 w-4 text-ink-600" />)
                      return (
                        <tr key={m.id}>
                          <td className="py-2.5">
                            <div className="flex items-center gap-2.5">
                              <Avatar name={m.name} color={t.color} size={28} />
                              <div>
                                <div className="font-medium text-ink-50">{m.name}</div>
                                <div className="text-[11px]" style={{ color: colorHex(t.color) }}>{t.name}</div>
                              </div>
                            </div>
                          </td>
                          <td className="text-center">{cell(s.args)}</td>
                          <td className="text-center">{cell(s.counters)}</td>
                          <td className="text-center">{cell(s.questions)}</td>
                          <td>
                            <span className="inline-flex items-center gap-1.5 text-ink-200">
                              {STATUS_ICON[s.status]} {PREP_STATUS_LABEL[s.status]}
                            </span>
                          </td>
                        </tr>
                      )
                    }),
                )}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="flex flex-wrap items-center gap-3">
        <Tabs
          value={teamId}
          onChange={setTeamId}
          tabs={[{ value: 'all', label: 'All teams' }, ...teams.map((t) => ({ value: t.id, label: t.name }))]}
        />
        <Tabs value={type} onChange={setType} tabs={(Object.keys(PREP_TYPES) as PrepType[]).map((k) => ({ value: k, label: PREP_TYPES[k].plural }))} />
      </div>

      <div className="grid gap-5" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${visibleTeams.length > 1 ? 320 : 480}px, 1fr))` }}>
        {visibleTeams.map((t) => {
          const items = prep.data.filter((i) => i.teamId === t.id && i.type === type)
          return (
            <div key={t.id} className="space-y-3">
              <div className="flex items-center justify-between">
                <TeamPill name={t.name} color={t.color} />
                <span className="text-xs text-ink-400">{items.length} item{items.length === 1 ? '' : 's'}</span>
              </div>
              {items.length === 0 ? (
                <EmptyState title={`No ${PREP_TYPES[type].plural.toLowerCase()} yet`} />
              ) : (
                items.map((it) => <PrepCard key={it.id} item={it} comments={comments.data.filter((c) => c.itemId === it.id)} />)
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function PrepCard({ item, comments }: { item: { id: string } & PrepItem; comments: ({ id: string } & PrepComment)[] }) {
  const { id: debateId } = useDebate()
  const { user } = useAuth()
  const run = useAction()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const def = PREP_TYPES[item.type]
  return (
    <Panel className="!p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm text-ink-200">
          <span className="font-medium">{item.authorName}</span>
          <span className="text-xs text-ink-400">{fmtDateTime(item.updatedAt)}</span>
        </div>
      </div>
      <dl className="space-y-2">
        {def.fields.map((f) => {
          const v = item.fields[f.key]
          if (!v) return null
          return (
            <div key={f.key}>
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">{f.label}</dt>
              <dd className={cn('whitespace-pre-wrap text-sm text-ink-100', f.key === 'claim' && 'font-semibold text-ink-50')}>
                {f.key === 'url' && /^https?:\/\//.test(v) ? (
                  <a href={v} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all text-sky-300 hover:underline">
                    {v} <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  v
                )}
              </dd>
            </div>
          )
        })}
      </dl>
      {comments.length > 0 && (
        <div className="mt-3 space-y-1.5 border-t border-ink-600/60 pt-3">
          {comments.map((c) => (
            <div key={c.id} className="text-xs">
              <b className="text-ink-200">{c.authorName}:</b> <span className="text-ink-300">{c.text}</span>
            </div>
          ))}
        </div>
      )}
      <div className="mt-3">
        {open ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (!text.trim()) return
              void run(
                () =>
                  addRow(`debates/${debateId}/prepComments`, {
                    itemId: item.id,
                    teamId: item.teamId,
                    authorId: user!.uid,
                    authorName: 'Teacher',
                    text: text.trim().slice(0, 500),
                  }),
                'Comment added',
              ).then(() => {
                setText('')
                setOpen(false)
              })
            }}
          >
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Comment for the team…" autoFocus />
            <Button type="submit" size="sm" variant="primary">
              Send
            </Button>
          </form>
        ) : (
          <button className="inline-flex items-center gap-1.5 text-xs text-ink-300 hover:text-accent" onClick={() => setOpen(true)}>
            <MessageSquarePlus className="h-3.5 w-3.5" /> Comment
          </button>
        )}
      </div>
    </Panel>
  )
}
