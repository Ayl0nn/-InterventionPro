begin;
select set_config('test.a',gen_random_uuid()::text,true),set_config('test.b',gen_random_uuid()::text,true);
insert into auth.users(id) values(current_setting('test.a')::uuid),(current_setting('test.b')::uuid);
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.a'),true);
do $$ begin
 if public.remaining_free_reports() <> 3 then raise exception 'Solde initial incorrect'; end if;
 insert into public.report_drafts(client_name,intervention_date,address,description)
 select 'Essai',current_date-45,'Adresse fictive','Test' from generate_series(1,3);
 begin
   insert into public.report_drafts(client_name,intervention_date,address,description)
   values('Essai',current_date-45,'Adresse fictive','Test');
   raise exception 'Quatrième rapport accepté';
 exception when sqlstate 'P3003' then null;
 end;
 if public.remaining_free_reports() <> 0 or (select count(*) from public.report_drafts) <> 3
 then raise exception 'Solde ou nombre de rapports incorrect'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.b'),true);
do $$ begin
 if public.remaining_free_reports() <> 3 or exists(select from public.monthly_report_usage)
 then raise exception 'Compteurs non isolés'; end if;
end $$;
rollback;
select 'Quota gratuit vérifié' as resultat;
