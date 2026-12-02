import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, Swords } from 'lucide-react'
import { callRpc, getRow } from '../lib/db'
import { useAuth } from '../lib/hooks'
import { errMessage, fmtCode, normCode } from '../lib/utils'
import { Button, Field, Input, Notice, Panel, Spinner } from '../components/ui'

interface Preview {
  debateId: string
  title: string
  motion: string
  expectedNames: string[]
  open: boolean
}

const LAST_KEY = 'debate-arena:last'

export default function Join() {
  const params = useParams()
  const navigate = useNavigate()
  const { isTeacher, ensureStudent, signOut } = useAuth()
  const [code, setCode] = useState(normCode(params.code ?? ''))
  const [preview, setPreview] = useState<Preview | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Auto-check when arriving through an invitation link.
  useEffect(() => {
    if (params.code && normCode(params.code).length === 8) void lookup(normCode(params.code))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function lookup(c: string) {
    setError(null)
    setChecking(true)
    try {
      const u = await ensureStudent()
      // Already joined this debate on this device? Go straight in.
      const rows = await callRpc<
        { debate_id: string; title: string; motion: string; expected_names: string[]; open: boolean }[]
      >('get_join_preview', { p_code: c })
      const row = rows[0]
      if (!row) {
        setPreview(null)
        setError('That invitation code was not found. Check it with your teacher.')
        return
      }
      const p: Preview = {
        debateId: row.debate_id,
        title: row.title,
        motion: row.motion,
        expectedNames: row.expected_names ?? [],
        open: row.open,
      }
      const existing = await getRow(`debates/${p.debateId}/members/${u.uid}`).catch(() => null)
      if (existing) {
        localStorage.setItem(LAST_KEY, p.debateId)
        navigate(`/d/${p.debateId}`, { replace: true })
        return
      }
      setPreview(p)
    } catch (e) {
      setError(errMessage(e))
    } finally {
      setChecking(false)
    }
  }

  async function join() {
    if (!preview) return
    const clean = name.trim()
    if (!clean) return setError('Please enter your name.')
    setBusy(true)
    setError(null)
    try {
      await ensureStudent()
      // The database checks the code, that the room is open and that the name is valid.
      const debateId = await callRpc<string>('join_debate', { p_code: normCode(code), p_name: clean.slice(0, 40) })
      localStorage.setItem(LAST_KEY, debateId)
      navigate(`/d/${debateId}`, { replace: true })
    } catch (e) {
      setError(errMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <Link to="/" className="mb-8 flex items-center gap-2 font-display text-lg font-bold text-ink-50">
        <Swords className="h-6 w-6 text-accent" /> Debate Arena
      </Link>
      <div className="w-full max-w-md animate-fade-up">
        <Panel>
          {isTeacher && (
            <div className="mb-4">
              <Notice tone="warn" title="You are signed in as a teacher">
                To try the student experience, open this link in a private window — or{' '}
                <button className="underline" onClick={() => void signOut()}>
                  sign out
                </button>{' '}
                first.
              </Notice>
            </div>
          )}
          {!preview ? (
            <>
              <h1 className="font-display text-2xl font-semibold">Join a debate</h1>
              <p className="mt-1 text-sm text-ink-300">Enter the invitation code your teacher shared. No email needed.</p>
              <form
                className="mt-6 space-y-4"
                onSubmit={(e) => {
                  e.preventDefault()
                  void lookup(normCode(code))
                }}
              >
                <Field label="Invitation code">
                  <Input
                    value={code.length === 8 ? fmtCode(code) : code}
                    onChange={(e) => setCode(normCode(e.target.value).slice(0, 8))}
                    placeholder="XXXX-XXXX"
                    autoCapitalize="characters"
                    autoComplete="off"
                    className="text-center font-mono text-2xl tracking-[.25em]"
                  />
                </Field>
                {error && <Notice tone="danger">{error}</Notice>}
                <Button type="submit" variant="primary" className="w-full" loading={checking} disabled={code.length !== 8 || isTeacher} icon={<ArrowRight className="h-4 w-4" />}>
                  Continue
                </Button>
              </form>
            </>
          ) : (
            <>
              <div className="text-xs font-semibold uppercase tracking-widest text-accent">You are joining</div>
              <h1 className="mt-1 font-display text-2xl font-semibold">{preview.title}</h1>
              <p className="mt-2 rounded-xl border border-ink-600 bg-ink-850 p-3 text-sm text-ink-200">
                <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-widest text-ink-400">Motion</span>
                {preview.motion}
              </p>
              {!preview.open ? (
                <div className="mt-5">
                  <Notice tone="warn">This debate room is closed to new participants. Ask your teacher to reopen it.</Notice>
                </div>
              ) : (
                <form
                  className="mt-5 space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault()
                    void join()
                  }}
                >
                  {preview.expectedNames.length > 0 && (
                    <div>
                      <span className="label">Tap your name</span>
                      <div className="flex flex-wrap gap-2">
                        {preview.expectedNames.map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setName(n)}
                            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${name === n ? 'border-accent bg-accent/15 text-accent' : 'border-ink-500 text-ink-200 hover:border-ink-300'}`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <Field label={preview.expectedNames.length ? 'Or type your name' : 'Your name'}>
                    <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="e.g. Aigerim K." autoFocus />
                  </Field>
                  {error && <Notice tone="danger">{error}</Notice>}
                  <Button type="submit" variant="primary" className="w-full" loading={busy} icon={<ArrowRight className="h-4 w-4" />}>
                    Enter the arena
                  </Button>
                </form>
              )}
              <button className="mt-4 text-sm text-ink-300 hover:text-ink-50" onClick={() => setPreview(null)}>
                Use a different code
              </button>
            </>
          )}
          {checking && !preview && (
            <div className="mt-4 flex justify-center">
              <Spinner />
            </div>
          )}
        </Panel>
        <p className="mt-4 text-center text-xs text-ink-400">Your session is remembered on this device. Use the same browser to come back.</p>
      </div>
    </div>
  )
}

export { LAST_KEY }
