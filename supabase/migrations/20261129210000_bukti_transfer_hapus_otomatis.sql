-- Bukti transfer dari penghuni: dikirim, ditinjau pemilik, lalu FILE di Storage dihapus otomatis
-- setelah disetujui atau ditolak supaya storage tidak penuh. Baris tabel tetap sebagai riwayat
-- (tanpa file). Penghapusan file dilakukan lewat Storage API oleh aplikasi pemilik, karena Supabase
-- memblokir DELETE langsung pada storage.objects. Bila penghapusan gagal, file_path tetap terisi dan
-- aplikasi mengulangnya (self-healing) saat pemilik membuka halaman tagihan.
-- Path file: <kampung_id>/<invoice_id>/<uuid>.<ext> di bucket privat `bukti-bayar`.

create type public.status_bukti as enum ('menunggu', 'disetujui', 'ditolak');

create table public.payment_proofs (
  id                uuid primary key default gen_random_uuid(),
  kampung_id        uuid not null references public.kampung (id) on delete cascade,
  invoice_id        uuid not null,
  tenant_id         uuid not null,
  file_path         text,
  jumlah_klaim      bigint check (jumlah_klaim > 0),
  metode            public.metode_bayar not null default 'transfer',
  catatan           text check (char_length(catatan) <= 300),
  status            public.status_bukti not null default 'menunggu',
  alasan_tolak      text check (char_length(alasan_tolak) <= 300),
  payment_id        uuid references public.payments (id) on delete set null,
  diputuskan_oleh   uuid references public.profiles (id) on delete set null,
  diputuskan_pada   timestamptz,
  file_dihapus_pada timestamptz,
  created_at        timestamptz not null default now(),
  foreign key (invoice_id, kampung_id) references public.invoices (id, kampung_id) on delete cascade,
  foreign key (tenant_id, kampung_id)  references public.tenants (id, kampung_id)  on delete cascade
);

create index payment_proofs_antrian_idx on public.payment_proofs (kampung_id, status, created_at desc);
create index payment_proofs_invoice_idx on public.payment_proofs (invoice_id, kampung_id);
create index payment_proofs_tenant_idx  on public.payment_proofs (tenant_id, kampung_id);
create index payment_proofs_file_sisa_idx on public.payment_proofs (kampung_id)
  where file_path is not null and status <> 'menunggu';

alter table public.payment_proofs enable row level security;

create policy payment_proofs_owner on public.payment_proofs for all to authenticated
  using (public.is_kampung_owner(kampung_id))
  with check (public.is_kampung_owner(kampung_id));

create policy payment_proofs_penghuni_select on public.payment_proofs for select to authenticated
  using (tenant_id in (select public.my_tenant_ids()));

create policy payment_proofs_penghuni_insert on public.payment_proofs for insert to authenticated
  with check (
    tenant_id in (select public.my_tenant_ids())
    and kampung_id in (select public.my_tenant_kampung_ids())
    and status = 'menunggu'
    and payment_id is null
    and diputuskan_oleh is null
    and file_path is not null
    and file_path like (kampung_id::text || '/' || invoice_id::text || '/%')
    and exists (
      select 1 from public.invoices i
      where i.id = payment_proofs.invoice_id
        and i.tenant_id = payment_proofs.tenant_id
        and i.status in ('belum_bayar', 'sebagian')
    )
  );

create policy payment_proofs_penghuni_delete on public.payment_proofs for delete to authenticated
  using (tenant_id in (select public.my_tenant_ids()) and status = 'menunggu');

-- Maksimal 3 bukti menunggu per tagihan (mencegah unggahan berulang memenuhi storage).
create function public.batasi_bukti_menunggu()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'menunggu'
     and (select count(*) from public.payment_proofs p
          where p.invoice_id = new.invoice_id and p.status = 'menunggu') >= 3 then
    raise exception 'Sudah ada 3 bukti yang menunggu ditinjau untuk tagihan ini.';
  end if;
  return new;
end;
$$;

create trigger payment_proofs_batas before insert on public.payment_proofs
  for each row execute function public.batasi_bukti_menunggu();

-- Setujui: mencatat pembayaran lalu menandai bukti. Mengembalikan path file yang harus dihapus aplikasi.
create function public.setujui_bukti(p_bukti uuid, p_jumlah bigint default null)
returns text
language plpgsql
set search_path = ''
as $$
declare
  b        public.payment_proofs%rowtype;
  v_sisa   bigint;
  v_jumlah bigint;
  v_bayar  uuid;
