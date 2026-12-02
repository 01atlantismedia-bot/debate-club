import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { BarChart3, BookOpen, FileText, HelpCircle, MessageSquareText, Radio, Send, Swords } from 'lucide-react'
import { addRow, orderBy, setRow } from '../../lib/db'
import { DebateProvider, useAuth, useCollection, useDebate, useDocument } from '../../lib/hooks'
import { FALLACY_NAMES, JURY_CATEGORIES, REFLECTION_QUESTIONS, RIVAL_CHALLENGE_KINDS, colorHex } from '../../lib/constants'
import type { Feedback, FallacyResponse, JuryVote, Poll, PublicQuestion, Reflection, Score, TeamReport, Vote } from '../../lib/types'
import { Countdown, TimerRing, StatusDot } from '../../components/Countdown'
import { ResultsReveal, Scoreboard } from '../../components/Scoreboard'
import { CardView, ChallengeView, FallacyView, JuryResultsView, PollView, QuestionView, QuickfireView, VocabView } from '../../components/ToolViews'
import { Badge, Button, FullPageLoader, Input, Notice, Panel, Select, Tabs, TeamPill, Textarea, Toggle, useAction } from '../../components/ui'
import { cn, fmtDateTime, toDate } from '../../lib/utils'
import PrepRoom from './PrepRoom'
import { LAST_KEY } from '../Join'

type Tab = 'live' | 'prepare' | 'scores' | 'reflect' | 'feedback'

export default function StudentShell() {
  const { id, tab } = useParams()
  const { user, loading, isTeacher } = useAuth()
  if (loading) return <FullPageLoader />
  if (!id || !user || isTeacher) return <Navigate to="/" replace />
  return (
    <DebateProvider id={id}>
      <Inner tab={(['live', 'prepare', 'scores', 'reflect', 'feedback'].includes(tab ?? '') ? tab : undefined) as Tab | undefined} />
    </DebateProvider>
  )
}

function Inner({ tab }: { tab?: Tab }) {
  const { id, debate, live, me, myTeam, loading, error } = useDebate()
  const navigate = useNavigate()
  if (loading) return <FullPageLoader label="Entering the arena…" />
  if (error || !debate || !me) {
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <p className="text-ink-200">You have not joined this debate on this device.</p>
        <Link to="/join" className="mt-4 inline-block text-accent hover:underline">Join with a code</Link>
      </div>
    )
  }
  try { localStorage.setItem(LAST_KEY, id) } catch { /* ignore */ }
  const active: Tab = tab ?? (debate.status === 'live' ? 'live' : 'prepare')
  const go = (t: Tab) => navigate(`/d/${id}/${t}`)
  const accent = myTeam ? colorHex(myTeam.color) : '#c6f24e'

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-5">
      <header className="mb-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-accent"><Swords className="h-4 w-4" /> Debate Arena</div>
        <h1 className="mt-1 font-display text-2xl font-bold">{debate.title}</h1>
        <p className="mt-1 text-sm text-ink-300">{debate.motion}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-ink-300">Hi, <b className="text-ink-50">{me.name}</b></span>
          {myTeam ? <TeamPill name={myTeam.name} color={myTeam.color} /> : <Badge tone="warn">Waiting for team assignment</Badge>}
        </div>
        {myTeam?.position && <p className="mt-2 rounded-xl border bg-ink-800/70 p-3 text-sm" style={{ borderColor: `${accent}44` }}><span className="block text-[10px] font-semibold uppercase tracking-widest text-ink-400">Your position</span>{myTeam.position}</p>}
      </header>

      <Tabs className="mb-5" value={active} onChange={go} tabs={[
        { value: 'live', label: <><Radio className="h-4 w-4" />Live</> , badge: debate.status === 'live' ? <span className="h-2 w-2 animate-pulse-soft rounded-full bg-accent" /> : undefined },
        { value: 'prepare', label: <><BookOpen className="h-4 w-4" />Prepare</> },
        { value: 'scores', label: <><BarChart3 className="h-4 w-4" />Scores</> },
        { value: 'reflect', label: <><MessageSquareText className="h-4 w-4" />Reflect</> },
        { value: 'feedback', label: <><FileText className="h-4 w-4" />Feedback</> },
      ]} />

      {!myTeam && <Notice tone="info">Your teacher will place you in a team soon. This page updates automatically.</Notice>}
      {myTeam && active === 'live' && live && <LiveView />}
      {myTeam && active === 'prepare' && <PrepRoom />}
      {active === 'scores' && <ScoresView />}
      {active === 'reflect' && <ReflectionView />}
      {active === 'feedback' && <FeedbackView />}
    </div>
  )
}

