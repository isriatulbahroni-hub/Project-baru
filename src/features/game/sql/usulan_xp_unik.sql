-- USULAN untuk Claude 2 (pemilik supabase/): salin ke
-- supabase/migrations/<YYYYMMDDHHmmss>_xp_unik.sql
--
-- 1) Anti-dobel di level database. Saat ini lapisan game mencegah kejadian ganda dari sisi aplikasi
--    (cek sumber + ref_id + keterangan sebelum insert). Bila dua tab terbuka bersamaan, tetap ada
--    peluang kecil terjadi dobel. Indeks ini menutupnya; setelah terpasang, penulisan dobel akan
--    ditolak database dengan kode 23505 (dan lapisan game menampilkan peringatan ringan).
create unique index if not exists xp_events_unik_kejadian
  on public.xp_events (kampung_id, sumber, ref_id, keterangan)
  where ref_id is not null and keterangan is not null;

-- 2) OPSIONAL: penghuni aktif boleh MEMBACA log XP kosnya (supaya level kos tampil juga untuk penghuni).
--    Tanpa ini, level, quest, dan badge hanya tampil untuk pemilik kos.
create policy xp_penghuni_select on public.xp_events for select to authenticated
  using (kampung_id in (select public.my_tenant_kampung_ids()));
