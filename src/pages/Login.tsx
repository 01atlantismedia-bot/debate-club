import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft, Copy, LogOut, ShieldCheck, Swords } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/hooks'
import { copyText, errMessage } from '../lib/utils'
import { Button, Field, FullPageLoader, Input, Notice, Panel, useToast } from '../components/ui'

const ALLOW_SIGNUP = import.meta.env.VITE_ALLOW_TEACHER_SIGNUP === 'true'

export default function Login() {
  const { user, isTeacher, teacherAllowed, loading, signOut } = useAuth()
  const navigate = useNavigate()
  const { push } = useToast()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (loading) return <FullPageLoader />
  if (isTeacher && teacherAllowed) return <Navigate to="/teacher" replace />

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({ email: email.trim(), password })
        if (signUpError) throw signUpError
        if (!data.session) {
          setError('Account created. Check your inbox to confirm your email, then sign in.')
          setMode('signin')
          return
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (signInError) throw signInError
      }
      navigate('/teacher')
    } catch (err) {
      setError(errMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function reset() {
    if (!email.trim()) return setError('Enter your email address first.')
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/teacher/login`,
      })
      if (resetError) throw resetError
      push('Password reset email sent')
    } catch (err) {
      setError(errMessage(err))
    }
  }

  // Signed in with an email account that is not on the teacher allow-list yet.
  if (isTeacher && user && teacherAllowed === false) {
    const teacherSql = `insert into public.teachers (user_id) values ('${user.uid}');`
    return (
      <Shell>
        <Panel className="space-y-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-6 w-6 text-amber-300" />
            <h1 className="font-display text-xl font-semibold">One-time teacher authorisation</h1>
          </div>
          <p className="text-sm text-ink-200">
            You are signed in as <b>{user.email}</b>, but this account has not been authorised as a teacher yet. For security, only accounts you add to the allow-list can create debates.
          </p>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink-200">
            <li>Open your Supabase project → SQL Editor → New query.</li>
            <li>Paste the line below and press Run.</li>
            <li>Come back here and reload.</li>
          </ol>
          <div className="flex items-center gap-2 rounded-xl border border-ink-600 bg-ink-850 p-3">
            <code className="min-w-0 flex-1 break-all text-xs text-accent">{teacherSql}</code>
            <Button size="sm" variant="outline" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => copyText(teacherSql).then(() => push('SQL copied'))}>
              Copy
            </Button>
          </div>
          <div className="flex gap-2">
            <Button variant="primary" onClick={() => window.location.reload()}>
              I have added it — reload
            </Button>
            <Button variant="ghost" icon={<LogOut className="h-4 w-4" />} onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        </Panel>
      </Shell>
    )
  }

  return (
    <Shell>
      <Panel>
        <h1 className="font-display text-2xl font-semibold">Teacher {mode === 'signin' ? 'sign in' : 'sign up'}</h1>
        <p className="mt-1 text-sm text-ink-300">Secure account for creating and running debates.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <Field label="Email">
            <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Password">
            <Input type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <Notice tone="danger">{error}</Notice>}
          <Button type="submit" variant="primary" className="w-full" loading={busy}>
            {mode === 'signin' ? 'Sign in' : 'Create account'}
          </Button>
        </form>
        <div className="mt-4 flex items-center justify-between text-sm">
          <button className="text-ink-300 hover:text-ink-50" onClick={reset}>
            Forgot password?
          </button>
          {ALLOW_SIGNUP && (
            <button className="text-accent hover:underline" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>
              {mode === 'signin' ? 'Create teacher account' : 'Have an account? Sign in'}
            </button>
          )}
        </div>
      </Panel>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <Link to="/" className="mb-8 flex items-center gap-2 font-display text-lg font-bold text-ink-50">
        <Swords className="h-6 w-6 text-accent" /> Debate Arena
      </Link>
      <div className="w-full max-w-md animate-fade-up">{children}</div>
      <Link to="/" className="mt-6 inline-flex items-center gap-2 text-sm text-ink-300 hover:text-ink-50">
        <ArrowLeft className="h-4 w-4" /> Back
      </Link>
    </div>
  )
}
