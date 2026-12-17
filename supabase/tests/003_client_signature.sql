-- Exécuter tout le fichier dans le projet de développement.
begin;
select set_config('test.a',gen_random_uuid()::text,true),set_config('test.b',gen_random_uuid()::text,true),
       set_config('test.d',gen_random_uuid()::text,true);
insert into auth.users(id) values(current_setting('test.a')::uuid),(current_setting('test.b')::uuid);
insert into public.report_drafts(id,owner_id,client_name,intervention_date,address,description)
values(current_setting('test.d')::uuid,current_setting('test.a')::uuid,'Essai',current_date,'Rue fictive','Réparation');
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.b'),true);
do $$ begin
  begin
    perform public.record_client_decision(current_setting('test.d')::uuid,0,'absent',null);
    raise exception using errcode='23514', message='Le compte B a enregistré une décision';
  exception when raise_exception then null; end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.a'),true);
do $$ begin
  begin
    perform public.record_client_decision(current_setting('test.d')::uuid,0,'signed','');
    raise exception using errcode='23514',message='Signature vide acceptée';
  exception when raise_exception then null; end;
end $$;
select public.record_client_decision(current_setting('test.d')::uuid,0,'signed','M5 5L20 30');
do $$ begin
  if not exists(select from public.report_drafts where id=current_setting('test.d')::uuid
    and client_strokes='M5 5L20 30' and client_decision='signed' and client_decided_at is not null)
  then raise exception 'Signature non enregistrée'; end if;
end $$;
insert into storage.objects(bucket_id,name) values('draft-photos',current_setting('test.d')||'/1.jpg');
do $$ begin
  if not exists(select from public.report_drafts where id=current_setting('test.d')::uuid
    and client_decision is null and client_strokes is null and client_decided_at is null and review_version=1)
  then raise exception 'Signature non invalidée'; end if;
  begin
    perform public.record_client_decision(current_setting('test.d')::uuid,0,'absent',null);
    raise exception using errcode='23514',message='Ancienne version acceptée';
  exception when raise_exception then null; end;
end $$;
select public.record_client_decision(current_setting('test.d')::uuid,1,'declined',null);
select public.reopen_draft_review(current_setting('test.d')::uuid,1);
select public.record_client_decision(current_setting('test.d')::uuid,2,'absent',null);
do $$ begin
  if has_function_privilege('anon','public.record_client_decision(uuid,integer,text,text)','execute')
  then raise exception 'Accès anonyme autorisé'; end if;
end $$;
rollback;
select 'Contrôles SQL de la signature réussis' as resultat;
