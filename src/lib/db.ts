/**
 * Thin data layer over Supabase (Postgres + Realtime).
 *
 * The app addresses data with short paths such as `debates/{id}/teams/{teamId}`; this file maps
 * those to Postgres tables (see supabase/schema.sql), converts camelCase <-> snake_case for the
 * top-level columns (JSON columns keep their inner keys untouched) and exposes realtime
 * subscriptions. Security is NOT done here: every rule lives in Row Level Security on the server.
 */
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { WithId } from './types'

/* ------------------------------------------------------------------ */
/* Naming                                                              */
/* ------------------------------------------------------------------ */

// Two field names are reserved words in SQL, so their columns are named differently.
const KEY_TO_COL: Record<string, string> = { order: 'sort_order', cross: 'cross_data' }
const COL_TO_KEY: Record<string, string> = { sort_order: 'order', cross_data: 'cross' }

const toCol = (key: string): string => KEY_TO_COL[key] ?? key.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)
const toKey = (col: string): string => COL_TO_KEY[col] ?? col.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase())

const COLLECTION_TABLE: Record<string, string> = {
  members: 'members',
  teams: 'teams',
  live: 'live_state',
  prep: 'prep',
  prepComments: 'prep_comments',
  vocabulary: 'vocabulary',
  cards: 'cards',
  quickfire: 'quickfire',
  fallacies: 'fallacies',
  challengeLog: 'challenge_log',
  polls: 'polls',
  audienceQuestions: 'audience_questions',
  publicQuestions: 'public_questions',
  rivalChallenges: 'rival_challenges',
  responses: 'responses',
  jury: 'jury',
  scores: 'scores',
  participation: 'participation',
  feedback: 'feedback',
  reports: 'reports',
  reflections: 'reflections',
}

interface Target {
  table: string
  /** Debate the rows belong to (null for the debates table itself). */
  debateId: string | null
  /** Row id when the path points at one row. */
  docId: string | null
  /** Extra equality columns (poll votes belong to a poll). */
  extra: Record<string, string>
  isDoc: boolean
}

export function parsePath(path: string): Target {
  const s = path.split('/').filter(Boolean)
  if (s[0] !== 'debates') throw new Error(`Unknown data path: ${path}`)
  if (s.length === 1) return { table: 'debates', debateId: null, docId: null, extra: {}, isDoc: false }
  if (s.length === 2) return { table: 'debates', debateId: null, docId: s[1], extra: {}, isDoc: true }
  const debateId = s[1]
  if (s[2] === 'polls' && s[4] === 'votes') {
    return { table: 'poll_votes', debateId, docId: s[5] ?? null, extra: { poll_id: s[3] }, isDoc: s.length === 6 }
  }
  const table = COLLECTION_TABLE[s[2]]
  if (!table) throw new Error(`Unknown data path: ${path}`)
  // The live state is a single row per debate whose id is always "state".
  return { table, debateId, docId: s[3] ?? null, extra: {}, isDoc: s.length === 4 }
}

/* ------------------------------------------------------------------ */
/* Row <-> object conversion                                           */
/* ------------------------------------------------------------------ */

const SERVER_TS = { __serverTimestamp: true } as const

/**
 * Marks a field the database should fill with its own clock. The adapter simply leaves the field
 * out: created_at / joined_at columns default to now() and updated_at is set by a trigger.
 */
export const serverTimestamp = (): typeof SERVER_TS => SERVER_TS

export function fromRow<T>(row: Record<string, unknown>, table = ''): WithId<T> {
  const out: Record<string, unknown> = {}
  for (const [col, value] of Object.entries(row)) {
    if (col === 'debate_id') continue
    if (table === 'poll_votes' && col === 'poll_id') continue
    out[toKey(col)] = value
  }
  return out as WithId<T>
}

function toRow(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined || value === SERVER_TS || key === 'id') continue
    out[toCol(key)] = value
  }
  return out
}

function contextColumns(t: Target): Record<string, unknown> {
  return t.table === 'debates' ? {} : { debate_id: t.debateId, ...t.extra }
}

/* ------------------------------------------------------------------ */
/* Query constraints (kept deliberately tiny)                          */
/* ------------------------------------------------------------------ */

export type Constraint =
  | { kind: 'eq'; field: string; value: unknown }
  | { kind: 'order'; field: string; dir: 'asc' | 'desc' }

export const where = (field: string, _op: '==', value: unknown): Constraint => ({ kind: 'eq', field, value })
export const orderBy = (field: string, dir: 'asc' | 'desc' = 'asc'): Constraint => ({ kind: 'order', field, dir })

// The Supabase query builders have very deep generic types; the adapter treats them loosely.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Builder = any

function applyTarget(q: Builder, t: Target): Builder {
  if (t.table === 'debates') {
    if (t.docId) q = q.eq('id', t.docId)
  } else {
    q = q.eq('debate_id', t.debateId)
    if (t.docId) q = q.eq('id', t.docId)
  }
  for (const [col, value] of Object.entries(t.extra)) q = q.eq(col, value)
  return q
}

function applyConstraints(q: Builder, constraints: Constraint[]): Builder {
  for (const c of constraints) {
    q = c.kind === 'eq' ? q.eq(toCol(c.field), c.value) : q.order(toCol(c.field), { ascending: c.dir === 'asc' })
  }
  return q
}

/* ------------------------------------------------------------------ */
/* Reads                                                               */
/* ------------------------------------------------------------------ */

