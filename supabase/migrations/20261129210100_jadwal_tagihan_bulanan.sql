-- Jadwal harian 00:05 WIB (17:05 UTC) untuk membuat tagihan bulanan otomatis.
create extension if not exists pg_cron;

select cron.schedule('tagihan-bulanan', '5 17 * * *', 'select public.generate_tagihan_bulanan()');
