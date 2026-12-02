import { Minus, Plus, UserRound } from 'lucide-react'
import { useCollection, useDebate } from '../../lib/hooks'
import { markParticipation } from '../../lib/actions'
import { PARTICIPATION_KINDS, colorHex } from '../../lib/constants'
import type { Participation as P } from '../../lib/types'
import { Avatar, Badge, Button, Notice, Panel, useAction } from '../../components/ui'

export default function Participation() {
  const { id, members, teams } = useDebate()
  const run = useAction()
  const data = useCollection<P>(`debates/${id}/participation`)
  const students = members.filter((m) => m.teamId)
  const total = (m: string) => {
    const p = data.data.find((x) => x.id === m)
    return p ? PARTICIPATION_KINDS.reduce((s, k) => s + (p[k.key] || 0), 0) : 0
  }
  const quiet = students.filter((m) => total(m.id) === 0)

  return (
    <div className="space-y-5">
      <Notice tone="info" title="Participation is not quality">
        These counts show who has had a chance to contribute. They never feed into scores, and a higher number does not mean a better speaker.
      </Notice>
      {quiet.length > 0 && students.length > 0 && (
        <Panel className="border-amber-400/30 !p-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <UserRound className="h-4 w-4 text-amber-300" />
            <span className="text-amber-200">Not yet invited to contribute:</span>
            {quiet.map((m) => <Badge key={m.id} tone="warn">{m.name}</Badge>)}
          </div>
        </Panel>
      )}
      {students.length === 0 && <Notice tone="warn">Assign students to teams first.</Notice>}
      <div className="grid gap-4 md:grid-cols-2">
        {students.map((m) => {
          const t = teams.find((x) => x.id === m.teamId)
          const p = data.data.find((x) => x.id === m.id)
          const n = total(m.id)
          return (
            <Panel key={m.id} className={n === 0 ? 'border-amber-400/30' : ''} style={n > 0 ? { borderColor: `${colorHex(t?.color)}33` } : undefined}>
              <div className="mb-3 flex items-center gap-3">
                <Avatar name={m.name} color={t?.color} />
                <div className="flex-1">
                  <div className="font-medium">{m.name}</div>
                  <div className="text-xs" style={{ color: colorHex(t?.color) }}>{t?.name}</div>
                </div>
                <div className="font-display text-2xl font-bold tabular">{n}</div>
              </div>
              <div className="space-y-1.5">
                {PARTICIPATION_KINDS.map((k) => (
                  <div key={k.key} className="flex items-center gap-2 text-sm">
                    <span className="flex-1 text-ink-200">{k.label}</span>
                    <Button size="sm" variant="ghost" aria-label="Remove one" disabled={!(p?.[k.key])} icon={<Minus className="h-3.5 w-3.5" />} onClick={() => run(() => markParticipation(id, m.id, k.key, -1))} />
                    <span className="w-5 text-center tabular">{p?.[k.key] ?? 0}</span>
                    <Button size="sm" variant="outline" aria-label="Add one" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => run(() => markParticipation(id, m.id, k.key, 1))} />
                  </div>
                ))}
              </div>
            </Panel>
          )
        })}
      </div>
    </div>
  )
}
