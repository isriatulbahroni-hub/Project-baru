alter table public.rooms
  add column if not exists jenis         text,
  add column if not exists blok          text,
  add column if not exists luas_m2       numeric(6,2),
  add column if not exists kapasitas     smallint not null default 1,
  add column if not exists harga_promo   bigint,
  add column if not exists promo_mulai   date,
  add column if not exists promo_selesai date,
  add column if not exists deposit       bigint not null default 0,
  add column if not exists catatan       text,
  add column if not exists foto          text[] not null default '{}',
  add column if not exists updated_at    timestamptz not null default now();

alter table public.rooms
  add constraint rooms_luas_cek     check (luas_m2 is null or luas_m2 > 0),
  add constraint rooms_kapasitas_cek check (kapasitas between 1 and 20),
  add constraint rooms_promo_cek    check (harga_promo is null or harga_promo >= 0),
  add constraint rooms_deposit_cek  check (deposit >= 0),
  add constraint rooms_promo_tanggal_cek check (promo_mulai is null or promo_selesai is null or promo_selesai >= promo_mulai),
  add constraint rooms_foto_maks    check (cardinality(foto) <= 8);

create index if not exists rooms_kampung_blok_lantai_idx on public.rooms (kampung_id, blok, lantai);

create table public.room_harga_periode (
  id          uuid primary key default gen_random_uuid(),
  kampung_id  uuid not null references public.kampung (id) on delete cascade,
  room_id     uuid not null,
  periode     text not null check (periode in ('harian', 'mingguan', '3_bulanan', '6_bulanan', 'tahunan')),
  harga       bigint not null check (harga >= 0),
  created_at  timestamptz not null default now(),
  unique (room_id, periode),
  foreign key (room_id, kampung_id) references public.rooms (id, kampung_id) on delete cascade
);

create table public.room_status_history (
  id          uuid primary key default gen_random_uuid(),
  kampung_id  uuid not null references public.kampung (id) on delete cascade,
  room_id     uuid not null,
  dari        public.status_kamar,
  ke          public.status_kamar not null,
  catatan     text,
  oleh        uuid,
  created_at  timestamptz not null default now(),
  foreign key (room_id, kampung_id) references public.rooms (id, kampung_id) on delete cascade
);
create index room_status_history_room_idx on public.room_status_history (room_id, created_at desc);

create table public.room_harga_log (
  id          uuid primary key default gen_random_uuid(),
  kampung_id  uuid not null references public.kampung (id) on delete cascade,
  room_id     uuid not null,
  kolom       text not null,
  nilai_lama  bigint,
  nilai_baru  bigint,
  oleh        uuid,
  created_at  timestamptz not null default now(),
  foreign key (room_id, kampung_id) references public.rooms (id, kampung_id) on delete cascade
);
create index room_harga_log_room_idx on public.room_harga_log (room_id, created_at desc);

create table public.jadwal_pembersihan (
  id           uuid primary key default gen_random_uuid(),
  kampung_id   uuid not null references public.kampung (id) on delete cascade,
  room_id      uuid not null,
  tanggal      date not null,
  jenis        text not null default 'rutin' check (jenis in ('rutin', 'setelah_checkout', 'mendalam')),
  status       text not null default 'terjadwal' check (status in ('terjadwal', 'selesai', 'dilewati')),
  petugas      text,
  catatan      text,
  selesai_pada timestamptz,
  created_at   timestamptz not null default now(),
  foreign key (room_id, kampung_id) references public.rooms (id, kampung_id) on delete cascade
);
create index jadwal_pembersihan_kampung_tgl_idx on public.jadwal_pembersihan (kampung_id, tanggal);
create index jadwal_pembersihan_room_idx on public.jadwal_pembersihan (room_id, tanggal desc);

create function public.transisi_kamar_valid(p_dari public.status_kamar, p_ke public.status_kamar)
returns boolean
language sql immutable
set search_path = ''
as $$
  select p_dari = p_ke or p_ke::text = any (
    case p_dari::text
      when 'kosong' then array['dipesan','menunggu_checkin','terisi','dibersihkan','perbaikan','perawatan','renovasi','ditutup','inspeksi']
      when 'dipesan' then array['menunggu_checkin','terisi','kosong']
      when 'menunggu_checkin' then array['terisi','dipesan','kosong']
      when 'terisi' then array['checkout_terjadwal','kosong','dibersihkan']
      when 'checkout_terjadwal' then array['terisi','kosong','dibersihkan']
      when 'dibersihkan' then array['kosong','inspeksi','perbaikan']
      when 'inspeksi' then array['kosong','dibersihkan','perbaikan','renovasi']
      when 'perbaikan' then array['kosong','inspeksi','ditutup','renovasi']
      when 'perawatan' then array['kosong','inspeksi','ditutup','renovasi','perbaikan']
      when 'renovasi' then array['kosong','inspeksi','ditutup']
      when 'ditutup' then array['kosong','inspeksi','renovasi']
      else array[]::text[]
    end
  );
