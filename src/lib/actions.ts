import {
  DEFAULT_CARDS,
  DEFAULT_FALLACIES,
  DEFAULT_QUICKFIRE,
  DEFAULT_VOCAB,
  EMPTY_PARTICIPATION,
  TEAM_COLORS,
} from './constants'
import { addRows, callRpc, deleteRow, serverTimestamp, setRow, updateRow } from './db'
import type { CrossConfig, LiveState, Participation, RoundConfig, ToolKind } from './types'
import { idleTimer } from './timer'
import { fromLocalInput, genCode, rid } from './utils'

/* ------------------------------------------------------------------ */
/* Live state                                                          */
/* ------------------------------------------------------------------ */

export const livePath = (debateId: string) => `debates/${debateId}/live/state`

export function defaultLive(): LiveState {
  return {
    phase: 'lobby',
    roundIndex: -1,
    timer: idleTimer(0, ''),
    pressure: idleTimer(30_000, 'Speaking pressure'),
    currentTeamId: null,
    currentSpeakerId: null,
    currentSpeakerName: null,
    cross: { turn: 0, phase: 'idle' },
    tool: 'none',
    card: null,
    pollId: null,
    question: null,
    challenge: null,
    vocab: null,
    fallacy: null,
    quickfire: null,
    scoresVisible: false,
    resultsPublished: false,
    juryOpen: false,
    juryRevealed: false,
    juryResults: null,
  }
}

export function setLive(debateId: string, patch: Partial<LiveState>): Promise<void> {
  return updateRow(livePath(debateId), { ...patch, updatedAt: serverTimestamp() })
}

/** Show a tool on the stage (and on student screens). */
export function showTool(debateId: string, tool: ToolKind, extra: Partial<LiveState> = {}): Promise<void> {
  return setLive(debateId, { tool, ...extra })
}

/* ------------------------------------------------------------------ */
/* Debate creation / update                                            */
/* ------------------------------------------------------------------ */

export interface TeamForm {
  name: string
  position: string
  color: string
}

export interface DebateForm {
  title: string
  motion: string
  description: string
  scheduledAt: string
  prepOpensAt: string
  prepDeadline: string
  teamCount: 2 | 3
  durationMin: number
  audienceVoting: boolean
  challengeCards: boolean
  rounds: RoundConfig[]
  cross: CrossConfig
  expectedNames: string[]
  teams: TeamForm[]
}

const teamId = (i: number) => `t${i + 1}`

/** Teacher-owned banks every new debate starts with (all editable afterwards). */
async function seedBank(debateId: string) {
  const base = `debates/${debateId}`
  await Promise.all([
    addRows(`${base}/cards`, DEFAULT_CARDS.map((c) => ({ data: { ...c } }))),
    addRows(`${base}/vocabulary`, DEFAULT_VOCAB.map((v) => ({ data: { ...v } }))),
    addRows(`${base}/quickfire`, DEFAULT_QUICKFIRE.map((q) => ({ data: { ...q } }))),
    addRows(`${base}/fallacies`, DEFAULT_FALLACIES.map((f) => ({ data: { ...f } }))),
  ])
}

/** Preparation opens 48 hours before the debate (or immediately if that moment has passed). */
function defaultPrepOpen(scheduled: string | null): string {
  if (!scheduled) return new Date().toISOString()
  const t = new Date(scheduled).getTime() - 48 * 3600 * 1000
  return new Date(t > Date.now() ? t : Date.now()).toISOString()
}

const teamRow = (t: TeamForm, i: number) => ({
  name: t.name.trim() || `Team ${i + 1}`,
  color: t.color,
  position: t.position.trim(),
  order: i,
})

export async function createDebate(ownerId: string, f: DebateForm): Promise<string> {
  const id = crypto.randomUUID()
  const code = genCode()
  const scheduled = fromLocalInput(f.scheduledAt)
  const prepOpensAt = fromLocalInput(f.prepOpensAt) ?? defaultPrepOpen(scheduled)

  await setRow(`debates/${id}`, {
    ownerId,
    title: f.title.trim(),
    motion: f.motion.trim(),
    description: f.description.trim(),
    scheduledAt: scheduled,
    prepDeadline: fromLocalInput(f.prepDeadline),
    prepOpensAt,
    prepOpen: false,
    teamCount: f.teamCount,
    durationMin: f.durationMin,
    audienceVoting: f.audienceVoting,
    challengeCards: f.challengeCards,
    status: 'upcoming',
    closed: false,
    joinOpen: true,
    joinCode: code,
    expectedNames: f.expectedNames,
    rounds: f.rounds,
    cross: f.cross,
    result: null,
  })

  try {
    await Promise.all([
      setRow(livePath(id), { ...defaultLive() }),
      addRows(
        `debates/${id}/teams`,
        f.teams.slice(0, f.teamCount).map((t, i) => ({ id: teamId(i), data: teamRow(t, i) })),
      ),
      seedBank(id),
    ])
  } catch (e) {
    // Do not leave a half-built debate behind (everything cascades from the debate row).
    await deleteRow(`debates/${id}`).catch(() => undefined)
    throw e
  }
  return id
}

