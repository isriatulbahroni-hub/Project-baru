-- Claude 6 (perawatan-aset): inventaris per kamar/properti + riwayat.
-- Nominal rupiah bilangan bulat (bigint). RLS: is_kampung_owner.
-- TODO setelah public.punya_akses (Claude 1) merge: ganti is_kampung_owner(kampung_id) dengan
--   punya_akses(kampung_id, array['pengelola','staf']) (tulis) / + 'auditor' (baca).

-- ---------------------------------------------------------- inventory_items
-- room_id null = fasilitas umum / milik properti (bukan satu kamar tertentu).
create table public.inventory_items (
  id           uuid primary key default gen_random_uuid(),
  kampung_id   uuid not null references public.kampung (id) on delete cascade,
  room_id      uuid,
  nama         text not null check (length(trim(nama)) between 1 and 120),
  kategori     text not null default 'lainnya'
               check (kategori in ('furnitur','elektronik','sanitasi','listrik','dapur','keamanan','lainnya')),
  merek        text,
  nomor_seri   text,
  kondisi      text not null default 'baik'
               check (kondisi in ('baik','cukup','rusak_ringan','rusak_berat','hilang')),
  tanggal_beli date,
  harga_beli   bigint check (harga_beli is null or harga_beli >= 0),
  garansi_sampai date,
  foto_path    text,   -- path di bucket privat 'perawatan': <kampung>/inventaris/<item>/<berkas>
  catatan      text,
  aktif        boolean not null default true,  -- false = sudah dibuang/dijual
  created_at   timestamptz not null default now(),
  unique (id, kampung_id),
  foreign key (room_id, kampung_id) references public.rooms (id, kampung_id) on delete set null (room_id)
);
create index inventory_items_kampung_idx on public.inventory_items (kampung_id) where aktif;
create index inventory_items_room_idx on public.inventory_items (room_id) where room_id is not null;

-- --------------------------------------------------------- inventory_events
-- Riwayat barang. Peristiwa 'dibeli', 'kondisi', 'pindah', 'dibuang' dicatat otomatis oleh trigger;
-- pemilik hanya boleh menambah 'perbaikan' dan 'catatan' secara manual.
create table public.inventory_events (
  id            uuid primary key default gen_random_uuid(),
  kampung_id    uuid not null references public.kampung (id) on delete cascade,
  item_id       uuid not null,
  jenis         text not null check (jenis in ('dibeli','kondisi','pindah','perbaikan','catatan','dibuang')),
  kondisi_lama  text,
  kondisi_baru  text,
  dari_room_id  uuid,
  ke_room_id    uuid,
  biaya         bigint check (biaya is null or biaya >= 0),
  catatan       text,
  dicatat_oleh  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  foreign key (item_id, kampung_id) references public.inventory_items (id, kampung_id) on delete cascade
);
create index inventory_events_item_idx on public.inventory_events (item_id, created_at desc);
create index inventory_events_kampung_idx on public.inventory_events (kampung_id);

create function public.catat_riwayat_inventaris()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.inventory_events (kampung_id, item_id, jenis, kondisi_baru, ke_room_id)
    values (new.kampung_id, new.id, 'dibeli', new.kondisi, new.room_id);
    return null;
  end if;

  if new.kondisi is distinct from old.kondisi then
    insert into public.inventory_events (kampung_id, item_id, jenis, kondisi_lama, kondisi_baru)
    values (new.kampung_id, new.id, 'kondisi', old.kondisi, new.kondisi);
  end if;
  if new.room_id is distinct from old.room_id and new.room_id is not null then
    insert into public.inventory_events (kampung_id, item_id, jenis, dari_room_id, ke_room_id)
    values (new.kampung_id, new.id, 'pindah', old.room_id, new.room_id);
  end if;
  if old.aktif and not new.aktif then
    insert into public.inventory_events (kampung_id, item_id, jenis) values (new.kampung_id, new.id, 'dibuang');
  end if;
  return null;
end;
$$;
revoke all on function public.catat_riwayat_inventaris() from public, anon, authenticated;

create trigger inventory_items_riwayat
  after insert or update on public.inventory_items
  for each row execute function public.catat_riwayat_inventaris();

-- ---------------------------------------------------------------------- RLS
alter table public.inventory_items  enable row level security;
alter table public.inventory_events enable row level security;

create policy inventory_items_owner on public.inventory_items for all to authenticated
  using (public.is_kampung_owner(kampung_id)) with check (public.is_kampung_owner(kampung_id));

create policy inventory_events_select on public.inventory_events for select to authenticated
  using (public.is_kampung_owner(kampung_id));
create policy inventory_events_insert on public.inventory_events for insert to authenticated
  with check (public.is_kampung_owner(kampung_id) and jenis in ('perbaikan','catatan'));

-- ---------------------------------------------------------------- audit
-- Dipasang bila public.pasang_audit (Claude 1) sudah ada; bila belum, jalankan ulang blok ini setelah merge.
do $$
begin
  if to_regprocedure('public.pasang_audit(text)') is not null then
    perform public.pasang_audit('inventory_items');
  else
    raise notice 'public.pasang_audit belum ada: audit inventory_items belum dipasang.';
  end if;
end
$$;
