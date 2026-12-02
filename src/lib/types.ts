/** ISO 8601 date-time string as returned by Postgres (timestamptz). */
export type Ts = string

export type WithId<T> = T & { id: string }

/* ---------- Debate ---------- */

export type DebateStatus = 'upcoming' | 'live' | 'completed'
export type RoundKind = 'speeches' | 'exchange' | 'cross' | 'twist' | 'rebuttal' | 'jury'

export interface RoundConfig {
  id: string
  kind: RoundKind
  name: string
  minutes: number
  instructions: string
  /** Speaking allocation per team in seconds (speeches / rebuttal rounds). */
  perTeamSec?: number
}

export interface CrossConfig {
  askSec: number
  answerSec: number
  /** How many times the rotation repeats. */
  cycles: number
}

export interface DebateResult {
  winnerTeamId: string | null
  winnerName: string | null
  scores: { teamId: string; name: string; total: number; color: string }[]
  publishedAt: number
}

export interface Debate {
  ownerId: string
  title: string
  motion: string
  description: string
  scheduledAt: Ts | null
  prepDeadline: Ts | null
  prepOpensAt: Ts
  prepOpen: boolean
  teamCount: 2 | 3
  durationMin: number
  audienceVoting: boolean
  challengeCards: boolean
  status: DebateStatus
  closed: boolean
  joinOpen: boolean
  joinCode: string
  expectedNames: string[]
  rounds: RoundConfig[]
  cross: CrossConfig
  result: DebateResult | null
  createdAt: Ts
  updatedAt: Ts
}

export interface Team {
  name: string
  color: string
  position: string
  order: number
}

export interface Member {
  uid: string | null
  name: string
  teamId: string | null
  manual: boolean
  joinCode: string
  joinedAt: Ts
}

/* ---------- Preparation ---------- */

export type PrepType = 'argument' | 'counter' | 'question' | 'evidence' | 'vocab'

export interface PrepItem {
  type: PrepType
  teamId: string
  authorId: string
  authorName: string
  fields: Record<string, string>
  createdAt: Ts
  updatedAt: Ts
}

export interface PrepComment {
  itemId: string
  teamId: string
  authorId: string
  authorName: string
  text: string
  createdAt: Ts
}

export interface VocabEntry {
  expression: string
  meaning: string
  example: string
  challenge: string
}

/* ---------- Timers & live state ---------- */

export type TimerStatus = 'idle' | 'running' | 'paused' | 'ended'

export interface TimerState {
  status: TimerStatus
  durationMs: number
  remainingMs: number
  /** Epoch millis (server-corrected) at which a running timer finishes. */
  endsAt: number
  label: string
}

export type ToolKind =
  | 'none'
  | 'card'
  | 'poll'
  | 'question'
  | 'challenge'
  | 'vocab'
  | 'fallacy'
  | 'quickfire'
  | 'pressure'
  | 'jury'
  | 'scoreboard'
  | 'results'

export interface ShownCard {
  key: string
  title: string
  text: string
  category: string
  seconds: number
  teamId: string | null
}

export interface ShownChallenge {
  key: string
  kindLabel: string
  text: string
  fromTeamId: string
  targetTeamId: string
  authorName: string
}

export interface ShownQuestion {
  key: string
  text: string
  authorName: string
}

export interface ShownVocab {
  key: string
  expression: string
  meaning: string
  example: string
  challenge: string
}

export interface ShownFallacy {
  key: string
  argument: string
  reveal: { name: string; explanation: string } | null
}

export interface ShownQuickfire {
  key: string
  question: string
  studentId: string | null
  studentName: string | null
  teamId: string | null
}

export type JuryTally = Record<string, Record<string, number>>

export interface LiveState {
  phase: 'lobby' | 'round' | 'finished'
  roundIndex: number
  timer: TimerState
  pressure: TimerState
  currentTeamId: string | null
  currentSpeakerId: string | null
  currentSpeakerName: string | null
  cross: { turn: number; phase: 'idle' | 'ask' | 'answer' }
  tool: ToolKind
  card: ShownCard | null
  pollId: string | null
  question: ShownQuestion | null
  challenge: ShownChallenge | null
  vocab: ShownVocab | null
  fallacy: ShownFallacy | null
  quickfire: ShownQuickfire | null
  scoresVisible: boolean
  resultsPublished: boolean
  juryOpen: boolean
  juryRevealed: boolean
  juryResults: JuryTally | null
  updatedAt?: Ts
}

/* ---------- Tools ---------- */

export interface ChallengeCard {
  title: string
  text: string
  category: string
  seconds: number
  enabled: boolean
  custom: boolean
}

export interface QuickfireQ {
  text: string
}

export interface FallacyItem {
  fallacy: string
  argument: string
  explanation: string
}

export interface Poll {
  question: string
  type: 'yesno' | 'choice'
  options: string[]
  anonymous: boolean
  status: 'open' | 'closed'
  showResults: boolean
  counts: number[]
  total: number
  createdAt: Ts
}

export interface Vote {
  optionIndex: number
  name?: string
  at: number
}

export interface AudienceQuestion {
  text: string
  authorId: string
  authorName: string
  anonymous: boolean
  status: 'pending' | 'approved' | 'answered' | 'rejected'
  createdAt: Ts
}

export interface PublicQuestion {
  text: string
  authorName: string
  status: 'approved' | 'answered'
  createdAt: Ts
}

export interface RivalChallenge {
  fromTeamId: string
  targetTeamId: string
  authorId: string
  authorName: string
  kind: string
  text: string
  status: 'pending' | 'shown' | 'dismissed'
  createdAt: Ts
}

export interface FallacyResponse {
  key: string
  authorId: string
  authorName: string
  choice: string
  explanation: string
  at: number
}

export interface JuryVote {
  voterTeamId: string
  mostConvincing: string
  strongestRebuttal: string
  bestEvidence: string
  mostHonest: string
  at: number
}

/* ---------- Scores, participation, reports ---------- */

export interface Score {
  teamId: string
  argument: number
  evidence: number
  rebuttal: number
  thinking: number
  collaboration: number
  note: string
}

export interface Participation {
  argument: number
  question: number
  response: number
  challenge: number
  contribution: number
  vocab: number
}

export interface TeamReport {
  strongestArgument: string
  strongestRebuttal: string
  successfulChallenge: string
  weaknesses: string
  overall: string
}

export interface FeedbackArea {
  level: number // 0 = not rated, 1-4
  comment: string
}

export interface Feedback {
  areas: Record<string, FeedbackArea>
  overall: string
}

export interface Reflection {
  q1: string
  q2: string
  q3: string
  q4: string
  submittedAt: number
}