export async function saveDebate(
  debateId: string,
  _joinCode: string,
  f: DebateForm,
  existingTeamIds: string[],
  memberIdsByTeam: Record<string, string[]>,
): Promise<void> {
  await updateRow(`debates/${debateId}`, {
    title: f.title.trim(),
    motion: f.motion.trim(),
    description: f.description.trim(),
    scheduledAt: fromLocalInput(f.scheduledAt),
    prepDeadline: fromLocalInput(f.prepDeadline),
    prepOpensAt: fromLocalInput(f.prepOpensAt) ?? new Date().toISOString(),
    teamCount: f.teamCount,
    durationMin: f.durationMin,
    audienceVoting: f.audienceVoting,
    challengeCards: f.challengeCards,
    rounds: f.rounds,
    cross: f.cross,
    expectedNames: f.expectedNames,
  })

  const wanted = f.teams.slice(0, f.teamCount)
  await Promise.all(wanted.map((t, i) => setRow(`debates/${debateId}/teams/${teamId(i)}`, teamRow(t, i))))

  // Teams that no longer exist: free their students and drop their scores.
  const removed = existingTeamIds.filter((id) => !wanted.some((_, i) => teamId(i) === id))
  for (const id of removed) {
    await Promise.all((memberIdsByTeam[id] ?? []).map((m) => updateRow(`debates/${debateId}/members/${m}`, { teamId: null })))
    await deleteRow(`debates/${debateId}/scores/${id}`)
    await deleteRow(`debates/${debateId}/teams/${id}`)
  }
}

export function defaultTeamForm(count: number): TeamForm[] {
  return Array.from({ length: Math.max(count, 3) }, (_, i) => ({
    name: ['Team Alpha', 'Team Bravo', 'Team Charlie'][i] ?? `Team ${i + 1}`,
    position: '',
    color: TEAM_COLORS[i].key,
  }))
}

/** Issue a fresh invitation code (the old one stops working immediately). */
export async function regenerateJoinCode(debateId: string, _oldCode: string, _ownerId: string, _preview: Record<string, unknown>) {
  const code = genCode()
  await updateRow(`debates/${debateId}`, { joinCode: code })
  return code
}

export async function setJoinOpen(debateId: string, _joinCode: string, open: boolean) {
  await updateRow(`debates/${debateId}`, { joinOpen: open })
}

/** Deleting the debate row removes every related row (teams, prep, votes, ...) in the database. */
export async function deleteDebate(debateId: string, _joinCode: string) {
  await deleteRow(`debates/${debateId}`)
}

/* ------------------------------------------------------------------ */
/* Roster                                                              */
/* ------------------------------------------------------------------ */

export function addManualMember(debateId: string, name: string) {
  return setRow(`debates/${debateId}/members/${rid()}`, {
    uid: null,
    name: name.trim(),
    teamId: null,
    manual: true,
    joinCode: '',
  })
}

export function assignTeam(debateId: string, memberId: string, teamIdValue: string | null) {
  return updateRow(`debates/${debateId}/members/${memberId}`, { teamId: teamIdValue })
}

export async function assignMany(debateId: string, assignment: Record<string, string | null>) {
  await Promise.all(Object.entries(assignment).map(([m, t]) => assignTeam(debateId, m, t)))
}

/* ------------------------------------------------------------------ */
/* Participation                                                       */
/* ------------------------------------------------------------------ */

/** Atomic +1 / -1 (done in the database so two quick clicks never overwrite each other). */
export function markParticipation(debateId: string, memberId: string, kind: keyof Participation, delta: 1 | -1) {
  return callRpc<void>('mark_participation', { p_debate: debateId, p_member: memberId, p_kind: kind, p_delta: delta })
}

export function emptyParticipation(): Participation {
  return { ...EMPTY_PARTICIPATION }
}
