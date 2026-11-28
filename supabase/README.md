# Supabase — Kampung Master

Skema database, RLS, dan data contoh. Dimiliki Claude 2.

## Isi folder

| Berkas | Fungsi |
|---|---|
| `migrations/20261128100000_skema_dasar.sql` | Enum, 10 tabel, relasi (FK komposit anti silang-kampung), trigger profil otomatis |
| `migrations/20261128100100_indeks_trigger_view.sql` | Indeks, trigger status tagihan, view `v_tagihan` |
| `migrations/20261128100200_rls.sql` | Fungsi bantu dan kebijakan RLS semua tabel |
| `migrations/20261128140000_bukti_bayar.sql` | Kolom `payments.bukti_url` dan bucket privat `bukti-bayar` (policy pemilik) |
| `migrations/20261128140100_reminder_logs.sql` | Tabel riwayat pengingat + RLS pemilik |
| `migrations/20261128140200_xp_unik.sql` | Indeks unik anti-dobel `xp_events` |
| `migrations/20261128140300_generate_tagihan_bulanan.sql` | Fungsi `generate_tagihan_bulanan` + jadwal pg_cron (bila ekstensi aktif) |
| `seed.sql` | 1 kos contoh: 6 kamar, 4 penghuni, tagihan lunas/sebagian/telat |
| `seed_500_kamar.sql` | Opsional (uji beban): kos 500 kamar, 400 penghuni; jalankan manual setelah seed.sql |

## Menjalankan lokal (Supabase CLI + Docker)

```bash
npx supabase start        # jalankan stack lokal (butuh Docker)
npx supabase db reset     # terapkan semua migrasi lalu seed.sql
```

Studio lokal: http://127.0.0.1:54323. Isi `.env` dari keluaran `supabase start`
(`API URL` -> `VITE_SUPABASE_URL`, `anon key` -> `VITE_SUPABASE_ANON_KEY`).

Akun dummy dari seed (hanya lokal; kata sandi `password123`):

- `pemilik@kampungmaster.test` — pemilik Kos Melati Indah
- `budi@kampungmaster.test` — penghuni kamar A1

## Menerapkan ke proyek Supabase (cloud)

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push      # hanya migrasi; seed.sql TIDAK ikut
```

Jangan menjalankan `seed.sql` di produksi. Jangan commit `.env` atau kunci `service_role`.

Untuk jadwal tagihan otomatis, aktifkan ekstensi `pg_cron` (Dashboard > Database > Extensions)
SEBELUM `db push`. Bila baru diaktifkan sesudahnya, jalankan ulang blok `do $$ ... $$` di akhir
`20261128140300_generate_tagihan_bulanan.sql` lewat SQL Editor.

## Membuat ulang tipe TypeScript

Setelah mengubah migrasi:

```bash
npx supabase gen types typescript --local > src/lib/types.ts
```

Catatan: `src/lib/types.ts` saat ini belum memuat kolom `payments.bukti_url`, tabel `reminder_logs`,
dan fungsi `generate_tagihan_bulanan` (migrasi 20261128140000 sampai 140300). Buat ulang tipenya
setelah migrasi diterapkan.

## Aturan akses (RLS)

- **Pemilik**: akses penuh ke data kampung yang `owner_id`-nya dia. Tidak bisa melihat atau menulis kampung lain.
- **Penghuni** (akun yang tertaut ke `tenants.profile_id`): hanya baca kamar, kontrak, tagihan, pembayaran, dan XP miliknya, serta pengumuman kampungnya.
  Penghuni boleh membuat laporan perawatan atas namanya dan mengubahnya selama masih berstatus `baru`.
- `payments` dan `xp_events` hanya ditulis pemilik (atau server dengan `service_role`), supaya penghuni tidak bisa mengisi pembayaran/XP sendiri.
- `reminder_logs` dan bucket `bukti-bayar` hanya untuk pemilik kampung.
- `peran` di `profiles` hanya label tampilan; hak akses ditentukan kepemilikan kampung dan tautan penghuni.

## Catatan desain

- Nominal rupiah disimpan `bigint` (bulat). Tanggal/waktu `timestamptz` (UTC); `periode` tagihan selalu tanggal 1.
- Status tagihan (`belum_bayar` / `sebagian` / `lunas`) otomatis mengikuti total `payments` lewat trigger.
  "Telat" tidak disimpan: pakai view `v_tagihan` (kolom `telat`, `dibayar`, `sisa`).
- Semua tabel punya `kampung_id`. Pada `kampung`, kolom itu adalah kolom generated yang sama dengan `id`.
- FK komposit `(id, kampung_id)` memastikan baris anak tidak bisa menunjuk induk di kampung lain.
- Satu kamar hanya boleh punya satu kontrak `aktif`.
- Level, quest, dan badge game hanya tampil untuk pemilik: policy baca XP untuk penghuni sengaja belum
  dibuka karena akan memperlihatkan XP penghuni lain.
