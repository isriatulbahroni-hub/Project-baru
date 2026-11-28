-- Anti-dobel XP di level database. Lapisan game sudah mencegah dobel dari sisi aplikasi;
-- indeks ini menutup celah saat dua tab menulis bersamaan (galat 23505 ditangani lapisan game).
create unique index if not exists xp_events_unik_kejadian
  on public.xp_events (kampung_id, sumber, ref_id, keterangan)
  where ref_id is not null and keterangan is not null;
