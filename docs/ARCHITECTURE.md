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

Tabel di bawah masih pembagian lama dan sedang diperbarui Claude 1 untuk 8 Claude
(lihat PR `claude-1/peran-audit`). Folder game dan dunia sudah dihapus.

| Pemilik | Folder |
|---|---|
| Claude 1 | `src/app`, `src/lib` (kecuali `types`), `src/features/auth`, config root, CI, docs |
| Claude 2 | `supabase/` dan `src/lib/types` |
| Claude 3 | `src/features/kos` |
| Claude 4 | `src/features/tagihan` |
| Claude 5 | `src/features/notifikasi` |

Aturan: hanya ubah folder milikmu. Butuh perubahan di folder orang lain? Tulis di
deskripsi PR atau minta pemiliknya. Pendaftaran route baru dilakukan di
`src/app/routes.tsx` (milik Claude 1): ganti elemen placeholder dengan halaman
dari fiturmu lewat PR kecil atau minta Claude 1.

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
- CI (lint + build) harus hijau sebelum merge.

## Menjalankan lokal

```bash
cp .env.example .env   # isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY
npm install
npm run dev
npm run lint && npm run build
```
