import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App'
import { supabaseConfigured } from './lib/supabase'
import { AuthProvider, ClockProvider } from './lib/hooks'
import { ToastProvider } from './components/ui'

function SetupNeeded() {
  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-10">
      <h1 className="font-display text-3xl font-bold text-ink-50">Connect Supabase to get started</h1>
      <p className="mt-3 text-ink-300">
        Debate Arena needs a (free) Supabase project. Locally: copy <code className="rounded bg-ink-700 px-1.5">.env.example</code> to{' '}
        <code className="rounded bg-ink-700 px-1.5">.env.local</code>, paste in your project URL and anon key, then restart{' '}
        <code className="rounded bg-ink-700 px-1.5">npm run dev</code>. On Cloudflare: add the same two variables under
        Settings &rarr; Variables and redeploy. The README has a step-by-step guide.
      </p>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {supabaseConfigured ? (
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <ClockProvider>
              <App />
            </ClockProvider>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    ) : (
      <SetupNeeded />
    )}
  </StrictMode>,
)
