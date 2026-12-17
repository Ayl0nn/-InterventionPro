-- Lancer le fichier entier. Aucune image ni donnée de test n'est conservée.
begin;
do $$ begin
  if not exists (select from storage.buckets where id='draft-photos' and public=false
    and file_size_limit=524288 and allowed_mime_types=array['image/jpeg']::text[])
  then raise exception 'Configuration du stockage incorrecte'; end if;
end $$;
select set_config('test.photo_a',gen_random_uuid()::text,true),
       set_config('test.photo_b',gen_random_uuid()::text,true),
       set_config('test.draft',gen_random_uuid()::text,true);
insert into auth.users(id) values(current_setting('test.photo_a')::uuid),(current_setting('test.photo_b')::uuid);
insert into public.report_drafts(id,owner_id,client_name,intervention_date,address,description)
values(current_setting('test.draft')::uuid,current_setting('test.photo_a')::uuid,'Essai',current_date,'Rue fictive','Photo');
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.photo_a'),true);
insert into storage.objects(bucket_id,name) select 'draft-photos',current_setting('test.draft') || '/' || i || '.jpg'
from generate_series(1,3) as i;
do $$ begin
  if (select count(*) from storage.objects where bucket_id='draft-photos' and split_part(name,'/',1)=current_setting('test.draft')) <> 3
  then raise exception 'Lecture propriétaire incorrecte'; end if;
  begin
    insert into storage.objects(bucket_id,name) values('draft-photos',current_setting('test.draft') || '/4.jpg');
    raise exception 'Quatrième emplacement accepté';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.photo_b'),true);
do $$ begin
  if exists(select from storage.objects where bucket_id='draft-photos' and split_part(name,'/',1)=current_setting('test.draft'))
  then raise exception 'Lecture entre comptes autorisée'; end if;
end $$;
rollback;
select 'Contrôles SQL des photos réussis' as resultat;
