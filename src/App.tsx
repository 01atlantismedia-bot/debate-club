import { Suspense, lazy } from 'react'
import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './lib/hooks'
import { FullPageLoader } from './components/ui'
import Home from './pages/Home'
import Join from './pages/Join'
import Login from './pages/Login'

const Dashboard = lazy(() => import('./pages/teacher/Dashboard'))
const DebateEditor = lazy(() => import('./pages/teacher/DebateEditor'))
const DebateShell = lazy(() => import('./pages/teacher/DebateShell'))
const Stage = lazy(() => import('./pages/Stage'))
const StudentShell = lazy(() => import('./pages/student/StudentShell'))
const ReportPage = lazy(() => import('./pages/ReportPage'))

function RequireTeacher({ children }: { children: ReactNode }) {
  const { loading, isTeacher, teacherAllowed } = useAuth()
  if (loading || (isTeacher && teacherAllowed === null)) return <FullPageLoader />
  if (!isTeacher || !teacherAllowed) return <Navigate to="/teacher/login" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/join/:code?" element={<Join />} />
        <Route path="/teacher/login" element={<Login />} />
        <Route path="/teacher" element={<RequireTeacher><Dashboard /></RequireTeacher>} />
        <Route path="/teacher/new" element={<RequireTeacher><DebateEditor /></RequireTeacher>} />
        <Route path="/teacher/debate/:id/edit" element={<RequireTeacher><DebateEditor /></RequireTeacher>} />
        <Route path="/teacher/debate/:id/:tab?" element={<RequireTeacher><DebateShell /></RequireTeacher>} />
        <Route path="/stage/:id" element={<Stage />} />
        <Route path="/d/:id/:tab?" element={<StudentShell />} />
        <Route path="/report/:id" element={<ReportPage scope="teacher" />} />
        <Route path="/report/:id/me" element={<ReportPage scope="student" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
