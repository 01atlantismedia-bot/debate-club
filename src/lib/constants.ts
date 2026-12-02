import type {
  ChallengeCard,
  FallacyItem,
  Participation,
  PrepType,
  QuickfireQ,
  RoundConfig,
  VocabEntry,
} from './types'

/* ---------- Teams ---------- */

export const TEAM_COLORS = [
  { key: 'sky', hex: '#38bdf8', label: 'Cyan' },
  { key: 'rose', hex: '#fb7185', label: 'Rose' },
  { key: 'amber', hex: '#fbbf24', label: 'Amber' },
  { key: 'emerald', hex: '#34d399', label: 'Emerald' },
  { key: 'violet', hex: '#a78bfa', label: 'Violet' },
] as const

export const colorHex = (key: string | undefined | null): string =>
  TEAM_COLORS.find((c) => c.key === key)?.hex ?? '#8a91a8'

export const DEFAULT_TEAM_NAMES = ['Team Alpha', 'Team Bravo', 'Team Charlie']
export const DEFAULT_POSITIONS: Record<2 | 3, string[]> = {
  2: ['For the motion', 'Against the motion'],
  3: ['Restrict it', 'Regulate it', 'Fully embrace it'],
}

/* ---------- Scoring ---------- */

export const CRITERIA = [
  { key: 'argument', label: 'Argument quality' },
  { key: 'evidence', label: 'Evidence and examples' },
  { key: 'rebuttal', label: 'Rebuttal quality' },
  { key: 'thinking', label: 'Critical thinking' },
  { key: 'collaboration', label: 'Team collaboration' },
] as const
export const MAX_PER_CRITERION = 5
export const MAX_TOTAL = CRITERIA.length * MAX_PER_CRITERION

/* ---------- Rounds ---------- */

export const DEFAULT_ROUNDS: RoundConfig[] = [
  {
    id: 'r1',
    kind: 'speeches',
    name: 'Opening Statements',
    minutes: 8,
    perTeamSec: 0,
    instructions:
      'Each team introduces its position and its strongest arguments. Be clear, structured and persuasive.',
  },
  {
    id: 'r2',
    kind: 'exchange',
    name: 'Argument Exchange',
    minutes: 10,
    instructions:
      'Teams present their arguments in depth. Opposing teams: submit challenges from your device — insufficient evidence, unsupported assumption, contradiction, weak reasoning or missing real-world implications.',
  },
  {
    id: 'r3',
    kind: 'cross',
    name: 'Cross-Examination',
    minutes: 12,
    instructions:
      'Teams question one another in rotation. Ask sharp, specific questions and answer directly without dodging.',
  },
  {
    id: 'r4',
    kind: 'twist',
    name: 'The Twist',
    minutes: 8,
    instructions:
      'An unexpected challenge card changes the rules. Adapt quickly, stay composed and keep your reasoning sound.',
  },
  {
    id: 'r5',
    kind: 'rebuttal',
    name: 'Rebuttal Battle',
    minutes: 10,
    perTeamSec: 0,
    instructions:
      'Respond directly to opposing arguments. Identify weaknesses, challenge assumptions, explain contradictions, present counter-evidence and defend your own reasoning.',
  },
  {
    id: 'r6',
    kind: 'speeches',
    name: 'Closing Statements',
    minutes: 6,
    perTeamSec: 0,
    instructions:
      'Summarise your position and explain why it remains convincing after everything that was said.',
  },
  {
    id: 'r7',
    kind: 'jury',
    name: 'Final Jury',
    minutes: 6,
    instructions:
      'Vote privately on your device. You cannot vote for your own team. Judge the arguments, not the people.',
  },
]

/** Default speaking time per team for speech-style rounds. */
export function perTeamSeconds(round: RoundConfig, teamCount: number): number {
  if (round.perTeamSec && round.perTeamSec > 0) return round.perTeamSec
  const raw = (round.minutes * 60) / Math.max(1, teamCount)
  return Math.max(15, Math.round(raw / 5) * 5)
}

