-- Script SQL para Control de Sesión Única (Single Session Enforcement)
-- Ejecutar en Supabase -> SQL Editor

create table if not exists public.active_sessions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  session_token text not null,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.active_sessions enable row level security;

drop policy if exists "Users can view own active session" on public.active_sessions;
create policy "Users can view own active session"
  on public.active_sessions for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own active session" on public.active_sessions;
create policy "Users can insert own active session"
  on public.active_sessions for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own active session" on public.active_sessions;
create policy "Users can update own active session"
  on public.active_sessions for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own active session" on public.active_sessions;
create policy "Users can delete own active session"
  on public.active_sessions for delete
  to authenticated
  using (auth.uid() = user_id);

-- Habilitar Supabase Realtime sobre active_sessions (ignora error si ya está agregada)
do $$
begin
  alter publication supabase_realtime add table public.active_sessions;
exception
  when duplicate_object then null;
end $$;
