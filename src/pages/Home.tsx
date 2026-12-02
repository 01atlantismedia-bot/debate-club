import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, GraduationCap, MessagesSquare, Swords, Timer, Trophy } from 'lucide-react'
import { fmtCode, normCode } from '../lib/utils'
import { Button, Input } from '../components/ui'
import { LAST_KEY } from './Join'

export default function Home() {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const last = localStorage.getItem(LAST_KEY)

  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-5 py-8">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-display text-lg font-bold">
          <Swords className="h-6 w-6 text-accent" /> Debate Arena
        </div>
        <Link to="/teacher/login" className="inline-flex items-center gap-2 rounded-xl border border-ink-500 px-4 py-2 text-sm font-semibold text-ink-100 transition hover:border-ink-300 hover:bg-ink-700/60">
          <GraduationCap className="h-4 w-4" /> Teacher
        </Link>
      </header>

      <main className="flex flex-1 flex-col justify-center py-16">
        <div className="animate-fade-up">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-accent">
            Live debate club
          </div>
          <h1 className="max-w-3xl font-display text-5xl font-bold leading-[1.05] tracking-tight text-ink-50 sm:text-7xl">
            Argue better. <span className="text-accent">Think faster.</span> Win the room.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-ink-300">
            A competitive, real-time debate arena for small groups: prepare as a team, face live challenges, and speak with confidence.
          </p>

          <form
            className="mt-10 flex max-w-md flex-col gap-3 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault()
              navigate(`/join/${normCode(code)}`)
            }}
          >
            <Input
              value={code.length === 8 ? fmtCode(code) : code}
              onChange={(e) => setCode(normCode(e.target.value).slice(0, 8))}
              placeholder="Invitation code"
              autoCapitalize="characters"
              autoComplete="off"
              className="!py-3.5 text-center font-mono text-lg tracking-[.2em]"
            />
            <Button type="submit" variant="primary" size="lg" disabled={code.length !== 8} icon={<ArrowRight className="h-4 w-4" />}>
              Join
            </Button>
          </form>
          {last && (
            <button onClick={() => navigate(`/d/${last}`)} className="mt-4 text-sm text-ink-300 underline-offset-4 hover:text-accent hover:underline">
              Return to your last debate
            </button>
          )}
        </div>

        <div className="mt-20 grid gap-4 sm:grid-cols-3">
          {[
            { icon: MessagesSquare, title: 'Prepare together', text: 'Team workspaces with an argument builder, counterarguments and an evidence library.' },
            { icon: Timer, title: 'Seven live rounds', text: 'Synchronised timers, challenge cards, polls and cross-examination.' },
            { icon: Trophy, title: 'Fair, human scoring', text: 'Your teacher scores the debate and writes real feedback — no popularity contest.' },
          ].map((f) => (
            <div key={f.title} className="panel p-5">
              <f.icon className="mb-3 h-6 w-6 text-accent" />
              <div className="font-display font-semibold text-ink-50">{f.title}</div>
              <p className="mt-1 text-sm text-ink-300">{f.text}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
