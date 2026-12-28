-- STOOGES V1.0.8 CLOUD SYNC SETUP
-- Run once in Supabase SQL Editor before using V1.0.8.
-- Shared business snapshot + partner-private customer snapshot.
-- No sample data is inserted.

begin;

create table if not exists public.app_state (
    id uuid primary key default gen_random_uuid(),
    workspace_id uuid not null references public.workspaces(id) on delete cascade,
    scope text not null check (scope in ('SHARED', 'PERSONAL')),
    partner_code text not null,
    payload jsonb not null default '{}'::jsonb,
    updated_by uuid references auth.users(id) on delete set null,
    updated_at timestamptz not null default now(),
    constraint app_state_scope_partner_check check (
        (scope = 'SHARED' and partner_code = 'SHARED')
        or
        (scope = 'PERSONAL' and upper(partner_code) in ('NICK','SCUBY','NEL'))
    ),
    constraint app_state_workspace_scope_partner_key
        unique (workspace_id, scope, partner_code)
);

create index if not exists idx_app_state_workspace
on public.app_state(workspace_id, scope, partner_code);

alter table public.app_state enable row level security;

drop policy if exists app_state_read_access on public.app_state;
create policy app_state_read_access
on public.app_state
for select
to authenticated
using (
    (scope = 'SHARED' and public.is_workspace_member(workspace_id))
    or
    (scope = 'PERSONAL' and public.is_workspace_partner(workspace_id, partner_code))
);

drop policy if exists app_state_insert_access on public.app_state;
create policy app_state_insert_access
on public.app_state
for insert
to authenticated
with check (
    updated_by = auth.uid()
    and (
        (scope = 'SHARED' and public.is_workspace_member(workspace_id))
        or
        (scope = 'PERSONAL' and public.is_workspace_partner(workspace_id, partner_code))
    )
);

drop policy if exists app_state_update_access on public.app_state;
create policy app_state_update_access
on public.app_state
for update
to authenticated
using (
    (scope = 'SHARED' and public.is_workspace_member(workspace_id))
    or
    (scope = 'PERSONAL' and public.is_workspace_partner(workspace_id, partner_code))
)
with check (
    updated_by = auth.uid()
    and (
        (scope = 'SHARED' and public.is_workspace_member(workspace_id))
        or
        (scope = 'PERSONAL' and public.is_workspace_partner(workspace_id, partner_code))
    )
);

drop policy if exists app_state_delete_access on public.app_state;
create policy app_state_delete_access
on public.app_state
for delete
to authenticated
using (
    (scope = 'SHARED' and public.is_workspace_member(workspace_id))
    or
    (scope = 'PERSONAL' and public.is_workspace_partner(workspace_id, partner_code))
);

grant select, insert, update, delete on public.app_state to authenticated;
revoke all on public.app_state from anon;

-- Enable Realtime updates when the standard Supabase publication exists.
do $$
begin
    if exists (
        select 1 from pg_publication where pubname = 'supabase_realtime'
    ) and not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'app_state'
    ) then
        alter publication supabase_realtime add table public.app_state;
    end if;
end $$;

commit;

-- Verification
select
    'app_state' as table_name,
    c.relrowsecurity as rls_enabled,
    (select count(*) from pg_policies
     where schemaname = 'public' and tablename = 'app_state') as policy_count
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'app_state';