$$;

create function public.label_status_kamar(p public.status_kamar)
returns text
language sql immutable
set search_path = ''
as $$
  select case p::text
    when 'kosong' then 'Tersedia'
    when 'terisi' then 'Terisi'
    when 'dipesan' then 'Dipesan'
    when 'menunggu_checkin' then 'Menunggu check-in'
    when 'checkout_terjadwal' then 'Check-out terjadwal'
    when 'dibersihkan' then 'Dibersihkan'
    when 'perbaikan' then 'Perbaikan'
    when 'perawatan' then 'Perbaikan'
    when 'renovasi' then 'Renovasi'
    when 'ditutup' then 'Ditutup'
    when 'inspeksi' then 'Inspeksi'
    else p::text
  end;
$$;

create function public.rooms_jaga_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status::text in ('terisi', 'checkout_terjadwal') then
      raise exception 'Kamar baru tidak bisa langsung berstatus %. Gunakan check-in.', public.label_status_kamar(new.status);
    end if;
    return new;
  end if;

  new.updated_at := now();
  if new.status is distinct from old.status then
    if not public.transisi_kamar_valid(old.status, new.status) then
      raise exception 'Status kamar tidak bisa diubah dari % ke %.',
        public.label_status_kamar(old.status), public.label_status_kamar(new.status);
    end if;
    if new.status::text not in ('terisi', 'checkout_terjadwal')
       and exists (select 1 from public.leases l where l.room_id = new.id and l.status = 'aktif') then
      raise exception 'Kamar masih punya kontrak aktif. Check-out penghuninya dulu.';
    end if;
  end if;
  return new;
end;
$$;

create trigger rooms_jaga_status_trg
  before insert or update on public.rooms
  for each row execute function public.rooms_jaga_status();

create function public.rooms_catat_perubahan()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_oleh    uuid := (select auth.uid());
  v_catatan text := nullif(current_setting('app.catatan_status', true), '');
begin
  if tg_op = 'INSERT' then
    insert into public.room_status_history (kampung_id, room_id, dari, ke, catatan, oleh)
    values (new.kampung_id, new.id, null, new.status, 'Kamar dibuat', v_oleh);
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.room_status_history (kampung_id, room_id, dari, ke, catatan, oleh)
    values (new.kampung_id, new.id, old.status, new.status, v_catatan, v_oleh);
  end if;
  if new.harga_bulanan is distinct from old.harga_bulanan then
    insert into public.room_harga_log (kampung_id, room_id, kolom, nilai_lama, nilai_baru, oleh)
    values (new.kampung_id, new.id, 'harga_bulanan', old.harga_bulanan, new.harga_bulanan, v_oleh);
  end if;
  if new.harga_promo is distinct from old.harga_promo then
    insert into public.room_harga_log (kampung_id, room_id, kolom, nilai_lama, nilai_baru, oleh)
    values (new.kampung_id, new.id, 'harga_promo', old.harga_promo, new.harga_promo, v_oleh);
  end if;
  if new.deposit is distinct from old.deposit then
    insert into public.room_harga_log (kampung_id, room_id, kolom, nilai_lama, nilai_baru, oleh)
    values (new.kampung_id, new.id, 'deposit', old.deposit, new.deposit, v_oleh);
  end if;
  return new;
end;
$$;

create trigger rooms_catat_perubahan_trg
  after insert or update on public.rooms
  for each row execute function public.rooms_catat_perubahan();