export const DEFAULT_CROSS = { askSec: 30, answerSec: 60, cycles: 1 }

/* ---------- Challenge cards ---------- */

export const CARD_CATEGORIES = ['Perspective', 'Integrity', 'Pressure', 'Creativity'] as const

export const DEFAULT_CARDS: ChallengeCard[] = [
  {
    title: 'Steelman',
    text: "Present the strongest possible version of your opponent's argument before responding.",
    category: 'Perspective',
    seconds: 90,
  },
  {
    title: 'Role Reversal',
    text: 'Defend the opposing position for 60 seconds.',
    category: 'Perspective',
    seconds: 60,
  },
  {
    title: 'Concession',
    text: 'Acknowledge one weakness in your position without abandoning your overall argument.',
    category: 'Integrity',
    seconds: 45,
  },
  {
    title: 'Evidence Check',
    text: 'Support your strongest claim with credible evidence.',
    category: 'Integrity',
    seconds: 60,
  },
  {
    title: 'Unexpected Consequence',
    text: 'Explain an unintended consequence of your proposal.',
    category: 'Creativity',
    seconds: 60,
  },
  {
    title: 'No Preparation',
    text: 'Answer immediately without consulting your notes.',
    category: 'Pressure',
    seconds: 45,
  },
  {
    title: 'Change Your Mind',
    text: 'Identify an opposing argument that genuinely challenged your position.',
    category: 'Integrity',
    seconds: 60,
  },
  {
    title: 'No Repetition',
    text: 'Introduce an argument that your team has not previously presented.',
    category: 'Creativity',
    seconds: 60,
  },
  {
    title: 'One-Minute Defence',
    text: 'Defend your position without interruption for 60 seconds.',
    category: 'Pressure',
    seconds: 60,
  },
  {
    title: "The Devil's Advocate",
    text: 'Defend something you personally disagree with.',
    category: 'Perspective',
    seconds: 60,
  },
].map((c) => ({ ...c, enabled: true, custom: false }))

/* ---------- Vocabulary ---------- */

export const DEFAULT_VOCAB: VocabEntry[] = [
  {
    expression: 'I would take issue with the notion that...',
    meaning: 'A formal way to disagree with an idea.',
    example: 'I would take issue with the notion that technology always improves learning.',
    challenge: 'Use it to open your next rebuttal.',
  },
  {
    expression: 'That argument rests on the assumption that...',
    meaning: 'Pointing out a hidden assumption behind an argument.',
    example: 'That argument rests on the assumption that every student has equal access to devices.',
    challenge: 'Name the exact assumption in your opponent’s last point.',
  },
  {
    expression: 'This overlooks a fundamental distinction.',
    meaning: 'Showing that your opponent has treated two different things as the same.',
    example: 'This overlooks a fundamental distinction between regulation and prohibition.',
    challenge: 'Identify the distinction clearly, in one sentence.',
  },
  {
    expression: 'While I concede that..., I would argue that...',
    meaning: 'Admitting a fair point, then explaining why your position still stands.',
    example: 'While I concede that costs are high, I would argue that the long-term benefits outweigh them.',
    challenge: 'Make a genuine concession, not a token one.',
  },
  {
    expression: 'That is a rather simplistic interpretation.',
    meaning: 'Politely suggesting that an argument ignores complexity. Use with care — explain why.',
    example: 'That is a rather simplistic interpretation of how people actually use social media.',
    challenge: 'Follow it immediately with a more nuanced interpretation.',
  },
  {
    expression: 'The weight of evidence suggests...',
    meaning: 'Presenting a conclusion as supported by the overall balance of evidence.',
    example: 'The weight of evidence suggests that early intervention is more effective.',
    challenge: 'Cite at least one piece of evidence after using it.',
  },
]

/* ---------- Quick-fire ---------- */

