begin;
create table public.test_checkout (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  attempt uuid not null default gen_random_uuid(),
  started_at timestamptz not null default now(),
  session_id text unique
);
alter table public.test_checkout enable row level security;
revoke all on public.test_checkout from public, anon, authenticated;
grant select,insert,update on public.test_checkout to service_role;
commit;
