-- Task Capture: lessons to approve
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Run it once, after schema.sql.

-- 1. Lessons an assistant suggests. You approve or reject each one in the app.
--    handled_at is set once the assistant has acted on your answer.
create table public.lesson_proposals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lesson      text not null check (char_length(trim(lesson)) between 1 and 2000),
  reason      text check (reason is null or char_length(reason) <= 2000),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decided_at  timestamptz,
  handled_at  timestamptz,
  created_at  timestamptz not null default now()
);

create index lesson_proposals_user_id_idx on public.lesson_proposals (user_id);

-- 2. Security: each person only sees and answers their own.
--    The lesson text can't be edited after it is added, so what you approve is what gets saved.
alter table public.lesson_proposals enable row level security;

revoke all on public.lesson_proposals from anon, authenticated;
grant select, delete on public.lesson_proposals to authenticated;
grant insert (lesson, reason) on public.lesson_proposals to authenticated;
grant update (status, decided_at, handled_at) on public.lesson_proposals to authenticated;

create policy "Users can read their own lesson proposals"
  on public.lesson_proposals for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own lesson proposals"
  on public.lesson_proposals for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can answer their own lesson proposals"
  on public.lesson_proposals for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own lesson proposals"
  on public.lesson_proposals for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Live sync between your devices.
alter publication supabase_realtime add table public.lesson_proposals;
