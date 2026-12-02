import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { callRpc, fromRow, getRow, getRows, payloadId, subscribe } from './db'
import type { Constraint } from './db'
import type { Debate, LiveState, Member, Team, WithId } from './types'

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

/** The small slice of a Supabase user the app needs. */
export interface AppUser {
  uid: string
  email: string | null
  isAnonymous: boolean
}

const toAppUser = (u: User | null | undefined): AppUser | null =>
  u ? { uid: u.id, email: u.email ?? null, isAnonymous: u.is_anonymous ?? false } : null

interface AuthValue {
  user: AppUser | null
  loading: boolean
  /** Signed in with an email account (not anonymous). */
  isTeacher: boolean
  /** True once the account is listed in the teachers table. null while still checking. */
  teacherAllowed: boolean | null
  signOut: () => Promise<void>
  ensureStudent: () => Promise<AppUser>
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [teacherAllowed, setTeacherAllowed] = useState<boolean | null>(null)

  useEffect(() => {
    // Only set state inside the callback (no further Supabase calls) to avoid auth deadlocks.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(toAppUser(session?.user))
      setLoading(false)
    })
    void supabase.auth.getSession().then(({ data: d }) => {
      setUser(toAppUser(d.session?.user))
      setLoading(false)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const uid = user?.uid
  const anon = user?.isAnonymous ?? true
  useEffect(() => {
    if (!uid || anon) {
      setTeacherAllowed(null)
      return
    }
    let cancelled = false
    void supabase
      .from('teachers')
      .select('user_id')
      .eq('user_id', uid)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!cancelled) setTeacherAllowed(!error && !!data)
      })
    return () => {
      cancelled = true
    }
  }, [uid, anon])

  const value = useMemo<AuthValue>(
    () => ({
      user,
      loading,
      isTeacher: !!user && !user.isAnonymous,
      teacherAllowed,
      signOut: async () => {
        await supabase.auth.signOut()
      },
      ensureStudent: async () => {
        const { data } = await supabase.auth.getSession()
        const existing = toAppUser(data.session?.user)
        if (existing) return existing
        const { data: created, error } = await supabase.auth.signInAnonymously()
        if (error) throw error
        const u = toAppUser(created.user)
        if (!u) throw new Error('Could not start a guest session.')
        return u
      },
    }),
    [user, loading, teacherAllowed],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const v = useContext(AuthContext)
  if (!v) throw new Error('useAuth outside AuthProvider')
  return v
}

/* ------------------------------------------------------------------ */
/* Server clock offset (keeps timers identical on every screen)       */
/* ------------------------------------------------------------------ */

const ClockContext = createContext<{ offset: number; synced: boolean }>({ offset: 0, synced: false })

export function ClockProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const uid = user?.uid
  const [state, setState] = useState({ offset: 0, synced: false })

  useEffect(() => {
    if (!uid) return
    let cancelled = false
    async function sync() {
      // Three round trips; keep the fastest one (smallest uncertainty).
      let best: { rtt: number; offset: number } | null = null
      for (let i = 0; i < 3; i++) {
        const t0 = Date.now()
        try {
          const serverMs = Number(await callRpc<number>('server_time_ms'))
          const t1 = Date.now()
          const rtt = t1 - t0
          const offset = serverMs - (t0 + t1) / 2
          if (Number.isFinite(offset) && (!best || rtt < best.rtt)) best = { rtt, offset }
        } catch {
          break
        }
      }
      if (best && !cancelled) setState({ offset: best.offset, synced: true })
    }
    void sync()
    const id = setInterval(sync, 5 * 60_000)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [uid])

  return <ClockContext.Provider value={state}>{children}</ClockContext.Provider>
}

/** Returns a function giving the current time on the server's clock. */
export function useServerNow(): () => number {
  const { offset } = useContext(ClockContext)
  const ref = useRef(offset)
  ref.current = offset
  return useMemo(() => () => Date.now() + ref.current, [])
}

