# Arsitektur Kampung Master

Aplikasi pengelola kos (nanti juga RT) yang lengkap dan profesional untuk pasar Indonesia.
Tidak ada game, XP, level, lencana, atau dunia 3D.
Stack: **React + Vite + TypeScript**, **Supabase** (Auth, Postgres, RLS), **Vercel**.
UI berbahasa Indonesia dan **mobile-first**.

## Struktur folder

```
src/
  app/            Shell aplikasi: App, routes, layout (bottom nav), styles, halaman placeholder
  lib/            Util lintas fitur: supabase.ts, format.ts, errors.ts, types (dari Claude 2)
  features/
    auth/         Login email, AuthProvider/useAuth, ProtectedRoute
    kos/          Manajemen kos: kamar, penghuni, kontrak, perawatan
    tagihan/      Invoice dan pembayaran
    notifikasi/   Pengumuman dan notifikasi
    dasbor/       Dasbor pemilik di Beranda
    portal/       Beranda penghuni
    bukti/        Bukti transfer dari penghuni
    infobayar/    Info cara pembayaran
supabase/
  migrations/     Migrasi SQL (urut timestamp) + kebijakan RLS
docs/
  ARCHITECTURE.md Dokumen ini
```

Setiap fitur berisi `index.ts` sebagai pintu masuk publik. Fitur lain hanya boleh
mengimpor dari `index.ts` itu, bukan dari file internalnya.

## Kepemilikan folder

Pembagian awal untuk lima Claude pertama. Fitur yang ditambahkan sesudahnya dikerjakan Claude lain dan belum
ditetapkan pemiliknya di sini; tulis pemiliknya di README fitur masing-masing atau di sini.
Folder game dan dunia 3D sudah dihapus.

| Pemilik | Folder |
|---|---|
| Claude 1 | `src/app`, `src/lib` (kecuali `types`), `src/features/auth`, `src/features/akses`, config root, CI, docs |
| Claude 2 | `supabase/` dan `src/lib/types` |
| Claude 3 | `src/features/kos` |
| Claude 4 | `src/features/tagihan` |
| Claude 5 | `src/features/notifikasi` |
| Belum ditetapkan | `bukti`, `infobayar`, `portal`, `dasbor`, `keuangan`, `kontrak`, `perawatan` di `src/features` |

Aturan: hanya ubah folder milikmu. Butuh perubahan di folder orang lain? Tulis di
deskripsi PR atau minta pemiliknya. Pendaftaran route baru dilakukan di
`src/app/routes.tsx` (milik Claude 1): impor halaman dari `index.ts` fiturmu lewat
PR kecil atau minta Claude 1. Halaman fitur yang dipakai di halaman fitur lain
(mis. `KirimBukti` di Beranda penghuni, `AntrianBukti` di Tagihan) juga diimpor lewat `index.ts`.

## Entitas

Semua tabel memakai `id uuid` (primary key), `created_at timestamptz`, dan RLS aktif.

| Entitas | Keterangan |
|---|---|
| `profiles` | Profil pengguna, 1:1 dengan `auth.users` (nama, no. HP, peran) |
| `kampung` | Tempat/komunitas yang dikelola. Kolom `type`: `'kos'` atau `'rt'` |
| `rooms` | Kamar/unit milik sebuah kampung bertipe kos (kode, harga, status) |
| `tenants` | Penghuni/warga, terhubung ke `profiles` bila sudah punya akun |
| `leases` | Kontrak sewa: penghuni, kamar, tanggal mulai/selesai, harga |
| `invoices` | Tagihan per periode untuk sebuah kontrak (jumlah, jatuh tempo, status) |
| `payments` | Pembayaran atas invoice (jumlah, metode, tanggal bayar) |
| `maintenance_requests` | Laporan perawatan/perbaikan dari penghuni |
| `announcements` | Pengumuman dari pengelola ke penghuni/warga |
| `payment_proofs` | Bukti transfer dari penghuni, ditinjau pemilik |

Skema kolom lengkap dan RLS didefinisikan di `supabase/migrations`.
Tipe TypeScript-nya ada di `src/lib/types`.

## Konvensi

### Penamaan file
- Komponen React: `PascalCase.tsx` (`DaftarKamar.tsx`).
- Hook: `useNamaHook.ts`. Util/modul biasa: `kebab-case.ts` atau `camelCase.ts` (konsisten per folder).
- Migrasi: `YYYYMMDDHHmmss_deskripsi_singkat.sql`.
- Nama tabel dan kolom database: `snake_case`, bentuk jamak untuk tabel.
- Teks UI dan pesan error: bahasa Indonesia. Nama kode (variabel, fungsi): bebas, tetapi konsisten per fitur.

