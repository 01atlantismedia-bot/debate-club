import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, BarChart3, BookOpen, ClipboardList, Copy, ExternalLink, FileText, LayoutDashboard, MonitorPlay, Radio, Settings, Users } from 'lucide-react'
import { DebateProvider, useDebate } from '../../lib/hooks'
import { copyText, fmtCode, fmtDateTime } from '../../lib/utils'
import { Badge, Button, FullPageLoader, Tabs, useToast } from '../../components/ui'
import Overview from './Overview'
import Teams from './Teams'
import PrepOverview from './PrepOverview'
import LiveControl from './LiveControl'
import Scores from './Scores'
import Participation from './Participation'
import Reports from './Reports'

const TABS = [
  { value: 'overview', label: 'Overview', icon: LayoutDashboard },
  { value: 'teams', label: 'Teams', icon: Users },
  { value: 'prep', label: 'Preparation', icon: BookOpen },
  { value: 'live', label: 'Live', icon: Radio },
  { value: 'scores', label: 'Scores', icon: BarChart3 },
  { value: 'participation', label: 'Participation', icon: ClipboardList },
  { value: 'reports', label: 'Reports', icon: FileText },
] as const
type TabValue = (typeof TABS)[number]['value']

export default function DebateShell() {
  const { id, tab } = useParams()
  if (!id) return null
  return (
    <DebateProvider id={id}>
      <Inner tab={(TABS.some((t) => t.value === tab) ? tab : 'overview') as TabValue} />
    </DebateProvider>
  )
}

function Inner({ tab }: { tab: TabValue }) {
  const { id, debate, live, loading, isOwner, error } = useDebate()
  const navigate = useNavigate()
  const { push } = useToast()

  if (loading) return <FullPageLoader label="Loading debate…" />
  if (!debate || !live || !isOwner) {
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <p className="text-ink-200">{error ? `This debate could not be loaded (${error}).` : 'Debate not found, or it belongs to another account.'}</p>
        <Link to="/teacher" className="mt-4 inline-block text-accent hover:underline">
          Back to dashboard
        </Link>
      </div>
    )
  }

  const joinUrl = `${window.location.origin}/join/${debate.joinCode}`

  return (
    <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
      <Link to="/teacher" className="mb-4 inline-flex items-center gap-2 text-sm text-ink-300 hover:text-ink-50">
        <ArrowLeft className="h-4 w-4" /> Dashboard
      </Link>

      <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge tone={debate.status === 'live' ? 'accent' : debate.status === 'completed' ? 'success' : 'info'}>
              {debate.status === 'live' ? '● Live' : debate.status === 'completed' ? 'Completed' : 'Upcoming'}
            </Badge>
            <span className="text-xs text-ink-400">{fmtDateTime(debate.scheduledAt)}</span>
            <span className="font-mono text-xs text-ink-400">{fmtCode(debate.joinCode)}</span>
          </div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">{debate.title}</h1>
          <p className="mt-1 max-w-3xl text-ink-300">{debate.motion}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" icon={<Copy className="h-4 w-4" />} onClick={() => copyText(joinUrl).then(() => push('Invitation link copied'))}>
            Copy invite link
          </Button>
          <Button variant="outline" size="sm" icon={<Settings className="h-4 w-4" />} onClick={() => navigate(`/teacher/debate/${id}/edit`)}>
            Settings
          </Button>
          <Button variant="primary" size="sm" icon={<MonitorPlay className="h-4 w-4" />} onClick={() => window.open(`/stage/${id}`, 'debate-stage')}>
            Open stage <ExternalLink className="h-3 w-3 opacity-60" />
          </Button>
        </div>
      </header>

      <Tabs
        className="mb-6"
        value={tab}
        onChange={(v) => navigate(`/teacher/debate/${id}/${v}`)}
        tabs={TABS.map((t) => ({
          value: t.value,
          label: (
            <>
              <t.icon className="h-4 w-4" />
              {t.label}
            </>
          ),
          badge: t.value === 'live' && debate.status === 'live' ? <span className="h-2 w-2 animate-pulse-soft rounded-full bg-accent" /> : undefined,
        }))}
      />

      {tab === 'overview' && <Overview />}
      {tab === 'teams' && <Teams />}
      {tab === 'prep' && <PrepOverview />}
      {tab === 'live' && <LiveControl />}
      {tab === 'scores' && <Scores />}
      {tab === 'participation' && <Participation />}
      {tab === 'reports' && <Reports />}
    </div>
  )
}
