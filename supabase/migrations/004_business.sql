begin;
create table public.business_profiles (
 owner_id uuid primary key default auth.uid() references auth.users on delete cascade,
 business_name text not null check(length(trim(business_name)) between 1 and 150),
 contact text not null check(length(trim(contact)) between 1 and 250)
);
alter table public.business_profiles enable row level security;
revoke all on public.business_profiles from public,anon,authenticated;
grant select,insert(owner_id,business_name,contact),update(owner_id,business_name,contact) on public.business_profiles to authenticated;
create policy own_business on public.business_profiles for all to authenticated
 using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
alter table public.report_drafts add column business_name text, add column business_contact text;
create function public.copy_business_profile() returns trigger language plpgsql set search_path='' as $$
begin
 select p.business_name,p.contact into new.business_name,new.business_contact from public.business_profiles p where p.owner_id=new.owner_id;
 return new;
end $$;
create trigger snapshot_business before insert on public.report_drafts for each row execute function public.copy_business_profile();
commit;
