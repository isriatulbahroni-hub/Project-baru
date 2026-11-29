-- Claude 6 (perawatan-aset): tiket perawatan, teknisi, jadwal preventif, riwayat, media (foto/video).
-- Nominal rupiah bilangan bulat (bigint). Vendor memakai tabel public.vendors milik Claude 4 (keuangan).
-- RLS: pemilik = is_kampung_owner; teknisi = hanya tiket yang ditugaskan kepadanya; penghuni = tiketnya sendiri.
-- TODO setelah public.punya_akses (Claude 1) merge: ganti is_kampung_owner(kampung_id) di kebijakan pemilik
--   dengan punya_akses(kampung_id, array['pengelola','staf']) (tulis) / + 'auditor' (baca).

-- ------------------------------------------------------------- technicians
-- Teknisi internal. profile_id (opsional) = akun login teknisi; tanpa akun, teknisi hanya dicatat pemilik.
create table public.technicians (
  id         uuid primary key default gen_random_uuid(),
  kampung_id uuid not null references public.kampung (id) on delete cascade,
  profile_id uuid references public.profiles (id) on delete set null,
  nama       text not null check (length(trim(nama)) between 1 and 120),
  no_hp      text,
  keahlian   text,
  aktif      boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, kampung_id)
);
create index technicians_kampung_idx on public.technicians (kampung_id);
create unique index technicians_profile_unik on public.technicians (kampung_id, profile_id) where profile_id is not null;

create function public.my_technician_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select t.id from public.technicians t
  where t.profile_id = (select auth.uid()) and t.aktif;
$$;
revoke all on function public.my_technician_ids() from public, anon;
grant execute on function public.my_technician_ids() to authenticated;

-- Pemilik menautkan akun (berdasarkan email terdaftar) ke seorang teknisi. false = akun tidak ditemukan.
create function public.tautkan_teknisi(p_teknisi uuid, p_email text)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  v_kampung uuid;
  v_profile uuid;
begin
  select t.kampung_id into v_kampung from public.technicians t where t.id = p_teknisi;
  if v_kampung is null or not public.is_kampung_owner(v_kampung) then
    raise exception 'Teknisi tidak ditemukan.' using errcode = '42501';
  end if;
  select u.id into v_profile
  from auth.users u join public.profiles p on p.id = u.id
  where lower(u.email) = lower(trim(p_email))
  limit 1;
  if v_profile is null then
    return false;
  end if;
  update public.technicians set profile_id = v_profile where id = p_teknisi;
  return true;
exception when unique_violation then
  raise exception 'Akun itu sudah terhubung ke teknisi lain di kos ini.' using errcode = '23505';
end;
$$;
revoke all on function public.tautkan_teknisi(uuid, text) from public, anon;
grant execute on function public.tautkan_teknisi(uuid, text) to authenticated;

-- ------------------------------------------------------ maintenance_schedules
-- Jadwal pemeliharaan preventif (servis AC tiap 90 hari, cek APAR tiap 180 hari, dst).
-- room_id null = berlaku untuk seluruh properti. Tiket dibuat lewat public.buat_tiket_dari_jadwal.
create table public.maintenance_schedules (
  id             uuid primary key default gen_random_uuid(),
  kampung_id     uuid not null references public.kampung (id) on delete cascade,
  room_id        uuid,
  judul          text not null check (length(trim(judul)) between 1 and 120),
  kategori       text not null check (kategori in
                   ('listrik','air_sanitasi','ac','furnitur','atap_bangunan','internet','kebersihan_hama','keamanan','lainnya')),
  interval_hari  integer not null check (interval_hari between 1 and 3650),
  berikutnya     date not null,
  terakhir_tiket date,
  teknisi_id     uuid,
  vendor_id      uuid,
  estimasi_biaya bigint check (estimasi_biaya is null or estimasi_biaya >= 0),
  catatan        text,
  aktif          boolean not null default true,
  created_at     timestamptz not null default now(),
  unique (id, kampung_id),
  foreign key (room_id, kampung_id)    references public.rooms (id, kampung_id)       on delete cascade,
  foreign key (teknisi_id, kampung_id) references public.technicians (id, kampung_id) on delete set null (teknisi_id),
  foreign key (vendor_id, kampung_id)  references public.vendors (id, kampung_id)     on delete set null (vendor_id)
);
create index maintenance_schedules_kampung_idx on public.maintenance_schedules (kampung_id, berikutnya) where aktif;

