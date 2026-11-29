-- Claude 6 (perawatan-aset): meter listrik/air. Tabel meter_readings (pembacaan), meter_tariffs (tarif),
-- view v_meter_pemakaian (pemakaian + biaya per pembacaan, dipakai Claude 4 untuk invoice_items).
-- Nominal rupiah bilangan bulat (bigint); angka meter numeric(12,3) (kWh / m3 boleh desimal).
-- TODO setelah public.punya_akses (Claude 1) merge: ganti is_kampung_owner dengan punya_akses(...).

-- -------------------------------------------------------------- meter_tariffs
-- Tarif flat per satuan (rupiah per kWh / per m3) + biaya tetap bulanan, berlaku mulai tanggal tertentu.
create table public.meter_tariffs (
  id              uuid primary key default gen_random_uuid(),
  kampung_id      uuid not null references public.kampung (id) on delete cascade,
  jenis           text not null check (jenis in ('listrik','air')),
  tarif_per_unit  bigint not null check (tarif_per_unit >= 0),
  biaya_tetap     bigint not null default 0 check (biaya_tetap >= 0),
  berlaku_mulai   date not null,
  catatan         text,
  created_at      timestamptz not null default now(),
  unique (kampung_id, jenis, berlaku_mulai)
);
create index meter_tariffs_kampung_idx on public.meter_tariffs (kampung_id, jenis, berlaku_mulai desc);

-- ------------------------------------------------------------ meter_readings
create table public.meter_readings (
  id            uuid primary key default gen_random_uuid(),
  kampung_id    uuid not null references public.kampung (id) on delete cascade,
  room_id       uuid not null,
  jenis         text not null check (jenis in ('listrik','air')),
  tanggal       date not null,
  angka         numeric(12,3) not null check (angka >= 0),
  meter_diganti boolean not null default false,   -- true: meteran baru, pemakaian periode ini tidak dihitung
  foto_path     text,                             -- bucket 'perawatan': <kampung>/meter/<kamar>/<berkas>
  catatan       text,
  dicatat_oleh  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  unique (room_id, jenis, tanggal),
  unique (id, kampung_id),
  foreign key (room_id, kampung_id) references public.rooms (id, kampung_id) on delete cascade
);
create index meter_readings_kampung_idx on public.meter_readings (kampung_id, tanggal desc);
create index meter_readings_room_idx on public.meter_readings (room_id, jenis, tanggal desc);

-- Angka meter tidak boleh mundur (kecuali meteran diganti), dicek terhadap pembacaan sebelum dan sesudahnya.
create function public.jaga_urutan_meter()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_sebelum numeric;
  v_sesudah record;
begin
  if not new.meter_diganti then
    select r.angka into v_sebelum from public.meter_readings r
    where r.room_id = new.room_id and r.jenis = new.jenis and r.tanggal < new.tanggal and r.id <> new.id
    order by r.tanggal desc limit 1;
    if v_sebelum is not null and new.angka < v_sebelum then
      raise exception 'Angka meter lebih kecil dari pembacaan sebelumnya. Bila meteran diganti, centang "Meter diganti".'
        using errcode = 'check_violation';
    end if;
  end if;

  select r.angka, r.meter_diganti into v_sesudah from public.meter_readings r
  where r.room_id = new.room_id and r.jenis = new.jenis and r.tanggal > new.tanggal and r.id <> new.id
  order by r.tanggal asc limit 1;
  if found and not v_sesudah.meter_diganti and v_sesudah.angka < new.angka then
    raise exception 'Angka meter lebih besar dari pembacaan sesudahnya. Periksa tanggal dan angkanya.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger meter_readings_urutan before insert or update on public.meter_readings
  for each row execute function public.jaga_urutan_meter();

-- ----------------------------------------------------------- v_meter_pemakaian
-- Pemakaian = angka - angka pembacaan sebelumnya (kamar+jenis sama), null untuk pembacaan pertama / meter diganti.
-- Tarif = tarif dengan berlaku_mulai terbaru yang <= tanggal pembacaan.
-- biaya = round(pemakaian x tarif) + biaya_tetap (setengah ke atas, sama dengan hitungBiayaMeter di keuangan).
-- Kolom id = id pembacaan -> pakai sebagai invoice_items.sumber_ref.
create view public.v_meter_pemakaian with (security_invoker = true) as
with u as (
  select r.*,
         lag(r.angka)   over w as angka_sebelumnya,
         lag(r.tanggal) over w as tanggal_sebelumnya
  from public.meter_readings r
  window w as (partition by r.room_id, r.jenis order by r.tanggal)
), p as (
  select u.*,
         case when u.angka_sebelumnya is null or u.meter_diganti then null
              else u.angka - u.angka_sebelumnya end as pemakaian
  from u
)
select p.id, p.kampung_id, p.room_id, p.jenis, p.tanggal, p.angka, p.meter_diganti, p.foto_path, p.catatan, p.created_at,
       p.angka_sebelumnya, p.tanggal_sebelumnya, p.pemakaian,
       tf.tarif_per_unit, tf.biaya_tetap,
       case when p.pemakaian is null or tf.tarif_per_unit is null then null
            else round(p.pemakaian * tf.tarif_per_unit)::bigint + tf.biaya_tetap end as biaya
from p
left join lateral (
  select t.tarif_per_unit, t.biaya_tetap from public.meter_tariffs t
  where t.kampung_id = p.kampung_id and t.jenis = p.jenis and t.berlaku_mulai <= p.tanggal
  order by t.berlaku_mulai desc limit 1
) tf on true;

-- ---------------------------------------------------------------------- RLS
alter table public.meter_tariffs  enable row level security;
alter table public.meter_readings enable row level security;

create policy meter_tariffs_owner on public.meter_tariffs for all to authenticated
  using (public.is_kampung_owner(kampung_id)) with check (public.is_kampung_owner(kampung_id));
create policy meter_tariffs_penghuni_select on public.meter_tariffs for select to authenticated
  using (kampung_id in (select public.my_tenant_kampung_ids()));

create policy meter_readings_owner on public.meter_readings for all to authenticated
  using (public.is_kampung_owner(kampung_id)) with check (public.is_kampung_owner(kampung_id));
create policy meter_readings_penghuni_select on public.meter_readings for select to authenticated
  using (room_id in (select public.my_room_ids()));

-- ---------------------------------------------------------------- audit
-- Tarif dan pembacaan menentukan nominal tagihan, jadi diaudit.
do $$
declare t text;
begin
  if to_regprocedure('public.pasang_audit(text)') is not null then
    foreach t in array array['meter_tariffs','meter_readings'] loop
      perform public.pasang_audit(t);
    end loop;
  else
    raise notice 'public.pasang_audit belum ada: audit meter_tariffs/meter_readings belum dipasang.';
  end if;
end
$$;
