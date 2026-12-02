import type { PrepItem, WithId } from './types'

export type PrepStatus = 'not-started' | 'in-progress' | 'completed'

export interface PrepSummary {
  args: number
  counters: number
  questions: number
  total: number
  status: PrepStatus
}

/** Individual accountability: each student needs ≥1 argument, ≥1 counterargument and ≥1 question of their own. */
export function summarisePrep(items: WithId<PrepItem>[], memberId: string): PrepSummary {
  const mine = items.filter((i) => i.authorId === memberId)
  const filled = (i: WithId<PrepItem>) => Object.values(i.fields).some((v) => v && v.trim())
  const args = mine.filter((i) => i.type === 'argument' && filled(i)).length
  const counters = mine.filter((i) => i.type === 'counter' && filled(i)).length
  const questions = mine.filter((i) => i.type === 'question' && filled(i)).length
  const total = mine.filter(filled).length
  const status: PrepStatus = args > 0 && counters > 0 && questions > 0 ? 'completed' : total > 0 ? 'in-progress' : 'not-started'
  return { args, counters, questions, total, status }
}

export const PREP_STATUS_LABEL: Record<PrepStatus, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  completed: 'Completed',
}