-- ------------------------------------------------------ maintenance_tickets
create table public.maintenance_tickets (
  id                 uuid primary key default gen_random_uuid(),
  kampung_id         uuid not null references public.kampung (id) on delete cascade,
  nomor              text not null,                       -- TKT-2026-0001, unik per kampung (diisi trigger)
  request_id         uuid references public.maintenance_requests (id) on delete set null,  -- laporan lama (opsional)
  sumber             text not null default 'penghuni' check (sumber in ('penghuni','pemilik','preventif')),
  tenant_id          uuid,
  room_id            uuid,
  kode_kamar         text,                                -- salinan kode kamar (diisi trigger) agar teknisi tak perlu akses rooms
  inventory_item_id  uuid,
  schedule_id        uuid,
  kategori           text not null check (kategori in
                       ('listrik','air_sanitasi','ac','furnitur','atap_bangunan','internet','kebersihan_hama','keamanan','lainnya')),
  judul              text not null check (length(trim(judul)) between 1 and 120),
  deskripsi          text check (deskripsi is null or length(deskripsi) <= 2000),
  urgensi            text not null default 'sedang' check (urgensi in ('rendah','sedang','tinggi','darurat')),
  status             text not null default 'dilaporkan' check (status in
                       ('dilaporkan','disetujui','dijadwalkan','dikerjakan','menunggu_material','selesai','diverifikasi','ditolak')),
  teknisi_id         uuid,
  vendor_id          uuid,
  estimasi_biaya     bigint check (estimasi_biaya is null or estimasi_biaya >= 0),
  biaya_aktual       bigint check (biaya_aktual is null or biaya_aktual >= 0),
  jadwal_mulai       timestamptz,
  jadwal_selesai     timestamptz,
  batas_waktu        timestamptz not null,                -- tenggat SLA (diisi trigger dari urgensi)
  catatan_kerja      text check (catatan_kerja is null or length(catatan_kerja) <= 2000),
  selesai_pada       timestamptz,
  diverifikasi_pada  timestamptz,
  diverifikasi_oleh  uuid references public.profiles (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (id, kampung_id),
  unique (kampung_id, nomor),
  check (jadwal_selesai is null or jadwal_mulai is null or jadwal_selesai >= jadwal_mulai),
  foreign key (tenant_id, kampung_id)         references public.tenants (id, kampung_id)             on delete set null (tenant_id),
  foreign key (room_id, kampung_id)           references public.rooms (id, kampung_id)               on delete set null (room_id),
  foreign key (inventory_item_id, kampung_id) references public.inventory_items (id, kampung_id)     on delete set null (inventory_item_id),
  foreign key (schedule_id, kampung_id)       references public.maintenance_schedules (id, kampung_id) on delete set null (schedule_id),
  foreign key (teknisi_id, kampung_id)        references public.technicians (id, kampung_id)         on delete set null (teknisi_id),
  foreign key (vendor_id, kampung_id)         references public.vendors (id, kampung_id)             on delete set null (vendor_id)
);
create index maintenance_tickets_kampung_status_idx on public.maintenance_tickets (kampung_id, status, created_at desc);
create index maintenance_tickets_room_idx    on public.maintenance_tickets (room_id) where room_id is not null;
create index maintenance_tickets_teknisi_idx on public.maintenance_tickets (teknisi_id) where teknisi_id is not null;
create index maintenance_tickets_tenant_idx  on public.maintenance_tickets (tenant_id) where tenant_id is not null;
create index maintenance_tickets_item_idx    on public.maintenance_tickets (inventory_item_id) where inventory_item_id is not null;

-- ------------------------------------------------------ maintenance_ticket_media
create table public.maintenance_ticket_media (
  id           uuid primary key default gen_random_uuid(),
  kampung_id   uuid not null references public.kampung (id) on delete cascade,
  ticket_id    uuid not null,
  jenis        text not null check (jenis in ('foto','video','bukti_selesai')),
  path         text not null,   -- bucket privat 'perawatan': <kampung>/tiket/<tiket>/<berkas>
  tipe_mime    text,
  ukuran       bigint check (ukuran is null or ukuran >= 0),
  diunggah_oleh uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  check (path like kampung_id::text || '/tiket/' || ticket_id::text || '/%'),
  foreign key (ticket_id, kampung_id) references public.maintenance_tickets (id, kampung_id) on delete cascade
);
create index maintenance_ticket_media_ticket_idx on public.maintenance_ticket_media (ticket_id);

-- ----------------------------------------------------- maintenance_ticket_events
-- Linimasa tiket; hanya diisi trigger (tidak ada kebijakan tulis untuk pengguna).
create table public.maintenance_ticket_events (
  id          uuid primary key default gen_random_uuid(),
  kampung_id  uuid not null references public.kampung (id) on delete cascade,
  ticket_id   uuid not null,
  jenis       text not null check (jenis in ('dibuat','status','penugasan','jadwal')),
  status_lama text,
  status_baru text,
  aktor_id    uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  foreign key (ticket_id, kampung_id) references public.maintenance_tickets (id, kampung_id) on delete cascade
);
create index maintenance_ticket_events_ticket_idx on public.maintenance_ticket_events (ticket_id, created_at);

-- =============================================================== fungsi & trigger

-- SLA bawaan (jam sejak tiket dibuat sampai selesai) per urgensi.
create function public.sla_jam(p_urgensi text)
returns integer
language sql immutable
set search_path = ''
as $$
  select case p_urgensi when 'darurat' then 4 when 'tinggi' then 24 when 'sedang' then 72 else 168 end;
$$;

-- Peran pemanggil terhadap sebuah tiket: 'pemilik' | 'teknisi' | 'penghuni' | null.
create function public.peran_tiket(p_ticket uuid)
returns text
language sql stable security definer
set search_path = ''
as $$
  select case
    when public.is_kampung_owner(t.kampung_id) then 'pemilik'
    when t.teknisi_id in (select public.my_technician_ids()) then 'teknisi'
    when t.tenant_id in (select public.my_tenant_ids()) then 'penghuni'
  end
  from public.maintenance_tickets t where t.id = p_ticket;
$$;
revoke all on function public.peran_tiket(uuid) from public, anon;
grant execute on function public.peran_tiket(uuid) to authenticated;

-- Sebelum insert: nomor tiket, kode kamar, tenggat SLA; penghuni tidak boleh mengisi kolom operasional.
create function public.siapkan_tiket()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_awalan text;
  v_urut   integer;
begin
  if auth.uid() is not null and not public.is_kampung_owner(new.kampung_id) then
    new.status := 'dilaporkan';
    new.sumber := 'penghuni';
    new.created_at := now();
    new.request_id := null;
    new.inventory_item_id := null;
    new.schedule_id := null;
    new.teknisi_id := null;
    new.vendor_id := null;
    new.estimasi_biaya := null;
    new.biaya_aktual := null;
    new.jadwal_mulai := null;
    new.jadwal_selesai := null;
    new.catatan_kerja := null;
    new.selesai_pada := null;
    new.diverifikasi_pada := null;
    new.diverifikasi_oleh := null;
    new.batas_waktu := null;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.kampung_id::text, 0));
  v_awalan := 'TKT-' || to_char(new.created_at at time zone 'Asia/Jakarta', 'YYYY') || '-';
  select coalesce(max(substring(t.nomor from '[0-9]+$')::integer), 0) + 1 into v_urut
  from public.maintenance_tickets t
  where t.kampung_id = new.kampung_id and t.nomor like v_awalan || '%';
  new.nomor := v_awalan || lpad(v_urut::text, 4, '0');

  if new.room_id is not null then
    select r.kode into new.kode_kamar from public.rooms r where r.id = new.room_id;
  end if;
  if new.batas_waktu is null then
    new.batas_waktu := new.created_at + make_interval(hours => public.sla_jam(new.urgensi));
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.siapkan_tiket() from public, anon, authenticated;
create trigger maintenance_tickets_siapkan before insert on public.maintenance_tickets
  for each row execute function public.siapkan_tiket();