begin
  select * into b from public.payment_proofs where id = p_bukti for update;
  if not found then raise exception 'Bukti tidak ditemukan.'; end if;
  if not public.is_kampung_owner(b.kampung_id) then
    raise exception 'Hanya pemilik kos yang boleh menyetujui bukti.';
  end if;
  if b.status <> 'menunggu' then raise exception 'Bukti ini sudah ditinjau.'; end if;

  select t.sisa into v_sisa from public.v_tagihan t where t.id = b.invoice_id;
  if coalesce(v_sisa, 0) <= 0 then raise exception 'Tagihan ini sudah lunas.'; end if;

  v_jumlah := coalesce(p_jumlah, b.jumlah_klaim, v_sisa);
  if v_jumlah <= 0 then raise exception 'Nominal pembayaran harus lebih dari nol.'; end if;
  if v_jumlah > v_sisa then raise exception 'Nominal melebihi sisa tagihan.'; end if;

  insert into public.payments (kampung_id, invoice_id, jumlah, metode, dibayar_pada, catatan)
  values (b.kampung_id, b.invoice_id, v_jumlah, b.metode, now(), 'Bukti transfer disetujui')
  returning id into v_bayar;

  update public.payment_proofs
     set status = 'disetujui', payment_id = v_bayar,
         diputuskan_oleh = (select auth.uid()), diputuskan_pada = now()
   where id = b.id;

  return b.file_path;
end;
$$;

-- Tolak: bukti ditandai ditolak (penghuni bisa mengirim ulang). File juga dihapus oleh aplikasi.
create function public.tolak_bukti(p_bukti uuid, p_alasan text default null)
returns text
language plpgsql
set search_path = ''
as $$
declare
  b public.payment_proofs%rowtype;
begin
  select * into b from public.payment_proofs where id = p_bukti for update;
  if not found then raise exception 'Bukti tidak ditemukan.'; end if;
  if not public.is_kampung_owner(b.kampung_id) then
    raise exception 'Hanya pemilik kos yang boleh menolak bukti.';
  end if;
  if b.status <> 'menunggu' then raise exception 'Bukti ini sudah ditinjau.'; end if;

  update public.payment_proofs
     set status = 'ditolak', alasan_tolak = nullif(left(trim(p_alasan), 300), ''),
         diputuskan_oleh = (select auth.uid()), diputuskan_pada = now()
   where id = b.id;

  return b.file_path;
end;
$$;

-- Dipanggil aplikasi setelah file benar-benar terhapus dari Storage.
create function public.tandai_file_bukti_dihapus(p_bukti uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_kampung uuid;
begin
  select kampung_id into v_kampung from public.payment_proofs where id = p_bukti;
  if v_kampung is null then return; end if;
  if not public.is_kampung_owner(v_kampung) then
    raise exception 'Hanya pemilik kos yang boleh melakukan ini.';
  end if;
  update public.payment_proofs
     set file_path = null, file_dihapus_pada = now()
   where id = p_bukti and status <> 'menunggu';
end;
$$;

revoke all on function public.setujui_bukti(uuid, bigint) from public, anon;
revoke all on function public.tolak_bukti(uuid, text) from public, anon;
revoke all on function public.tandai_file_bukti_dihapus(uuid) from public, anon;
grant execute on function public.setujui_bukti(uuid, bigint) to authenticated;
grant execute on function public.tolak_bukti(uuid, text) to authenticated;
grant execute on function public.tandai_file_bukti_dihapus(uuid) to authenticated;
revoke all on function public.batasi_bukti_menunggu() from public, anon, authenticated;

-- ---- Storage: penghuni boleh mengunggah ke folder tagihannya sendiri dan menghapus unggahannya sendiri.
create policy bukti_bayar_penghuni_unggah on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'bukti-bayar'
    and ((storage.foldername(name))[1])::uuid in (select public.my_tenant_kampung_ids())
    and ((storage.foldername(name))[2])::uuid in (
      select i.id from public.invoices i
      where i.tenant_id in (select public.my_tenant_ids())
        and i.status in ('belum_bayar', 'sebagian')
    )
  );

create policy bukti_bayar_penghuni_hapus on storage.objects
  for delete to authenticated
  using (bucket_id = 'bukti-bayar' and owner_id = (select auth.uid())::text);

-- Bucket: hanya gambar, maksimal 5 MB (aplikasi mengecilkan gambar sebelum unggah).
update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id = 'bukti-bayar';

-- ---- Keamanan: fungsi trigger tidak perlu bisa dipanggil lewat RPC.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.sinkron_status_tagihan() from public, anon, authenticated;
