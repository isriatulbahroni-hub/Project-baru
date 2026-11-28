-- USULAN untuk Claude 2 (pemilik supabase/ dan src/lib/types.ts): salin ke
-- supabase/migrations/<YYYYMMDDHHmmss>_bukti_bayar.sql, lalu buat ulang tipe:
--   npx supabase gen types typescript --local > src/lib/types.ts
--
-- Kolom bukti_url menyimpan PATH berkas di Storage (bukan URL publik).
-- Foto dibuka lewat signed URL berumur 5 menit dari bucket privat.

alter table public.payments add column if not exists bukti_url text;

insert into storage.buckets (id, name, public)
values ('bukti-bayar', 'bukti-bayar', false)
on conflict (id) do nothing;

-- Path berkas: <kampung_id>/<invoice_id>/<uuid>.<ext>; folder pertama = kampung_id.
create policy bukti_bayar_pemilik on storage.objects
  for all to authenticated
  using (
    bucket_id = 'bukti-bayar'
    and public.is_kampung_owner(((storage.foldername(name))[1])::uuid)
  )
  with check (
    bucket_id = 'bukti-bayar'
    and public.is_kampung_owner(((storage.foldername(name))[1])::uuid)
  );