/* ---------------- Live ---------------- */
function LiveView() {
  const { debate, live, teams, myTeam } = useDebate()
  if (!debate || !live || !myTeam) return null
  const round = live.roundIndex >= 0 ? debate.rounds[live.roundIndex] : null
  const current = teams.find((t) => t.id === live.currentTeamId)
  const hex = current ? colorHex(current.color) : '#c6f24e'

  return (
    <div className="space-y-5">
      {live.phase === 'lobby' && <Panel className="text-center"><div className="font-display text-xl font-semibold">The debate hasn’t started yet</div><p className="mt-1 text-sm text-ink-300">{debate.description || 'Use the time to prepare with your team.'}</p><p className="mt-1 text-xs text-ink-400">{fmtDateTime(debate.scheduledAt)}</p></Panel>}
      {live.phase === 'finished' && <Panel className="text-center font-display text-xl font-semibold">Debate complete — thank you!</Panel>}
      {round && live.phase === 'round' && (
        <Panel className="space-y-4 text-center" style={{ borderColor: `${hex}55` }}>
          <div className="text-xs font-semibold uppercase tracking-widest text-ink-400">Round {live.roundIndex + 1} of {debate.rounds.length}</div>
          <h2 className="font-display text-2xl font-bold text-accent">{round.name}</h2>
          <p className="text-sm text-ink-200">{round.instructions}</p>
          <div className="flex justify-center"><TimerRing timer={live.timer} accent={hex} size={220}><Countdown timer={live.timer} size="lg" /><StatusDot timer={live.timer} /></TimerRing></div>
          {current && <div className="flex flex-wrap items-center justify-center gap-2"><TeamPill name={current.name} color={current.color} />{live.currentSpeakerName && <b>{live.currentSpeakerName}</b>}</div>}
        </Panel>
      )}

      {live.pressure.status !== 'idle' && live.tool === 'pressure' && <Panel className="text-center"><div className="text-xs uppercase tracking-widest text-ink-400">{live.pressure.label}</div><Countdown timer={live.pressure} size="xl" /></Panel>}
      {live.tool === 'card' && live.card && <Panel><CardView card={live.card} teams={teams} /></Panel>}
      {live.tool === 'question' && live.question && <Panel><QuestionView q={live.question} /></Panel>}
      {live.tool === 'challenge' && live.challenge && <Panel><ChallengeView c={live.challenge} teams={teams} /></Panel>}
      {live.tool === 'vocab' && live.vocab && <Panel><VocabView v={live.vocab} /></Panel>}
      {live.tool === 'quickfire' && live.quickfire && <Panel className="space-y-4"><QuickfireView q={live.quickfire} teams={teams} /><div className="text-center"><Countdown timer={live.pressure} size="lg" /></div></Panel>}
      {live.tool === 'fallacy' && live.fallacy && <Panel className="space-y-4"><FallacyView f={live.fallacy} />{!live.fallacy.reveal && <FallacyAnswer fkey={live.fallacy.key} />}</Panel>}
      {live.tool === 'poll' && live.pollId && <PollSection pollId={live.pollId} />}
      {live.tool === 'scoreboard' && <ScoresView />}
      {live.tool === 'results' && <ResultsView />}
      {(live.tool === 'jury' || live.juryOpen) && !live.juryRevealed && <JuryBallot />}
      {live.juryRevealed && live.juryResults && <Panel><JuryResultsView tally={live.juryResults} teams={teams} /></Panel>}

      {live.roundIndex >= 0 && debate.rounds[live.roundIndex]?.kind === 'exchange' && <ChallengeForm />}
      <AskQuestion />
      <ApprovedQuestions />
    </div>
  )
}

