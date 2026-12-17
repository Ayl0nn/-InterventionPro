begin;
create table public.test_paid_invoices(
 invoice_id text primary key,owner_id uuid not null references auth.users on delete cascade,paid_until timestamptz not null
);
create index on public.test_paid_invoices(owner_id,paid_until);
alter table public.test_paid_invoices enable row level security;
revoke all on public.test_paid_invoices from public,anon,authenticated;
create function public.apply_test_payment(account_id uuid,checkout_id text,invoice_id text,period_end timestamptz)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.test_checkout where owner_id=account_id and session_id=checkout_id)
 then raise exception 'Session inconnue'; end if;
 insert into public.test_paid_invoices values(invoice_id,account_id,period_end) on conflict do nothing;
end $$;
revoke all on function public.apply_test_payment(uuid,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.apply_test_payment(uuid,text,text,timestamptz) to service_role;
create function public.report_cap() returns integer language sql stable security definer set search_path='' as $$
 select case when exists(select from public.test_paid_invoices where owner_id=auth.uid() and paid_until>now()) then 50 else 3 end;
$$;
revoke all on function public.report_cap() from public,anon;
grant execute on function public.report_cap() to authenticated;
create or replace function public.consume_report_quota() returns trigger
language plpgsql security definer set search_path='' as $$
declare cap integer;
begin
 select case when exists(select from public.test_paid_invoices where owner_id=new.owner_id and paid_until>now()) then 50 else 3 end into cap;
 insert into public.monthly_report_usage as u values(new.owner_id,date_trunc('month',new.created_at at time zone 'Europe/Paris')::date,1)
 on conflict(owner_id,period) do update set used=u.used+1 where u.used<cap;
 if not found then raise exception using errcode='P3003',message='Quota mensuel atteint'; end if;
 return null;
end $$;
create or replace function public.remaining_free_reports() returns integer language sql stable security invoker set search_path='' as $$
 select greatest(0,public.report_cap()-coalesce((select used from public.monthly_report_usage where owner_id=auth.uid()
 and period=date_trunc('month',now() at time zone 'Europe/Paris')::date),0));
$$;
alter policy draft_photo_boundary on storage.objects
using(bucket_id<>'draft-photos' or exists(select from public.report_drafts d where d.owner_id=auth.uid()
 and storage.objects.name ~ ('^'||d.id::text||'/([1-9]|1[0-5])[.]jpg$')))
with check(bucket_id<>'draft-photos' or exists(select from public.report_drafts d where d.owner_id=auth.uid()
 and storage.objects.name ~ ('^'||d.id::text||case when public.report_cap()=50 then '/([1-9]|1[0-5])[.]jpg$' else '/[1-3][.]jpg$' end)));
commit;