export const DEFAULT_QUICKFIRE: QuickfireQ[] = [
  'What is the strongest weakness in your opponent’s argument?',
  'What evidence would make you reconsider your position?',
  'Can economic growth justify environmental damage?',
  'Is equality always more important than efficiency?',
  'What is an unintended consequence of your proposal?',
  'Which of your own arguments is the least secure, and why?',
  'What would the most reasonable critic of your side say?',
  'Is it ever right to put the interests of the majority above the individual?',
  'What is one thing both sides of this debate actually agree on?',
  'If you had to switch sides now, what would your first argument be?',
  'Does a good intention excuse a bad outcome?',
  'What is the difference between a fact, an opinion and an informed judgement?',
].map((text) => ({ text }))

/* ---------- Logical fallacies ---------- */

export const FALLACY_NAMES = [
  'Ad hominem',
  'Straw man',
  'False dilemma',
  'Slippery slope',
  'Hasty generalisation',
  'Circular reasoning',
  'Appeal to authority',
  'False cause',
] as const

export const DEFAULT_FALLACIES: FallacyItem[] = [
  {
    fallacy: 'Ad hominem',
    argument: 'You cannot trust her views on school policy — she has never even worked as a teacher.',
    explanation:
      'The speaker attacks the person instead of addressing the argument. Her experience does not decide whether her reasoning is sound.',
  },
  {
    fallacy: 'Ad hominem',
    argument: 'Of course he supports longer school days. He is just trying to look good in front of the headteacher.',
    explanation: 'The argument is dismissed by questioning motives rather than by examining the claim itself.',
  },
  {
    fallacy: 'Straw man',
    argument:
      'They want stricter rules on phones in class, which means they want to ban all technology and send us back to the Stone Age.',
    explanation:
      'The opponent’s position is exaggerated into something they never said, which is then easy to attack.',
  },
  {
    fallacy: 'Straw man',
    argument: 'My opponent says we should regulate AI. Clearly, she thinks innovation should be stopped completely.',
    explanation: 'Regulation is misrepresented as a total ban, so the real argument is never answered.',
  },
  {
    fallacy: 'False dilemma',
    argument: 'Either we ban social media for teenagers completely, or we accept that a whole generation will be ruined.',
    explanation: 'Only two extreme options are presented when many middle options exist, such as limits, education or design changes.',
  },
  {
    fallacy: 'False dilemma',
    argument: 'You are either with us on this reform, or you are against progress.',
    explanation: 'It forces a choice between two options and ignores reasonable positions in between.',
  },
  {
    fallacy: 'Slippery slope',
    argument: 'If we allow students to use calculators in exams, soon nobody will learn any maths at all.',
    explanation:
      'It claims a small step will inevitably lead to an extreme outcome without showing why each step must follow.',
  },
  {
    fallacy: 'Slippery slope',
    argument: 'Once the government regulates one app, it will regulate every website and control what we all say online.',
    explanation: 'No evidence is given that the first step will cause the chain of extreme consequences.',
  },
  {
    fallacy: 'Hasty generalisation',
    argument: 'I met two students who used AI to cheat, so all students who use AI are cheating.',
    explanation: 'A conclusion about a whole group is drawn from a very small and unrepresentative sample.',
  },
  {
    fallacy: 'Hasty generalisation',
    argument: 'My cousin dropped out and became rich, so university is a waste of time for everyone.',
    explanation: 'One unusual example cannot support a claim about everyone.',
  },
  {
    fallacy: 'Circular reasoning',
    argument: 'This policy is the best because it is clearly better than all of the alternatives.',
    explanation: 'The conclusion is simply restated as the reason, so nothing is actually proved.',
  },
  {
    fallacy: 'Circular reasoning',
    argument: 'We know the newspaper is reliable because it says so in its own editorial.',
    explanation: 'The source is used to prove its own reliability, so the reasoning goes in a circle.',
  },
  {
    fallacy: 'Appeal to authority',
    argument: 'A famous actor said this diet works, so it must be the healthiest one.',
    explanation: 'The speaker relies on a famous person who has no relevant expertise instead of evidence.',
  },
  {
    fallacy: 'Appeal to authority',
    argument: 'The principal believes homework is useless, so there is no need to discuss it further.',
    explanation: 'An authority’s opinion is treated as proof, instead of looking at the evidence behind it.',
  },
  {
    fallacy: 'False cause',
    argument: 'Ice cream sales rose last summer and so did drownings, so ice cream causes drowning.',
    explanation: 'Two events happening together do not mean one caused the other; hot weather explains both.',
  },
  {
    fallacy: 'False cause',
    argument: 'Test scores fell after the school introduced tablets, so tablets must be harming learning.',
    explanation: 'Correlation in time is treated as causation without ruling out other possible causes.',
  },
]

