import { useState } from 'react'
import { Dices, Plus, Trash2, UserPlus, Wand2 } from 'lucide-react'
import { deleteRow } from '../../lib/db'
import { useDebate } from '../../lib/hooks'
import { addManualMember, assignMany, assignTeam } from '../../lib/actions'
import { colorHex } from '../../lib/constants'
import { distribute, teamSizes } from '../../lib/utils'
import { Avatar, Button, Input, Notice, Panel, SectionTitle, Select, TeamPill, useAction } from '../../components/ui'

const SUGGESTED: Record<number, string> = {
  4: '2 teams of 2',
  5: '2 teams: 2 and 3',
  6: '3 teams of 2',
  7: '2 teams (3 + 4) or 3 teams (2 + 2 + 3)',
}

export default function Teams() {
  const { id, debate, teams, members } = useDebate()
  const run = useAction()
  const [name, setName] = useState('')
  if (!debate) return null

  const n = members.length
  const unassigned = members.filter((m) => !m.teamId)
  const sizes = teamSizes(n, debate.teamCount)

  async function auto(onlyUnassigned: boolean) {
    const pool = onlyUnassigned ? unassigned : members
    if (pool.length === 0) return
    const teamIds = teams.map((t) => t.id)
    // When filling only the unassigned, balance against current team sizes.
    if (onlyUnassigned) {
      const counts: Record<string, number> = Object.fromEntries(teamIds.map((t) => [t, members.filter((m) => m.teamId === t).length]))
      const out: Record<string, string> = {}
      const shuffled = [...pool].sort(() => Math.random() - 0.5)
      for (const m of shuffled) {
        const target = teamIds.reduce((a, b) => (counts[b] < counts[a] ? b : a))
        out[m.id] = target
        counts[target]++
      }
      await run(() => assignMany(id, out), 'Unassigned students distributed')
    } else {
      await run(() => assignMany(id, distribute(pool.map((m) => m.id), teamIds)), 'Teams shuffled')
    }
  }

  return (
    <div className="space-y-6">
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold">Team assignment</h2>
            <p className="text-sm text-ink-300">
              {n} student{n === 1 ? '' : 's'} · {debate.teamCount} teams
              {n >= 4 && n <= 7 && <> · suggested: {SUGGESTED[n]}</>}
              {n > 0 && <> · balanced split: {sizes.join(' / ')}</>}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon={<Wand2 className="h-4 w-4" />} disabled={unassigned.length === 0} onClick={() => void auto(true)}>
              Auto-assign unassigned
            </Button>
            <Button variant="outline" icon={<Dices className="h-4 w-4" />} disabled={n === 0} onClick={() => void auto(false)}>
              Shuffle everyone
            </Button>
            <Button variant="ghost" disabled={n === 0} onClick={() => run(() => assignMany(id, Object.fromEntries(members.map((m) => [m.id, null]))), 'All unassigned')}>
              Clear
            </Button>
          </div>
        </div>
        {n > 0 && (n < 4 || n > 7) && <div className="mt-3"><Notice tone="info">The club format is designed for 4–7 students, but any size works.</Notice></div>}
      </Panel>

      <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(260px, 1fr))` }}>
        {teams.map((t) => {
          const hex = colorHex(t.color)
          const mine = members.filter((m) => m.teamId === t.id)
          return (
            <div key={t.id} className="rounded-2xl border bg-ink-800/80 p-5" style={{ borderColor: `${hex}55` }}>
              <TeamPill name={t.name} color={t.color} />
              <div className="mt-3 text-sm font-medium text-ink-100">{t.position || <span className="text-ink-400">No position set — add it in Settings</span>}</div>
              <div className="mt-1 text-xs text-ink-400">{mine.length} member{mine.length === 1 ? '' : 's'}</div>
              <ul className="mt-4 space-y-2">
                {mine.length === 0 && <li className="text-sm text-ink-400">No members yet.</li>}
                {mine.map((m) => (
                  <li key={m.id} className="flex items-center gap-3">
                    <Avatar name={m.name} color={t.color} size={32} />
                    <span className="flex-1 truncate text-sm text-ink-50">{m.name}</span>
                    <button className="text-xs text-ink-400 hover:text-ink-100" onClick={() => run(() => assignTeam(id, m.id, null))}>
                      remove
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>

      <Panel>
        <SectionTitle
          title="Students"
          subtitle="Assign each student with the dropdown. Add students who will not use a device (they can still be scored and tracked)."
        />
        <form
          className="mb-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            void run(() => addManualMember(id, name), 'Student added').then(() => setName(''))
          }}
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Add a student by name" maxLength={40} />
          <Button type="submit" variant="outline" icon={<UserPlus className="h-4 w-4" />}>
            Add
          </Button>
        </form>
        {members.length === 0 ? (
          <p className="rounded-xl border border-dashed border-ink-600 p-5 text-center text-sm text-ink-400">
            No students yet. They appear here as soon as they join with the invitation code, or add them manually above.
          </p>
        ) : (
          <ul className="divide-y divide-ink-600/60">
            {members.map((m) => {
              const t = teams.find((x) => x.id === m.teamId)
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
                  <Avatar name={m.name} color={t?.color} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-ink-50">{m.name}</div>
                    <div className="text-xs text-ink-400">{m.manual ? 'Added by you' : 'Joined with code'}</div>
                  </div>
                  <Select className="!w-44" value={m.teamId ?? ''} onChange={(e) => void run(() => assignTeam(id, m.id, e.target.value || null))}>
                    <option value="">Unassigned</option>
                    {teams.map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {tm.name}
                      </option>
                    ))}
                  </Select>
                  <button
                    aria-label={`Remove ${m.name}`}
                    className="rounded-lg p-2 text-ink-400 hover:bg-ink-700 hover:text-rose-300"
                    onClick={() => {
                      if (confirm(`Remove ${m.name} from this debate?`)) void run(() => deleteRow(`debates/${id}/members/${m.id}`), 'Student removed')
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <div className="mt-4 flex items-center gap-2 text-xs text-ink-400">
          <Plus className="h-3.5 w-3.5" /> Team names, colours and positions are edited in Settings.
        </div>
      </Panel>
    </div>
  )
}
