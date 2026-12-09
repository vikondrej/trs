-- Trvalky: schéma pro synchronizaci. Spustit jednou v Supabase → SQL Editor → New query → Run.

create table if not exists public.records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  kind text not null check (kind in ('plant', 'bed', 'planting', 'moodboard', 'project')),
  data jsonb not null,
  updated_at bigint not null,          -- čas změny v zařízení (ms)
  deleted boolean not null default false,
  server_updated timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists records_pull on public.records (user_id, server_updated);

alter table public.records enable row level security;

-- Nové projekty Supabase nedávají tabulkám práva automaticky.
grant select, insert, update, delete on public.records to authenticated;

drop policy if exists "vlastni zaznamy" on public.records;
create policy "vlastni zaznamy" on public.records
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Uloží změny; starší verze nikdy nepřepíše novější.
create or replace function public.push_records(rows jsonb)
returns void
language sql
security invoker
as $$
  insert into public.records (user_id, id, kind, data, updated_at, deleted, server_updated)
  select auth.uid(), (r->>'id')::uuid, r->>'kind', r->'data', (r->>'updated_at')::bigint,
         coalesce((r->>'deleted')::boolean, false), clock_timestamp()
  from jsonb_array_elements(rows) as r
  on conflict (user_id, id) do update
    set kind = excluded.kind,
        data = excluded.data,
        updated_at = excluded.updated_at,
        deleted = excluded.deleted,
        server_updated = clock_timestamp()
    where public.records.updated_at < excluded.updated_at;
$$;

grant execute on function public.push_records(jsonb) to authenticated;

-- Úložiště vlastních fotek (soukromé, každý uživatel jen svou složku).
insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;

drop policy if exists "vlastni fotky" on storage.objects;
create policy "vlastni fotky" on storage.objects
  for all to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Úprava pro moodboardy a projekty (pro databáze založené dřív):
alter table public.records drop constraint if exists records_kind_check;
alter table public.records add constraint records_kind_check
  check (kind in ('plant', 'bed', 'planting', 'moodboard', 'project'));
