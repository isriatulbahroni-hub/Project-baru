-- Seed uji beban (OPSIONAL, hanya dev): 1 kos besar dengan 500 kamar, 400 penghuni
-- aktif, kontrak, dan tagihan bulan ini. Jalankan SETELAH seed.sql, secara manual:
--   psql "$DATABASE_URL" -f supabase/seed_500_kamar.sql
-- (lokal: postgresql://postgres:postgres@127.0.0.1:54322/postgres)

insert into public.kampung (id, owner_id, nama, type, alamat, kota) values
  ('aaaaaaaa-0000-0000-0000-000000000500', '11111111-1111-1111-1111-111111111111',
   'Kos Raya 500', 'kos', 'Jl. Contoh Raya No. 1', 'Yogyakarta')
on conflict (id) do nothing;

-- 500 kamar: 10 lantai x 50 kamar; 400 terisi, 80 kosong, 20 perawatan
insert into public.rooms (id, kampung_id, kode, lantai, harga_bulanan, status)
select ('bb500000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
       'aaaaaaaa-0000-0000-0000-000000000500',
       ((n - 1) / 50 + 1)::text || '-' || lpad(((n - 1) % 50 + 1)::text, 2, '0'),
       ((n - 1) / 50 + 1)::smallint,
       (1000000 + ((n - 1) / 50) * 100000)::bigint,
       case when n <= 400 then 'terisi' when n <= 480 then 'kosong' else 'perawatan' end::public.status_kamar
from generate_series(1, 500) n
on conflict do nothing;

insert into public.tenants (id, kampung_id, room_id, nama, no_hp, status)
select ('cc500000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
       'aaaaaaaa-0000-0000-0000-000000000500',
       ('bb500000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
       'Penghuni ' || n, '0812' || lpad(n::text, 8, '0'), 'aktif'
from generate_series(1, 400) n
on conflict do nothing;

insert into public.leases (id, kampung_id, tenant_id, room_id, tanggal_mulai, harga_bulanan, deposit, status)
select ('dd500000-0000-0000-0000-' || lpad(r.n::text, 12, '0'))::uuid,
       'aaaaaaaa-0000-0000-0000-000000000500',
       ('cc500000-0000-0000-0000-' || lpad(r.n::text, 12, '0'))::uuid,
       r.id, (date_trunc('month', current_date) - interval '3 months')::date, r.harga_bulanan, r.harga_bulanan, 'aktif'
from (select row_number() over (order by kode)::int as n, id, harga_bulanan
      from public.rooms where kampung_id = 'aaaaaaaa-0000-0000-0000-000000000500' and status = 'terisi') r
on conflict do nothing;

-- Tagihan bulan ini; ~3 dari 4 penghuni sudah lunas, sisanya belum bayar/telat
insert into public.invoices (kampung_id, lease_id, tenant_id, periode, jumlah, jatuh_tempo)
select l.kampung_id, l.id, l.tenant_id, date_trunc('month', current_date)::date,
       l.harga_bulanan, (date_trunc('month', current_date) + interval '4 days')::date
from public.leases l
where l.kampung_id = 'aaaaaaaa-0000-0000-0000-000000000500'
on conflict do nothing;

insert into public.payments (kampung_id, invoice_id, jumlah, metode, catatan)
select i.kampung_id, i.id, i.jumlah, 'transfer', 'Seed 500'
from (select i.*, row_number() over (order by i.id) rn from public.invoices i
      where i.kampung_id = 'aaaaaaaa-0000-0000-0000-000000000500') i
where i.rn % 4 <> 0;
