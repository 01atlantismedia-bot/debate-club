import { useMemo, useState } from 'react'
import { Check, Dices, Eye, EyeOff, Plus, Trash2, X } from 'lucide-react'
import { addRow, deleteRow, getRows, orderBy, serverTimestamp, setRow, updateRow } from '../../lib/db'
import { useCollection, useDebate, useServerNow } from '../../lib/hooks'
import { setLive } from '../../lib/actions'
import { CARD_CATEGORIES, FALLACY_NAMES, JURY_CATEGORIES, RIVAL_CHALLENGE_KINDS } from '../../lib/constants'
import { configureTimer, startTimer } from '../../lib/timer'
import type { AudienceQuestion, ChallengeCard, FallacyItem, FallacyResponse, JuryTally, JuryVote, Poll, QuickfireQ, RivalChallenge, VocabEntry } from '../../lib/types'
import { rid, shuffle } from '../../lib/utils'
import { Countdown, StatusDot, TimerControls } from '../../components/Countdown'
import { CardView, PollView, QuestionView } from '../../components/ToolViews'
import { Badge, Button, EmptyState, Field, Input, Notice, Panel, Select, Tabs, TeamPill, Textarea, Toggle, useAction } from '../../components/ui'

type Tool = 'cards' | 'poll' | 'questions' | 'challenges' | 'pressure' | 'vocab' | 'fallacy' | 'quickfire' | 'jury'

export default function LiveTools() {
  const [tool, setTool] = useState<Tool>('cards')
  return (
    <div className="space-y-5">
      <Tabs
        value={tool}
        onChange={setTool}
        tabs={[
          { value: 'cards', label: 'Challenge cards' },
          { value: 'poll', label: 'Polls' },
          { value: 'questions', label: 'Audience Q&A' },
          { value: 'challenges', label: 'Team challenges' },
          { value: 'pressure', label: 'Pressure timer' },
          { value: 'vocab', label: 'Vocabulary' },
          { value: 'fallacy', label: 'Spot the fallacy' },
          { value: 'quickfire', label: 'Quick-fire' },
          { value: 'jury', label: 'Final jury' },
        ]}
      />
      {tool === 'cards' && <Cards />}
      {tool === 'poll' && <Polls />}
      {tool === 'questions' && <Questions />}
      {tool === 'challenges' && <Challenges />}
      {tool === 'pressure' && <Pressure />}
      {tool === 'vocab' && <Vocab />}
      {tool === 'fallacy' && <Fallacy />}
      {tool === 'quickfire' && <Quickfire />}
      {tool === 'jury' && <Jury />}
    </div>
  )
}

function onStage(label: string) {
  return <Badge tone="accent">● {label} on stage</Badge>
}

