begin;
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('draft-photos','draft-photos',false,524288,array['image/jpeg']);

-- Trois noms possibles par brouillon. L'unicité des chemins dans Storage
-- maintient le plafond même si deux appareils envoient une photo en même temps.
create policy draft_photo_boundary on storage.objects as restrictive for all to public
using (bucket_id <> 'draft-photos' or (
  (select auth.uid()) is not null and exists (
    select from public.report_drafts d where d.owner_id = (select auth.uid())
    and storage.objects.name in (d.id::text || '/1.jpg', d.id::text || '/2.jpg', d.id::text || '/3.jpg')
  )
))
with check (bucket_id <> 'draft-photos' or (
  (select auth.uid()) is not null and exists (
    select from public.report_drafts d where d.owner_id = (select auth.uid())
    and storage.objects.name in (d.id::text || '/1.jpg', d.id::text || '/2.jpg', d.id::text || '/3.jpg')
  )
));
create policy draft_photo_no_overwrite on storage.objects as restrictive for update to public
using (bucket_id <> 'draft-photos') with check (bucket_id <> 'draft-photos');
create policy draft_photo_read on storage.objects for select to authenticated using (bucket_id = 'draft-photos');
create policy draft_photo_add on storage.objects for insert to authenticated with check (bucket_id = 'draft-photos');
create policy draft_photo_remove on storage.objects for delete to authenticated using (bucket_id = 'draft-photos');
commit;
