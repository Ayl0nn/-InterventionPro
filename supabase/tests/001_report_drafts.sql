-- À exécuter dans le SQL Editor du projet de développement après la migration.
-- Deux identités temporaires, sans e-mail ni envoi de message. Tout est annulé à la fin.
begin;
select set_config('test.artisan_a', gen_random_uuid()::text, true),
       set_config('test.artisan_b', gen_random_uuid()::text, true);
insert into auth.users(id) values (current_setting('test.artisan_a')::uuid), (current_setting('test.artisan_b')::uuid);
set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('test.artisan_a'), true);
insert into public.report_drafts(client_name, intervention_date, address, description)
values ('Client de démonstration', current_date, 'Adresse fictive', 'Essai');
do $$ begin
  if (select count(*) from public.report_drafts) <> 1 then raise exception 'Échec lecture A'; end if;
end $$;
select set_config('request.jwt.claim.sub', current_setting('test.artisan_b'), true);
do $$ begin
  if exists(select from public.report_drafts) then raise exception 'Échec isolation B'; end if;
  begin
    insert into public.report_drafts(owner_id,client_name,intervention_date,address,description)
      values(current_setting('test.artisan_a')::uuid,'Essai',current_date,'Rue fictive','Essai');
    raise exception 'Attribution à un autre compte autorisée';
  exception when insufficient_privilege then null;
  end;
  if has_table_privilege(current_user,'public.report_drafts','DELETE')
    or has_any_column_privilege(current_user,'public.report_drafts','UPDATE')
    then raise exception 'Modification ou suppression autorisée'; end if;
end $$;
set local role anon;
do $$ begin
  if has_any_column_privilege(current_user,'public.report_drafts','SELECT')
    or has_any_column_privilege(current_user,'public.report_drafts','INSERT')
    then raise exception 'Accès anonyme autorisé'; end if;
end $$;
rollback;
