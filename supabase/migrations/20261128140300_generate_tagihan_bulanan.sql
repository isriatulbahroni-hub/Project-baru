-- Membuat tagihan bulanan untuk setiap kontrak aktif. Aman dijalankan berulang
-- (unique (lease_id, periode) + ON CONFLICT DO NOTHING).
-- Jatuh tempo = tanggal yang sama dengan tanggal mulai kontrak (dipotong ke akhir bulan bila
-- bulannya lebih pendek). Bulan pertama ditagih penuh (tanpa prorata).
-- SECURITY INVOKER: dipanggil pemilik lewat RPC, RLS membatasi ke kampung miliknya;
-- dijalankan pg_cron (postgres), semua kampung diproses.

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
  insert into public.invoices (kampung_id, lease_id, tenant_id, periode, jumlah, jatuh_tempo)
  select l.kampung_id,
         l.id,
         l.tenant_id,
         v_awal,
         l.harga_bulanan,
         v_awal + (least(extract(day from l.tanggal_mulai)::int, extract(day from v_akhir)::int) - 1)
  from public.leases l
  where l.status = 'aktif'
    and l.tanggal_mulai <= v_akhir
    and (l.tanggal_selesai is null or l.tanggal_selesai >= v_awal)
  on conflict (lease_id, periode) do nothing;

  get diagnostics v_baru = row_count;
  return v_baru;
end;
$$;

revoke all on function public.generate_tagihan_bulanan(date) from public, anon;
grant execute on function public.generate_tagihan_bulanan(date) to authenticated;

-- Jadwal harian 00:05 WIB (17:05 UTC), hanya bila ekstensi pg_cron sudah aktif
-- (Dashboard Supabase > Database > Extensions). Jika belum aktif, aktifkan lalu jalankan ulang blok ini.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('tagihan-bulanan', '5 17 * * *', 'select public.generate_tagihan_bulanan()');
  else
    raise notice 'pg_cron belum aktif: jadwal tagihan-bulanan belum dibuat.';
  end if;
end
$$;
