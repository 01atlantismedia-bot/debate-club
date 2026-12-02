# Debate Arena (Supabase + Cloudflare)

Debate club platform for small groups on Zoom. React + Vite + TypeScript + Tailwind, **Supabase** (database, login, realtime), hosted free on **Cloudflare Pages**.

## Setup — 6 steps

### 1. Create the Supabase project
supabase.com → New project (free plan). Wait until it is ready.

### 2. Create the database
Dashboard → **SQL Editor** → New query → paste all of `supabase/schema.sql` → **Run**.

### 3. Turn on guest login for students
Dashboard → **Authentication → Sign In / Providers** → enable **Allow anonymous sign-ins**.
(Optional but easier: in the Email provider, turn off **Confirm email**.)

### 4. Create your teacher account
Dashboard → **Authentication → Users → Add user** → your email + password (tick auto-confirm).
Then SQL Editor, run (with your email):

```sql
insert into public.teachers (user_id)
select id from auth.users where email = 'you@example.com';
```

### 5. Copy the two keys
Dashboard → **Project Settings → API** → copy **Project URL** and the **anon / publishable key**.
Locally: copy `.env.example` to `.env.local`, paste both, run `npm install` and `npm run dev`.

### 6. Deploy on Cloudflare Pages
1. Push this folder to a GitHub repo.
2. Cloudflare → Workers & Pages → Create → Pages → Connect to Git → choose the repo.
3. Build command `npm run build`, output directory `dist`.
4. Variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (same values as step 5).
5. Deploy. Open the link, sign in at `/teacher/login`.

Pages serves a single-page app automatically (no `404.html` in the project). If refreshing a deep link ever gives a 404, add `public/_redirects` containing `/* /index.html 200`.

## How it works
- Students open the invite link, type a name, and get an anonymous account (no email). Joining goes through the `join_debate` database function, which checks the secret 8-character code.
- Security is in the database (Row Level Security in `schema.sql`), not in hidden buttons: only the owner changes teams, scores, settings and feedback; team preparation is private to the team and teacher; jury ballots and poll votes are private; fallacy answers are teacher-only.
- Realtime: screens update through Supabase Realtime. Timers store start/end times and use the server clock (`server_time_ms`), so every screen shows the same countdown.
- Poll totals are counted by a database trigger, so they stay right even if the teacher's tab is closed.
- Printable reports use the browser's Print → Save as PDF.

## Free-plan notes
- Supabase pauses free projects after about 7 days without activity. Open the dashboard and click Restore if that happens (run a quick debate or visit the app weekly to avoid it).
- Free Realtime limits (about 200 connections) are far above a 4–7 student club.
- Optional: enable CAPTCHA under Authentication → Attack Protection if you ever see abuse of guest sign-ins.

## Project layout
- `supabase/schema.sql` — tables, security rules, functions, realtime
- `src/lib/db.ts` — data and realtime layer over Supabase
- `src/lib/hooks.tsx` — auth, server clock, live hooks
- `src/lib/actions.ts` — create/save/delete debate, roster, participation
- `src/pages/teacher/*` — dashboard, control panel, tools, scores, reports
- `src/pages/student/*` — join, preparation room, live student screen
