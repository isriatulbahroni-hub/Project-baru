-- Foto bukti pembayaran: kolom payments.bukti_url + bucket Storage privat.
-- bukti_url menyimpan PATH berkas di Storage (bukan URL publik); foto dibuka lewat signed URL.
-- Path berkas: <kampung_id>/<invoice_id>/<uuid>.<ext>; folder pertama = kampung_id.

alter table public.payments add column if not exists bukti_url text;

insert into storage.buckets (id, name, public)
values ('bukti-bayar', 'bukti-bayar', false)
on conflict (id) do nothing;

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
