-- Jadwal harian pengingat otomatis. BUKAN migrasi: jalankan SEKALI di Supabase SQL Editor
-- setelah Edge Function `kirim-pengingat` dideploy dan secret-nya diisi.
--
-- Ganti dua nilai ini sebelum menjalankan:
--   PROJECT_REF       -> kode proyek Supabase (bagian depan URL: https://PROJECT_REF.supabase.co)
--   GANTI_CRON_SECRET -> nilai yang SAMA dengan secret CRON_SECRET di Edge Function
--
-- 01:00 UTC = 08:00 WIB.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'kirim-pengingat-harian',
  '0 1 * * *',
  $$
  select net.http_post(
    url     := 'https://PROJECT_REF.supabase.co/functions/v1/kirim-pengingat',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'GANTI_CRON_SECRET'),
    body    := '{}'::jsonb
  );
  $$
);

-- Untuk mematikan jadwal:
--   select cron.unschedule('kirim-pengingat-harian');
