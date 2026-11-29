-- Claude 4 (keuangan): rincian tagihan (invoice_items), biaya berulang per kontrak (lease_charges),
-- generate tagihan bulanan berbasis rincian, dan pengaman status lunas.
-- Nominal = rupiah bilangan bulat (bigint). RLS memakai is_kampung_owner.
-- TODO setelah public.punya_akses (Claude 1) merge: ganti is_kampung_owner(kampung_id)
--   dengan punya_akses(kampung_id, array['pengelola','staf','auditor']) (baca) / pengelola,staf (tulis).

-- ------------------------------------------------------------ invoice_items
create table public.invoice_items (
  id           uuid primary key default gen_random_uuid(),
  kampung_id   uuid not null references public.kampung (id) on delete cascade,
  invoice_id   uuid not null,
  jenis        text not null check (jenis in ('sewa','listrik','air','wifi','parkir','laundry','tambahan')),
  keterangan   text,
  kuantitas    integer not null default 1 check (kuantitas > 0),
  harga_satuan bigint  not null check (harga_satuan >= 0),
  jumlah       bigint generated always as (kuantitas::bigint * harga_satuan) stored,
  sumber_ref   uuid,   -- mis. id meter_readings (Claude 6); null untuk item manual
  created_at   timestamptz not null default now(),
  foreign key (invoice_id, kampung_id) references public.invoices (id, kampung_id) on delete cascade
);
create index invoice_items_invoice_idx on public.invoice_items (invoice_id);
create index invoice_items_kampung_idx on public.invoice_items (kampung_id);

-- ------------------------------------------------------------ lease_charges
-- Biaya berulang tiap bulan di luar sewa (Wi-Fi, parkir, dst) yang ikut ke tagihan bulanan.
create table public.lease_charges (
  id           uuid primary key default gen_random_uuid(),
  kampung_id   uuid not null references public.kampung (id) on delete cascade,
  lease_id     uuid not null,
  jenis        text not null check (jenis in ('wifi','parkir','laundry','tambahan')),
  keterangan   text,
  jumlah       bigint not null check (jumlah >= 0),
  aktif        boolean not null default true,
  created_at   timestamptz not null default now(),
  foreign key (lease_id, kampung_id) references public.leases (id, kampung_id) on delete cascade
);
create index lease_charges_lease_idx on public.lease_charges (lease_id) where aktif;
create index lease_charges_kampung_idx on public.lease_charges (kampung_id);

alter table public.invoice_items enable row level security;
alter table public.lease_charges enable row level security;

create policy invoice_items_owner on public.invoice_items for all to authenticated
  using (public.is_kampung_owner(kampung_id))
  with check (public.is_kampung_owner(kampung_id));
create policy invoice_items_penghuni_select on public.invoice_items for select to authenticated
  using (invoice_id in (select i.id from public.invoices i
                        where i.tenant_id in (select public.my_tenant_ids())));

create policy lease_charges_owner on public.lease_charges for all to authenticated
  using (public.is_kampung_owner(kampung_id))
  with check (public.is_kampung_owner(kampung_id));

-- --------------------------------------- total tagihan mengikuti rincian
-- Bila sebuah tagihan punya rincian, invoices.jumlah = jumlah semua rincian.
-- Status ikut dihitung ulang dari pembayaran (lunas hanya dari pembayaran tercatat).
create function public.sinkron_jumlah_tagihan()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice uuid := coalesce(new.invoice_id, old.invoice_id);
  v_total   bigint;
  v_bayar   bigint;
begin
  select sum(jumlah) into v_total from public.invoice_items where invoice_id = v_invoice;
  if v_total is null then
    return null;  -- semua rincian dihapus: biarkan jumlah terakhir
  end if;
  select coalesce(sum(jumlah), 0) into v_bayar from public.payments where invoice_id = v_invoice;

  update public.invoices i
  set jumlah = v_total,
      status = case
        when v_bayar >= v_total and v_total > 0 then 'lunas'::public.status_tagihan
        when v_bayar > 0 then 'sebagian'::public.status_tagihan
        else 'belum_bayar'::public.status_tagihan end
  where i.id = v_invoice and i.status <> 'dibatalkan';
  return null;
