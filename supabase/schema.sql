-- =====================================================================
-- Debate Arena — Supabase schema (tables, Row Level Security, functions)
--
-- HOW TO USE: Supabase dashboard -> SQL Editor -> New query -> paste this whole
-- file -> Run. Safe to run once on a fresh project.
--
-- Identities
--   * Teacher: email/password account that is ALSO listed in public.teachers
--     (added once with the SQL shown in the README). Only listed teachers can
--     create debates.
--   * Student: anonymous Supabase Auth user who joined with the secret
--     invitation code (public.join_debate). Their member row id = their user id.
--
-- Principles (same as the original Firestore rules)
--   * Everything teacher-controlled (teams, positions, scores, live state,
--     feedback, participation, settings) is writable only by the debate owner.
--   * Students can only create/edit rows that carry their own user id.
--   * Team preparation is readable only by that team and the teacher.
--   * Secret data (fallacy answers, private jury ballots, per-voter poll
--     votes, pending audience questions) is never readable by other students.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Generic trigger: keep updated_at fresh on the server clock
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Teacher allow-list
-- ---------------------------------------------------------------------
create table if not exists public.teachers (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Debates
-- ---------------------------------------------------------------------
create table if not exists public.debates (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null references auth.users (id) on delete cascade,
  title           text not null default '',
  motion          text not null default '',
  description     text not null default '',
  scheduled_at    timestamptz,
  prep_deadline   timestamptz,
  prep_opens_at   timestamptz not null default now(),
  prep_open       boolean not null default false,
  team_count      int not null default 2 check (team_count in (2, 3)),
  duration_min    int not null default 60,
  audience_voting boolean not null default true,
  challenge_cards boolean not null default true,
  status          text not null default 'upcoming' check (status in ('upcoming', 'live', 'completed')),
  closed          boolean not null default false,
  join_open       boolean not null default true,
  join_code       text not null unique check (join_code ~ '^[A-Z0-9]{8}$'),
  expected_names  text[] not null default '{}',
  rounds          jsonb not null default '[]'::jsonb,
  cross_data      jsonb not null default '{}'::jsonb,
  result          jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists debates_owner_idx on public.debates (owner_id);
drop trigger if exists debates_touch on public.debates;
create trigger debates_touch before update on public.debates
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Teams, members, live state
-- ---------------------------------------------------------------------
create table if not exists public.teams (
  debate_id  uuid not null references public.debates (id) on delete cascade,
  id         text not null,
  name       text not null default '',
  color      text not null default 'amber',
  position   text not null default '',
  sort_order int not null default 0,
  primary key (debate_id, id)
);

create table if not exists public.members (
  debate_id uuid not null references public.debates (id) on delete cascade,
  id        text not null default gen_random_uuid()::text,   -- = auth user id for students
  uid       uuid,
  name      text not null check (char_length(name) between 1 and 40),
  team_id   text,
  manual    boolean not null default false,
  join_code text not null default '',
  joined_at timestamptz not null default now(),
  primary key (debate_id, id),
  foreign key (debate_id, team_id) references public.teams (debate_id, id) on delete set null (team_id)
);

create table if not exists public.live_state (
  debate_id             uuid not null references public.debates (id) on delete cascade,
  id                    text not null default 'state' check (id = 'state'),
  phase                 text not null default 'lobby',
  round_index           int not null default -1,
  timer                 jsonb not null default '{}'::jsonb,
  pressure              jsonb not null default '{}'::jsonb,
  current_team_id       text,
  current_speaker_id    text,
  current_speaker_name  text,
  cross_data            jsonb not null default '{"turn":0,"phase":"idle"}'::jsonb,
  tool                  text not null default 'none',
  card                  jsonb,
  poll_id               text,
  question              jsonb,
  challenge             jsonb,
  vocab                 jsonb,
  fallacy               jsonb,
  quickfire             jsonb,
  scores_visible        boolean not null default false,
  results_published     boolean not null default false,
  jury_open             boolean not null default false,
  jury_revealed         boolean not null default false,
  jury_results          jsonb,
  updated_at            timestamptz not null default now(),
  primary key (debate_id, id)
);
drop trigger if exists live_state_touch on public.live_state;
create trigger live_state_touch before update on public.live_state
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Preparation room
-- ---------------------------------------------------------------------
create table if not exists public.prep (
  debate_id   uuid not null references public.debates (id) on delete cascade,
  id          text not null default gen_random_uuid()::text,
  type        text not null check (type in ('argument', 'counter', 'question', 'evidence', 'vocab')),
  team_id     text not null,
  author_id   uuid not null,
  author_name text not null check (char_length(author_name) between 1 and 40),
  fields      jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (debate_id, id)
);
create index if not exists prep_team_idx on public.prep (debate_id, team_id);
drop trigger if exists prep_touch on public.prep;
create trigger prep_touch before update on public.prep
  for each row execute function public.set_updated_at();

create table if not exists public.prep_comments (
  debate_id   uuid not null references public.debates (id) on delete cascade,
  id          text not null default gen_random_uuid()::text,
  item_id     text not null,
  team_id     text not null,
  author_id   uuid not null,
  author_name text not null default '',
  text        text not null check (char_length(text) between 1 and 500),
  created_at  timestamptz not null default now(),
  primary key (debate_id, id)
);

create table if not exists public.vocabulary (
  debate_id  uuid not null references public.debates (id) on delete cascade,
  id         text not null default gen_random_uuid()::text,
  expression text not null default '',
  meaning    text not null default '',
  example    text not null default '',
  challenge  text not null default '',
  created_at timestamptz not null default now(),
  primary key (debate_id, id)
);

-- ---------------------------------------------------------------------
-- Teacher banks (cards, quick-fire, fallacies) and challenge history
-- ---------------------------------------------------------------------
create table if not exists public.cards (
  debate_id uuid not null references public.debates (id) on delete cascade,
  id        text not null default gen_random_uuid()::text,
  title     text not null default '',
  text      text not null default '',
  category  text not null default 'Creativity',
  seconds   int  not null default 60,
  enabled   boolean not null default true,
  custom    boolean not null default false,
  primary key (debate_id, id)
);

create table if not exists public.quickfire (
  debate_id uuid not null references public.debates (id) on delete cascade,
  id        text not null default gen_random_uuid()::text,
  text      text not null default '',
  primary key (debate_id, id)
);

create table if not exists public.fallacies (
  debate_id   uuid not null references public.debates (id) on delete cascade,
  id          text not null default gen_random_uuid()::text,
  fallacy     text not null default '',
  argument    text not null default '',
  explanation text not null default '',
  primary key (debate_id, id)
);

create table if not exists public.challenge_log (
  debate_id uuid not null references public.debates (id) on delete cascade,
  id        text not null default gen_random_uuid()::text,
  title     text not null default '',
  team_name text not null default '',
  at        bigint not null default (extract(epoch from now()) * 1000)::bigint,
  primary key (debate_id, id)
);

-- ---------------------------------------------------------------------
-- Polls (public counts are kept by a trigger; individual votes stay private)
-- ---------------------------------------------------------------------
create table if not exists public.polls (
  debate_id    uuid not null references public.debates (id) on delete cascade,
  id           text not null default gen_random_uuid()::text,
  question     text not null default '',
  type         text not null default 'yesno' check (type in ('yesno', 'choice')),
  options      text[] not null default '{}',
  anonymous    boolean not null default true,
  status       text not null default 'open' check (status in ('open', 'closed')),
  show_results boolean not null default true,
  counts       int[] not null default '{}',
  total        int not null default 0,
  created_at   timestamptz not null default now(),
  primary key (debate_id, id)
);

create table if not exists public.poll_votes (
  debate_id    uuid not null,
  poll_id      text not null,
  id           text not null,                       -- voter's user id
  option_index int  not null check (option_index >= 0),
  name         text,
  at           bigint not null default (extract(epoch from now()) * 1000)::bigint,
  primary key (debate_id, poll_id, id),
  foreign key (debate_id, poll_id) references public.polls (debate_id, id) on delete cascade
);

-- ---------------------------------------------------------------------
-- Audience questions, team challenges, fallacy answers, jury ballots
-- ---------------------------------------------------------------------
create table if not exists public.audience_questions (
  debate_id   uuid not null references public.debates (id) on delete cascade,
  id          text not null default gen_random_uuid()::text,
  text        text not null check (char_length(text) between 1 and 300),
  author_id   uuid not null,
  author_name text not null default '',
  anonymous   boolean not null default false,
  status      text not null default 'pending' check (status in ('pending', 'approved', 'answered', 'rejected')),
  created_at  timestamptz not null default now(),
  primary key (debate_id, id)
);

create table if not exists public.public_questions (
  debate_id   uuid not null references public.debates (id) on delete cascade,
  id          text not null,
  text        text not null default '',
  author_name text not null default '',
  status      text not null default 'approved' check (status in ('approved', 'answered')),
  created_at  timestamptz not null default now(),
  primary key (debate_id, id)
);

create table if not exists public.rival_challenges (
  debate_id      uuid not null references public.debates (id) on delete cascade,
  id             text not null default gen_random_uuid()::text,
  from_team_id   text not null,
  target_team_id text not null,
  author_id      uuid not null,
  author_name    text not null default '',
  kind           text not null default '',
  text           text not null check (char_length(text) between 1 and 400),
  status         text not null default 'pending' check (status in ('pending', 'shown', 'dismissed')),
  created_at     timestamptz not null default now(),
  primary key (debate_id, id)
);

create table if not exists public.responses (
  debate_id   uuid not null references public.debates (id) on delete cascade,
  id          text not null,                        -- "<fallacy key>_<user id>"
  key         text not null,
  author_id   uuid not null,
  author_name text not null default '',
  choice      text not null default '',
  explanation text not null default '' check (char_length(explanation) <= 600),
  at          bigint not null default (extract(epoch from now()) * 1000)::bigint,
  primary key (debate_id, id)
);

create table if not exists public.jury (
  debate_id          uuid not null references public.debates (id) on delete cascade,
  id                 text not null,                 -- voter's user id
  voter_team_id      text not null,
  most_convincing    text not null,
  strongest_rebuttal text not null,
  best_evidence      text not null,
  most_honest        text not null,
  at                 bigint not null default (extract(epoch from now()) * 1000)::bigint,
  primary key (debate_id, id)
);

-- ---------------------------------------------------------------------
-- Scores, participation, feedback, reports, reflections
-- ---------------------------------------------------------------------
create table if not exists public.scores (
  debate_id     uuid not null references public.debates (id) on delete cascade,
  id            text not null,                      -- team id
  team_id       text not null default '',
  argument      int  not null default 0 check (argument between 0 and 5),
  evidence      int  not null default 0 check (evidence between 0 and 5),
  rebuttal      int  not null default 0 check (rebuttal between 0 and 5),
  thinking      int  not null default 0 check (thinking between 0 and 5),
  collaboration int  not null default 0 check (collaboration between 0 and 5),
  note          text not null default '',
  primary key (debate_id, id)
);

create table if not exists public.participation (
  debate_id    uuid not null references public.debates (id) on delete cascade,
  id           text not null,                       -- member id
  argument     int not null default 0,
  question     int not null default 0,
  response     int not null default 0,
  challenge    int not null default 0,
  contribution int not null default 0,
  vocab        int not null default 0,
  primary key (debate_id, id)
);

create table if not exists public.feedback (
  debate_id uuid not null references public.debates (id) on delete cascade,
  id        text not null,                          -- member id
  areas     jsonb not null default '{}'::jsonb,
  overall   text not null default '',
  primary key (debate_id, id)
);

create table if not exists public.reports (
  debate_id            uuid not null references public.debates (id) on delete cascade,
  id                   text not null,               -- team id
  strongest_argument   text not null default '',
  strongest_rebuttal   text not null default '',
  successful_challenge text not null default '',
  weaknesses           text not null default '',
  overall              text not null default '',
  primary key (debate_id, id)
);

create table if not exists public.reflections (
  debate_id    uuid not null references public.debates (id) on delete cascade,
  id           text not null,                       -- student's user id
  q1           text not null default '',
  q2           text not null default '',
  q3           text not null default '',
  q4           text not null default '',
  submitted_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  primary key (debate_id, id)
);

-- =====================================================================
-- Helper functions (SECURITY DEFINER so policies never recurse)
-- =====================================================================
create or replace function public.is_teacher()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.teachers t where t.user_id = auth.uid())
     and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
$$;

create or replace function public.is_owner(d uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.debates x where x.id = d and x.owner_id = auth.uid())
$$;

create or replace function public.is_member(d uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.members m where m.debate_id = d and m.id = auth.uid()::text)
$$;

create or replace function public.my_team(d uuid)
returns text
language sql stable security definer set search_path = public
as $$
  select m.team_id from public.members m where m.debate_id = d and m.id = auth.uid()::text
$$;

create or replace function public.in_team(d uuid, t text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select t is not null and exists (
    select 1 from public.members m
    where m.debate_id = d and m.id = auth.uid()::text and m.team_id = t
  )
$$;

create or replace function public.team_exists(d uuid, t text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select t is not null and exists (select 1 from public.teams x where x.debate_id = d and x.id = t)
$$;

create or replace function public.prep_is_open(d uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.debates x where x.id = d and (x.prep_open or now() >= x.prep_opens_at))
$$;

create or replace function public.debate_not_closed(d uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.debates x where x.id = d and not x.closed)
$$;

create or replace function public.live_flag(d uuid, flag text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((
    select case flag
      when 'scores_visible'    then l.scores_visible
      when 'results_published' then l.results_published
      when 'jury_open'         then l.jury_open
      else false
    end
    from public.live_state l
    where l.debate_id = d
  ), false)
$$;

create or replace function public.poll_accepts_vote(d uuid, p text, idx int)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.debates x
    join public.polls pl on pl.debate_id = x.id
    where x.id = d and pl.id = p
      and x.audience_voting
      and pl.status = 'open'
      and idx >= 0
      and idx < coalesce(array_length(pl.options, 1), 0)
  )
$$;

-- A jury ballot is valid only if the voter is on a team and names four OTHER, existing teams.
create or replace function public.jury_ballot_ok(d uuid, voter text, a text, b text, c text, e text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.my_team(d) is not null
     and voter = public.my_team(d)
     and a <> voter and b <> voter and c <> voter and e <> voter
     and public.team_exists(d, a) and public.team_exists(d, b)
     and public.team_exists(d, c) and public.team_exists(d, e)
$$;

-- =====================================================================
-- Triggers that enforce "who may change what" inside a row
-- =====================================================================

-- Students may only rename themselves; the teacher may change anything.
create or replace function public.members_guard()
returns trigger
language plpgsql
as $$
begin
  if public.is_owner(old.debate_id) then
    return new;
  end if;
  if new.debate_id is distinct from old.debate_id
     or new.id is distinct from old.id
     or new.uid is distinct from old.uid
     or new.team_id is distinct from old.team_id
     or new.manual is distinct from old.manual
     or new.join_code is distinct from old.join_code then
    raise exception 'Students can only change their own name.' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists members_guard_trg on public.members;
create trigger members_guard_trg before update on public.members
  for each row execute function public.members_guard();

-- Preparation items: the author can edit the content, never identity/team/type.
create or replace function public.prep_guard()
returns trigger
language plpgsql
as $$
begin
  if new.debate_id is distinct from old.debate_id
     or new.id is distinct from old.id
     or new.author_id is distinct from old.author_id
     or new.team_id is distinct from old.team_id
     or new.type is distinct from old.type then
    raise exception 'Author, team and type of a preparation item cannot be changed.' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists prep_guard_trg on public.prep;
create trigger prep_guard_trg before update on public.prep
  for each row execute function public.prep_guard();

-- Keep the public poll counts correct without needing the teacher's browser.
create or replace function public.recount_poll()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  d uuid := coalesce(new.debate_id, old.debate_id);
  p text := coalesce(new.poll_id, old.poll_id);
begin
  update public.polls pl
     set counts = coalesce((
           select array_agg(
                    (select count(*) from public.poll_votes v
                      where v.debate_id = d and v.poll_id = p and v.option_index = i)::int
                    order by i)
             from generate_series(0, coalesce(array_length(pl.options, 1), 0) - 1) as i
         ), '{}'::int[]),
         total = (select count(*) from public.poll_votes v where v.debate_id = d and v.poll_id = p)
   where pl.debate_id = d and pl.id = p;
  return null;
end;
$$;
drop trigger if exists poll_votes_recount on public.poll_votes;
create trigger poll_votes_recount after insert or update or delete on public.poll_votes
  for each row execute function public.recount_poll();

-- =====================================================================
-- Functions the app calls directly
-- =====================================================================

-- Server clock in milliseconds: every screen uses it to keep timers identical.
create or replace function public.server_time_ms()
returns bigint
language sql stable
as $$
  select (extract(epoch from clock_timestamp()) * 1000)::bigint
$$;

-- Lets a student see which debate a code belongs to WITHOUT being able to list debates.
create or replace function public.get_join_preview(p_code text)
returns table (debate_id uuid, title text, motion text, expected_names text[], open boolean)
language sql stable security definer set search_path = public
as $$
  select d.id, d.title, d.motion, d.expected_names, d.join_open
    from public.debates d
   where d.join_code = upper(btrim(p_code))
   limit 1
$$;

-- The ONLY way a student becomes a member: needs the exact code, an open room and a valid name.
create or replace function public.join_debate(p_code text, p_name text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  d  public.debates;
  nm text := btrim(coalesce(p_name, ''));
begin
  if auth.uid() is null then
    raise exception 'Please reload the page and try again.' using errcode = '42501';
  end if;

  select * into d from public.debates where join_code = upper(btrim(p_code));
  if not found then
    raise exception 'That invitation code was not found. Check it with your teacher.' using errcode = 'P0002';
  end if;

  -- Already joined on this device: just let them back in.
  if exists (select 1 from public.members m where m.debate_id = d.id and m.id = auth.uid()::text) then
    return d.id;
  end if;

  if not d.join_open then
    raise exception 'This debate room is closed to new participants.' using errcode = 'P0001';
  end if;
  if char_length(nm) not between 1 and 40 then
    raise exception 'Please enter your name (1 to 40 characters).' using errcode = '22023';
  end if;

  insert into public.members (debate_id, id, uid, name, team_id, manual, join_code)
  values (d.id, auth.uid()::text, auth.uid(), nm, null, false, d.join_code);
  return d.id;
end;
$$;

-- Atomic +1 / -1 on the teacher's participation tracker.
create or replace function public.mark_participation(p_debate uuid, p_member text, p_kind text, p_delta int)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_owner(p_debate) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  if p_kind not in ('argument', 'question', 'response', 'challenge', 'contribution', 'vocab') then
    raise exception 'Unknown participation type.' using errcode = '22023';
  end if;
  if p_delta not in (1, -1) then
    raise exception 'Delta must be 1 or -1.' using errcode = '22023';
  end if;
  execute format(
    'insert into public.participation (debate_id, id, %1$I) values ($1, $2, greatest(0, $3)) '
    'on conflict (debate_id, id) do update set %1$I = greatest(0, public.participation.%1$I + $3)',
    p_kind
  ) using p_debate, p_member, p_delta;
end;
$$;

-- Only signed-in users (teachers and anonymous students) may call these.
revoke all on function public.is_teacher() from public, anon;
revoke all on function public.is_owner(uuid) from public, anon;
revoke all on function public.is_member(uuid) from public, anon;
revoke all on function public.my_team(uuid) from public, anon;
revoke all on function public.in_team(uuid, text) from public, anon;
revoke all on function public.team_exists(uuid, text) from public, anon;
revoke all on function public.prep_is_open(uuid) from public, anon;
revoke all on function public.debate_not_closed(uuid) from public, anon;
revoke all on function public.live_flag(uuid, text) from public, anon;
revoke all on function public.poll_accepts_vote(uuid, text, int) from public, anon;
revoke all on function public.jury_ballot_ok(uuid, text, text, text, text, text) from public, anon;
revoke all on function public.server_time_ms() from public, anon;
revoke all on function public.get_join_preview(text) from public, anon;
revoke all on function public.join_debate(text, text) from public, anon;
revoke all on function public.mark_participation(uuid, text, text, int) from public, anon;

grant execute on function public.is_teacher() to authenticated;
grant execute on function public.is_owner(uuid) to authenticated;
grant execute on function public.is_member(uuid) to authenticated;
grant execute on function public.my_team(uuid) to authenticated;
grant execute on function public.in_team(uuid, text) to authenticated;
grant execute on function public.team_exists(uuid, text) to authenticated;
grant execute on function public.prep_is_open(uuid) to authenticated;
grant execute on function public.debate_not_closed(uuid) to authenticated;
grant execute on function public.live_flag(uuid, text) to authenticated;
grant execute on function public.poll_accepts_vote(uuid, text, int) to authenticated;
grant execute on function public.jury_ballot_ok(uuid, text, text, text, text, text) to authenticated;
grant execute on function public.server_time_ms() to authenticated;
grant execute on function public.get_join_preview(text) to authenticated;
grant execute on function public.join_debate(text, text) to authenticated;
grant execute on function public.mark_participation(uuid, text, text, int) to authenticated;

-- =====================================================================
-- Table privileges: only signed-in users (teachers + anonymous students) touch
-- tables, and Row Level Security below decides which rows.
-- =====================================================================
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.teachers           enable row level security;
alter table public.debates            enable row level security;
alter table public.teams              enable row level security;
alter table public.members            enable row level security;
alter table public.live_state         enable row level security;
alter table public.prep               enable row level security;
alter table public.prep_comments      enable row level security;
alter table public.vocabulary         enable row level security;
alter table public.cards              enable row level security;
alter table public.quickfire          enable row level security;
alter table public.fallacies          enable row level security;
alter table public.challenge_log      enable row level security;
alter table public.polls              enable row level security;
alter table public.poll_votes         enable row level security;
alter table public.audience_questions enable row level security;
alter table public.public_questions   enable row level security;
alter table public.rival_challenges   enable row level security;
alter table public.responses          enable row level security;
alter table public.jury               enable row level security;
alter table public.scores             enable row level security;
alter table public.participation      enable row level security;
alter table public.feedback           enable row level security;
alter table public.reports            enable row level security;
alter table public.reflections        enable row level security;

-- ---------- teachers: read your own entry, never write ----------
drop policy if exists teachers_read on public.teachers;
create policy teachers_read on public.teachers for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------- debates ----------
drop policy if exists debates_select on public.debates;
create policy debates_select on public.debates for select to authenticated
  using (owner_id = (select auth.uid()) or public.is_member(id));
drop policy if exists debates_insert on public.debates;
create policy debates_insert on public.debates for insert to authenticated
  with check (public.is_teacher() and owner_id = (select auth.uid()));
drop policy if exists debates_update on public.debates;
create policy debates_update on public.debates for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
drop policy if exists debates_delete on public.debates;
create policy debates_delete on public.debates for delete to authenticated
  using (owner_id = (select auth.uid()));

-- ---------- teams ----------
drop policy if exists teams_select on public.teams;
create policy teams_select on public.teams for select to authenticated
  using (public.is_owner(debate_id) or public.is_member(debate_id));
drop policy if exists teams_write on public.teams;
create policy teams_write on public.teams for all to authenticated
  using (public.is_owner(debate_id)) with check (public.is_owner(debate_id));

-- ---------- members (students join only through join_debate()) ----------
drop policy if exists members_select on public.members;
create policy members_select on public.members for select to authenticated
  using (public.is_owner(debate_id) or public.is_member(debate_id) or id = (select auth.uid())::text);
drop policy if exists members_insert on public.members;
create policy members_insert on public.members for insert to authenticated
  with check (public.is_owner(debate_id));
drop policy if exists members_update on public.members;
create policy members_update on public.members for update to authenticated
  using (public.is_owner(debate_id) or id = (select auth.uid())::text)
  with check (public.is_owner(debate_id) or id = (select auth.uid())::text);
drop policy if exists members_delete on public.members;
create policy members_delete on public.members for delete to authenticated
  using (public.is_owner(debate_id) or id = (select auth.uid())::text);

-- ---------- live state ----------
drop policy if exists live_select on public.live_state;
create policy live_select on public.live_state for select to authenticated
  using (public.is_owner(debate_id) or public.is_member(debate_id));
drop policy if exists live_write on public.live_state;
create policy live_write on public.live_state for all to authenticated
  using (public.is_owner(debate_id)) with check (public.is_owner(debate_id));

-- ---------- team preparation (private to team + teacher) ----------
drop policy if exists prep_select on public.prep;
create policy prep_select on public.prep for select to authenticated
  using (public.is_owner(debate_id) or public.in_team(debate_id, team_id));
drop policy if exists prep_insert on public.prep;
create policy prep_insert on public.prep for insert to authenticated
  with check (
    public.in_team(debate_id, team_id)
    and public.prep_is_open(debate_id)
    and author_id = (select auth.uid())
    and jsonb_typeof(fields) = 'object'
  );
drop policy if exists prep_update on public.prep;
create policy prep_update on public.prep for update to authenticated
  using (public.in_team(debate_id, team_id) and author_id = (select auth.uid()))
  with check (public.in_team(debate_id, team_id) and author_id = (select auth.uid()) and jsonb_typeof(fields) = 'object');
drop policy if exists prep_delete on public.prep;
create policy prep_delete on public.prep for delete to authenticated
  using (public.is_owner(debate_id) or author_id = (select auth.uid()));

drop policy if exists prep_comments_select on public.prep_comments;
create policy prep_comments_select on public.prep_comments for select to authenticated
  using (public.is_owner(debate_id) or public.in_team(debate_id, team_id));
drop policy if exists prep_comments_insert on public.prep_comments;
create policy prep_comments_insert on public.prep_comments for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and (public.is_owner(debate_id) or public.in_team(debate_id, team_id))
  );
drop policy if exists prep_comments_delete on public.prep_comments;
create policy prep_comments_delete on public.prep_comments for delete to authenticated
  using (public.is_owner(debate_id) or author_id = (select auth.uid()));

-- ---------- teacher-provided vocabulary (students can read) ----------
drop policy if exists vocabulary_select on public.vocabulary;
create policy vocabulary_select on public.vocabulary for select to authenticated
  using (public.is_owner(debate_id) or public.is_member(debate_id));
drop policy if exists vocabulary_write on public.vocabulary;
create policy vocabulary_write on public.vocabulary for all to authenticated
  using (public.is_owner(debate_id)) with check (public.is_owner(debate_id));

-- ---------- teacher-only banks ----------
drop policy if exists cards_owner on public.cards;
create policy cards_owner on public.cards for all to authenticated
  using (public.is_owner(debate_id)) with check (public.is_owner(debate_id));
drop policy if exists quickfire_owner on public.quickfire;
create policy quickfire_owner on public.quickfire for all to authenticated
  using (public.is_owner(debate_id)) with check (public.is_owner(debate_id));
drop policy if exists fallacies_owner on public.fallacies;
create policy fallacies_owner on public.fallacies for all to authenticated
  using (public.is_owner(debate_id)) with check (public.is_owner(debate_id));

drop policy if exists challenge_log_select on public.challenge_log;
create policy challenge_log_select on public.challenge_log for select to authenticated
  using (public.is_owner(debate_id) or public.is_member(debate_id));
drop policy if exists challenge_log_write on public.challenge_log;
create policy challenge_log_write on public.challenge_log for all to authenticated
  using (public.is_owner(debate_id)) with check (public.is_owner(debate_id));

-- ---------- polls ----------
drop policy if exists polls_select on public.polls;
create policy polls_select on public.polls for select to authenticated
  using (public.is_owner(debate_id) or public.is_member(debate_id));
drop policy if exists polls_write on public.polls;
create policy polls_write on public.polls for all to authenticated
  using (public.is_owner(debate_id)) with check (public.is_owner(debate_id));

-- Individual votes are never visible to other students.
drop policy if exists poll_votes_select on public.poll_votes;
create policy poll_votes_select on public.poll_votes for select to authenticated
  using (public.is_owner(debate_id) or id = (select auth.uid())::text);
drop policy if exists poll_votes_insert on public.poll_votes;
create policy poll_votes_insert on public.poll_votes for insert to authenticated
  with check (
    public.is_member(debate_id)
    and id = (select auth.uid())::text
    and public.poll_accepts_vote(debate_id, poll_id, option_index)
  );
drop policy if exists poll_votes_update on public.poll_votes;
create policy poll_votes_update on public.poll_votes for update to authenticated
  using (id = (select auth.uid())::text)
  with check (
    public.is_member(debate_id)
    and id = (select auth.uid())::text
    and public.poll_accepts_vote(debate_id, poll_id, option_index)
  );
drop policy if exists poll_votes_delete on public.poll_votes;
create policy poll_votes_delete on public.poll_votes for delete to authenticated
  using (public.is_owner(debate_id));

-- ---------- audience questions ----------
drop policy if exists audience_questions_select on public.audience_questions;
create policy audience_questions_select on public.audience_questions for select to authenticated
  using (public.is_owner(debate_id) or author_id = (select auth.uid()));
drop policy if exists audience_questions_insert on public.audience_questions;
create policy audience_questions_insert on public.audience_questions for insert to authenticated
  with check (public.is_member(debate_id) and author_id = (select auth.uid()) and status = 'pending');
drop policy if exists audience_questions_update on public.audience_questions;
create policy audience_questions_update on public.audience_questions for update to authenticated
  using (public.is_owner(debate_id)) with check (public.is_owner(debate_id));
drop policy if exists audience_questions_delete on public.audience_questions;
create policy audience_questions_delete on public.audience_questions for delete to authenticated
  using (public.is_owner(debate_id) or author_id = (select auth.uid()));

drop policy if exists public_questions_select on public.public_questions;
create policy public_questions_select on public.public_questions for select to authenticated
  using (public.is_owner(debate_id) or public.is_member(debate_id));
drop policy if exists public_questions_write on public.public_questions;
create policy public_questions_write on public.public_questions for all to authenticated
  using (public.is_owner(debate_id)) with check (public.is_owner(debate_id));

-- ---------- round 2 challenges between teams ----------
drop policy if exists rival_challenges_select on public.rival_challenges;
create policy rival_challenges_select on public.rival_challenges for select to authenticated
  using (public.is_owner(debate_id) or author_id = (select auth.uid()));
drop policy if exists rival_challenges_insert on public.rival_challenges;
create policy rival_challenges_insert on public.rival_challenges for insert to authenticated
  with check (
    public.in_team(debate_id, from_team_id)
    and author_id = (select auth.uid())
    and status = 'pending'
    and public.team_exists(debate_id, target_team_id)
    and target_team_id <> from_team_id
  );
drop policy if exists rival_challenges_update on public.rival_challenges;
create policy rival_challenges_update on public.rival_challenges for update to authenticated
  using (public.is_owner(debate_id)) with check (public.is_owner(debate_id));
drop policy if exists rival_challenges_delete on public.rival_challenges;
create policy rival_challenges_delete on public.rival_challenges for delete to authenticated
  using (public.is_owner(debate_id) or author_id = (select auth.uid()));

-- ---------- "spot the fallacy" answers (correct answers live only in the teacher-only bank) ----------
drop policy if exists responses_select on public.responses;
create policy responses_select on public.responses for select to authenticated
  using (public.is_owner(debate_id) or author_id = (select auth.uid()));
drop policy if exists responses_insert on public.responses;
create policy responses_insert on public.responses for insert to authenticated
  with check (
    public.is_member(debate_id)
    and author_id = (select auth.uid())
    and id = key || '_' || (select auth.uid())::text
  );
drop policy if exists responses_update on public.responses;
create policy responses_update on public.responses for update to authenticated
  using (author_id = (select auth.uid()))
  with check (
    public.is_member(debate_id)
    and author_id = (select auth.uid())
    and id = key || '_' || (select auth.uid())::text
  );
drop policy if exists responses_delete on public.responses;
create policy responses_delete on public.responses for delete to authenticated
  using (public.is_owner(debate_id));

-- ---------- final jury (private ballots; cannot vote for own team) ----------
drop policy if exists jury_select on public.jury;
create policy jury_select on public.jury for select to authenticated
  using (public.is_owner(debate_id) or id = (select auth.uid())::text);
drop policy if exists jury_insert on public.jury;
create policy jury_insert on public.jury for insert to authenticated
  with check (
    public.is_member(debate_id)
    and id = (select auth.uid())::text
    and public.live_flag(debate_id, 'jury_open')
    and public.jury_ballot_ok(debate_id, voter_team_id, most_convincing, strongest_rebuttal, best_evidence, most_honest)
  );
drop policy if exists jury_update on public.jury;
create policy jury_update on public.jury for update to authenticated
  using (id = (select auth.uid())::text)
  with check (
    public.is_member(debate_id)
    and id = (select auth.uid())::text
    and public.live_flag(debate_id, 'jury_open')
    and public.jury_ballot_ok(debate_id, voter_team_id, most_convincing, strongest_rebuttal, best_evidence, most_honest)
  );
drop policy if exists jury_delete on public.jury;
create policy jury_delete on public.jury for delete to authenticated
  using (public.is_owner(debate_id));

-- ---------- scores: teacher writes; students read only once revealed ----------
drop policy if exists scores_select on public.scores;
create policy scores_select on public.scores for select to authenticated
  using (public.is_owner(debate_id) or (public.is_member(debate_id) and public.live_flag(debate_id, 'scores_visible')));
drop policy if exists scores_write on public.scores;
create policy scores_write on public.scores for all to authenticated
  using (public.is_owner(debate_id)) with check (public.is_owner(debate_id));

-- ---------- participation tracker (teacher only) ----------
drop policy if exists participation_owner on public.participation;
create policy participation_owner on public.participation for all to authenticated
  using (public.is_owner(debate_id)) with check (public.is_owner(debate_id));

-- ---------- feedback & reports: students see them only once published ----------
drop policy if exists feedback_select on public.feedback;
create policy feedback_select on public.feedback for select to authenticated
  using (public.is_owner(debate_id) or (id = (select auth.uid())::text and public.live_flag(debate_id, 'results_published')));
drop policy if exists feedback_write on public.feedback;
create policy feedback_write on public.feedback for all to authenticated
  using (public.is_owner(debate_id)) with check (public.is_owner(debate_id));

drop policy if exists reports_select on public.reports;
create policy reports_select on public.reports for select to authenticated
  using (public.is_owner(debate_id) or (public.is_member(debate_id) and public.live_flag(debate_id, 'results_published')));
drop policy if exists reports_write on public.reports;
create policy reports_write on public.reports for all to authenticated
  using (public.is_owner(debate_id)) with check (public.is_owner(debate_id));

-- ---------- student reflections ----------
drop policy if exists reflections_select on public.reflections;
create policy reflections_select on public.reflections for select to authenticated
  using (public.is_owner(debate_id) or id = (select auth.uid())::text);
drop policy if exists reflections_insert on public.reflections;
create policy reflections_insert on public.reflections for insert to authenticated
  with check (public.is_member(debate_id) and id = (select auth.uid())::text and public.debate_not_closed(debate_id));
drop policy if exists reflections_update on public.reflections;
create policy reflections_update on public.reflections for update to authenticated
  using (id = (select auth.uid())::text)
  with check (public.is_member(debate_id) and id = (select auth.uid())::text and public.debate_not_closed(debate_id));
drop policy if exists reflections_delete on public.reflections;
create policy reflections_delete on public.reflections for delete to authenticated
  using (public.is_owner(debate_id));

-- =====================================================================
-- Realtime: broadcast row changes (Realtime still applies the policies above)
-- =====================================================================
do $$
declare
  t text;
begin
  foreach t in array array[
    'debates', 'teams', 'members', 'live_state', 'prep', 'prep_comments', 'vocabulary',
    'cards', 'quickfire', 'fallacies', 'challenge_log', 'polls', 'poll_votes',
    'audience_questions', 'public_questions', 'rival_challenges', 'responses', 'jury',
    'scores', 'participation', 'feedback', 'reports', 'reflections'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then
      null;  -- already published
    end;
  end loop;
end;
$$;
