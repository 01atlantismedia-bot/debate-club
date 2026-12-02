import { useState } from 'react'
import { CheckCircle2, Circle, ExternalLink, Lock, Pencil, Plus, Trash2 } from 'lucide-react'
import { addRow, deleteRow, updateRow, where } from '../../lib/db'
import { useAuth, useCollection, useDebate, useTick } from '../../lib/hooks'
import { PREP_TYPES } from '../../lib/constants'
import { PREP_STATUS_LABEL, summarisePrep } from '../../lib/prep'
import type { PrepComment, PrepItem, PrepType, VocabEntry } from '../../lib/types'
import { fmtDateTime, relativeTime, toDate } from '../../lib/utils'
import { Badge, Button, EmptyState, Field, Input, Panel, Tabs, Textarea, useAction } from '../../components/ui'

export default function PrepRoom() {
  const { id, debate, myTeam, me } = useDebate()
  const { user } = useAuth()
  const now = useTick(30_000)
  const [type, setType] = useState<PrepType>('argument')
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const teamId = myTeam?.id ?? ''
  const items = useCollection<PrepItem>(myTeam ? `debates/${id}/prep` : null, [where('teamId', '==', teamId)], teamId)
  const comments = useCollection<PrepComment>(myTeam ? `debates/${id}/prepComments` : null, [where('teamId', '==', teamId)], teamId)
  const teacherVocab = useCollection<VocabEntry>(`debates/${id}/vocabulary`)
  if (!debate || !myTeam || !me || !user) return null

  const opensAt = toDate(debate.prepOpensAt)
  const open = debate.prepOpen || (opensAt ? opensAt.getTime() <= now : true)
  if (!open) {
    return (
      <Panel className="space-y-2 text-center">
        <Lock className="mx-auto h-8 w-8 text-ink-400" />
        <div className="font-display text-lg font-semibold">The preparation room opens {opensAt ? relativeTime(opensAt, new Date(now)) : 'soon'}</div>
        <p className="text-sm text-ink-300">{opensAt ? fmtDateTime(opensAt) : ''}</p>
      </Panel>
    )
  }

  const s = summarisePrep(items.data, me.id)
  const deadline = toDate(debate.prepDeadline)
  const list = items.data.filter((i) => i.type === type).sort((a, b) => (toDate(a.createdAt)?.getTime() ?? 0) - (toDate(b.createdAt)?.getTime() ?? 0))
  const def = PREP_TYPES[type]

  return (
    <div className="space-y-5">
      <Panel className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold">Your preparation</h2>
          <Badge tone={s.status === 'completed' ? 'success' : s.status === 'in-progress' ? 'warn' : 'neutral'}>{PREP_STATUS_LABEL[s.status]}</Badge>
        </div>
        <ul className="space-y-1.5 text-sm">
          {[['One original argument', s.args], ['One possible counterargument', s.counters], ['One question for another team', s.questions]].map(([l, n]) => (
            <li key={l as string} className="flex items-center gap-2">{(n as number) > 0 ? <CheckCircle2 className="h-4 w-4 text-accent" /> : <Circle className="h-4 w-4 text-ink-500" />}<span className={(n as number) > 0 ? 'text-ink-100' : 'text-ink-300'}>{l}</span></li>
          ))}
        </ul>
        <p className="text-xs text-ink-400">Everything you add is saved under your own name. Teammates can read it but cannot edit it.{deadline && <> Deadline: {fmtDateTime(deadline)}.</>}</p>
      </Panel>

      <Tabs value={type} onChange={(t) => { setType(t); setEditing(null) }} tabs={(Object.keys(PREP_TYPES) as PrepType[]).map((k) => ({ value: k, label: PREP_TYPES[k].plural }))} />
      <p className="text-sm text-ink-300">{def.blurb}</p>

      {type === 'vocab' && teacherVocab.data.length > 0 && (
        <Panel className="space-y-2">
          <h3 className="font-display font-semibold">From your teacher</h3>
          {teacherVocab.data.map((v) => (
            <div key={v.id} className="rounded-xl border border-ink-600 p-3 text-sm"><div className="font-medium text-accent">{v.expression}</div>{v.meaning && <div className="text-ink-300">{v.meaning}</div>}{v.example && <div className="italic text-ink-200">“{v.example}”</div>}</div>
          ))}
        </Panel>
      )}

      {editing ? (
        <ItemForm
          key={editing}
          type={type}
          item={editing === 'new' ? undefined : list.find((i) => i.id === editing)}
          onDone={() => setEditing(null)}
        />
      ) : (
        <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add {def.label.toLowerCase()}</Button>
      )}

      {list.length === 0 && !editing && <EmptyState title={`No ${def.plural.toLowerCase()} yet`} text="Be the first on your team." />}
      <div className="space-y-3">
        {list.map((it) => (
          <ItemCard key={it.id} item={it} mine={it.authorId === user.uid} comments={comments.data.filter((c) => c.itemId === it.id)} onEdit={() => setEditing(it.id)} />
        ))}
      </div>
    </div>
  )
}