export async function getRows<T>(path: string, constraints: Constraint[] = []): Promise<WithId<T>[]> {
  const t = parsePath(path)
  let q: Builder = supabase.from(t.table).select('*')
  q = applyConstraints(applyTarget(q, t), constraints)
  const { data, error } = await q
  if (error) throw error
  return ((data ?? []) as Record<string, unknown>[]).map((r) => fromRow<T>(r, t.table))
}

export async function getRow<T>(path: string): Promise<WithId<T> | null> {
  const t = parsePath(path)
  const q: Builder = applyTarget(supabase.from(t.table).select('*'), t)
  const { data, error } = await q.maybeSingle()
  if (error) {
    // A malformed id (for example a mistyped link) simply means "not found".
    if (error.code === '22P02') return null
    throw error
  }
  return data ? fromRow<T>(data as Record<string, unknown>, t.table) : null
}

export async function countRows(path: string): Promise<number> {
  const t = parsePath(path)
  const q: Builder = applyTarget(supabase.from(t.table).select('*', { count: 'exact', head: true }), t)
  const { count, error } = await q
  if (error) throw error
  return count ?? 0
}

/* ------------------------------------------------------------------ */
/* Writes                                                              */
/* ------------------------------------------------------------------ */

const newId = (): string => crypto.randomUUID()

/** Insert one row into a collection path; returns the generated id. */
export async function addRow(path: string, data: Record<string, unknown>): Promise<{ id: string }> {
  const t = parsePath(path)
  const id = newId()
  const { error } = await supabase.from(t.table).insert({ ...toRow(data), ...contextColumns(t), id })
  if (error) throw error
  return { id }
}

/** Insert many rows at once; an item may bring its own id (e.g. team ids t1, t2). */
export async function addRows(path: string, items: { id?: string; data: Record<string, unknown> }[]): Promise<void> {
  if (items.length === 0) return
  const t = parsePath(path)
  const rows = items.map((it) => ({ ...toRow(it.data), ...contextColumns(t), id: it.id ?? newId() }))
  const { error } = await supabase.from(t.table).insert(rows)
  if (error) throw error
}

const conflictColumns = (t: Target): string =>
  t.table === 'debates' ? 'id' : t.table === 'poll_votes' ? 'debate_id,poll_id,id' : 'debate_id,id'

/**
 * Create or replace the row at a document path. Columns that are left out keep their existing
 * value (or their default for a new row), which is also what a merge write would do.
 */
export async function setRow(path: string, data: Record<string, unknown>, _opts?: { merge?: boolean }): Promise<void> {
  const t = parsePath(path)
  if (!t.isDoc || !t.docId) throw new Error(`setRow needs a document path: ${path}`)
  const row = { ...toRow(data), ...contextColumns(t), id: t.docId }
  const { error } = await supabase.from(t.table).upsert(row, { onConflict: conflictColumns(t) })
  if (error) throw error
}

/** Change fields of an existing row. Fails loudly when nothing matched (missing row or not allowed). */
export async function updateRow(path: string, patch: Record<string, unknown>): Promise<void> {
  const t = parsePath(path)
  if (!t.isDoc || !t.docId) throw new Error(`updateRow needs a document path: ${path}`)
  const q: Builder = applyTarget(supabase.from(t.table).update(toRow(patch)), t)
  const { data, error } = await q.select('id')
  if (error) throw error
  if (!data || data.length === 0) {
    throw Object.assign(new Error('Nothing was changed: the item is missing or you are not allowed to edit it.'), { code: 'not-updated' })
  }
}

export async function deleteRow(path: string): Promise<void> {
  const t = parsePath(path)
  if (!t.isDoc || !t.docId) throw new Error(`deleteRow needs a document path: ${path}`)
  const q: Builder = applyTarget(supabase.from(t.table).delete(), t)
  const { error } = await q
  if (error) throw error
}

export async function callRpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw error
  return data as T
}

/* ------------------------------------------------------------------ */
/* Realtime                                                            */
/* ------------------------------------------------------------------ */

export type ChangePayload = RealtimePostgresChangesPayload<Record<string, unknown>>

let channelSeq = 0

/**
 * Listen for changes to the rows behind `path`. Realtime only accepts one equality filter, so we
 * filter by debate (or by owner / poll) on the server and narrow further in the callback.
 * `onReady` fires every time the channel (re)connects, so callers can refetch anything missed.
 */
export function subscribe(
  path: string,
  constraints: Constraint[],
  onChange: (payload: ChangePayload, table: string) => void,
  onReady: () => void,
): () => void {
  const t = parsePath(path)
  let filter: string | undefined
  if (t.table === 'debates') {
    if (t.docId) filter = `id=eq.${t.docId}`
    else {
      const owner = constraints.find((c) => c.kind === 'eq' && c.field === 'ownerId')
      if (owner && owner.kind === 'eq') filter = `owner_id=eq.${String(owner.value)}`
    }
  } else if (t.table === 'poll_votes') {
    filter = `poll_id=eq.${t.extra.poll_id}`
  } else {
    filter = `debate_id=eq.${t.debateId}`
  }

  const channel = supabase
    .channel(`da:${t.table}:${++channelSeq}`)
    .on(
      'postgres_changes',
      { event: '*' as const, schema: 'public', table: t.table, ...(filter ? { filter } : {}) },
      (payload: ChangePayload) => onChange(payload, t.table),
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') onReady()
    })

  return () => {
    void supabase.removeChannel(channel)
  }
}

/** Id of the row an event is about (deletes only carry the primary key). */
export function payloadId(p: ChangePayload): string | null {
  const row = (p.eventType === 'DELETE' ? p.old : p.new) as Record<string, unknown> | undefined
  const id = row?.id
  return typeof id === 'string' ? id : null
}