/* ---------------- Cards ---------------- */
function Cards() {
  const { id, live, debate, teams } = useDebate()
  const run = useAction()
  const cards = useCollection<ChallengeCard>(`debates/${id}/cards`)
  const log = useCollection<{ title: string; teamName: string; at: number }>(`debates/${id}/challengeLog`, [orderBy('at', 'desc')])
  const [cat, setCat] = useState('all')
  const [team, setTeam] = useState('')
  const [form, setForm] = useState({ title: '', text: '', category: 'Creativity', seconds: 60 })
  const serverNow = useServerNow()
  const pool = cards.data.filter((c) => c.enabled && (cat === 'all' || c.category === cat))

  async function reveal(c: ChallengeCard & { id: string }) {
    const key = rid()
    await setLive(id, {
      tool: 'card',
      card: { key, title: c.title, text: c.text, category: c.category, seconds: c.seconds, teamId: team || null },
    })
    await addRow(`debates/${id}/challengeLog`, { title: c.title, teamName: teams.find((t) => t.id === team)?.name ?? 'Everyone', at: Date.now() })
  }
  if (!debate?.challengeCards) return <Notice tone="warn">Challenge cards are disabled in the debate settings.</Notice>
  return (
    <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-4">
        <Panel className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Select className="!w-44" value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="all">All categories</option>
              {CARD_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
            <Select className="!w-48" value={team} onChange={(e) => setTeam(e.target.value)}>
              <option value="">Card for everyone</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  For {t.name}
                </option>
              ))}
            </Select>
            <Button variant="primary" icon={<Dices className="h-4 w-4" />} disabled={pool.length === 0} onClick={() => run(() => reveal(shuffle(pool)[0]))}>
              Reveal random card
            </Button>
            {live?.tool === 'card' && onStage('Card')}
          </div>
          {live?.card && live.tool === 'card' && (
            <div className="space-y-3">
              <CardView card={live.card} teams={teams} />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => run(() => setLive(id, { timer: startTimer(configureTimer(live.card!.seconds * 1000, live.card!.title), serverNow()) }))}>
                  Start {live.card.seconds}s answer timer
                </Button>
                <Button size="sm" variant="ghost" onClick={() => run(() => setLive(id, { tool: 'none' }))}>
                  Hide card
                </Button>
              </div>
            </div>
          )}
        </Panel>
        <div className="grid gap-2 sm:grid-cols-2">
          {cards.data.map((c) => (
            <div key={c.id} className={`rounded-xl border p-3 ${c.enabled ? 'border-ink-600' : 'border-ink-700 opacity-50'}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="font-display font-semibold">{c.title}</div>
                <Badge>{c.category}</Badge>
              </div>
              <p className="mt-1 text-xs text-ink-300">{c.text}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Button size="sm" variant="outline" disabled={!c.enabled} onClick={() => run(() => reveal(c))}>
                  Reveal
                </Button>
                <Button size="sm" variant="ghost" onClick={() => run(() => updateRow(`debates/${id}/cards/${c.id}`, { enabled: !c.enabled }))}>
                  {c.enabled ? 'Disable' : 'Enable'}
                </Button>
                {c.custom && (
                  <Button size="sm" variant="ghost" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => run(() => deleteRow(`debates/${id}/cards/${c.id}`))} aria-label="Delete" />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-4">
        <Panel className="space-y-3">
          <h3 className="font-display font-semibold">Custom card</h3>
          <Input placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Textarea placeholder="What must the team do?" value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CARD_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
            <Input type="number" min={10} value={form.seconds} onChange={(e) => setForm({ ...form, seconds: Number(e.target.value) || 60 })} />
          </div>
          <Button
            icon={<Plus className="h-4 w-4" />}
            disabled={!form.title.trim() || !form.text.trim()}
            onClick={() => run(() => addRow(`debates/${id}/cards`, { ...form, enabled: true, custom: true }).then(() => setForm({ ...form, title: '', text: '' })), 'Card added')}
          >
            Add card
          </Button>
        </Panel>
        <Panel>
          <h3 className="mb-2 font-display font-semibold">History</h3>
          {log.data.length === 0 ? <p className="text-sm text-ink-400">No cards revealed yet.</p> : (
            <ul className="space-y-1.5 text-sm">
              {log.data.map((l) => (
                <li key={l.id} className="flex justify-between gap-2">
                  <span>{l.title}</span>
                  <span className="text-ink-400">{l.teamName}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  )
}

/* ---------------- Polls ---------------- */
function Polls() {
  const { id, live, debate } = useDebate()
  const run = useAction()
  const polls = useCollection<Poll>(`debates/${id}/polls`, [orderBy('createdAt', 'desc')])
  const [q, setQ] = useState('')
  const [type, setType] = useState<'yesno' | 'choice'>('yesno')
  const [opts, setOpts] = useState(['', '', ''])
  const [anon, setAnon] = useState(true)
  const [hide, setHide] = useState(false)
  if (!debate?.audienceVoting) return <Notice tone="warn">Audience voting is disabled in the debate settings.</Notice>

  async function launch() {
    const options = type === 'yesno' ? ['Yes', 'No'] : opts.map((o) => o.trim()).filter(Boolean)
    if (!q.trim() || options.length < 2) throw new Error('Add a question and at least two options.')
    const ref = await addRow(`debates/${id}/polls`, {
      question: q.trim(), type, options, anonymous: anon, status: 'open', showResults: !hide,
      counts: options.map(() => 0), total: 0,
    })
    await setLive(id, { tool: 'poll', pollId: ref.id })
    setQ('')
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
      <Panel className="space-y-3">
        <h3 className="font-display font-semibold">New poll</h3>
        <Textarea rows={2} placeholder="Has Team B successfully challenged Team A's strongest argument?" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={type} onChange={(e) => setType(e.target.value as 'yesno' | 'choice')}>
          <option value="yesno">Yes / No</option>
          <option value="choice">Multiple choice</option>
        </Select>
        {type === 'choice' && opts.map((o, i) => <Input key={i} placeholder={`Option ${i + 1}`} value={o} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? e.target.value : x)))} />)}
        {type === 'choice' && opts.length < 6 && <Button size="sm" variant="ghost" onClick={() => setOpts([...opts, ''])}>+ option</Button>}
        <Toggle checked={anon} onChange={setAnon} label="Anonymous" hint="Off: names are shown beside each answer (teacher and stage)." />
        <Toggle checked={hide} onChange={setHide} label="Hide results while voting" />
        <Button variant="primary" onClick={() => run(launch, 'Poll launched')}>Launch poll</Button>
      </Panel>
      <div className="space-y-3">
        {polls.data.length === 0 && <EmptyState title="No polls yet" />}
        {polls.data.map((p) => (
          <Panel key={p.id} className="!p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-medium">{p.question}</div>
                <div className="text-xs text-ink-400">{p.total} votes · {p.anonymous ? 'anonymous' : 'named'} · {p.status}</div>
              </div>
              {live?.pollId === p.id && live.tool === 'poll' && onStage('Poll')}
            </div>
            <div className="mt-2 space-y-1 text-sm">
              {p.options.map((o, i) => (
                <div key={i} className="flex justify-between"><span>{o}</span><span className="tabular text-ink-300">{p.counts?.[i] ?? 0}</span></div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => run(() => setLive(id, { tool: 'poll', pollId: p.id }))}>Show on stage</Button>
              {p.status === 'open' ? (
                <Button size="sm" variant="outline" onClick={() => run(() => updateRow(`debates/${id}/polls/${p.id}`, { status: 'closed', showResults: true }))}>Close & reveal</Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => run(() => updateRow(`debates/${id}/polls/${p.id}`, { status: 'open' }))}>Reopen</Button>
              )}
              <Button size="sm" variant="ghost" icon={p.showResults ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />} onClick={() => run(() => updateRow(`debates/${id}/polls/${p.id}`, { showResults: !p.showResults }))}>
                {p.showResults ? 'Hide' : 'Show'} results
              </Button>
            </div>
            {live?.pollId === p.id && live.tool === 'poll' && <div className="mt-4"><PollView debateId={id} pollId={p.id} showNames /></div>}
          </Panel>
        ))}
      </div>
    </div>
  )
}

/* ---------------- Audience questions ---------------- */
function Questions() {
  const { id, live } = useDebate()
  const run = useAction()
  const qs = useCollection<AudienceQuestion>(`debates/${id}/audienceQuestions`, [orderBy('createdAt', 'asc')])
  const author = (q: AudienceQuestion) => (q.anonymous ? 'Anonymous' : q.authorName)
  const approve = (q: AudienceQuestion & { id: string }) =>
    Promise.all([
      updateRow(`debates/${id}/audienceQuestions/${q.id}`, { status: 'approved' }),
      setRow(`debates/${id}/publicQuestions/${q.id}`, { text: q.text, authorName: author(q), status: 'approved', createdAt: serverTimestamp() }),
    ])
  const setStatus = (q: { id: string }, status: 'answered' | 'rejected' | 'pending') =>
    Promise.all([
      updateRow(`debates/${id}/audienceQuestions/${q.id}`, { status }),
      status === 'answered'
        ? updateRow(`debates/${id}/publicQuestions/${q.id}`, { status: 'answered' })
        : deleteRow(`debates/${id}/publicQuestions/${q.id}`).catch(() => undefined),
    ])
  const groups: { title: string; items: typeof qs.data }[] = [
    { title: 'Pending approval', items: qs.data.filter((q) => q.status === 'pending') },
    { title: 'Approved', items: qs.data.filter((q) => q.status === 'approved') },
    { title: 'Answered', items: qs.data.filter((q) => q.status === 'answered') },
  ]
  return (
    <div className="space-y-5">
      <Notice tone="info">Nothing reaches students or the stage until you approve it. Anonymous questions hide the author from everyone except you.</Notice>
      {groups.map((g) => (
        <Panel key={g.title}>
          <h3 className="mb-3 font-display font-semibold">{g.title} <span className="text-ink-400">({g.items.length})</span></h3>
          {g.items.length === 0 ? <p className="text-sm text-ink-400">None.</p> : (
            <ul className="space-y-2">
              {g.items.map((q) => (
                <li key={q.id} className="rounded-xl border border-ink-600 p-3">
                  <div className="text-sm text-ink-50">{q.text}</div>
                  <div className="mt-1 text-xs text-ink-400">{q.anonymous ? `Anonymous (sent by ${q.authorName})` : q.authorName}</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {q.status === 'pending' && (
                      <>
                        <Button size="sm" variant="primary" icon={<Check className="h-3.5 w-3.5" />} onClick={() => run(() => approve(q))}>Approve</Button>
                        <Button size="sm" variant="danger" icon={<X className="h-3.5 w-3.5" />} onClick={() => run(() => setStatus(q, 'rejected'))}>Reject</Button>
                      </>
                    )}
                    {q.status !== 'pending' && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => run(() => setLive(id, { tool: 'question', question: { key: rid(), text: q.text, authorName: author(q) } }))}>Show on stage</Button>
                        {q.status === 'approved' && <Button size="sm" variant="outline" onClick={() => run(() => setStatus(q, 'answered'))}>Mark answered</Button>}
                        <Button size="sm" variant="ghost" onClick={() => run(() => setStatus(q, 'pending'))}>Unapprove</Button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ))}
      {live?.tool === 'question' && live.question && <Panel><QuestionView q={live.question} /><div className="mt-4 text-center"><Button size="sm" variant="ghost" onClick={() => run(() => setLive(id, { tool: 'none' }))}>Hide from stage</Button></div></Panel>}
    </div>
  )
}

/* ---------------- Round 2 team challenges ---------------- */
function Challenges() {
  const { id, teams, live } = useDebate()
  const run = useAction()
  const items = useCollection<RivalChallenge>(`debates/${id}/rivalChallenges`, [orderBy('createdAt', 'desc')])
  return (
    <div className="space-y-3">
      <Notice tone="info">Students from other teams submit these during Argument Exchange ({RIVAL_CHALLENGE_KINDS.join(', ').toLowerCase()}). Choose which ones to display.</Notice>
      {items.data.length === 0 && <EmptyState title="No challenges submitted yet" />}
      {items.data.filter((c) => c.status !== 'dismissed').map((c) => {
        const from = teams.find((t) => t.id === c.fromTeamId)
        const to = teams.find((t) => t.id === c.targetTeamId)
        return (
          <Panel key={c.id} className="!p-4">
            <div className="flex flex-wrap items-center gap-2">
              {from && <TeamPill size="sm" name={from.name} color={from.color} />}<span className="text-xs text-ink-400">challenges</span>{to && <TeamPill size="sm" name={to.name} color={to.color} />}
              <Badge tone="warn">{c.kind}</Badge>
              {c.status === 'shown' && <Badge tone="success">shown</Badge>}
            </div>
            <p className="mt-2 text-sm">“{c.text}” <span className="text-xs text-ink-400">— {c.authorName}</span></p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="primary" onClick={() => run(async () => { await setLive(id, { tool: 'challenge', challenge: { key: rid(), kindLabel: c.kind, text: c.text, fromTeamId: c.fromTeamId, targetTeamId: c.targetTeamId, authorName: c.authorName } }); await updateRow(`debates/${id}/rivalChallenges/${c.id}`, { status: 'shown' }) })}>Show on stage</Button>
              <Button size="sm" variant="ghost" onClick={() => run(() => updateRow(`debates/${id}/rivalChallenges/${c.id}`, { status: 'dismissed' }))}>Dismiss</Button>
            </div>
          </Panel>
        )
      })}
      {live?.tool === 'challenge' && <Button size="sm" variant="outline" onClick={() => run(() => setLive(id, { tool: 'none' }))}>Hide from stage</Button>}
    </div>
  )
}

/* ---------------- Pressure timer ---------------- */
function Pressure() {
  const { id, live } = useDebate()
  const run = useAction()
  if (!live) return null
  return (
    <Panel className="space-y-5">
      <div className="flex items-center gap-4">
        <Countdown timer={live.pressure} size="xl" />
        <div><StatusDot timer={live.pressure} />{live.tool === 'pressure' && <div className="mt-1">{onStage('Timer')}</div>}</div>
      </div>
      <TimerControls timer={live.pressure} onChange={(t) => run(() => setLive(id, { pressure: { ...t, label: live.pressure.label || 'Speaking pressure' }, tool: 'pressure' }))} presets={[15, 30, 60, 90]} />
      <Button size="sm" variant="ghost" onClick={() => run(() => setLive(id, { tool: 'none' }))}>Hide from stage</Button>
    </Panel>
  )
}

/* ---------------- Vocabulary ---------------- */
function Vocab() {
  const { id, live } = useDebate()
  const run = useAction()
  const v = useCollection<VocabEntry>(`debates/${id}/vocabulary`)
  const [f, setF] = useState({ expression: '', meaning: '', example: '', challenge: '' })
  return (
    <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
      <div className="space-y-2">
        <Notice tone="info">Award points for natural, accurate use, not for the most complicated phrase. Log it in the Participation tab.</Notice>
        {v.data.map((e) => (
          <div key={e.id} className="rounded-xl border border-ink-600 p-3">
            <div className="font-medium">{e.expression}</div>
            <div className="text-xs text-ink-300">{e.meaning}</div>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant={live?.tool === 'vocab' && live.vocab?.expression === e.expression ? 'primary' : 'outline'} onClick={() => run(() => setLive(id, { tool: 'vocab', vocab: { key: rid(), expression: e.expression, meaning: e.meaning, example: e.example, challenge: e.challenge } }))}>Show on stage</Button>
              <Button size="sm" variant="ghost" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => run(() => deleteRow(`debates/${id}/vocabulary/${e.id}`))} aria-label="Delete" />
            </div>
          </div>
        ))}
        {live?.tool === 'vocab' && <Button size="sm" variant="ghost" onClick={() => run(() => setLive(id, { tool: 'none' }))}>Hide from stage</Button>}
      </div>
      <Panel className="space-y-3">
        <h3 className="font-display font-semibold">Add expression</h3>
        <Input placeholder="Expression" value={f.expression} onChange={(e) => setF({ ...f, expression: e.target.value })} />
        <Input placeholder="Meaning" value={f.meaning} onChange={(e) => setF({ ...f, meaning: e.target.value })} />
        <Input placeholder="Example" value={f.example} onChange={(e) => setF({ ...f, example: e.target.value })} />
        <Input placeholder="Usage challenge (optional)" value={f.challenge} onChange={(e) => setF({ ...f, challenge: e.target.value })} />
        <Button disabled={!f.expression.trim()} icon={<Plus className="h-4 w-4" />} onClick={() => run(() => addRow(`debates/${id}/vocabulary`, { ...f, createdAt: serverTimestamp() }).then(() => setF({ expression: '', meaning: '', example: '', challenge: '' })), 'Added')}>Add</Button>
      </Panel>
    </div>
  )
}

/* ---------------- Fallacy ---------------- */
function Fallacy() {
  const { id, live, members } = useDebate()
  const run = useAction()
  const items = useCollection<FallacyItem>(`debates/${id}/fallacies`)
  const [filter, setFilter] = useState('all')
  const [f, setF] = useState({ fallacy: FALLACY_NAMES[0] as string, argument: '', explanation: '' })
  const shown = live?.fallacy
  const responses = useCollection<FallacyResponse>(shown ? `debates/${id}/responses` : null, [], shown?.key ?? '')
  const mine = responses.data.filter((r) => r.key === shown?.key)
  const current = items.data.find((i) => i.argument === shown?.argument)
  const list = items.data.filter((i) => filter === 'all' || i.fallacy === filter)
  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      <div className="space-y-3">
        {shown && (
          <Panel className="space-y-3 border-amber-400/30">
            <div className="text-sm font-medium">“{shown.argument}”</div>
            {current && <div className="rounded-xl bg-ink-850 p-3 text-sm"><b className="text-amber-300">Answer: {current.fallacy}.</b> <span className="text-ink-200">{current.explanation}</span></div>}
            <div className="flex gap-2">
              <Button size="sm" variant="primary" disabled={!current || !!shown.reveal} onClick={() => current && run(() => setLive(id, { fallacy: { ...shown, reveal: { name: current.fallacy, explanation: current.explanation } } }))}>Reveal on stage</Button>
              <Button size="sm" variant="ghost" onClick={() => run(() => setLive(id, { tool: 'none', fallacy: null }))}>Hide</Button>
            </div>
            <div>
              <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-ink-400">Student answers ({mine.length}/{members.filter((m) => m.teamId).length})</div>
              {mine.map((r) => (
                <div key={r.id} className="border-t border-ink-600/50 py-1.5 text-sm"><b>{r.authorName}</b> — <span className={current && r.choice === current.fallacy ? 'text-accent' : 'text-ink-200'}>{r.choice}</span>: <span className="text-ink-300">{r.explanation || '(no explanation)'}</span></div>
              ))}
            </div>
          </Panel>
        )}
        <Select className="!w-52" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All fallacies</option>
          {FALLACY_NAMES.map((n) => <option key={n}>{n}</option>)}
        </Select>
        {list.map((i) => (
          <div key={i.id} className="rounded-xl border border-ink-600 p-3">
            <Badge tone="warn">{i.fallacy}</Badge>
            <p className="mt-1.5 text-sm">{i.argument}</p>
            <p className="mt-1 text-xs text-ink-400">Teacher note: {i.explanation}</p>
            <Button className="mt-2" size="sm" variant="outline" onClick={() => run(() => setLive(id, { tool: 'fallacy', fallacy: { key: rid(), argument: i.argument, reveal: null } }))}>Show on stage</Button>
          </div>
        ))}
      </div>
      <Panel className="space-y-3 self-start">
        <h3 className="font-display font-semibold">Add your own</h3>
        <Select value={f.fallacy} onChange={(e) => setF({ ...f, fallacy: e.target.value })}>{FALLACY_NAMES.map((n) => <option key={n}>{n}</option>)}</Select>
        <Textarea placeholder="The flawed argument" value={f.argument} onChange={(e) => setF({ ...f, argument: e.target.value })} />
        <Textarea placeholder="Why it is flawed" value={f.explanation} onChange={(e) => setF({ ...f, explanation: e.target.value })} />
        <Button disabled={!f.argument.trim()} onClick={() => run(() => addRow(`debates/${id}/fallacies`, { ...f }).then(() => setF({ ...f, argument: '', explanation: '' })), 'Added')}>Add</Button>
      </Panel>
    </div>
  )
}

/* ---------------- Quick-fire ---------------- */
function Quickfire() {
  const { id, live, members, teams } = useDebate()
  const run = useAction()
  const serverNow = useServerNow()
  const qs = useCollection<QuickfireQ>(`debates/${id}/quickfire`)
  const [custom, setCustom] = useState('')
  const [student, setStudent] = useState('')
  const [secs, setSecs] = useState(30)
  const [idx, setIdx] = useState(0)
  const list = useMemo(() => qs.data, [qs.data])
  async function show(text: string) {
    const m = members.find((x) => x.id === student)
    await setLive(id, {
      tool: 'quickfire',
      quickfire: { key: rid(), question: text, studentId: m?.id ?? null, studentName: m?.name ?? null, teamId: m?.teamId ?? null },
      pressure: startTimer({ ...configureTimer(secs * 1000, 'Quick-fire') }, serverNow()),
    })
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
      <div className="space-y-2">
        {list.map((q, i) => (
          <div key={q.id} className="flex items-center gap-3 rounded-xl border border-ink-600 p-3">
            <span className="flex-1 text-sm">{q.text}</span>
            <Button size="sm" variant="outline" onClick={() => { setIdx(i); void run(() => show(q.text)) }}>Ask</Button>
            <Button size="sm" variant="ghost" icon={<Trash2 className="h-3.5 w-3.5" />} aria-label="Delete" onClick={() => run(() => deleteRow(`debates/${id}/quickfire/${q.id}`))} />
          </div>
        ))}
      </div>
      <div className="space-y-4 self-start">
        <Panel className="space-y-3">
          <Field label="Student on the spot">
            <Select value={student} onChange={(e) => setStudent(e.target.value)}>
              <option value="">Anyone</option>
              {members.filter((m) => m.teamId).map((m) => <option key={m.id} value={m.id}>{m.name} ({teams.find((t) => t.id === m.teamId)?.name})</option>)}
            </Select>
          </Field>
          <Field label="Seconds"><Input type="number" min={5} value={secs} onChange={(e) => setSecs(Number(e.target.value) || 30)} /></Field>
          <div className="flex gap-2">
            <Button size="sm" variant="primary" disabled={list.length === 0} onClick={() => { const n = (idx + 1) % list.length; setIdx(n); void run(() => show(list[n].text)) }}>Next question</Button>
            <Button size="sm" variant="ghost" onClick={() => run(() => setLive(id, { tool: 'none' }))}>Hide</Button>
          </div>
          {live?.tool === 'quickfire' && <><Countdown timer={live.pressure} size="lg" /><TimerControls compact timer={live.pressure} onChange={(t) => run(() => setLive(id, { pressure: t }))} /></>}
        </Panel>
        <Panel className="space-y-2">
          <Textarea rows={2} placeholder="Add a question" value={custom} onChange={(e) => setCustom(e.target.value)} />
          <Button size="sm" disabled={!custom.trim()} onClick={() => run(() => addRow(`debates/${id}/quickfire`, { text: custom.trim() }).then(() => setCustom('')))}>Add</Button>
        </Panel>
      </div>
    </div>
  )
}

/* ---------------- Jury ---------------- */
function Jury() {
  const { id, live, teams, members } = useDebate()
  const run = useAction()
  const ballots = useCollection<JuryVote>(`debates/${id}/jury`)
  if (!live) return null
  async function reveal() {
    const all = await getRows<JuryVote>(`debates/${id}/jury`)
    const tally: JuryTally = {}
    JURY_CATEGORIES.forEach((c) => (tally[c.key] = Object.fromEntries(teams.map((t) => [t.id, 0]))))
    all.forEach((v) => {
      JURY_CATEGORIES.forEach((c) => {
        const t = v[c.key]
        if (tally[c.key][t] !== undefined) tally[c.key][t]++
      })
    })
    await setLive(id, { juryOpen: false, juryRevealed: true, juryResults: tally, tool: 'jury' })
  }
  const voters = members.filter((m) => m.teamId && m.uid)
  return (
    <Panel className="space-y-4">
      <p className="text-sm text-ink-200">Ballots are private: students cannot vote for their own team (enforced by the security rules). Jury results are informational — they never change team scores automatically.</p>
      <div className="font-display text-4xl font-bold tabular">{ballots.data.length}<span className="text-xl text-ink-400"> / {voters.length} ballots</span></div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" disabled={live.juryOpen} onClick={() => run(() => setLive(id, { juryOpen: true, juryRevealed: false, juryResults: null, tool: 'jury' }), 'Voting open')}>Open voting</Button>
        <Button variant="outline" disabled={!live.juryOpen} onClick={() => run(() => setLive(id, { juryOpen: false }), 'Voting closed')}>Close voting</Button>
        <Button variant="outline" disabled={ballots.data.length === 0} onClick={() => run(reveal, 'Results revealed')}>Reveal results on stage</Button>
        <Button variant="ghost" onClick={() => run(() => setLive(id, { tool: 'none' }))}>Hide</Button>
      </div>
      <div className="text-xs text-ink-400">Status: {live.juryOpen ? 'open' : 'closed'}{live.juryRevealed ? ' · revealed' : ''}</div>
    </Panel>
  )
}