function ItemForm({ type, item, onDone }: { type: PrepType; item?: { id: string } & PrepItem; onDone: () => void }) {
  const { id, myTeam, me } = useDebate()
  const { user } = useAuth()
  const run = useAction()
  const def = PREP_TYPES[type]
  const [f, setF] = useState<Record<string, string>>(item?.fields ?? {})
  const required = def.fields.filter((x) => x.required)
  const ok = required.every((r) => f[r.key]?.trim())
  async function save() {
    const fields = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim().slice(0, 1500)]))
    if (item) await updateRow(`debates/${id}/prep/${item.id}`, { fields })
    else
      await addRow(`debates/${id}/prep`, { type, teamId: myTeam!.id, authorId: user!.uid, authorName: me!.name, fields })
    onDone()
  }
  return (
    <Panel className="space-y-3">
      <h3 className="font-display font-semibold">{item ? 'Edit' : 'New'} {def.label.toLowerCase()}</h3>
      {def.fields.map((fld) => (
        <Field key={fld.key} label={fld.label + (fld.required ? ' *' : '')}>
          {fld.long ? <Textarea rows={3} maxLength={1500} placeholder={fld.placeholder} value={f[fld.key] ?? ''} onChange={(e) => setF({ ...f, [fld.key]: e.target.value })} /> : <Input maxLength={500} placeholder={fld.placeholder} value={f[fld.key] ?? ''} onChange={(e) => setF({ ...f, [fld.key]: e.target.value })} />}
        </Field>
      ))}
      <div className="flex gap-2">
        <Button variant="primary" disabled={!ok} onClick={() => run(save, 'Saved')}>Save</Button>
        <Button variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </Panel>
  )
}

function ItemCard({ item, mine, comments, onEdit }: { item: { id: string } & PrepItem; mine: boolean; comments: ({ id: string } & PrepComment)[]; onEdit: () => void }) {
  const { id } = useDebate()
  const run = useAction()
  const [text, setText] = useState('')
  const { user } = useAuth()
  const { me, myTeam } = useDebate()
  const def = PREP_TYPES[item.type]
  return (
    <Panel className="!p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-ink-100">{item.authorName}{mine && <Badge tone="accent" className="ml-2">you</Badge>}</span>
        {mine && (
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" aria-label="Edit" icon={<Pencil className="h-3.5 w-3.5" />} onClick={onEdit} />
            <Button size="sm" variant="ghost" aria-label="Delete" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => confirm('Delete this item?') && run(() => deleteRow(`debates/${id}/prep/${item.id}`))} />
          </div>
        )}
      </div>
      <dl className="space-y-2">
        {def.fields.map((fl) => item.fields[fl.key] ? (
          <div key={fl.key}><dt className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">{fl.label}</dt><dd className="whitespace-pre-wrap text-sm text-ink-100">{fl.key === 'url' && /^https?:\/\//.test(item.fields[fl.key]) ? <a className="inline-flex items-center gap-1 break-all text-sky-300 hover:underline" href={item.fields[fl.key]} target="_blank" rel="noopener noreferrer">{item.fields[fl.key]}<ExternalLink className="h-3 w-3" /></a> : item.fields[fl.key]}</dd></div>
        ) : null)}
      </dl>
      <div className="mt-3 space-y-1.5 border-t border-ink-600/60 pt-3">
        {comments.map((c) => <div key={c.id} className="text-xs"><b className="text-ink-200">{c.authorName}:</b> <span className="text-ink-300">{c.text}</span></div>)}
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; void run(() => addRow(`debates/${id}/prepComments`, { itemId: item.id, teamId: myTeam!.id, authorId: user!.uid, authorName: me!.name, text: text.trim().slice(0, 500) }).then(() => setText(''))) }}>
          <Input className="!py-1.5 !text-xs" placeholder="Comment for your team…" value={text} onChange={(e) => setText(e.target.value)} />
          <Button size="sm" type="submit" variant="outline">Send</Button>
        </form>
      </div>
    </Panel>
  )
}