/* ---------- Participation ---------- */

export const PARTICIPATION_KINDS: { key: keyof Participation; label: string; short: string }[] = [
  { key: 'argument', label: 'Presented an argument', short: 'Argument' },
  { key: 'question', label: 'Asked a question', short: 'Question' },
  { key: 'response', label: 'Responded to an opponent', short: 'Response' },
  { key: 'challenge', label: 'Participated in a challenge', short: 'Challenge' },
  { key: 'contribution', label: 'Made a meaningful contribution', short: 'Contribution' },
  { key: 'vocab', label: 'Used target vocabulary well', short: 'Vocabulary' },
]

export const EMPTY_PARTICIPATION: Participation = {
  argument: 0,
  question: 0,
  response: 0,
  challenge: 0,
  contribution: 0,
  vocab: 0,
}

/* ---------- Preparation workspace ---------- */

export interface PrepField {
  key: string
  label: string
  placeholder: string
  long?: boolean
  required?: boolean
}

export const PREP_TYPES: Record<
  PrepType,
  { label: string; plural: string; blurb: string; fields: PrepField[] }
> = {
  argument: {
    label: 'Argument',
    plural: 'Arguments',
    blurb: 'Build a complete argument: what, why, proof, example and impact.',
    fields: [
      { key: 'claim', label: 'Claim', placeholder: 'What are we arguing?', required: true },
      { key: 'reasoning', label: 'Reasoning', placeholder: 'Why is this argument valid?', long: true },
      { key: 'evidence', label: 'Evidence', placeholder: 'What supports our claim?', long: true },
      { key: 'example', label: 'Example', placeholder: 'A real-world illustration', long: true },
      { key: 'impact', label: 'Impact', placeholder: 'Why does this argument matter?', long: true },
    ],
  },
  counter: {
    label: 'Counterargument',
    plural: 'Counterarguments',
    blurb: 'Predict the strongest arguments the other teams could present.',
    fields: [
      { key: 'opposingClaim', label: 'Possible opposing claim', placeholder: 'What might they argue?', required: true },
      { key: 'whySupport', label: 'Why someone might support it', placeholder: 'What makes it persuasive?', long: true },
      { key: 'challenge', label: 'How we could challenge it', placeholder: 'Our response', long: true },
    ],
  },
  question: {
    label: 'Question',
    plural: 'Question bank',
    blurb: 'Prepare sharp questions to challenge the other teams.',
    fields: [
      { key: 'text', label: 'Question', placeholder: 'What will you ask?', long: true, required: true },
      { key: 'purpose', label: 'What weakness does it expose?', placeholder: 'Optional', long: true },
    ],
  },
  evidence: {
    label: 'Source',
    plural: 'Evidence library',
    blurb: 'Save articles, statistics, quotations and notes for your team.',
    fields: [
      { key: 'title', label: 'Article or source title', placeholder: 'e.g. UNESCO report on AI in education', required: true },
      { key: 'url', label: 'Source URL', placeholder: 'https://...' },
      { key: 'statistic', label: 'Statistic', placeholder: 'e.g. 62% of teachers reported...', long: true },
      { key: 'quote', label: 'Relevant quotation', placeholder: 'Copy a short quotation', long: true },
      { key: 'notes', label: 'Personal notes', placeholder: 'How will we use it?', long: true },
    ],
  },
  vocab: {
    label: 'Expression',
    plural: 'Vocabulary',
    blurb: 'Add persuasive expressions your team wants to use.',
    fields: [
      { key: 'expression', label: 'Expression', placeholder: 'e.g. That claim does not stand up to scrutiny.', required: true },
      { key: 'meaning', label: 'Meaning / when to use it', placeholder: 'Optional', long: true },
      { key: 'example', label: 'Example sentence', placeholder: 'Optional', long: true },
    ],
  },
}

