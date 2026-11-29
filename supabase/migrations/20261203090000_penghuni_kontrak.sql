-- Penghuni & kontrak (Claude 3).
-- Hak akses sementara memakai is_kampung_owner; ganti ke punya_akses sebelum merge (aturan 5).
-- Sudah diterapkan ke proyek Supabase lewat apply_migration (nama: penghuni_kontrak).

-- 0. Indeks unik gabungan supaya FK gabungan memastikan kampung_id selalu cocok.
create unique index if not exists tenants_id_kampung_uq on public.tenants (id, kampung_id);
create unique index if not exists leases_id_kampung_uq on public.leases (id, kampung_id);
create unique index if not exists rooms_id_kampung_uq on public.rooms (id, kampung_id);

create type public.status_verifikasi_penghuni as enum ('belum', 'menunggu', 'terverifikasi', 'ditolak');
create type public.jenis_dokumen_identitas as enum ('ktp', 'kk', 'sim', 'paspor', 'kitas', 'lainnya');
create type public.jenis_inspeksi as enum ('check_in', 'check_out');
create type public.status_deposit as enum ('ditahan', 'selesai');
create type public.cara_persetujuan as enum ('lisan', 'tertulis', 'digital');

create or replace function public.uuid_aman(p text) returns uuid
language plpgsql immutable set search_path = '' as $f$
begin
  return p::uuid;
exception when others then
  return null;
end;
$f$;

create or replace function public.kontrak_set_updated_at() returns trigger
language plpgsql set search_path = '' as $f$
begin
  new.updated_at := now();
  return new;
end;
$f$;

-- 1. Profil penghuni (1:1 dengan tenants) ------------------------------------
create table public.tenant_details (
  id uuid primary key default gen_random_uuid(),
  kampung_id uuid not null references public.kampung (id) on delete cascade,
  tenant_id uuid not null,
  nik text check (nik is null or nik ~ '^[0-9]{16}$'),
  tanggal_lahir date,
  alamat_asal text check (alamat_asal is null or length(alamat_asal) <= 500),
  pekerjaan text check (pekerjaan is null or length(pekerjaan) <= 120),
  kontak_darurat_nama text check (kontak_darurat_nama is null or length(kontak_darurat_nama) <= 120),
  kontak_darurat_hp text check (kontak_darurat_hp is null or length(kontak_darurat_hp) <= 30),
  kontak_darurat_hubungan text check (kontak_darurat_hubungan is null or length(kontak_darurat_hubungan) <= 60),
  foto_path text,
  status_verifikasi public.status_verifikasi_penghuni not null default 'belum',
  diverifikasi_oleh uuid references auth.users (id) on delete set null,
  diverifikasi_pada timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tenant_details_tenant_uq unique (tenant_id),
  constraint tenant_details_tenant_fk foreign key (tenant_id, kampung_id)
    references public.tenants (id, kampung_id) on delete cascade
);
create index tenant_details_kampung_idx on public.tenant_details (kampung_id);

create or replace function public.tenant_details_jaga() returns trigger
language plpgsql set search_path = '' as $f$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' or new.status_verifikasi is distinct from old.status_verifikasi then
    if new.status_verifikasi in ('terverifikasi', 'ditolak') then
      new.diverifikasi_oleh := (select auth.uid());
      new.diverifikasi_pada := now();
    else
      new.diverifikasi_oleh := null;
      new.diverifikasi_pada := null;
    end if;
  end if;
  return new;
end;
$f$;
create trigger tenant_details_jaga before insert or update on public.tenant_details
  for each row execute function public.tenant_details_jaga();

alter table public.tenant_details enable row level security;
create policy tenant_details_pengelola on public.tenant_details for all to authenticated
  using (public.is_kampung_owner(kampung_id)) with check (public.is_kampung_owner(kampung_id));
create policy tenant_details_penghuni_select on public.tenant_details for select to authenticated
  using (tenant_id in (select public.my_tenant_ids()));

