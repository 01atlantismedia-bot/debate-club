import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** False until the environment variables are filled in; the app shows a setup screen instead of crashing. */
export const supabaseConfigured = Boolean(url && key)

// The anon / publishable key is designed to be public: Row Level Security (supabase/schema.sql)
// is what protects the data. Sessions (teacher login and anonymous student identity) are kept in
// localStorage by supabase-js and refreshed automatically.
export const supabase = createClient(url ?? 'http://localhost:54321', key ?? 'missing-key', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
  realtime: { params: { eventsPerSecond: 20 } },
})