-- Sebelum update: mesin status, hak per peran, syarat selesai/verifikasi, tiket tertutup terkunci.
create function public.jaga_ubah_tiket()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_pengguna uuid := auth.uid();
  v_pemilik  boolean := public.is_kampung_owner(old.kampung_id);
  v_boleh_teknisi text[] := array['status','biaya_aktual','catatan_kerja','selesai_pada','updated_at'];
  v_kolom_fk text[] := array['room_id','tenant_id','teknisi_id','vendor_id','inventory_item_id','schedule_id','request_id'];
begin
  -- identitas tetap (menjadi null lewat aksi ON DELETE SET NULL tetap diizinkan)
  if new.id is distinct from old.id
     or new.kampung_id is distinct from old.kampung_id
     or new.nomor is distinct from old.nomor
     or new.created_at is distinct from old.created_at
     or new.sumber is distinct from old.sumber
     or (new.tenant_id is not null and new.tenant_id is distinct from old.tenant_id) then
    raise exception 'Identitas tiket tidak boleh diubah.' using errcode = 'check_violation';
  end if;

  -- tiket tertutup (diverifikasi/ditolak) terkunci, kecuali pembersihan relasi oleh ON DELETE SET NULL
  if old.status in ('diverifikasi','ditolak')
     and (to_jsonb(new) - v_kolom_fk - 'updated_at') is distinct from (to_jsonb(old) - v_kolom_fk - 'updated_at') then
    raise exception 'Tiket yang sudah ditutup tidak bisa diubah.' using errcode = 'check_violation';
  end if;

  -- hak per peran (konteks sistem tanpa auth.uid() dilewati)
  if v_pengguna is not null and not v_pemilik then
    if old.teknisi_id is null or old.teknisi_id not in (select public.my_technician_ids()) then
      raise exception 'Kamu tidak berhak mengubah tiket ini.' using errcode = '42501';
    end if;
    if (to_jsonb(new) - v_boleh_teknisi) is distinct from (to_jsonb(old) - v_boleh_teknisi) then
      raise exception 'Teknisi hanya boleh mengubah status, biaya aktual, dan catatan kerja.' using errcode = '42501';
    end if;
    if new.status is distinct from old.status and new.status not in ('dikerjakan','menunggu_material','selesai') then
      raise exception 'Teknisi tidak bisa mengubah status ke %.', new.status using errcode = '42501';
    end if;
  end if;

  if new.status is distinct from old.status then
    if not (
      (old.status = 'dilaporkan'        and new.status in ('disetujui','ditolak')) or
      (old.status = 'disetujui'         and new.status in ('dijadwalkan','dikerjakan','ditolak')) or
      (old.status = 'dijadwalkan'       and new.status in ('dikerjakan','disetujui')) or
      (old.status = 'dikerjakan'        and new.status in ('menunggu_material','selesai')) or
      (old.status = 'menunggu_material' and new.status = 'dikerjakan') or
      (old.status = 'selesai'           and new.status in ('diverifikasi','dikerjakan'))
    ) then
      raise exception 'Status tiket tidak bisa langsung dari % ke %.', old.status, new.status
        using errcode = 'check_violation';
    end if;

    if new.status = 'dijadwalkan' and new.jadwal_mulai is null then
      raise exception 'Isi jadwal mulai sebelum tiket dijadwalkan.' using errcode = 'check_violation';
    end if;

    if new.status = 'selesai' then
      if new.biaya_aktual is null then
        raise exception 'Isi biaya aktual (boleh 0) sebelum menandai tiket selesai.' using errcode = 'check_violation';
      end if;
      if not exists (select 1 from public.maintenance_ticket_media m
                     where m.ticket_id = new.id and m.jenis = 'bukti_selesai') then
        raise exception 'Unggah foto bukti selesai sebelum menandai tiket selesai.' using errcode = 'check_violation';
      end if;
      new.selesai_pada := now();
    elsif old.status = 'selesai' then
      new.selesai_pada := null;
    end if;

    if new.status = 'diverifikasi' then
      new.diverifikasi_pada := now();
      new.diverifikasi_oleh := v_pengguna;
    end if;
  elsif v_pengguna is not null and not v_pemilik then
    new.selesai_pada := old.selesai_pada;
  end if;

  if new.urgensi is distinct from old.urgensi and new.batas_waktu is not distinct from old.batas_waktu then
    new.batas_waktu := new.created_at + make_interval(hours => public.sla_jam(new.urgensi));
  end if;
  if new.room_id is not null and new.room_id is distinct from old.room_id then
    select r.kode into new.kode_kamar from public.rooms r where r.id = new.room_id;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.jaga_ubah_tiket() from public, anon, authenticated;