/** Re-renders at the given interval; returns server-corrected "now". */
export function useTick(intervalMs = 250, active = true): number {
  const { offset } = useContext(ClockContext)
  const [now, setNow] = useState(() => Date.now() + offset)
  useEffect(() => {
    setNow(Date.now() + offset)
    if (!active) return
    const id = setInterval(() => setNow(Date.now() + offset), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs, active, offset])
  return now
}

/* ------------------------------------------------------------------ */
/* Live data subscriptions (Supabase Realtime)                         */
/* ------------------------------------------------------------------ */

interface DocState<T> {
  data: WithId<T> | null
  loading: boolean
  error: string | null
}

const errText = (e: unknown): string => {
  if (e && typeof e === 'object') {
    const o = e as { code?: unknown; message?: unknown }
    if (o.code) return String(o.code)
    if (o.message) return String(o.message)
  }
  return 'error'
}

export function useDocument<T>(path: string | null): DocState<T> {
  const [state, setState] = useState<DocState<T>>({ data: null, loading: !!path, error: null })

  useEffect(() => {
    if (!path) {
      setState({ data: null, loading: false, error: null })
      return
    }
    let cancelled = false
    setState((s) => (s.loading ? s : { ...s, loading: true }))

    const load = async () => {
      try {
        const row = await getRow<T>(path)
        if (!cancelled) setState({ data: row, loading: false, error: null })
      } catch (e) {
        if (!cancelled) setState({ data: null, loading: false, error: errText(e) })
      }
    }
    void load()

    const docId = path.split('/').filter(Boolean).pop() ?? ''
    const unsubscribe = subscribe(
      path,
      [],
      (payload, table) => {
        if (payloadId(payload) !== docId) return
        if (payload.eventType === 'DELETE') {
          setState({ data: null, loading: false, error: null })
        } else {
          // Merge so columns that Postgres leaves out of an update event keep their value.
          const next = fromRow<T>(payload.new, table)
          setState((s) => ({ data: { ...(s.data ?? {}), ...next } as unknown as WithId<T>, loading: false, error: null }))
        }
      },
      () => void load(),
    )
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [path])

  return state
}

interface CollState<T> {
  data: WithId<T>[]
  loading: boolean
  error: string | null
}

/**
 * Subscribe to a collection. `constraints` are captured when `key` changes, so pass a stable
 * string describing them (e.g. `team:${teamId}`).
 */
export function useCollection<T>(
  path: string | null,
  constraints: Constraint[] = [],
  key = '',
): CollState<T> {
  const [state, setState] = useState<CollState<T>>({ data: [], loading: !!path, error: null })
  const latest = useRef(constraints)
  latest.current = constraints

  useEffect(() => {
    if (!path) {
      setState({ data: [], loading: false, error: null })
      return
    }
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    setState((s) => (s.loading ? s : { ...s, loading: true }))
    const cons = latest.current

    const load = async () => {
      try {
        const rows = await getRows<T>(path, cons)
        if (!cancelled) setState({ data: rows, loading: false, error: null })
      } catch (e) {
        if (!cancelled) setState({ data: [], loading: false, error: errText(e) })
      }
    }
    // Many changes can arrive together (e.g. a poll with 7 votes): refetch once.
    const loadSoon = () => {
      clearTimeout(timer)
      timer = setTimeout(() => void load(), 80)
    }
    void load()

    const unsubscribe = subscribe(path, cons, loadSoon, () => void load())
    return () => {
      cancelled = true
      clearTimeout(timer)
      unsubscribe()
    }
  }, [path, key])

  return state
}

/* ------------------------------------------------------------------ */
/* Debate context (debate + teams + members + live state)             */
/* ------------------------------------------------------------------ */

interface DebateCtx {
  id: string
  debate: WithId<Debate> | null
  teams: WithId<Team>[]
  members: WithId<Member>[]
  live: LiveState | null
  loading: boolean
  error: string | null
  isOwner: boolean
  me: WithId<Member> | null
  myTeam: WithId<Team> | null
  teamOf: (teamId: string | null | undefined) => WithId<Team> | undefined
  memberName: (memberId: string | null | undefined) => string
}

const DebateContext = createContext<DebateCtx | null>(null)

export function DebateProvider({ id, children }: { id: string; children: ReactNode }) {
  const { user } = useAuth()
  const d = useDocument<Debate>(`debates/${id}`)
  const t = useCollection<Team>(`debates/${id}/teams`)
  const m = useCollection<Member>(`debates/${id}/members`)
  const l = useDocument<LiveState>(`debates/${id}/live/state`)

  const value = useMemo<DebateCtx>(() => {
    const teams = [...t.data].sort((a, b) => a.order - b.order)
    const members = [...m.data].sort((a, b) => a.name.localeCompare(b.name))
    const me = members.find((x) => x.id === user?.uid) ?? null
    const myTeam = teams.find((x) => x.id === me?.teamId) ?? null
    return {
      id,
      debate: d.data,
      teams,
      members,
      live: l.data,
      loading: d.loading || t.loading || m.loading || l.loading,
      error: d.error,
      isOwner: !!d.data && d.data.ownerId === user?.uid,
      me,
      myTeam,
      teamOf: (teamId) => teams.find((x) => x.id === teamId),
      memberName: (mid) => members.find((x) => x.id === mid)?.name ?? 'Unknown',
    }
  }, [id, d.data, d.loading, d.error, t.data, t.loading, m.data, m.loading, l.data, l.loading, user?.uid])

  return <DebateContext.Provider value={value}>{children}</DebateContext.Provider>
}

export function useDebate(): DebateCtx {
  const v = useContext(DebateContext)
  if (!v) throw new Error('useDebate outside DebateProvider')
  return v
}

/** Like useDebate, but returns null outside a DebateProvider. */
export function useDebateMaybe(): DebateCtx | null {
  return useContext(DebateContext)
}