function PollSection({ pollId }: { pollId: string }) {
  const { id, debate } = useDebate()
  const { user } = useAuth()
  const run = useAction()
  const poll = useDocument<Poll>(`debates/${id}/polls/${pollId}`)
  const vote = useDocument<Vote>(`debates/${id}/polls/${pollId}/votes/${user?.uid}`)
  const { me } = useDebate()
  if (!poll.data) return null
  const p = poll.data
  return (
    <Panel className="space-y-4">
      <PollView debateId={id} pollId={pollId} />
      {debate?.audienceVoting && p.status === 'open' && (
        <div className="grid gap-2">
          {p.options.map((o, i) => (
            <Button key={i} variant={vote.data?.optionIndex === i ? 'primary' : 'outline'} onClick={() => run(() => setRow(`debates/${id}/polls/${pollId}/votes/${user!.uid}`, p.anonymous ? { optionIndex: i, name: null, at: Date.now() } : { optionIndex: i, name: me?.name ?? 'Student', at: Date.now() }), 'Vote recorded')}>{o}</Button>
          ))}
          <p className="text-center text-xs text-ink-400">{vote.data ? 'You can change your vote until the poll closes.' : p.anonymous ? 'Your vote is anonymous.' : 'Your name is shown with your vote.'}</p>
        </div>
      )}
    </Panel>
  )
}

function FallacyAnswer({ fkey }: { fkey: string }) {
  const { id, me } = useDebate()
  const { user } = useAuth()
  const run = useAction()
  const ref = `debates/${id}/responses/${fkey}_${user?.uid}`
  const existing = useDocument<FallacyResponse>(ref)
  const [choice, setChoice] = useState('')
  const [text, setText] = useState('')
  return (
    <div className="space-y-3 border-t border-ink-600 pt-4">
      {existing.data && <Notice tone="success">Answer sent: {existing.data.choice}. You can resubmit to change it.</Notice>}
      <Select value={choice} onChange={(e) => setChoice(e.target.value)}><option value="">Which fallacy?</option>{FALLACY_NAMES.map((n) => <option key={n}>{n}</option>)}</Select>
      <Textarea rows={2} placeholder="Explain why (required)" value={text} onChange={(e) => setText(e.target.value)} maxLength={600} />
      <Button variant="primary" disabled={!choice || !text.trim()} icon={<Send className="h-4 w-4" />} onClick={() => run(() => setRow(`debates/${id}/responses/${fkey}_${user!.uid}`, { key: fkey, authorId: user!.uid, authorName: me?.name ?? '', choice, explanation: text.trim(), at: Date.now() }), 'Answer sent')}>Submit answer</Button>
    </div>
  )
}

function JuryBallot() {
  const { id, live, teams, myTeam, me } = useDebate()
  const { user } = useAuth()
  const run = useAction()
  const mine = useDocument<JuryVote>(`debates/${id}/jury/${user?.uid}`)
  const [v, setV] = useState<Record<string, string>>({})
  const options = teams.filter((t) => t.id !== myTeam?.id)
  if (!live?.juryOpen) return live?.tool === 'jury' ? <Panel className="text-center text-sm text-ink-300">Jury voting is closed.</Panel> : null
  const complete = JURY_CATEGORIES.every((c) => v[c.key])
  return (
    <Panel className="space-y-4">
      <h3 className="font-display text-lg font-semibold">Final jury — private ballot</h3>
      <p className="text-xs text-ink-400">You cannot vote for your own team. Judge the arguments, not the people.</p>
      {mine.data && <Notice tone="success">Your ballot is in. You can change it while voting is open.</Notice>}
      {JURY_CATEGORIES.map((c) => (
        <div key={c.key}>
          <span className="label">{c.label}</span>
          <div className="flex flex-wrap gap-2">
            {options.map((t) => <button key={t.id} onClick={() => setV({ ...v, [c.key]: t.id })} className={cn('rounded-xl border px-3 py-2 text-sm font-semibold', v[c.key] === t.id ? 'bg-ink-600' : 'border-ink-600')} style={{ color: colorHex(t.color), borderColor: v[c.key] === t.id ? colorHex(t.color) : undefined }}>{t.name}</button>)}
          </div>
        </div>
      ))}
      <Button variant="primary" disabled={!complete} onClick={() => run(() => setRow(`debates/${id}/jury/${user!.uid}`, { voterTeamId: myTeam!.id, mostConvincing: v.mostConvincing, strongestRebuttal: v.strongestRebuttal, bestEvidence: v.bestEvidence, mostHonest: v.mostHonest, at: Date.now() }), 'Ballot submitted')}>Submit ballot</Button>
      <span className="hidden">{me?.id}</span>
    </Panel>
  )
}

