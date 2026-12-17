begin;
lock table public.report_drafts in share row exclusive mode;
create table public.monthly_report_usage (
  owner_id uuid references auth.users(id) on delete cascade,
  period date not null,
  used integer not null check(used >= 0),
  primary key(owner_id,period)
);
alter table public.monthly_report_usage enable row level security;
revoke all on public.monthly_report_usage from public,anon,authenticated;
grant select on public.monthly_report_usage to authenticated;
create policy read_own_usage on public.monthly_report_usage for select to authenticated
using(owner_id=(select auth.uid()));
insert into public.monthly_report_usage
select owner_id,date_trunc('month',created_at at time zone 'Europe/Paris')::date,count(*)::integer
from public.report_drafts group by 1,2;

create function public.consume_report_quota() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.monthly_report_usage as usage(owner_id,period,used)
  values(new.owner_id,date_trunc('month',new.created_at at time zone 'Europe/Paris')::date,1)
  on conflict(owner_id,period) do update set used=usage.used+1 where usage.used < 3;
  if not found then raise exception using errcode='P3003',message='Quota mensuel atteint'; end if;
  return null;
end $$;
revoke all on function public.consume_report_quota() from public,anon,authenticated;
create trigger charge_report after insert on public.report_drafts
for each row execute function public.consume_report_quota();

create function public.remaining_free_reports() returns integer
language sql stable security invoker set search_path='' as $$
 select greatest(0,3-coalesce((select used from public.monthly_report_usage
 where owner_id=(select auth.uid()) and period=date_trunc('month',now() at time zone 'Europe/Paris')::date),0));
$$;
revoke all on function public.remaining_free_reports() from public,anon,authenticated;
grant execute on function public.remaining_free_reports() to authenticated;
commit;
