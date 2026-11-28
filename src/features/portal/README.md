# Fitur Portal Penghuni

Pintu masuk publik: `index.ts` (`PortalPenghuni`, fungsi murni `ringkasTagihan`).

Tampil di Beranda hanya untuk penghuni aktif. Untuk pemilik, komponen tidak menampilkan apa pun
(pemilik melihat `Dasbor` dan `LevelKos`).

| Berkas | Isi |
|---|---|
| `PortalPenghuni.tsx` | Tampilan: sapaan, tagihan yang harus dibayar, kontrak, riwayat, pengumuman, laporan perbaikan |
| `api.ts` | Semua panggilan Supabase (satu fungsi `ambilPortal`) |
| `hitung.ts` | Fungsi murni: ringkasan tagihan belum lunas |
| `hooks.ts` | Hook `usePortal` |

## Hak akses
Semua data dibaca lewat RLS yang sudah ada (`tenants_penghuni_select`, `rooms_penghuni_select`,
`leases_penghuni_select`, `invoices_penghuni_select`, `announcements_penghuni_select`,
`maintenance_penghuni_select`). View `v_tagihan` memakai `security_invoker`, jadi penghuni hanya melihat tagihannya sendiri.
Tidak ada migrasi baru.

## Aturan hitung
- **Tagihan yang harus dibayar**: jumlah `sisa` semua tagihan berstatus `belum_bayar` atau `sebagian`.
- **Tagihan berikutnya**: yang belum lunas dengan jatuh tempo paling awal, jadi yang telat selalu tampil dulu.
- Selisih hari dihitung dari tanggal WIB.

## Belum ada
- Bayar online dari portal (menunggu integrasi payment gateway).
- Form lapor perbaikan langsung di Beranda: untuk sementara tautan ke halaman Notifikasi.