function ChallengeForm() {
  const { id, teams, myTeam, me } = useDebate()
  const { user } = useAuth()
  const run = useAction()
  const [target, setTarget] = useState('')
  const [kind, setKind] = useState(RIVAL_CHALLENGE_KINDS[0])
  const [text, setText] = useState('')
  const others = teams.filter((t) => t.id !== myTeam?.id)
  return (
    <Panel className="space-y-3">
      <h3 className="font-display font-semibold">Challenge another team</h3>
      <div className="grid grid-cols-2 gap-2">
        <Select value={target} onChange={(e) => setTarget(e.target.value)}><option value="">Which team?</option>{others.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
        <Select value={kind} onChange={(e) => setKind(e.target.value)}>{RIVAL_CHALLENGE_KINDS.map((k) => <option key={k}>{k}</option>)}</Select>
      </div>
      <Textarea rows={2} maxLength={400} placeholder="State your challenge clearly…" value={text} onChange={(e) => setText(e.target.value)} />
      <Button variant="primary" disabled={!target || !text.trim()} icon={<Send className="h-4 w-4" />} onClick={() => run(() => addRow(`debates/${id}/rivalChallenges`, { fromTeamId: myTeam!.id, targetTeamId: target, authorId: user!.uid, authorName: me?.name ?? '', kind, text: text.trim(), status: 'pending' }).then(() => setText('')), 'Challenge sent to your teacher')}>Send challenge</Button>
    </Panel>
  )
}

function AskQuestion() {
  const { id, me } = useDebate()
  const { user } = useAuth()
  const run = useAction()
  const [text, setText] = useState('')
  const [anon, setAnon] = useState(false)
  return (
    <Panel className="space-y-3">
      <h3 className="flex items-center gap-2 font-display font-semibold"><HelpCircle className="h-4 w-4 text-sky-300" />Ask a question</h3>
      <Textarea rows={2} maxLength={300} placeholder="Your question for the debaters…" value={text} onChange={(e) => setText(e.target.value)} />
      <Toggle checked={anon} onChange={setAnon} label="Send anonymously" hint="Your teacher can still see who sent it." />
      <Button disabled={!text.trim()} icon={<Send className="h-4 w-4" />} onClick={() => run(() => addRow(`debates/${id}/audienceQuestions`, { text: text.trim(), authorId: user!.uid, authorName: me?.name ?? '', anonymous: anon, status: 'pending' }).then(() => setText('')), 'Sent for approval')}>Submit</Button>
    </Panel>
  )
}

function ApprovedQuestions() {
  const { id } = useDebate()
  const qs = useCollection<PublicQuestion>(`debates/${id}/publicQuestions`, [orderBy('createdAt', 'asc')])
  if (qs.data.length === 0) return null
  return (
    <Panel>
      <h3 className="mb-2 font-display font-semibold">Approved questions</h3>
      <ul className="space-y-2 text-sm">{qs.data.map((q) => <li key={q.id} className={q.status === 'answered' ? 'text-ink-400 line-through' : ''}>{q.text} <span className="text-xs text-ink-400">— {q.authorName}</span></li>)}</ul>
    </Panel>
  )
}

/* ---------------- Scores / results ---------------- */
function ScoresView() {
  const { id, teams, live } = useDebate()
  const scores = useCollection<Score>(live?.scoresVisible ? `debates/${id}/scores` : null, [], String(live?.scoresVisible))
  if (!live?.scoresVisible) return <Notice tone="info">Scores are hidden until your teacher reveals them.</Notice>
  return <Scoreboard teams={teams} scores={scores.data} />
}
function ResultsView() {
  const { id, teams, live } = useDebate()
  const scores = useCollection<Score>(live?.scoresVisible ? `debates/${id}/scores` : null, [], String(live?.scoresVisible))
  return <Panel><ResultsReveal teams={teams} scores={scores.data} stage={false} /></Panel>
}

/* ---------------- Reflection ---------------- */
function ReflectionView() {
  const { id, debate } = useDebate()
  const { user } = useAuth()
  const run = useAction()
  const mine = useDocument<Reflection>(`debates/${id}/reflections/${user?.uid}`)
  const [a, setA] = useState<string[] | null>(null)
  const vals = a ?? [mine.data?.q1 ?? '', mine.data?.q2 ?? '', mine.data?.q3 ?? '', mine.data?.q4 ?? '']
  if (mine.loading) return <FullPageLoader />
  const closed = !!debate?.closed
  return (
    <Panel className="space-y-4">
      <h2 className="font-display text-lg font-semibold">Reflection</h2>
      {closed && <Notice tone="warn">Reflections are closed.</Notice>}
      {mine.data && !closed && <Notice tone="success">Saved. You can edit until your teacher closes the debate.</Notice>}
      {REFLECTION_QUESTIONS.map((q, i) => (
        <div key={q}><span className="label">{i + 1}. {q}</span><Textarea rows={3} disabled={closed} maxLength={1200} value={vals[i]} onChange={(e) => setA(vals.map((x, j) => (j === i ? e.target.value : x)))} /></div>
      ))}
      <Button variant="primary" disabled={closed} onClick={() => run(() => setRow(`debates/${id}/reflections/${user!.uid}`, { q1: vals[0], q2: vals[1], q3: vals[2], q4: vals[3], submittedAt: Date.now() }), 'Reflection saved')}>Save reflection</Button>
    </Panel>
  )
}

/* ---------------- Feedback ---------------- */
function FeedbackView() {
  const { id, live, teams, myTeam } = useDebate()
  const { user } = useAuth()
  const fb = useDocument<Feedback>(live?.resultsPublished ? `debates/${id}/feedback/${user?.uid}` : null)
  const rep = useDocument<TeamReport>(live?.resultsPublished && myTeam ? `debates/${id}/reports/${myTeam.id}` : null)
  if (!live?.resultsPublished) return <Notice tone="info">Feedback and results appear here after your teacher publishes them.</Notice>
  return (
    <div className="space-y-4">
      <Link to={`/report/${id}/me`} target="_blank"><Button variant="primary">Open printable report</Button></Link>
      {teams.length > 0 && <ResultsView />}
      {rep.data && <Panel className="space-y-2"><h3 className="font-display font-semibold">Team report</h3>{(['strongestArgument', 'strongestRebuttal', 'successfulChallenge', 'weaknesses', 'overall'] as const).map((k) => rep.data![k] && <div key={k}><div className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">{k.replace(/([A-Z])/g, ' $1')}</div><p className="text-sm">{rep.data![k]}</p></div>)}</Panel>}
      {fb.data ? <Panel className="space-y-3"><h3 className="font-display font-semibold">Your feedback</h3>{Object.entries(fb.data.areas).map(([k, v]) => (v.comment || v.level) ? <div key={k}><div className="text-xs font-semibold uppercase tracking-wider text-ink-400">{k.replace(/([A-Z])/g, ' $1')} · {['', 'Developing', 'Secure', 'Strong', 'Outstanding'][v.level]}</div><p className="text-sm">{v.comment}</p></div> : null)}{fb.data.overall && <p className="border-t border-ink-600 pt-3 text-sm">{fb.data.overall}</p>}</Panel> : <Notice tone="info">Your individual feedback has not been added yet.</Notice>}
      <span className="hidden">{toDate(null)?.toString()}</span>
      <span className="hidden"><Input readOnly /></span>
    </div>
  )
}