### Penanganan error
- Panggilan Supabase mengembalikan `{ data, error }`: selalu cek `error` dan `throw` atau tangani, jangan diabaikan.
- Tampilkan pesan ramah lewat `pesanError(err)` dari `src/lib/errors.ts` (bahasa Indonesia, tidak membocorkan detail teknis).
- Gunakan `try/catch/finally`; matikan state loading di `finally`.
- Jangan `console.log` data sensitif (token, email, data penghuni).
- Jangan pernah commit secret atau `.env`. Hanya variabel berawalan `VITE_` yang masuk ke bundle klien; kunci rahasia (service role) dilarang dipakai di frontend.

### Format rupiah dan tanggal
Gunakan helper di `src/lib/format.ts`, jangan format manual:
- `formatRupiah(1500000)` -> `Rp 1.500.000`
- `formatTanggal('2026-11-28')` -> `28 November 2026`
- Simpan nominal sebagai bilangan bulat rupiah (`bigint`/`integer`), bukan desimal.
- Simpan tanggal/waktu sebagai UTC (`timestamptz`), tampilkan dengan locale `id-ID`.

### Git dan PR
- Satu branch per tugas, nama sesuai tugas (contoh `claude-1/fondasi`).
- Commit kecil dengan pesan jelas (`feat(kos): ...`, `fix(auth): ...`, `chore: ...`).
- Buka PR ke `main`. Deskripsi PR: apa yang jadi, apa yang belum, cara menjalankan.
- CI (lint + build) harus hijau sebelum merge. Jalankan juga `npm test` secara lokal.

## Menjalankan lokal

```bash
cp .env.example .env   # isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY
npm install
npm run dev
npm run lint && npm test && npm run build
```

## Tes
- Tes memakai `node --test` (tanpa dependensi tambahan), berkas di `tests/<fitur>/*.test.ts`.
- Hanya modul **murni** (tanpa impor, atau hanya impor dengan ekstensi `.ts`) yang bisa diuji. Letakkan
  hitungan di berkas murni seperti `src/features/kontrak/hitung.ts` dan `supabase/functions/_pembayaran/*.ts`.
- Impor tes memakai ekstensi `.ts` penuh, mis. `../../src/features/bukti/util.ts`.
- `tests/pembayaran/midtrans.test.ts` saat ini hanya placeholder dan gagal (mengimpor `./pembantu.ts` yang tidak ada).
  Saat ini CI hanya menjalankan lint dan build. Untuk menjalankan tes di CI tambahkan langkah
  `node --test $(find tests -name '*.test.ts' -not -path 'tests/pembayaran/*')` setelah langkah lint di
  `.github/workflows/ci.yml` (mengubah berkas workflow butuh izin `workflow` pada token), lalu ganti menjadi `npm test`
  setelah tes Midtrans ditulis ulang.

## Hak akses (RLS)
- Akses ditentukan fungsi `private.punya_akses(kampung, aksi)` berdasarkan tabel `kampung_members`
  (peran: pemilik, pengelola, staf, teknisi, auditor). Aksi: `anggota`, `tim`, `audit`, `keuangan`,
  `baca_keuangan`, `operasional`, `baca`. Tabelnya sama dengan `IZIN` di `src/features/akses/izin.ts`; ubah keduanya bersamaan.
- Tabel keuangan dan operasional (`invoices`, `payments`, `payment_info`, `payment_proofs`, `reminder_logs`, `tenants`)
  serta RPC bukti (`setujui_bukti`, `tolak_bukti`, `tandai_file_bukti_dihapus`) dan policy Storage `bukti-bayar`
  memakai `punya_akses`. Bukti transfer bisa diproses pemilik, pengelola, dan staf (aksi `operasional`).
- Penghuni dibatasi lewat `my_tenant_ids()` dan `my_tenant_kampung_ids()`. Aplikasi hanya menyembunyikan menu sesuai peran;
  yang menegakkan akses tetap RLS.

## Bukti transfer dan penghapusan file otomatis
- Penghuni mengunggah foto ke bucket privat `bukti-bayar` (`<kampung_id>/<invoice_id>/<uuid>.jpg`), dicatat di `payment_proofs`.
- Pemilik menyetujui lewat RPC `setujui_bukti` (mencatat pembayaran) atau menolak lewat `tolak_bukti`.
  Setelah itu aplikasi **menghapus file lewat Storage API** lalu memanggil `tandai_file_bukti_dihapus`.
  `DELETE` langsung pada `storage.objects` lewat SQL diblokir Supabase, jadi jangan dicoba.
- Bila penghapusan gagal, `file_path` tetap terisi dan `bersihkanFileBukti` mengulangnya saat pemilik membuka halaman Tagihan.
- Detail: `src/features/bukti/README.md`.