export const ARGUMENT_PRIORITIES = ['Lead argument', 'Supporting argument', 'Backup argument'] as const

/* ---------- Challenges in Round 2 ---------- */

export const RIVAL_CHALLENGE_KINDS = [
  'Insufficient evidence',
  'Unsupported assumption',
  'Contradiction',
  'Weak reasoning',
  'Missing real-world implications',
]

/* ---------- Jury ---------- */

export const JURY_CATEGORIES = [
  { key: 'mostConvincing', label: 'Most convincing argument' },
  { key: 'strongestRebuttal', label: 'Strongest rebuttal' },
  { key: 'bestEvidence', label: 'Best use of evidence' },
  { key: 'mostHonest', label: 'Most intellectually honest team' },
] as const

/* ---------- Feedback ---------- */

export const FEEDBACK_AREAS = [
  { key: 'argumentation', label: 'Argumentation' },
  { key: 'criticalThinking', label: 'Critical thinking' },
  { key: 'spontaneous', label: 'Spontaneous speaking' },
  { key: 'rebuttal', label: 'Rebuttal ability' },
  { key: 'clarity', label: 'Clarity and persuasion' },
  { key: 'vocabulary', label: 'Vocabulary usage' },
  { key: 'grammar', label: 'Grammar and language accuracy' },
  { key: 'teamwork', label: 'Team contribution' },
] as const

export const FEEDBACK_LEVELS = ['Not rated', 'Developing', 'Secure', 'Strong', 'Outstanding']

/** Starter phrases the teacher can click to insert, then edit. */
export const FEEDBACK_PHRASES: Record<string, string[]> = {
  argumentation: [
    'Presented clear, well-structured arguments with a logical line of reasoning.',
    'Make sure every claim is followed by reasoning and a concrete example.',
  ],
  criticalThinking: [
    'Identified hidden assumptions and weighed more than one perspective.',
    'Try to test your own argument against the strongest objection before presenting it.',
  ],
  spontaneous: [
    'Responded confidently to unexpected challenges with minimal hesitation.',
    'Practise speaking from short notes so responses sound more natural.',
  ],
  rebuttal: [
    'Responded directly to the opponent’s point and explained exactly why it fails.',
    'Quote the opponent’s claim first, then rebut it step by step.',
  ],
  clarity: [
    'Spoke clearly and persuasively, with effective emphasis and pacing.',
    'Aim for shorter sentences and a clear signpost at the start of each point.',
  ],
  vocabulary: [
    'Used a good range of precise, appropriate debating expressions.',
    'Use the target expressions in a natural way rather than for their own sake.',
  ],
  grammar: [
    'Language was accurate with only minor slips that did not affect meaning.',
    'Review tense consistency and article use when giving examples.',
  ],
  teamwork: [
    'Supported teammates and contributed ideas that strengthened the team case.',
    'Invite quieter teammates in and build on their points.',
  ],
}

export const REFLECTION_QUESTIONS = [
  'Which argument challenged your original position the most?',
  'What would you do differently next time?',
  'Did your opinion change during the debate? Why?',
  'What was your biggest weakness during this session?',
]