create function public.harga_periode_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_oleh uuid := (select auth.uid());
begin
  if tg_op = 'DELETE' then
    insert into public.room_harga_log (kampung_id, room_id, kolom, nilai_lama, nilai_baru, oleh)
    values (old.kampung_id, old.room_id, 'periode:' || old.periode, old.harga, null, v_oleh);
    return old;
  elsif tg_op = 'INSERT' then
    insert into public.room_harga_log (kampung_id, room_id, kolom, nilai_lama, nilai_baru, oleh)
    values (new.kampung_id, new.room_id, 'periode:' || new.periode, null, new.harga, v_oleh);
  elsif new.harga is distinct from old.harga then
    insert into public.room_harga_log (kampung_id, room_id, kolom, nilai_lama, nilai_baru, oleh)
    values (new.kampung_id, new.room_id, 'periode:' || new.periode, old.harga, new.harga, v_oleh);
  end if;
  return new;
end;
$$;

create trigger harga_periode_audit_trg
  after insert or update or delete on public.room_harga_periode
  for each row execute function public.harga_periode_audit();

create function public.ubah_status_kamar(p_room uuid, p_status public.status_kamar, p_catatan text default null)
returns public.rooms
language plpgsql
set search_path = ''
as $$
declare
  v_kamar public.rooms;
begin
  perform set_config('app.catatan_status', coalesce(left(p_catatan, 500), ''), true);
  update public.rooms set status = p_status where id = p_room returning * into v_kamar;
  if not found then
    raise exception 'Kamar tidak ditemukan atau kamu tidak punya izin.';
  end if;
  return v_kamar;
end;
$$;

revoke all on function public.ubah_status_kamar(uuid, public.status_kamar, text) from public, anon;
grant execute on function public.ubah_status_kamar(uuid, public.status_kamar, text) to authenticated;
revoke all on function public.transisi_kamar_valid(public.status_kamar, public.status_kamar),
  public.label_status_kamar(public.status_kamar) from public, anon;
grant execute on function public.transisi_kamar_valid(public.status_kamar, public.status_kamar),
  public.label_status_kamar(public.status_kamar) to authenticated;

alter table public.room_harga_periode  enable row level security;
alter table public.room_status_history enable row level security;
alter table public.room_harga_log      enable row level security;
alter table public.jadwal_pembersihan  enable row level security;

create policy harga_periode_owner on public.room_harga_periode for all to authenticated
  using (public.is_kampung_owner(kampung_id))
  with check (public.is_kampung_owner(kampung_id));
create policy harga_periode_penghuni_select on public.room_harga_periode for select to authenticated
  using (room_id in (select public.my_room_ids()));

create policy status_history_owner_select on public.room_status_history for select to authenticated
  using (public.is_kampung_owner(kampung_id));
create policy harga_log_owner_select on public.room_harga_log for select to authenticated
  using (public.is_kampung_owner(kampung_id));

create policy pembersihan_owner on public.jadwal_pembersihan for all to authenticated
  using (public.is_kampung_owner(kampung_id))
  with check (public.is_kampung_owner(kampung_id));

revoke all on public.room_harga_periode, public.room_status_history,
  public.room_harga_log, public.jadwal_pembersihan from anon;
revoke insert, update, delete, truncate on public.room_status_history, public.room_harga_log from authenticated;

do $$
begin
  if to_regprocedure('public.pasang_audit(text)') is not null then
    perform public.pasang_audit('rooms');
    perform public.pasang_audit('room_harga_periode');
  end if;
end;
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto-kamar', 'foto-kamar', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create function public.foto_kamar_bagian(p_name text, p_bagian int)
returns uuid
language sql immutable
set search_path = ''
as $$
  select case
    when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[^/]+$'
    then split_part(p_name, '/', p_bagian)::uuid
  end;
$$;
revoke all on function public.foto_kamar_bagian(text, int) from public, anon;
grant execute on function public.foto_kamar_bagian(text, int) to authenticated;

create policy foto_kamar_owner_select on storage.objects for select to authenticated
  using (bucket_id = 'foto-kamar' and public.is_kampung_owner(public.foto_kamar_bagian(name, 1)));
create policy foto_kamar_penghuni_select on storage.objects for select to authenticated
  using (bucket_id = 'foto-kamar' and public.foto_kamar_bagian(name, 2) in (select public.my_room_ids()));
create policy foto_kamar_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'foto-kamar' and public.is_kampung_owner(public.foto_kamar_bagian(name, 1)));
create policy foto_kamar_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'foto-kamar' and public.is_kampung_owner(public.foto_kamar_bagian(name, 1)))
  with check (bucket_id = 'foto-kamar' and public.is_kampung_owner(public.foto_kamar_bagian(name, 1)));
create policy foto_kamar_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'foto-kamar' and public.is_kampung_owner(public.foto_kamar_bagian(name, 1)));