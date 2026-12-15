-- Task Capture: projects
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Run it once, after schema.sql, areas.sql and notes.sql.

-- 1. Each person's own projects. A project has an outcome ("what done looks like"),
--    a priority number (lower = more important) and a next step, which is one of your tasks.
create table public.projects (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (char_length(trim(name)) between 1 and 120),
  status        text not null default 'active' check (status in ('active', 'done', 'someday')),
  area_id       uuid references public.areas (id) on delete set null,
  outcome       text check (outcome is null or char_length(outcome) <= 2000),
  priority      integer check (priority is null or priority between 1 and 99),
  next_task_id  uuid references public.tasks (id) on delete set null,
  notes         text check (notes is null or char_length(notes) <= 20000),
  created_at    timestamptz not null default now()
);

create index projects_user_id_idx on public.projects (user_id);

-- 2. Security: each person only sees and changes their own projects.
alter table public.projects enable row level security;

revoke all on public.projects from anon;
grant select, insert, update, delete on public.projects to authenticated;

create policy "Users can read their own projects"
  on public.projects for select to authenticated
  using ((select auth.uid()) = user_id);

-- A project can only point at your own area and your own task.
create policy "Users can add their own projects"
  on public.projects for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (area_id is null or exists (
      select 1 from public.areas a where a.id = area_id and a.user_id = (select auth.uid())
    ))
    and (next_task_id is null or exists (
      select 1 from public.tasks t where t.id = next_task_id and t.user_id = (select auth.uid())
    ))
  );

create policy "Users can update their own projects"
  on public.projects for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (area_id is null or exists (
      select 1 from public.areas a where a.id = area_id and a.user_id = (select auth.uid())
    ))
    and (next_task_id is null or exists (
      select 1 from public.tasks t where t.id = next_task_id and t.user_id = (select auth.uid())
    ))
  );

create policy "Users can delete their own projects"
  on public.projects for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Live sync between your devices.
alter publication supabase_realtime add table public.projects;
