begin;
create table public.report_drafts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_name text not null check (length(trim(client_name)) between 1 and 160),
  intervention_date date not null,
  address text not null check (length(trim(address)) between 1 and 400),
  description text not null check (length(trim(description)) between 1 and 6000),
  created_at timestamptz not null default now()
);
create index report_drafts_owner_created on public.report_drafts(owner_id, created_at desc);
alter table public.report_drafts enable row level security;
revoke all on public.report_drafts from public, anon, authenticated;
grant select on public.report_drafts to authenticated;
grant insert (client_name, intervention_date, address, description) on public.report_drafts to authenticated;
create policy read_own_drafts on public.report_drafts for select to authenticated
  using (owner_id = (select auth.uid()));
create policy create_own_drafts on public.report_drafts for insert to authenticated
  with check (owner_id = (select auth.uid()));
commit;
