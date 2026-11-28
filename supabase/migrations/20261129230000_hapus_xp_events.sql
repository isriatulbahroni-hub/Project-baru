-- Arah produk berubah: tidak ada game, XP, level, atau lencana.
-- Membuang tabel xp_events beserta indeks unik xp_events_unik_kejadian dan kebijakan RLS-nya
-- (xp_owner, xp_self_select) yang ikut terhapus bersama tabel.
--
-- Tidak ada fungsi/RPC di skema public yang menulis ke xp_events (dicek lewat pg_proc di proyek
-- kampung-master): XP dulu ditulis langsung oleh aplikasi (src/features/game/xp-sinkron.ts), jadi
-- tidak ada fungsi yang perlu diubah lewat create or replace. setujui_bukti tidak menyentuh XP.
--
-- URUTAN DEPLOY: terapkan migrasi ini SETELAH PR ini digabung dan frontend baru ter-deploy, karena
-- frontend lama masih menulis ke xp_events.

drop index if exists public.xp_events_unik_kejadian;
drop table if exists public.xp_events;
