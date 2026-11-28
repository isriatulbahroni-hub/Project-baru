-- Kampung Master: skema dasar (enum, tabel, relasi).
-- Konvensi: id uuid, created_at timestamptz, nominal rupiah bigint (bilangan bulat),
-- semua tabel punya kampung_id (pada tabel `kampung` berisi id-nya sendiri).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- enum
create type public.kampung_type       as enum ('kos', 'rt');
create type public.peran_pengguna     as enum ('pemilik', 'penghuni');
create type public.status_kamar       as enum ('kosong', 'terisi', 'perawatan');
create type public.status_penghuni    as enum ('aktif', 'keluar');
create type public.status_kontrak     as enum ('aktif', 'selesai', 'dibatalkan');
create type public.status_tagihan     as enum ('belum_bayar', 'sebagian', 'lunas', 'dibatalkan');
create type public.metode_bayar       as enum ('tunai', 'transfer', 'qris', 'lainnya');
create type public.status_perawatan   as enum ('baru', 'diproses', 'selesai', 'ditolak');
create type public.prioritas_perawatan as enum ('rendah', 'sedang', 'tinggi');

-- ------------------------------------------------------------- profiles
-- 1:1 dengan auth.users. kampung_id (opsional) = kampung aktif pengguna;
-- FK-nya ditambahkan setelah tabel kampung dibuat (referensi melingkar).
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  kampung_id   uuid,
  nama_lengkap text   not null default '',
  no_hp        text,
  peran        public.peran_pengguna not null default 'pemilik',
  created_at   timestamptz not null default now()
);

-- --------------------------------------------------------------- kampung
create table public.kampung (
  id         uuid primary key default gen_random_uuid(),
  kampung_id uuid generated always as (id) stored,
  owner_id   uuid not null references public.profiles (id) on delete restrict,
  nama       text not null,
  type       public.kampung_type not null default 'kos',
  alamat     text,
  kota       text,
  created_at timestamptz not null default now()
);

alter table public.profiles
  add constraint profiles_kampung_id_fkey
  foreign key (kampung_id) references public.kampung (id) on delete set null;

-- ----------------------------------------------------------------- rooms
create table public.rooms (
  id            uuid primary key default gen_random_uuid(),
  kampung_id    uuid not null references public.kampung (id) on delete cascade,
  kode          text not null,
  lantai        smallint,
  harga_bulanan bigint not null check (harga_bulanan >= 0),
  status        public.status_kamar not null default 'kosong',
  fasilitas     text,
  created_at    timestamptz not null default now(),
  unique (kampung_id, kode),
  unique (id, kampung_id)          -- target FK komposit: cegah silang kampung
);

-- --------------------------------------------------------------- tenants
create table public.tenants (
  id         uuid primary key default gen_random_uuid(),
  kampung_id uuid not null references public.kampung (id) on delete cascade,
  profile_id uuid references public.profiles (id) on delete set null,
  room_id    uuid,
  nama       text not null,
  no_hp      text,
  status     public.status_penghuni not null default 'aktif',
  created_at timestamptz not null default now(),
  unique (id, kampung_id),
  foreign key (room_id, kampung_id) references public.rooms (id, kampung_id) on delete set null (room_id)
);

-- ---------------------------------------------------------------- leases
create table public.leases (
  id              uuid primary key default gen_random_uuid(),
  kampung_id      uuid not null references public.kampung (id) on delete cascade,
  tenant_id       uuid not null,
  room_id         uuid not null,
  tanggal_mulai   date not null,
  tanggal_selesai date,
  harga_bulanan   bigint not null check (harga_bulanan >= 0),
  deposit         bigint not null default 0 check (deposit >= 0),
  status          public.status_kontrak not null default 'aktif',
  created_at      timestamptz not null default now(),
  check (tanggal_selesai is null or tanggal_selesai >= tanggal_mulai),
  unique (id, kampung_id),
  foreign key (tenant_id, kampung_id) references public.tenants (id, kampung_id) on delete cascade,
  foreign key (room_id, kampung_id)   references public.rooms (id, kampung_id)   on delete restrict
);

-- Satu kamar hanya boleh punya satu kontrak aktif.
create unique index leases_satu_aktif_per_kamar
  on public.leases (room_id) where status = 'aktif';

-- -------------------------------------------------------------- invoices
create table public.invoices (
  id          uuid primary key default gen_random_uuid(),
  kampung_id  uuid not null references public.kampung (id) on delete cascade,
  lease_id    uuid not null,
  tenant_id   uuid not null,
  periode     date not null check (periode = date_trunc('month', periode)::date), -- tanggal 1
  jumlah      bigint not null check (jumlah >= 0),
  jatuh_tempo date not null,
  status      public.status_tagihan not null default 'belum_bayar',
  catatan     text,
  created_at  timestamptz not null default now(),
  unique (lease_id, periode),
  unique (id, kampung_id),
  foreign key (lease_id, kampung_id)  references public.leases (id, kampung_id)  on delete cascade,
  foreign key (tenant_id, kampung_id) references public.tenants (id, kampung_id) on delete cascade
);

-- -------------------------------------------------------------- payments
create table public.payments (
  id          uuid primary key default gen_random_uuid(),
  kampung_id  uuid not null references public.kampung (id) on delete cascade,
  invoice_id  uuid not null,
  jumlah      bigint not null check (jumlah > 0),
  metode      public.metode_bayar not null default 'transfer',
  dibayar_pada timestamptz not null default now(),
  catatan     text,
  created_at  timestamptz not null default now(),
  foreign key (invoice_id, kampung_id) references public.invoices (id, kampung_id) on delete cascade
);

-- -------------------------------------------------- maintenance_requests
create table public.maintenance_requests (
  id          uuid primary key default gen_random_uuid(),
  kampung_id  uuid not null references public.kampung (id) on delete cascade,
  tenant_id   uuid not null,
  room_id     uuid,
  judul       text not null,
  deskripsi   text,
  prioritas   public.prioritas_perawatan not null default 'sedang',
  status      public.status_perawatan not null default 'baru',
  selesai_pada timestamptz,
  created_at  timestamptz not null default now(),
  foreign key (tenant_id, kampung_id) references public.tenants (id, kampung_id) on delete cascade,
  foreign key (room_id, kampung_id)   references public.rooms (id, kampung_id)   on delete set null (room_id)
);

-- ---------------------------------------------------------- announcements
create table public.announcements (
  id         uuid primary key default gen_random_uuid(),
  kampung_id uuid not null references public.kampung (id) on delete cascade,
  author_id  uuid references public.profiles (id) on delete set null,
  judul      text not null,
  isi        text not null,
  created_at timestamptz not null default now()
);

-- -------------------------------------------------------------- xp_events
create table public.xp_events (
  id         uuid primary key default gen_random_uuid(),
  kampung_id uuid not null references public.kampung (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  sumber     text not null,              -- contoh: 'bayar_tepat_waktu', 'lapor_perawatan'
  poin       integer not null,
  keterangan text,
  ref_id     uuid,                       -- id entitas pemicu (opsional)
  created_at timestamptz not null default now()
);

-- Profil otomatis saat pengguna baru mendaftar. `peran` hanya label tampilan;
-- hak akses ditentukan RLS dari kepemilikan kampung / keterkaitan penghuni.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nama_lengkap, peran)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nama_lengkap', ''),
    case when new.raw_user_meta_data ->> 'peran' = 'penghuni'
         then 'penghuni'::public.peran_pengguna
         else 'pemilik'::public.peran_pengguna end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