create trigger maintenance_tickets_jaga before update on public.maintenance_tickets
  for each row execute function public.jaga_ubah_tiket();

-- Linimasa otomatis.
create function public.catat_riwayat_tiket()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.maintenance_ticket_events (kampung_id, ticket_id, jenis, status_baru, aktor_id)
    values (new.kampung_id, new.id, 'dibuat', new.status, auth.uid());
    return null;
  end if;
  if new.status is distinct from old.status then
    insert into public.maintenance_ticket_events (kampung_id, ticket_id, jenis, status_lama, status_baru, aktor_id)
    values (new.kampung_id, new.id, 'status', old.status, new.status, auth.uid());
  end if;
  if new.teknisi_id is distinct from old.teknisi_id or new.vendor_id is distinct from old.vendor_id then
    insert into public.maintenance_ticket_events (kampung_id, ticket_id, jenis, aktor_id)
    values (new.kampung_id, new.id, 'penugasan', auth.uid());
  end if;
  if new.jadwal_mulai is distinct from old.jadwal_mulai then
    insert into public.maintenance_ticket_events (kampung_id, ticket_id, jenis, aktor_id)
    values (new.kampung_id, new.id, 'jadwal', auth.uid());
  end if;
  return null;
end;
$$;
revoke all on function public.catat_riwayat_tiket() from public, anon, authenticated;
create trigger maintenance_tickets_riwayat after insert or update on public.maintenance_tickets
  for each row execute function public.catat_riwayat_tiket();

