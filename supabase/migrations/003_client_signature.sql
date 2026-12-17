begin;
alter table public.report_drafts
  add column review_version integer not null default 0,
  add column client_decision text check (client_decision in ('signed','absent','declined')),
  add column client_strokes text,
  add column client_decided_at timestamptz;

-- Chaque modification de contenu annule la décision dans la même transaction.
create function public.reset_draft_review() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.review_version := old.review_version + 1;
  new.client_decision := null;
  new.client_strokes := null;
  new.client_decided_at := null;
  return new;
end $$;
create trigger draft_content_changed before update of client_name,intervention_date,address,description,review_version
on public.report_drafts for each row execute function public.reset_draft_review();

create function public.touch_photo_draft() returns trigger
language plpgsql security definer set search_path = '' as $$
declare draft_key text;
begin
  if tg_op = 'DELETE' then draft_key := split_part(old.name,'/',1);
  else draft_key := split_part(new.name,'/',1); end if;
  update public.report_drafts set review_version = review_version + 1 where id::text = draft_key;
  return null;
end $$;
create trigger review_photo_added after insert on storage.objects for each row
when (new.bucket_id = 'draft-photos') execute function public.touch_photo_draft();
create trigger review_photo_removed after delete on storage.objects for each row
when (old.bucket_id = 'draft-photos') execute function public.touch_photo_draft();
revoke all on function public.touch_photo_draft(), public.reset_draft_review() from public, anon, authenticated;

create function public.record_client_decision(draft_id uuid, expected_version integer, decision text, strokes text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if decision is null or decision not in ('signed','absent','declined') then
    raise exception 'Décision inconnue';
  end if;
  if decision = 'signed' then
    if strokes is null or length(strokes) > 40000 or strokes !~ '^M[0-9]{1,3} [0-9]{1,3}([ML][0-9]{1,3} [0-9]{1,3})+$' or strpos(strokes,'L')=0 then
      raise exception 'Tracé incorrect';
    end if;
  elsif strokes is not null then raise exception 'Tracé inattendu';
  end if;
  update public.report_drafts set client_decision=decision, client_strokes=strokes, client_decided_at=now()
  where id=draft_id and owner_id=(select auth.uid()) and review_version=expected_version and client_decision is null;
  if not found then raise exception 'Rapport indisponible ou déjà modifié'; end if;
end $$;
revoke all on function public.record_client_decision(uuid,integer,text,text) from public, anon, authenticated;
grant execute on function public.record_client_decision(uuid,integer,text,text) to authenticated;
create function public.reopen_draft_review(draft_id uuid, expected_version integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.report_drafts set review_version=review_version+1
  where id=draft_id and owner_id=(select auth.uid()) and review_version=expected_version and client_decision is not null;
  if not found then raise exception 'Rapport indisponible ou déjà modifié'; end if;
end $$;
revoke all on function public.reopen_draft_review(uuid,integer) from public, anon, authenticated;
grant execute on function public.reopen_draft_review(uuid,integer) to authenticated;
commit;