end;
$$;
revoke all on function public.sinkron_jumlah_tagihan() from public, anon, authenticated;

create trigger invoice_items_sinkron_jumlah
  after insert or update or delete on public.invoice_items
  for each row execute function public.sinkron_jumlah_tagihan();

-- ------------------------------ status lunas hanya dari pembayaran tercatat
create function public.jaga_status_lunas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_bayar bigint;
begin
  if new.status = 'lunas' and old.status is distinct from 'lunas' then
    select coalesce(sum(jumlah), 0) into v_bayar from public.payments where invoice_id = new.id;
    if new.jumlah <= 0 or v_bayar < new.jumlah then
      raise exception 'Tagihan hanya bisa lunas bila pembayaran tercatat sudah mencukupi.'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.jaga_status_lunas() from public, anon, authenticated;

create trigger invoices_jaga_status_lunas
  before update of status on public.invoices
  for each row execute function public.jaga_status_lunas();

-- ----------------------- generate tagihan bulanan memakai rincian
-- Menggantikan versi lama (tanda tangan sama). Tiap tagihan baru mendapat item 'sewa'
-- (dari kontrak) + semua lease_charges aktif; jumlah tagihan = total rincian.
-- Aman dijalankan berulang (unique (lease_id, periode) + ON CONFLICT DO NOTHING).
-- Jatuh tempo = tanggal mulai kontrak, dipotong ke akhir bulan bila bulannya lebih pendek (28/29/30/31).
create or replace function public.generate_tagihan_bulanan(p_periode date default null)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_awal  date := date_trunc('month', coalesce(p_periode, (now() at time zone 'Asia/Jakarta')::date))::date;
  v_akhir date := (v_awal + interval '1 month')::date - 1;
  v_baru  integer;
begin
  with baru as (
    insert into public.invoices (kampung_id, lease_id, tenant_id, periode, jumlah, jatuh_tempo)
    select l.kampung_id, l.id, l.tenant_id, v_awal,
           l.harga_bulanan
             + coalesce((select sum(c.jumlah) from public.lease_charges c
                         where c.lease_id = l.id and c.aktif), 0),
           v_awal + (least(extract(day from l.tanggal_mulai)::int, extract(day from v_akhir)::int) - 1)
    from public.leases l
    where l.status = 'aktif'
      and l.tanggal_mulai <= v_akhir
      and (l.tanggal_selesai is null or l.tanggal_selesai >= v_awal)
    on conflict (lease_id, periode) do nothing
    returning id, kampung_id, lease_id
  ),
  item_sewa as (
    insert into public.invoice_items (kampung_id, invoice_id, jenis, keterangan, kuantitas, harga_satuan)
    select b.kampung_id, b.id, 'sewa', 'Sewa kamar', 1, l.harga_bulanan
    from baru b join public.leases l on l.id = b.lease_id
    returning 1
  ),
  item_biaya as (
    insert into public.invoice_items (kampung_id, invoice_id, jenis, keterangan, kuantitas, harga_satuan)
    select b.kampung_id, b.id, c.jenis, c.keterangan, 1, c.jumlah
    from baru b join public.lease_charges c on c.lease_id = b.lease_id and c.aktif
    returning 1
  )
  select count(*) into v_baru from baru;
  return v_baru;
end;
$$;

revoke all on function public.generate_tagihan_bulanan(date) from public, anon;
grant execute on function public.generate_tagihan_bulanan(date) to authenticated;

-- ----------------------------------------------------------------- audit
-- Tabel penting wajib diaudit lewat public.pasang_audit (Claude 1). Dipasang bila fungsinya sudah ada;
-- bila belum, jalankan ulang blok ini setelah PR claude-1/peran-audit merge.
do $$
declare t text;
begin
  if to_regprocedure('public.pasang_audit(text)') is not null then
    foreach t in array array['invoices','payments','invoice_items','lease_charges'] loop
      perform public.pasang_audit(t);
    end loop;
  else
    raise notice 'public.pasang_audit belum ada: audit invoices/payments/invoice_items/lease_charges belum dipasang.';
  end if;
end
$$;
