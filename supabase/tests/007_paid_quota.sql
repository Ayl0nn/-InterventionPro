begin;
select set_config('test.u',gen_random_uuid()::text,true);
insert into auth.users(id) values(current_setting('test.u')::uuid);
insert into public.test_checkout(owner_id,session_id) values(current_setting('test.u')::uuid,'test_sql_session');
select public.apply_test_payment(current_setting('test.u')::uuid,'test_sql_session','test_sql_invoice',now()+interval '1 month') from generate_series(1,2);
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.u'),true);
do $$ begin
 if has_function_privilege(current_user,'public.apply_test_payment(uuid,text,text,timestamptz)','execute')
 or public.report_cap()<>50 then raise exception 'Droits Premium incorrects'; end if;
 insert into public.report_drafts(client_name,address,intervention_date,description)
 select 'Essai','Adresse fictive',current_date,'Test' from generate_series(1,50);
 begin
 insert into public.report_drafts(client_name,address,intervention_date,description) values('Essai','Rue',current_date,'Test');
 raise exception '51e rapport accepté';
 exception when sqlstate 'P3003' then null; end;
end $$;
reset role;
update public.test_paid_invoices set paid_until=now()-interval '1 second' where owner_id=current_setting('test.u')::uuid;
set local role authenticated;
do $$ begin
 if public.report_cap()<>3 or public.remaining_free_reports()<>0 then raise exception 'Fin de période incorrecte'; end if;
end $$;
rollback;
select 'Droits Premium vérifiés' as resultat;