-- 2. Catatan pengelola (hanya pengelola, hanya tambah) -----------------------
create table public.tenant_notes (
  id uuid primary key default gen_random_uuid(),
  kampung_id uuid not null references public.kampung (id) on delete cascade,
  tenant_id uuid not null,
  catatan text not null check (length(btrim(catatan)) between 1 and 2000),
  dibuat_oleh uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint tenant_notes_tenant_fk foreign key (tenant_id, kampung_id)
    references public.tenants (id, kampung_id) on delete cascade
);
create index tenant_notes_tenant_idx on public.tenant_notes (tenant_id, created_at desc);
create index tenant_notes_kampung_idx on public.tenant_notes (kampung_id);
alter table public.tenant_notes enable row level security;
create policy tenant_notes_pengelola_select on public.tenant_notes for select to authenticated
  using (public.is_kampung_owner(kampung_id));
create policy tenant_notes_pengelola_insert on public.tenant_notes for insert to authenticated
  with check (public.is_kampung_owner(kampung_id));

-- 3. Dokumen identitas (berkas di Storage privat) ----------------------------
create table public.tenant_documents (
  id uuid primary key default gen_random_uuid(),
  kampung_id uuid not null references public.kampung (id) on delete cascade,
  tenant_id uuid not null,
  jenis public.jenis_dokumen_identitas not null,
  storage_path text not null unique,
  nama_file text not null check (length(nama_file) between 1 and 200),
  ukuran_byte integer check (ukuran_byte is null or ukuran_byte between 1 and 5242880),
  diunggah_oleh uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint tenant_documents_tenant_fk foreign key (tenant_id, kampung_id)
    references public.tenants (id, kampung_id) on delete cascade,
  constraint tenant_documents_path_ck
    check (storage_path like kampung_id::text || '/' || tenant_id::text || '/%')
);
create index tenant_documents_tenant_idx on public.tenant_documents (tenant_id);
create index tenant_documents_kampung_idx on public.tenant_documents (kampung_id);
alter table public.tenant_documents enable row level security;
create policy tenant_documents_pengelola on public.tenant_documents for all to authenticated
  using (public.is_kampung_owner(kampung_id)) with check (public.is_kampung_owner(kampung_id));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('dokumen-identitas', 'dokumen-identitas', false, 5242880,
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('foto-penghuni', 'foto-penghuni', false, 5242880,
    array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Konvensi path: {kampung_id}/{tenant_id}/{nama-file}
create policy kontrak_identitas_pengelola on storage.objects for all to authenticated
  using (bucket_id = 'dokumen-identitas'
    and public.is_kampung_owner(public.uuid_aman((storage.foldername(name))[1])))
  with check (bucket_id = 'dokumen-identitas'
    and public.is_kampung_owner(public.uuid_aman((storage.foldername(name))[1])));
create policy kontrak_foto_pengelola on storage.objects for all to authenticated
  using (bucket_id = 'foto-penghuni'
    and public.is_kampung_owner(public.uuid_aman((storage.foldername(name))[1])))
  with check (bucket_id = 'foto-penghuni'
    and public.is_kampung_owner(public.uuid_aman((storage.foldername(name))[1])));
create policy kontrak_foto_penghuni_select on storage.objects for select to authenticated
  using (bucket_id = 'foto-penghuni'
    and public.uuid_aman((storage.foldername(name))[2]) in (select public.my_tenant_ids()));

-- 4. Inspeksi kamar saat check-in / check-out --------------------------------
create table public.room_inspections (
  id uuid primary key default gen_random_uuid(),
  kampung_id uuid not null references public.kampung (id) on delete cascade,
  lease_id uuid not null,
  room_id uuid not null,
  tenant_id uuid not null,
  jenis public.jenis_inspeksi not null,
  dilakukan_pada timestamptz not null default now(),
  checklist jsonb not null default '[]'::jsonb check (jsonb_typeof(checklist) = 'array'),
  catatan text check (catatan is null or length(catatan) <= 2000),
  foto_paths text[] not null default '{}' check (cardinality(foto_paths) <= 20),
  dilakukan_oleh uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint room_inspections_lease_jenis_uq unique (lease_id, jenis),
  constraint room_inspections_lease_fk foreign key (lease_id, kampung_id)
    references public.leases (id, kampung_id) on delete cascade,
  constraint room_inspections_room_fk foreign key (room_id, kampung_id)
    references public.rooms (id, kampung_id) on delete cascade,
  constraint room_inspections_tenant_fk foreign key (tenant_id, kampung_id)
    references public.tenants (id, kampung_id) on delete cascade
);
create index room_inspections_kampung_idx on public.room_inspections (kampung_id);
create index room_inspections_room_idx on public.room_inspections (room_id);
create index room_inspections_tenant_idx on public.room_inspections (tenant_id);
alter table public.room_inspections enable row level security;
create policy room_inspections_pengelola on public.room_inspections for all to authenticated
  using (public.is_kampung_owner(kampung_id)) with check (public.is_kampung_owner(kampung_id));
create policy room_inspections_penghuni_select on public.room_inspections for select to authenticated
  using (tenant_id in (select public.my_tenant_ids()));

-- 5. Deposit dan potongan -----------------------------------------------------
create table public.deposits (
  id uuid primary key default gen_random_uuid(),
  kampung_id uuid not null references public.kampung (id) on delete cascade,
  lease_id uuid not null,
  tenant_id uuid not null,
  jumlah_diterima bigint not null check (jumlah_diterima >= 0),
  diterima_pada date not null,
  total_potongan bigint not null default 0 check (total_potongan >= 0),
  status public.status_deposit not null default 'ditahan',
  jumlah_dikembalikan bigint check (jumlah_dikembalikan is null or jumlah_dikembalikan >= 0),
  dikembalikan_pada date,
  metode_pengembalian text check (metode_pengembalian is null or length(metode_pengembalian) <= 60),
  disetujui_oleh uuid references auth.users (id) on delete set null,
  disetujui_pada timestamptz,
  catatan text check (catatan is null or length(catatan) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint deposits_lease_uq unique (lease_id),
  constraint deposits_potongan_ck check (total_potongan <= jumlah_diterima),
  constraint deposits_selesai_ck check (
    status = 'ditahan'
    or (jumlah_dikembalikan is not null and dikembalikan_pada is not null and disetujui_pada is not null)),
  constraint deposits_kembali_ck check (
    jumlah_dikembalikan is null or jumlah_dikembalikan = jumlah_diterima - total_potongan),
  constraint deposits_lease_fk foreign key (lease_id, kampung_id)
    references public.leases (id, kampung_id) on delete cascade,
  constraint deposits_tenant_fk foreign key (tenant_id, kampung_id)
    references public.tenants (id, kampung_id) on delete cascade
);
create index deposits_kampung_idx on public.deposits (kampung_id);
create index deposits_tenant_idx on public.deposits (tenant_id);

create or replace function public.deposits_jaga() returns trigger
language plpgsql set search_path = '' as $f$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    if old.status = 'selesai' then
      raise exception 'Deposit sudah selesai dan tidak bisa diubah lagi.';
    end if;
    if new.lease_id is distinct from old.lease_id or new.tenant_id is distinct from old.tenant_id then
      raise exception 'Deposit tidak bisa dipindahkan ke kontrak atau penghuni lain.';
    end if;
  end if;
  return new;
end;
$f$;
create trigger deposits_jaga before insert or update on public.deposits
  for each row execute function public.deposits_jaga();

alter table public.deposits enable row level security;
create policy deposits_pengelola on public.deposits for all to authenticated
  using (public.is_kampung_owner(kampung_id)) with check (public.is_kampung_owner(kampung_id));
create policy deposits_penghuni_select on public.deposits for select to authenticated
  using (tenant_id in (select public.my_tenant_ids()));

create table public.deposit_deductions (
  id uuid primary key default gen_random_uuid(),
  kampung_id uuid not null references public.kampung (id) on delete cascade,
  deposit_id uuid not null references public.deposits (id) on delete cascade,
  alasan text not null check (length(btrim(alasan)) between 1 and 500),
  jumlah bigint not null check (jumlah > 0),
  dibuat_oleh uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index deposit_deductions_deposit_idx on public.deposit_deductions (deposit_id);
create index deposit_deductions_kampung_idx on public.deposit_deductions (kampung_id);

create or replace function public.deposit_potongan_jaga() returns trigger
language plpgsql set search_path = '' as $f$
declare
  v_id uuid := case when tg_op = 'DELETE' then old.deposit_id else new.deposit_id end;
  v_status public.status_deposit;
begin
  select d.status into v_status from public.deposits d where d.id = v_id for update;
  if v_status = 'selesai' then
    raise exception 'Deposit sudah selesai, potongan tidak bisa diubah.';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$f$;
create trigger deposit_potongan_jaga before insert or delete on public.deposit_deductions
  for each row execute function public.deposit_potongan_jaga();

create or replace function public.deposit_potongan_sinkron() returns trigger
language plpgsql set search_path = '' as $f$
declare
  v_id uuid := case when tg_op = 'DELETE' then old.deposit_id else new.deposit_id end;
begin
  update public.deposits d
     set total_potongan = (select coalesce(sum(x.jumlah), 0) from public.deposit_deductions x where x.deposit_id = v_id)
   where d.id = v_id;
  return null;
end;
$f$;
create trigger deposit_potongan_sinkron after insert or delete on public.deposit_deductions
  for each row execute function public.deposit_potongan_sinkron();

alter table public.deposit_deductions enable row level security;
create policy deposit_deductions_pengelola on public.deposit_deductions for all to authenticated
  using (public.is_kampung_owner(kampung_id)) with check (public.is_kampung_owner(kampung_id));
create policy deposit_deductions_penghuni_select on public.deposit_deductions for select to authenticated
  using (deposit_id in (select d.id from public.deposits d where d.tenant_id in (select public.my_tenant_ids())));

-- Selesaikan deposit: hitung kembali = diterima - potongan, catat persetujuan.
create or replace function public.selesaikan_deposit(
  p_deposit uuid, p_metode text default null, p_catatan text default null
) returns public.deposits
language plpgsql set search_path = '' as $f$
declare
  v public.deposits;
begin
  update public.deposits d
     set status = 'selesai',
         jumlah_dikembalikan = d.jumlah_diterima - d.total_potongan,
         dikembalikan_pada = (now() at time zone 'Asia/Jakarta')::date,
         metode_pengembalian = left(p_metode, 60),
         disetujui_oleh = (select auth.uid()),
         disetujui_pada = now(),
         catatan = coalesce(left(p_catatan, 1000), d.catatan)
   where d.id = p_deposit and d.status = 'ditahan'
   returning * into v;
  if not found then
    raise exception 'Deposit tidak ditemukan, sudah selesai, atau kamu tidak punya izin.';
  end if;
  return v;
end;
$f$;

-- 6. Perpanjangan kontrak -----------------------------------------------------
create table public.lease_extensions (
  id uuid primary key default gen_random_uuid(),
  kampung_id uuid not null references public.kampung (id) on delete cascade,
  lease_id uuid not null,
  tanggal_selesai_lama date,
  tanggal_selesai_baru date not null,
  harga_lama bigint not null check (harga_lama >= 0),
  harga_baru bigint not null check (harga_baru >= 0),
  persetujuan public.cara_persetujuan not null,
  disetujui_oleh uuid default auth.uid() references auth.users (id) on delete set null,
  disetujui_pada timestamptz not null default now(),
  catatan text check (catatan is null or length(catatan) <= 1000),
  created_at timestamptz not null default now(),
  constraint lease_extensions_tanggal_ck check (tanggal_selesai_lama is null or tanggal_selesai_baru > tanggal_selesai_lama),
  constraint lease_extensions_lease_fk foreign key (lease_id, kampung_id)
    references public.leases (id, kampung_id) on delete cascade
);
create index lease_extensions_lease_idx on public.lease_extensions (lease_id, created_at desc);
create index lease_extensions_kampung_idx on public.lease_extensions (kampung_id);
alter table public.lease_extensions enable row level security;
create policy lease_extensions_pengelola_select on public.lease_extensions for select to authenticated
  using (public.is_kampung_owner(kampung_id));
create policy lease_extensions_pengelola_insert on public.lease_extensions for insert to authenticated
  with check (public.is_kampung_owner(kampung_id));
create policy lease_extensions_penghuni_select on public.lease_extensions for select to authenticated
  using (lease_id in (select l.id from public.leases l where l.tenant_id in (select public.my_tenant_ids())));

create or replace function public.perpanjang_kontrak(
  p_lease uuid, p_tanggal_selesai_baru date, p_persetujuan public.cara_persetujuan,
  p_harga_baru bigint default null, p_catatan text default null
) returns public.lease_extensions
language plpgsql set search_path = '' as $f$
declare
  v_lease public.leases;
  v_ext public.lease_extensions;
  v_harga bigint;
begin
  select * into v_lease from public.leases where id = p_lease for update;
  if not found then
    raise exception 'Kontrak tidak ditemukan atau kamu tidak punya izin.';
  end if;
  if v_lease.status <> 'aktif' then
    raise exception 'Hanya kontrak aktif yang bisa diperpanjang.';
  end if;
  if p_tanggal_selesai_baru <= coalesce(v_lease.tanggal_selesai, v_lease.tanggal_mulai) then
    raise exception 'Tanggal selesai baru harus setelah tanggal selesai kontrak saat ini.';
  end if;
  if p_harga_baru is not null and p_harga_baru < 0 then
    raise exception 'Harga sewa tidak valid.';
  end if;
  v_harga := coalesce(p_harga_baru, v_lease.harga_bulanan);

  insert into public.lease_extensions
    (kampung_id, lease_id, tanggal_selesai_lama, tanggal_selesai_baru, harga_lama, harga_baru, persetujuan, catatan)
  values
    (v_lease.kampung_id, p_lease, v_lease.tanggal_selesai, p_tanggal_selesai_baru, v_lease.harga_bulanan, v_harga,
     p_persetujuan, left(p_catatan, 1000))
  returning * into v_ext;

  update public.leases set tanggal_selesai = p_tanggal_selesai_baru, harga_bulanan = v_harga where id = p_lease;
  return v_ext;
end;
$f$;

-- 7. Pindah kamar (riwayat tetap utuh, kontrak dan deposit tetap sama) --------
create table public.lease_room_moves (
  id uuid primary key default gen_random_uuid(),
  kampung_id uuid not null references public.kampung (id) on delete cascade,
  lease_id uuid not null,
  tenant_id uuid not null,
  dari_room_id uuid not null,
  ke_room_id uuid not null,
  tanggal date not null,
  alasan text check (alasan is null or length(alasan) <= 500),
  harga_lama bigint not null check (harga_lama >= 0),
  harga_baru bigint not null check (harga_baru >= 0),
  dibuat_oleh uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint lease_room_moves_beda_ck check (dari_room_id <> ke_room_id),
  constraint lease_room_moves_lease_fk foreign key (lease_id, kampung_id)
    references public.leases (id, kampung_id) on delete cascade,
  constraint lease_room_moves_tenant_fk foreign key (tenant_id, kampung_id)
    references public.tenants (id, kampung_id) on delete cascade,
  constraint lease_room_moves_dari_fk foreign key (dari_room_id, kampung_id)
    references public.rooms (id, kampung_id) on delete cascade,
  constraint lease_room_moves_ke_fk foreign key (ke_room_id, kampung_id)
    references public.rooms (id, kampung_id) on delete cascade
);
create index lease_room_moves_lease_idx on public.lease_room_moves (lease_id, tanggal desc);
create index lease_room_moves_tenant_idx on public.lease_room_moves (tenant_id);
create index lease_room_moves_kampung_idx on public.lease_room_moves (kampung_id);
create index lease_room_moves_dari_idx on public.lease_room_moves (dari_room_id);
create index lease_room_moves_ke_idx on public.lease_room_moves (ke_room_id);
alter table public.lease_room_moves enable row level security;
create policy lease_room_moves_pengelola_select on public.lease_room_moves for select to authenticated
  using (public.is_kampung_owner(kampung_id));
create policy lease_room_moves_pengelola_insert on public.lease_room_moves for insert to authenticated
  with check (public.is_kampung_owner(kampung_id));
create policy lease_room_moves_penghuni_select on public.lease_room_moves for select to authenticated
  using (tenant_id in (select public.my_tenant_ids()));

create or replace function public.pindah_kamar(
  p_lease uuid, p_ke_room uuid, p_tanggal date, p_alasan text default null, p_harga_baru bigint default null
) returns public.lease_room_moves
language plpgsql set search_path = '' as $f$
declare
  v_lease public.leases;
  v_baru public.rooms;
  v_gerak public.lease_room_moves;
  v_harga bigint;
begin
  select * into v_lease from public.leases where id = p_lease for update;
  if not found then
    raise exception 'Kontrak tidak ditemukan atau kamu tidak punya izin.';
  end if;
  if v_lease.status <> 'aktif' then
    raise exception 'Hanya kontrak aktif yang bisa dipindah kamar.';
  end if;
  if p_ke_room = v_lease.room_id then
    raise exception 'Kamar tujuan sama dengan kamar saat ini.';
  end if;
  if p_tanggal < v_lease.tanggal_mulai then
    raise exception 'Tanggal pindah tidak boleh sebelum kontrak dimulai.';
  end if;
  if p_harga_baru is not null and p_harga_baru < 0 then
    raise exception 'Harga sewa tidak valid.';
  end if;
  select * into v_baru from public.rooms
   where id = p_ke_room and kampung_id = v_lease.kampung_id for update;
  if not found then
    raise exception 'Kamar tujuan tidak ditemukan.';
  end if;
  if v_baru.status <> 'kosong' then
    raise exception 'Kamar tujuan sedang tidak kosong.';
  end if;
  v_harga := coalesce(p_harga_baru, v_lease.harga_bulanan);

  perform set_config('app.catatan_status', 'Pindah kamar (kontrak ' || p_lease::text || ')', true);
  update public.leases set room_id = p_ke_room, harga_bulanan = v_harga where id = p_lease;
  update public.rooms set status = 'terisi' where id = p_ke_room;
  update public.rooms set status = 'dibersihkan' where id = v_lease.room_id;
  update public.tenants set room_id = p_ke_room where id = v_lease.tenant_id;

  insert into public.lease_room_moves
    (kampung_id, lease_id, tenant_id, dari_room_id, ke_room_id, tanggal, alasan, harga_lama, harga_baru)
  values
    (v_lease.kampung_id, p_lease, v_lease.tenant_id, v_lease.room_id, p_ke_room, p_tanggal,
     left(p_alasan, 500), v_lease.harga_bulanan, v_harga)
  returning * into v_gerak;
  return v_gerak;
end;
$f$;

-- 8. Data untuk dasbor: kontrak aktif yang segera habis (30/14/7 hari) --------
-- bucket 0 = sudah lewat tanggal selesai tetapi masih berstatus aktif.
create view public.v_kontrak_akan_habis with (security_invoker = true) as
select
  l.id as lease_id,
  l.kampung_id,
  l.tenant_id,
  l.room_id,
  l.tanggal_selesai,
  (l.tanggal_selesai - (now() at time zone 'Asia/Jakarta')::date) as sisa_hari,
  case
    when l.tanggal_selesai - (now() at time zone 'Asia/Jakarta')::date < 0 then 0
    when l.tanggal_selesai - (now() at time zone 'Asia/Jakarta')::date <= 7 then 7
    when l.tanggal_selesai - (now() at time zone 'Asia/Jakarta')::date <= 14 then 14
    else 30
  end as bucket
from public.leases l
where l.status = 'aktif'
  and l.tanggal_selesai is not null
  and l.tanggal_selesai - (now() at time zone 'Asia/Jakarta')::date <= 30;

-- 9. Izin fungsi: hanya pengguna login ---------------------------------------
revoke execute on function public.selesaikan_deposit(uuid, text, text) from public, anon;
revoke execute on function public.perpanjang_kontrak(uuid, date, public.cara_persetujuan, bigint, text) from public, anon;
revoke execute on function public.pindah_kamar(uuid, uuid, date, text, bigint) from public, anon;
grant execute on function public.selesaikan_deposit(uuid, text, text) to authenticated;
grant execute on function public.perpanjang_kontrak(uuid, date, public.cara_persetujuan, bigint, text) to authenticated;
grant execute on function public.pindah_kamar(uuid, uuid, date, text, bigint) to authenticated;

-- 10. Audit (aturan 6). pasang_audit milik Claude 1 belum ada saat migrasi ini ditulis;
-- blok ini tidak melakukan apa pun sampai fungsi itu tersedia, lalu migrasi susulan wajib memasangnya.
do $f$
declare
  t text;
begin
  if to_regprocedure('public.pasang_audit(text)') is not null then
    foreach t in array array['deposits', 'deposit_deductions', 'lease_extensions', 'lease_room_moves', 'room_inspections', 'tenant_details'] loop
      execute format('select public.pasang_audit(%L)', t);
    end loop;
  else
    raise notice 'pasang_audit belum tersedia: audit untuk tabel penghuni/kontrak/deposit BELUM terpasang.';
  end if;
end;
$f$;