-- Tiket + penanda terlambat (selesai setelah tenggat, atau masih terbuka melewati tenggat).
create view public.v_tiket_perawatan with (security_invoker = true) as
select t.*,
       case
         when t.status in ('selesai','diverifikasi') then coalesce(t.selesai_pada, t.updated_at) > t.batas_waktu
         when t.status = 'ditolak' then false
         else now() > t.batas_waktu
       end as terlambat
from public.maintenance_tickets t;

-- ===================================================================== RLS
alter table public.technicians              enable row level security;
alter table public.maintenance_schedules    enable row level security;
alter table public.maintenance_tickets      enable row level security;
alter table public.maintenance_ticket_media enable row level security;
alter table public.maintenance_ticket_events enable row level security;

create policy technicians_owner on public.technicians for all to authenticated
  using (public.is_kampung_owner(kampung_id)) with check (public.is_kampung_owner(kampung_id));
create policy technicians_self_select on public.technicians for select to authenticated
  using (profile_id = (select auth.uid()));

create policy maintenance_schedules_owner on public.maintenance_schedules for all to authenticated
  using (public.is_kampung_owner(kampung_id)) with check (public.is_kampung_owner(kampung_id));

create policy tickets_owner on public.maintenance_tickets for all to authenticated
  using (public.is_kampung_owner(kampung_id)) with check (public.is_kampung_owner(kampung_id));
create policy tickets_teknisi_select on public.maintenance_tickets for select to authenticated
  using (teknisi_id in (select public.my_technician_ids()));
create policy tickets_teknisi_update on public.maintenance_tickets for update to authenticated
  using (teknisi_id in (select public.my_technician_ids()))
  with check (teknisi_id in (select public.my_technician_ids()));
create policy tickets_penghuni_select on public.maintenance_tickets for select to authenticated
  using (tenant_id in (select public.my_tenant_ids()));
create policy tickets_penghuni_insert on public.maintenance_tickets for insert to authenticated
  with check (
    tenant_id in (select public.my_tenant_ids())
    and kampung_id in (select public.my_tenant_kampung_ids())
    and (room_id is null or room_id in (select public.my_room_ids()))
  );

create policy ticket_media_select on public.maintenance_ticket_media for select to authenticated
  using (public.peran_tiket(ticket_id) is not null);
create policy ticket_media_insert on public.maintenance_ticket_media for insert to authenticated
  with check (
    case public.peran_tiket(ticket_id)
      when 'pemilik'  then true
      when 'teknisi'  then jenis in ('foto','video','bukti_selesai')
      when 'penghuni' then jenis in ('foto','video')
      else false
    end
  );
create policy ticket_media_delete_owner on public.maintenance_ticket_media for delete to authenticated
  using (public.is_kampung_owner(kampung_id));

create policy ticket_events_select on public.maintenance_ticket_events for select to authenticated
  using (public.peran_tiket(ticket_id) is not null);

-- ---------------------------------------------------------------- audit
do $$
begin
  if to_regprocedure('public.pasang_audit(text)') is not null then
    perform public.pasang_audit('maintenance_tickets');
  else
    raise notice 'public.pasang_audit belum ada: audit maintenance_tickets belum dipasang.';
  end if;
end
$$;
