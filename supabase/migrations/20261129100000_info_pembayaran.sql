-- Info pembayaran manual per kos: rekening bank, gambar QRIS statis, kontak WhatsApp untuk konfirmasi.
-- Pemilik mengelola; penghuni aktif hanya membaca info kos tempat ia tinggal.
-- Gambar QRIS disimpan di bucket privat `info-bayar` (path: <kampung_id>/<berkas>); dibuka lewat signed URL.
-- Metode bayar `tunai`, `transfer`, `qris` sudah ada di enum public.metode_bayar, jadi tidak ada perubahan enum.

create table public.payment_info (
  kampung_id     uuid primary key references public.kampung (id) on delete cascade,
  bank_nama      text,
  bank_rekening  text,
  bank_atas_nama text,
  kontak_wa      text,
  catatan        text,
  qris_path      text,
  updated_at     timestamptz not null default now()
);

alter table public.payment_info enable row level security;

create policy payment_info_owner on public.payment_info for all to authenticated
  using (public.is_kampung_owner(kampung_id))
  with check (public.is_kampung_owner(kampung_id));

create policy payment_info_penghuni_select on public.payment_info for select to authenticated
  using (kampung_id in (select public.my_tenant_kampung_ids()));

-- ---- Storage: gambar QRIS
insert into storage.buckets (id, name, public)
values ('info-bayar', 'info-bayar', false)
on conflict (id) do nothing;

create policy info_bayar_pemilik on storage.objects
  for all to authenticated
  using (
    bucket_id = 'info-bayar'
    and public.is_kampung_owner(((storage.foldername(name))[1])::uuid)
  )
  with check (
    bucket_id = 'info-bayar'
    and public.is_kampung_owner(((storage.foldername(name))[1])::uuid)
  );

create policy info_bayar_penghuni_baca on storage.objects
  for select to authenticated
  using (
    bucket_id = 'info-bayar'
    and ((storage.foldername(name))[1])::uuid in (select public.my_tenant_kampung_ids())
  );
